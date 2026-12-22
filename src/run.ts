import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as miniflare from "miniflare";
import { convertV4MiniflareOptions, Log, LogLevel, Miniflare, Request as MfRequest, Response as MfResponse } from "miniflare";
import { unstable_getMiniflareWorkerOptions, unstable_readConfig, unstable_splitSqlQuery } from "wrangler";
import { analyze, diff, perRequest, type Analysis, type Counts, type PerRequest, type Sample } from "./analyze.js";
import { bundle, type Module } from "./bundle.js";

// Not part of Miniflare's public types. They give access to the fake timers in
// its queue broker, which is why the Miniflare version is pinned exactly.
type Internals = {
  _enableControlEndpoints(): void;
  _getInternalDurableObjectNamespace(plugin: string, service: string, className: string): Promise<{
    idFromName(name: string): unknown;
    get(id: unknown): { fetch(url: string, init: unknown): Promise<Response> };
  }>;
};

export type Options = {
  config: string;
  env?: string;
  requests: string[];
  count: number;
  traffic?: string;
  windowMs: number;
  /** The caller asked for this window, so a pass has to cover all of it. */
  windowRequired: boolean;
  maxRealMs: number;
  warp: boolean;
  outboundStatus: number;
  /** Module whose default export answers outbound requests instead. */
  outboundModule?: string;
  scale: number;
};

export type Result = {
  worker: string;
  mode: "virtual clock" | "real time";
  traffic: { sent: number; statuses: Record<string, number>; counts: Counts };
  analysis: Analysis;
  /** Null when no traffic was sent. */
  perRequest: PerRequest | null;
  /** Why observation ended. */
  ended: "quiet" | "window" | "time limit";
  windowMs: number;
  windowRequired: boolean;
  realMs: number;
  clockJumps: number;
  activeObjects: number;
  objects: number;
  heldTimers: number;
  outboundCalls: number;
  errors: [string, number][];
  warnings: string[];
  /** Durable Object classes and queue consumers that never ran, out of `handlers`. */
  neverRan: string[];
  /** A queue's dead letters come back to it, so its messages can live forever. */
  deadLetterCycle: boolean;
  handlers: number;
};

type Reply = {
  ok?: boolean; delivered: string[];
  state?: "horizon" | "running" | "quiet" | "broker" | "error"; error?: string; now: number; jumps: number; timers: number;
  nextDue: number | null; objects: { key: string; events: number; alarmPending: boolean }[]; errors: [string, number][]; samples: Sample[];
};

const HOST = "idlebill.test";

const UNMETERED: Record<string, string> = {
  r2Buckets: "R2", workflows: "Workflows", analyticsEngineDatasets: "Analytics Engine",
  images: "Images", pipelines: "Pipelines", workerLoaders: "Worker Loaders",
};
// These would reach a real service or database, so they are taken away.
const REMOVED: Record<string, string> = {
  ai: "Workers AI", browserRendering: "Browser Run", vectorize: "Vectorize", hyperdrives: "Hyperdrive", dispatchNamespaces: "Dispatch namespaces",
  vpcServices: "VPC services", vpcNetworks: "VPC networks", mtlsCertificates: "mTLS certificates",
};

export async function run(opts: Options): Promise<Result> {
  const configPath = path.resolve(opts.config);
  const warnings: string[] = [];
  const { main, modules } = bundle(configPath, opts.env);
  const config = unstable_readConfig({ config: configPath, env: opts.env }, { hideWarnings: true });
  const w: any = unstable_getMiniflareWorkerOptions(config, opts.env).workerOptions;
  const name = config.name ?? "worker";

  const classes: Record<string, { binding?: string; sqlite: boolean }> = {};
  for (const [binding, d] of Object.entries<any>(w.durableObjects ?? {})) {
    if (d.scriptName && d.scriptName !== name) {
      warnings.push(`Durable Object binding ${binding} lives in another Worker (${d.scriptName}) and was removed`);
      delete w.durableObjects[binding];
      continue;
    }
    classes[d.className] = { binding, sqlite: !!d.useSQLite };
    if (!d.useSQLite) warnings.push(`${d.className} uses key-value storage; its operations are priced here as SQLite rows`);
  }
  for (const [binding, s] of Object.entries<any>(w.serviceBindings ?? {})) {
    if (typeof s === "function" || (s?.name ?? s) === name || typeof (s?.name ?? s) === "symbol") continue;
    warnings.push(`service binding ${binding} points at another Worker; calls to it get ${opts.outboundStatus}`);
    w.serviceBindings[binding] = () => new MfResponse("stubbed by idlebill", { status: opts.outboundStatus });
  }

  // Miniflare's queue defaults differ from production's, so set the documented ones.
  const consumers: Record<string, any> = {};
  for (const [q, c] of Object.entries<any>(w.queueConsumers ?? {})) {
    consumers[q] = {
      ...c, maxBatchSize: c.maxBatchSize ?? 10, maxBatchTimeout: c.maxBatchTimeout ?? 5, maxRetries: c.maxRetries ?? 3,
    };
  }
  w.queueConsumers = consumers;
  const producers: Record<string, string> = {};
  const producerDelay: Record<string, number> = {};
  for (const [binding, p] of Object.entries<any>(w.queueProducers ?? {})) {
    producers[binding] = p.queueName;
    if (p.deliveryDelay) producerDelay[p.queueName] = p.deliveryDelay;
    if (!consumers[p.queueName]) warnings.push(`queue ${p.queueName} has no consumer in this Worker; only writes to it are counted`);
  }
  if (w.cronTriggers?.length) warnings.push(`cron triggers (${w.cronTriggers.join(", ")}) are not fired; use --request "CRON <expression>" to fire one`);
  for (const [key, label] of Object.entries(UNMETERED)) {
    const v = w[key];
    if (v && Object.keys(v).length > 0) warnings.push(`${label} is bound but its cost is not measured`);
  }

  for (const [key, label] of Object.entries(REMOVED)) {
    if (w[key] && Object.keys(w[key]).length > 0) warnings.push(`${label} is bound but needs a remote service, so the binding was removed`);
    delete w[key];
  }

  const shimConfig = { warp: opts.warp, classes, consumers, producers, producerDelay, kv: Object.keys(w.kvNamespaces ?? {}), d1: Object.keys(w.d1Databases ?? {}) };
  const classNames = Object.keys(classes);
  const entry = [
    `import { configure, makeControl, wrapDefault, wrapDurableObject } from "./__idlebill_shim.js";`,
    `import * as user from "./${main}";`,
    `configure(${JSON.stringify(shimConfig)});`,
    `export * from "./${main}";`,
    ...classNames.map((c, i) => `const C${i} = wrapDurableObject(user[${JSON.stringify(c)}], ${JSON.stringify(c)});\nexport { C${i} as ${c} };`),
    `export const __IdlebillControl = makeControl(user.default);`,
    `export default wrapDefault(user.default);`,
  ].join("\n");
  const shim = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "shim.js"), "utf8");
  const all: Module[] = [
    { type: "ESModule", path: "__idlebill_entry.js", contents: entry },
    { type: "ESModule", path: "__idlebill_shim.js", contents: shim },
    ...modules,
  ];

  let outboundCalls = 0;
  const outboundHandler = opts.outboundModule ? (await import(pathToFileURL(path.resolve(opts.outboundModule)).href)).default : null;
  const flags: string[] = w.compatibilityFlags ?? [];
  // AsyncLocalStorage is what lets the shim tell which object did what.
  if (!flags.some((f) => f === "nodejs_compat" || f === "nodejs_compat_v2" || f === "nodejs_als")) flags.push("nodejs_als");
  (miniflare as unknown as Internals)._enableControlEndpoints();
  const { modulesRules: _rules, rootPath: _root, ...rest } = w;
  const outboundService = async (request: Request) => {
    // Nothing leaves the machine. A call back to the Worker's own test host is
    // delivered to the Worker, since that is how some loops are closed.
    if (new URL(request.url).hostname === HOST) {
      const inbound = new MfRequest(request as never);
      inbound.headers.set("x-idlebill-inbound", "1");
      return mf.dispatchFetch(request.url, inbound as never);
    }
    outboundCalls++;
    if (outboundHandler) {
      const res: Response = await outboundHandler(request);
      return new MfResponse(await res.arrayBuffer(), { status: res.status, headers: [...res.headers] });
    }
    return new MfResponse("stubbed by idlebill", { status: opts.outboundStatus });
  };
  const mf: Miniflare = new Miniflare(convertV4MiniflareOptions({
    log: new Log(LogLevel.NONE),
    handleStructuredLogs: () => {},
    workers: [
      { ...rest, name, compatibilityFlags: flags, modules: all, outboundService },
      {
        name: "idlebill-control",
        compatibilityDate: "2026-12-01",
        modules: true,
        script: `export default { async fetch(request, env) {
          const queue = request.headers.get("x-queue");
          // Record the message before sending it: a full batch is delivered at once.
          const recorded = await env.WORKER.fetch(request.clone());
          if (queue) await env[queue].send((await request.json()).arg.body);
          return recorded;
        } };`,
        serviceBindings: { WORKER: { name, entrypoint: "__IdlebillControl" } },
        queueProducers: Object.fromEntries(Object.keys(consumers).map((q) => [q, { queueName: q }])),
      },
    ],
  } as never));

  const control = async (op: string, arg: unknown = {}, headers = {}): Promise<Reply> => {
    const worker = await mf.getWorker("idlebill-control");
    const res = await worker.fetch(`http://${HOST}/`, { method: "POST", headers, body: JSON.stringify({ op, arg }) });
    const text = await res.text();
    if (!res.ok) throw new Error(`the Worker did not start: ${text.slice(0, 2000)}`);
    return JSON.parse(text) as Reply;
  };

  try {
    await mf.ready;
    // As `wrangler d1 migrations apply` would. Done before anything is counted.
    for (const { binding, migrations_dir, migrations_table } of config.d1_databases) {
      const dir = path.resolve(path.dirname(configPath), migrations_dir ?? "migrations");
      if (!existsSync(dir)) continue;
      const db = await mf.getD1Database(binding, name);
      const table = migrations_table ?? "d1_migrations"; // some Workers check it
      await db.prepare(`CREATE TABLE IF NOT EXISTS "${table}" (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE, applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL)`).run();
      for (const file of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
        try {
          for (const sql of unstable_splitSqlQuery(readFileSync(path.join(dir, file), "utf8"))) await db.prepare(sql).run();
          await db.prepare(`INSERT INTO "${table}" (name) VALUES (?)`).bind(file).run();
        } catch (e) {
          throw new Error(`D1 migration ${file} failed: ${(e as Error).message}`);
        }
      }
    }
    const zero = (await control("mark")).samples.at(-1)!;

    // Queue timers (batch timeout, retry and send delays) live in Miniflare's
    // broker. Put them on the virtual clock too.
    const queueNames = Object.keys(consumers);
    let brokerNow = zero.v;
    const broker = async (fn: string, ...args: number[]) => {
      const ns = await (mf as unknown as Internals)._getInternalDurableObjectNamespace("queues", "queues:queue", "QueueBrokerObject");
      for (const q of queueNames) {
        const res = await ns.get(ns.idFromName(q)).fetch("http://placeholder/", { cf: { miniflare: { name: q, controlOp: { name: fn, args } } } });
        if (!res.ok) throw new Error(`queue broker refused ${fn}: ${res.status} ${await res.text()}`);
        await res.arrayBuffer();
      }
    };
    const advanceBroker = async (now: number) => {
      const delta = now - brokerNow;
      if (delta <= 0) return;
      brokerNow = now;
      // The broker sets retry timers a moment after the handler returns, and
      // they must be set before its clock moves. Bounded, because a consumer
      // may be slow and a tight queue loop never finishes.
      await Promise.race([broker("waitForFakeTasks"), new Promise((r) => setTimeout(r, 250))]);
      await broker("advanceFakeTime", delta);
    };
    const virtualQueues = opts.warp && queueNames.length > 0;
    if (virtualQueues) await broker("enableFakeTimers", brokerNow);

    // Traffic.
    const statuses: Record<string, number> = {};
    let sent = 0;
    const count = (status: string) => {
      sent++;
      statuses[status] = (statuses[status] ?? 0) + 1;
    };
    const send = async (url: string, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      headers.set("x-idlebill-inbound", "1");
      const res = await mf.dispatchFetch(new URL(url, `http://${HOST}`).href, { ...init, headers } as never);
      count(String(res.status));
      return res;
    };
    if (opts.traffic) {
      const mod = await import(pathToFileURL(path.resolve(opts.traffic)).href);
      await mod.default(send);
    } else {
      for (let i = 0; i < opts.count; i++) {
        for (const spec of opts.requests) {
          const [, method = "GET", target = "/", body] = /^(\S+)\s+(\S+)(?:\s+([\s\S]+))?$/.exec(spec) ?? [];
          if (method === "CRON") {
            const { ok } = await control("scheduled", { cron: spec.slice(5) });
            count(ok ? "200 (cron)" : "500 (cron)");
            continue;
          }
          if (method === "QUEUE") {
            if (!consumers[target]) throw new Error(`this Worker does not consume a queue named ${target}`);
            await control("enqueued", { queue: target, body: JSON.parse(body?.replaceAll("{i}", String(i)) ?? "{}") }, { "x-queue": target });
            count("200 (queue)");
            continue;
          }
          const headers = body && /^[[{]/.test(body) ? { "content-type": "application/json" } : undefined;
          const res = await send(target.replaceAll("{i}", String(i)), { method, body: body?.replaceAll("{i}", String(i)), headers });
          await res.arrayBuffer().catch(() => {});
        }
      }
    }

    // Traffic has stopped. Everything after this sample happened on its own.
    let reply = await control("mark");
    const start = reply.samples.at(-1)!;
    let samples: Sample[] = [start];
    const realStart = performance.now();
    const horizon = start.v + opts.windowMs;
    let ended: Result["ended"] = "time limit";
    while (performance.now() - realStart < opts.maxRealMs) {
      const left = opts.maxRealMs - (performance.now() - realStart);
      reply = await control("drive", { sliceMs: Math.min(500, left), horizon, brokerNow });
      samples.push(...reply.samples);
      if (samples.length > 20000) samples = samples.filter((_, i) => i % 2 === 0 || i === samples.length - 1);
      if (reply.state === "error") throw new Error(reply.error);
      if (reply.state === "quiet" || reply.state === "horizon") {
        ended = reply.state === "quiet" ? "quiet" : "window";
        break;
      }
      if (virtualQueues) await advanceBroker(reply.now);
    }
    const realMs = performance.now() - realStart;
    reply = await control("mark");
    // After the window closes nothing below it matters; do not count the mark.
    if (ended !== "window") samples.push(...reply.samples);

    const last = samples.at(-1)!;
    const end = ended === "window" ? horizon : last.v;
    const used = new Set(reply.objects.map((o) => o.key.split("/")[0]));
    const neverRan = [
      ...classNames.filter((c) => !used.has(c)).map((c) => `Durable Object ${c}`),
      ...queueNames.filter((q) => !reply.delivered.includes(q)).map((q) => `consumer of queue ${q}`),
    ];
    const pending = reply.objects.filter((o) => o.alarmPending).length;
    const trafficCounts = diff(zero.counts, start.counts);
    return {
      worker: name,
      mode: opts.warp ? "virtual clock" : "real time",
      traffic: { sent, statuses, counts: trafficCounts },
      analysis: analyze(samples, end, ended === "quiet", opts.scale),
      perRequest: perRequest(trafficCounts, samples, sent, ended === "quiet"),
      ended,
      windowMs: opts.windowMs,
      windowRequired: opts.windowRequired,
      realMs,
      clockJumps: reply.jumps,
      activeObjects: pending,
      objects: reply.objects.length,
      heldTimers: reply.timers,
      outboundCalls,
      errors: reply.errors,
      warnings,
      neverRan,
      handlers: classNames.length + queueNames.length,
      deadLetterCycle: queueNames.some((q) => {
        const seen = new Set<string>();
        for (let at: string | undefined = q; at; at = consumers[at]?.deadLetterQueue) {
          if (seen.has(at)) return true;
          seen.add(at);
        }
        return false;
      }),
    };
  } finally {
    await mf.dispose();
  }
}
