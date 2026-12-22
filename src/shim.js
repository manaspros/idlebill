// Runs inside workerd, in the same isolate as the Worker under test. It must be
// imported before the user's bundle so module-level code sees the patched clock.
import { DurableObject, WorkerEntrypoint } from "cloudflare:workers";
import { AsyncLocalStorage } from "node:async_hooks";

const RealDate = Date;
const realNow = () => RealDate.now();
const realSetTimeout = globalThis.setTimeout.bind(globalThis);
const als = new AsyncLocalStorage();

export const COUNTERS = [
  "worker_requests",
  "do_requests",
  "do_ws_messages",
  "do_active_ms",
  "do_rows_read",
  "do_rows_written",
  "queue_ops",
  "kv_reads",
  "kv_writes",
  "kv_deletes",
  "kv_lists",
  "d1_rows_read",
  "d1_rows_written",
  // Not billed on their own, but they explain what is happening.
  "service_calls",
  "alarms",
  "alarm_retries",
  "queue_sends",
  "queue_deliveries",
  "queue_dead_lettered",
  "do_constructions",
  "timer_ticks",
  "d1_unmetered_calls",
];

const S = {
  cfg: { warp: true, producers: {}, consumers: {}, classes: {} },
  offset: 0,
  inflight: 0,
  counts: Object.fromEntries(COUNTERS.map((k) => [k, 0])),
  objects: new Map(),
  queues: new Map(),
  errors: new Map(),
  samples: [],
  delivered: new Set(),
  jumps: 0,
  brokerNow: 0, // how far the queue broker's clock has been advanced
};

export function configure(cfg) {
  S.cfg = cfg;
  for (const name of Object.keys(cfg.consumers)) S.queues.set(name, []);
}

const vnow = () => realNow() + S.offset;
const add = (key, n = 1) => {
  S.counts[key] += n;
};
function noteError(where, e) {
  const text = `${where}: ${e?.message ?? e}`.slice(0, 300);
  S.errors.set(text, (S.errors.get(text) ?? 0) + 1);
}

// ---------------------------------------------------------------- clock

globalThis.Date = new Proxy(RealDate, {
  construct(target, args, newTarget) {
    return Reflect.construct(target, args.length === 0 ? [vnow()] : args, newTarget);
  },
  apply() {
    return new RealDate(vnow()).toString();
  },
  get(target, prop) {
    return prop === "now" ? vnow : Reflect.get(target, prop);
  },
});
Object.defineProperty(RealDate.prototype, "constructor", { value: globalThis.Date, writable: true, configurable: true });

// Timers held by a Durable Object keep it in memory (and billed), so they are
// tracked per object. The virtual clock never jumps while one is pending.
for (const kind of ["setTimeout", "setInterval"]) {
  const orig = globalThis[kind].bind(globalThis);
  globalThis[kind] = (fn, ms, ...args) => {
    const o = als.getStore();
    if (!o?.timers || typeof fn !== "function") return orig(fn, ms, ...args);
    const handle = orig(
      (...a) => {
        if (kind === "setTimeout") releaseTimer(o, handle);
        add("timer_ticks");
        return fn(...a);
      },
      ms,
      ...args,
    );
    touch(o);
    o.timers.add(handle);
    return handle;
  };
}
for (const kind of ["clearTimeout", "clearInterval"]) {
  const orig = globalThis[kind].bind(globalThis);
  globalThis[kind] = (handle) => {
    const o = als.getStore();
    if (o?.timers) releaseTimer(o, handle);
    return orig(handle);
  };
}
function releaseTimer(o, handle) {
  touch(o);
  o.timers.delete(handle);
}

// So does a socket opened with the standard API instead of acceptWebSocket().
const realAccept = WebSocket.prototype.accept;
WebSocket.prototype.accept = function (...args) {
  const o = als.getStore();
  if (o?.sockets) {
    touch(o);
    o.sockets.add(this);
    const release = () => {
      touch(o);
      o.sockets.delete(this);
    };
    this.addEventListener("close", release);
    this.addEventListener("error", release);
  }
  return realAccept.apply(this, args);
};

// ---------------------------------------------------------------- per-object state

function objectFor(className, id) {
  const key = `${className}/${id.toString()}`;
  let o = S.objects.get(key);
  if (!o) {
    o = {
      key,
      className,
      id: id.toString(),
      name: id.name,
      due: null,
      armed: false,
      armedAt: 0,
      retry: 0,
      inflight: 0,
      timers: new Set(),
      sockets: new Set(),
      cursors: [],
      lastActive: vnow(),
      billedAt: realNow(),
      events: 0,
    };
    S.objects.set(key, o);
  }
  if (id.name) o.name = id.name;
  return o;
}

const isBilled = (o) => o.inflight > 0 || o.timers.size > 0 || o.sockets.size > 0;

// Adds the wall-clock time since the last call if the object was not eligible
// for hibernation during it. Call before anything that changes that.
function touch(o) {
  const now = realNow();
  if (isBilled(o)) S.counts.do_active_ms += now - o.billedAt;
  o.billedAt = now;
}

function flushCursors(o) {
  for (const c of o.cursors) {
    S.counts.do_rows_read += c.rowsRead;
    S.counts.do_rows_written += c.rowsWritten;
  }
  o.cursors.length = 0;
}

const stateToObject = new WeakMap(); // ctx, ctx.storage, sql, kv, txn -> object record
const loose = { cursors: [] }; // storage we cannot attribute, e.g. facets
const ownerOf = (x) => stateToObject.get(x) ?? als.getStore() ?? loose;

// ---------------------------------------------------------------- storage patches

const patched = new WeakSet();
function patchOnce(instance, patch) {
  if (instance === null || typeof instance !== "object") return;
  const proto = Object.getPrototypeOf(instance);
  if (patched.has(proto)) return;
  patched.add(proto);
  patch(proto);
}
function wrap(proto, name, make) {
  const orig = proto[name];
  if (typeof orig !== "function") return;
  Object.defineProperty(proto, name, { value: make(orig), writable: true, configurable: true });
}
const keyCount = (k) => (Array.isArray(k) ? k.length : 1);

let realSetAlarm;

function patchStorageOps(proto) {
  wrap(proto, "get", (orig) => function (k, ...r) {
    add("do_rows_read", keyCount(k));
    return orig.call(this, k, ...r);
  });
  wrap(proto, "put", (orig) => function (k, ...r) {
    add("do_rows_written", typeof k === "object" && k !== null ? Object.keys(k).length : 1);
    return orig.call(this, k, ...r);
  });
  wrap(proto, "delete", (orig) => function (k, ...r) {
    add("do_rows_written", keyCount(k));
    return orig.call(this, k, ...r);
  });
  wrap(proto, "list", (orig) => async function (...r) {
    const res = await orig.apply(this, r);
    add("do_rows_read", Math.max(1, res.size));
    return res;
  });
  wrap(proto, "getAlarm", (orig) => async function (...r) {
    const real = await orig.apply(this, r);
    if (real === null) return null;
    return ownerOf(this).due ?? real + S.offset;
  });
  wrap(proto, "setAlarm", (orig) => function (time, ...r) {
    const o = ownerOf(this);
    if (o.className && !S.cfg.classes[o.className]?.hasAlarm) {
      throw new TypeError("Your Durable Object class must have an alarm() handler in order to call setAlarm()");
    }
    const t = Number(time);
    if (!(t > 0)) return orig.call(this, time, ...r);
    add("do_rows_written"); // "Each setAlarm() is billed as a single row written."
    return armReal(o, t, (real) => orig.call(this, real, ...r));
  });
  wrap(proto, "deleteAlarm", (orig) => function (...r) {
    ownerOf(this).due = null;
    return orig.apply(this, r);
  });
}

function armReal(o, due, set) {
  const now = realNow();
  const real = Math.max(now, Math.ceil(due - S.offset));
  o.due = due;
  o.retry = 0;
  o.armed = real <= now + 5;
  o.armedAt = now;
  return set(real);
}

function patchDurableState(ctx, o) {
  const storage = ctx.storage;
  stateToObject.set(ctx, o);
  stateToObject.set(storage, o);
  patchOnce(storage, (proto) => {
    realSetAlarm = proto.setAlarm;
    const getAlarm = proto.getAlarm;
    patchStorageOps(proto);
    wrap(proto, "deleteAll", (orig) => async function (...r) {
      const res = await orig.apply(this, r);
      // Newer compatibility dates also drop the alarm here.
      if ((await getAlarm.call(this)) === null) ownerOf(this).due = null;
      return res;
    });
    wrap(proto, "transaction", (orig) => function (fn, ...r) {
      const owner = ownerOf(this);
      return orig.call(this, (txn) => {
        patchOnce(txn, patchStorageOps);
        stateToObject.set(txn, owner);
        return fn(txn);
      }, ...r);
    });
  });
  if (S.cfg.classes[o.className]?.sqlite) {
    stateToObject.set(storage.sql, o);
    patchOnce(storage.sql, (proto) => {
      wrap(proto, "exec", (orig) => function (...a) {
        const cursor = orig.apply(this, a);
        const owner = ownerOf(this);
        if (!owner.cursors) return cursor;
        if (owner.cursors.length >= 2000) flushCursors(owner);
        owner.cursors.push(cursor);
        return cursor;
      });
    });
    patchOnce(storage.kv, (proto) => {
      wrap(proto, "get", (orig) => function (k) {
        add("do_rows_read");
        return orig.call(this, k);
      });
      wrap(proto, "put", (orig) => function (k, v) {
        add("do_rows_written");
        return orig.call(this, k, v);
      });
      wrap(proto, "delete", (orig) => function (k) {
        add("do_rows_written");
        return orig.call(this, k);
      });
      wrap(proto, "list", (orig) => function (...r) {
        const it = orig.apply(this, r)[Symbol.iterator]();
        return (function* () {
          for (let n = it.next(); !n.done; n = it.next()) {
            add("do_rows_read");
            yield n.value;
          }
        })();
      });
    });
  }
  patchOnce(ctx, (proto) => {
    wrap(proto, "waitUntil", trackedWaitUntil);
    wrap(proto, "blockConcurrencyWhile", (orig) => function (fn) {
      const p = orig.call(this, fn);
      ownerOf(this).blocking?.push(p);
      return p;
    });
  });
}

function trackedWaitUntil(orig) {
  return function (promise) {
    const o = stateToObject.get(this) ?? als.getStore();
    const done = enter(o);
    Promise.resolve(promise).then(done, (e) => {
      noteError("waitUntil", e);
      done();
    });
    return orig.call(this, promise);
  };
}

// ---------------------------------------------------------------- env bindings

const queueNames = new WeakMap();
const seenEnv = new WeakSet();

function chunks(body) {
  let bytes = 0;
  try {
    if (body instanceof ArrayBuffer || ArrayBuffer.isView(body)) bytes = body.byteLength;
    else bytes = typeof body === "string" ? body.length : (JSON.stringify(body)?.length ?? 0);
  } catch {}
  return Math.max(1, Math.ceil((bytes + 100) / 64000));
}

function onSend(queue, messages, batchDelay) {
  for (const m of messages) {
    const n = chunks(m.body);
    add("queue_sends");
    add("queue_ops", n);
    const pending = S.queues.get(queue);
    const delay = m.delaySeconds ?? batchDelay ?? S.cfg.producerDelay[queue] ?? 0;
    if (pending) pending.push({ due: vnow() + delay * 1000 });
  }
}

export function patchEnv(env) {
  if (seenEnv.has(env)) return;
  seenEnv.add(env);
  for (const [binding, queue] of Object.entries(S.cfg.producers)) {
    if (!env[binding]) continue;
    queueNames.set(env[binding], queue);
    patchOnce(env[binding], (proto) => {
      wrap(proto, "send", (orig) => async function (body, opts) {
        onSend(queueNames.get(this), [{ body, delaySeconds: opts?.delaySeconds }]);
        return orig.call(this, body, opts);
      });
      wrap(proto, "sendBatch", (orig) => async function (messages, opts) {
        const list = [...messages];
        onSend(queueNames.get(this), list, opts?.delaySeconds);
        return orig.call(this, list, opts);
      });
    });
  }
  for (const binding of S.cfg.kv) {
    if (env[binding]) patchOnce(env[binding], (proto) => {
      const count = (name, key, n = () => 1) =>
        wrap(proto, name, (orig) => function (...a) {
          add(key, n(a[0]));
          return orig.apply(this, a);
        });
      count("get", "kv_reads", keyCount);
      count("getWithMetadata", "kv_reads", keyCount);
      count("put", "kv_writes");
      count("delete", "kv_deletes");
      count("list", "kv_lists");
    });
  }
  for (const binding of S.cfg.d1) {
    if (!env[binding]) continue;
    const meter = (r) => {
      add("d1_rows_read", r?.meta?.rows_read ?? 0);
      add("d1_rows_written", r?.meta?.rows_written ?? 0);
      return r;
    };
    patchOnce(env[binding], (proto) => {
      wrap(proto, "batch", (orig) => async function (s) {
        const res = await orig.call(this, s);
        res.forEach(meter);
        return res;
      });
      wrap(proto, "exec", (orig) => function (q) {
        add("d1_unmetered_calls");
        return orig.call(this, q);
      });
    });
    patchOnce(env[binding].prepare("select 1"), (proto) => {
      const all = proto.all;
      wrap(proto, "run", (orig) => async function () {
        return meter(await orig.call(this));
      });
      wrap(proto, "all", (orig) => async function () {
        return meter(await orig.call(this));
      });
      wrap(proto, "first", (orig) => async function (col) {
        // first() hides its row counts, so ask through all() instead.
        if (col !== undefined) {
          add("d1_unmetered_calls");
          return orig.call(this, col);
        }
        return meter(await all.call(this)).results[0] ?? null;
      });
      wrap(proto, "raw", (orig) => function (...a) {
        add("d1_unmetered_calls");
        return orig.apply(this, a);
      });
    });
  }
}

// ---------------------------------------------------------------- events

function enter(o) {
  S.inflight++;
  if (o?.timers) {
    touch(o);
    o.inflight++;
  }
  const epoch = o?.epoch;
  let finished = false;
  return () => {
    if (finished) return;
    finished = true;
    if (o?.timers) {
      if (o.epoch !== epoch) return; // object was reset; already settled
      flushCursors(o);
      touch(o);
      o.inflight--;
      o.lastActive = vnow();
    }
    S.inflight--;
  };
}

const LIFECYCLE = new Set(["constructor", "fetch", "alarm", "webSocketMessage", "webSocketClose", "webSocketError"]);
const HIBERNATE_AFTER_MS = 10_000;
const MAX_ALARM_RETRIES = 6;

export function wrapDurableObject(User, className) {
  S.cfg.classes[className].hasAlarm = typeof User.prototype.alarm === "function";

  class Metered extends DurableObject {
    #user;
    #ready;
    #o;

    constructor(ctx, env) {
      super(ctx, env);
      patchEnv(env);
      const o = (this.#o = objectFor(className, ctx.id));
      // workerd built a new instance, so whatever the old one held is gone.
      touch(o);
      S.inflight -= o.inflight;
      o.inflight = 0;
      o.timers.clear();
      o.sockets.clear();
      o.epoch = {};
      patchDurableState(ctx, o);
    }

    // Brings the pending alarm forward after the virtual clock jumped. The
    // user's class is not constructed here: the alarm itself has to do that.
    async #rearm() {
      if (this.#o.due !== null) await realSetAlarm.call(this.ctx.storage, realNow());
      return new Response();
    }

    async #run(fn) {
      const o = this.#o;
      const done = enter(o);
      try {
        return await als.run(o, async () => {
          if (
            S.cfg.warp &&
            this.#user &&
            o.inflight === 1 &&
            o.timers.size === 0 &&
            o.sockets.size === 0 &&
            vnow() - o.lastActive > HIBERNATE_AFTER_MS
          ) {
            this.#user = undefined; // production would have hibernated it by now
          }
          if (!this.#user) {
            o.blocking = [];
            add("do_constructions");
            this.#user = new User(this.ctx, this.env);
            this.#ready = Promise.all(o.blocking);
          }
          await this.#ready;
          return await fn(this.#user);
        });
      } catch (e) {
        noteError(className, e);
        throw e;
      } finally {
        done();
      }
    }

    fetch(request) {
      if (request.headers.has("x-idlebill-rearm")) return this.#rearm();
      add("do_requests");
      this.#o.events++;
      return this.#run((u) => u.fetch(request));
    }

    __idlebill_call(name, args) {
      add("do_requests");
      this.#o.events++;
      return this.#run((u) => u[name](...args));
    }
    __idlebill_get(name) {
      add("do_requests");
      return this.#run((u) => u[name]);
    }
    __idlebill_ws(name, args) {
      add("do_ws_messages", name === "webSocketMessage" ? 1 : 0);
      return this.#run((u) => u[name]?.(...args));
    }

    async alarm(info) {
      const o = this.#o;
      const retryCount = S.cfg.warp ? o.retry : (info?.retryCount ?? 0);
      const scheduledTime = o.due ?? vnow();
      o.due = null;
      o.armed = false;
      o.events++;
      add("alarms");
      add("do_requests");
      if (retryCount > 0) add("alarm_retries");
      try {
        await this.#run((u) => u.alarm({ retryCount, isRetry: retryCount > 0, scheduledTime }));
        if (o.due === null) o.retry = 0;
      } catch (e) {
        if (!S.cfg.warp) {
          // workerd owns the retry; keep a marker so the run is not called quiet.
          if (o.due === null && retryCount < MAX_ALARM_RETRIES) o.due = vnow() + 2000 * 2 ** retryCount;
          throw e;
        }
        // Documented policy: exponential backoff from 2 seconds, up to 6
        // retries, and only for the most recent setAlarm(). Modelled here so
        // the wait can be skipped.
        if (o.due === null && retryCount < MAX_ALARM_RETRIES) {
          await armReal(o, vnow() + 2000 * 2 ** retryCount, (t) => realSetAlarm.call(this.ctx.storage, t));
          o.retry = retryCount + 1;
        } else if (o.due === null) {
          o.retry = 0;
        }
      }
    }
  }

  // Always defined: the Agents SDK sets these on the instance, not the class.
  for (const name of ["webSocketMessage", "webSocketClose", "webSocketError"]) {
    Metered.prototype[name] = function (...args) {
      return this.__idlebill_ws(name, args);
    };
  }
  for (let p = User.prototype; p && p !== Object.prototype && p !== DurableObject.prototype; p = Object.getPrototypeOf(p)) {
    for (const [name, d] of Object.entries(Object.getOwnPropertyDescriptors(p))) {
      if (LIFECYCLE.has(name) || Object.hasOwn(Metered.prototype, name)) continue;
      if (typeof d.value === "function") {
        Metered.prototype[name] = function (...args) {
          return this.__idlebill_call(name, args);
        };
      } else if (d.get) {
        Object.defineProperty(Metered.prototype, name, {
          get() {
            return this.__idlebill_get(name);
          },
        });
      }
    }
  }
  Object.defineProperty(Metered, "name", { value: className });
  return Metered;
}

const settled = new WeakMap(); // message or batch -> { ack, retry, delay }
function patchBatch(batch) {
  const mark = (x, v) => settled.set(x, v);
  patchOnce(batch, (proto) => {
    wrap(proto, "retryAll", (orig) => function (o) {
      mark(this, { retry: true, delay: o?.delaySeconds });
      return orig.call(this, o);
    });
    wrap(proto, "ackAll", (orig) => function () {
      mark(this, { ack: true });
      return orig.call(this);
    });
  });
  if (batch.messages[0]) patchOnce(batch.messages[0], (proto) => {
    wrap(proto, "retry", (orig) => function (o) {
      if (!settled.has(this)) mark(this, { retry: true, delay: o?.delaySeconds });
      return orig.call(this, o);
    });
    wrap(proto, "ack", (orig) => function () {
      if (!settled.has(this)) mark(this, { ack: true });
      return orig.call(this);
    });
  });
}

async function runQueue(call, batch, ctx) {
  const pending = S.queues.get(batch.queue) ?? [];
  const consumer = S.cfg.consumers[batch.queue] ?? {};
  patchBatch(batch);
  pending.sort((a, b) => a.due - b.due).splice(0, batch.messages.length);
  const sizes = batch.messages.map((m) => chunks(m.body));
  S.delivered.add(batch.queue);
  add("queue_deliveries", batch.messages.length);
  add("queue_ops", sizes.reduce((a, b) => a + b, 0)); // one read per message per attempt
  let failed = false;
  try {
    return await runWorker(call, ctx);
  } catch (e) {
    failed = true;
    throw e;
  } finally {
    const all = settled.get(batch) ?? {};
    batch.messages.forEach((m, i) => {
      const own = settled.get(m) ?? {};
      if (!(failed || all.retry || own.retry)) {
        add("queue_ops", sizes[i]); // delete
      } else if (m.attempts <= consumer.maxRetries) {
        pending.push({ due: vnow() + (own.delay ?? all.delay ?? consumer.retryDelay ?? 0) * 1000 });
      } else {
        add("queue_ops", sizes[i]); // delete
        if (consumer.deadLetterQueue) {
          add("queue_dead_lettered");
          add("queue_ops", sizes[i]); // write to the dead letter queue
          S.queues.get(consumer.deadLetterQueue)?.push({ due: vnow() });
        }
      }
    });
  }
}

async function runWorker(call, ctx) {
  const done = enter();
  if (ctx) patchOnce(ctx, (proto) => wrap(proto, "waitUntil", trackedWaitUntil));
  try {
    return await als.run({}, call);
  } catch (e) {
    noteError("worker", e);
    throw e;
  } finally {
    done();
  }
}

// Requests over a service binding are subrequests, which are not billed. Those
// from outside, or sent to the Worker's own public host, carry this header.
function countRequest(request) {
  add(request.headers.has("x-idlebill-inbound") ? "worker_requests" : "service_calls");
}

export function wrapDefault(user) {
  if (typeof user === "function") {
    // class extends WorkerEntrypoint
    return class extends user {
      constructor(ctx, env) {
        super(ctx, env);
        patchEnv(env);
      }
      async fetch(request) {
        countRequest(request);
        return runWorker(() => super.fetch(request), this.ctx);
      }
      queue(batch) {
        return runQueue(() => super.queue(batch), batch, this.ctx);
      }
    };
  }
  const out = Object.create(user ?? {});
  out.fetch = async (request, env, ctx) => {
    patchEnv(env);
    if (!user?.fetch) return new Response("no fetch handler", { status: 404 });
    countRequest(request);
    return runWorker(() => user.fetch(request, env, ctx), ctx);
  };
  if (user?.queue) out.queue = (batch, env, ctx) => {
    patchEnv(env);
    return runQueue(() => user.queue(batch, env, ctx), batch, ctx);
  };
  if (user?.scheduled) out.scheduled = (c, env, ctx) => user.scheduled(c, env, ctx);
  return out;
}

// ---------------------------------------------------------------- driver

const sleep = (ms) => new Promise((r) => realSetTimeout(r, ms));

function sample(force) {
  const last = S.samples.at(-1);
  const v = vnow();
  if (!force && last && realNow() - last.real < 50 && v - last.v < 1000) return;
  for (const o of S.objects.values()) touch(o);
  S.samples.push({ v, real: realNow(), counts: { ...S.counts } });
}

function nextDue() {
  let alarm = Infinity;
  let queue = Infinity;
  for (const o of S.objects.values()) if (o.due !== null && o.due < alarm) alarm = o.due;
  for (const [name, pending] of S.queues) {
    const wait = (S.cfg.consumers[name]?.maxBatchTimeout ?? 0) * 1000;
    for (const m of pending) {
      // Two steps: the broker first releases a delayed message, and only then
      // starts the batch timeout.
      if (m.due <= S.brokerNow) m.released ??= S.brokerNow;
      queue = Math.min(queue, m.released === undefined ? m.due : m.released + wait);
    }
  }
  return { alarm, queue };
}

const timersPending = () => {
  let n = 0;
  for (const o of S.objects.values()) n += o.timers.size + o.sockets.size;
  return n;
};

// Runs until something ends the slice. The clock runs at real speed while any
// handler or timer is live, and jumps to the next due event when nothing is.
async function drive(env, { sliceMs, horizon, brokerNow }) {
  S.brokerNow = brokerNow;
  const started = realNow();
  let quietSince = null;
  while (true) {
    await sleep(1);
    sample(false);
    if (vnow() >= horizon) return { state: "horizon" };
    if (realNow() - started >= sliceMs) return { state: "running" };
    if (S.inflight > 0 || timersPending() > 0) {
      quietSince = null;
      const q = nextDue().queue;
      if (S.cfg.warp && q <= vnow()) return { state: "broker" };
      continue;
    }
    const next = nextDue();
    const due = Math.min(next.alarm, next.queue);
    if (due === Infinity) {
      quietSince ??= realNow();
      if (realNow() - quietSince > 200) return { state: "quiet" };
      continue;
    }
    quietSince = null;
    if (!S.cfg.warp) continue;
    if (due > horizon) {
      S.offset += Math.max(0, horizon - vnow());
      sample(true);
      return { state: "horizon" };
    }
    if (due > vnow() + 5) {
      sample(true);
      S.offset += Math.ceil(due - vnow());
      S.jumps++;
    }
    const now = realNow();
    const ready = [...S.objects.values()].filter(
      (o) => o.due !== null && o.due <= vnow() && (!o.armed || now - o.armedAt > 2000),
    );
    await Promise.all(ready.slice(0, 100).map((o) => {
      const binding = S.cfg.classes[o.className]?.binding;
      if (!binding) throw new Error(`no binding for Durable Object class ${o.className}`);
      o.armed = true;
      o.armedAt = now;
      const ns = env[binding];
      const id = o.name ? ns.idFromName(o.name) : ns.idFromString(o.id);
      // fetch, not RPC: RPC needs a newer compatibility date than some projects have
      return ns.get(id).fetch("http://idlebill.test/", { headers: { "x-idlebill-rearm": "1" } });
    }));
    if (next.queue <= vnow()) return { state: "broker" };
  }
}

// The driver talks to this entrypoint, never to the user's fetch handler, so
// static assets and routing in front of the Worker do not get in the way.
export function makeControl(user) {
  return class extends WorkerEntrypoint {
    fetch(request) {
      const { env, ctx } = this;
      patchEnv(env);
      const scheduled = (c) =>
        typeof user === "function" ? new user(ctx, env).scheduled(c) : user.scheduled(c, env, ctx);
      return control(request, env, ctx, scheduled);
    }
  };
}

async function control(request, env, ctx, scheduled) {
  const { op, arg } = await request.json();
  let extra = {};
  if (op === "drive") {
    try {
      extra = await drive(env, arg);
    } catch (e) {
      extra = { state: "error", error: String(e?.stack ?? e) };
    }
  } else if (op === "mark") {
    sample(true);
  } else if (op === "scheduled") {
    add("worker_requests");
    extra.ok = await runWorker(() => scheduled({ cron: arg.cron, scheduledTime: vnow(), type: "scheduled", noRetry() {} }), ctx).then(
      () => true,
      () => false, // already noted as an error
    );
  } else if (op === "enqueued") {
    onSend(arg.queue, [{ body: arg.body }]);
  }
  const samples = S.samples;
  S.samples = [];
  const { alarm, queue } = nextDue();
  return Response.json({
    ...extra,
    now: vnow(),
    offset: S.offset,
    jumps: S.jumps,
    inflight: S.inflight,
    timers: timersPending(),
    nextDue: Math.min(alarm, queue) === Infinity ? null : Math.min(alarm, queue),
    queued: [...S.queues.values()].reduce((n, p) => n + p.length, 0),
    objects: [...S.objects.values()].map((o) => ({ key: o.key, events: o.events, alarmPending: o.due !== null })),
    delivered: [...S.delivered],
    errors: [...S.errors],
    samples,
  });
}
