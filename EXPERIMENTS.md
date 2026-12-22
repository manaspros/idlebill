# Experiments

Run on 2026-12-23. Windows 11, Node 24.24.0, Miniflare 5.20261217.1, workerd 1.20261217.1, Wrangler 4.177.0. The machine was shared with other work, which affects the speed of tight loops. Every table below was written by a script from the raw output in `experiments/raw/`.

## Summary

- Four runaway fixtures. Three failed the default $5 budget in 3 of 3 runs. The fourth, `runaway-onstart`, passed in 3 of 3 because it costs about $1 a month. It is reported as "still active", and `--must-stop` fails it.
- Seven other fixtures, 21 runs, no false FAIL.
- 16 setups over 13 public projects and docs examples, 3 runs each. None went over budget. 14 setups passed and 2 were INCONCLUSIVE. Five of the 14 never stop by design, and were reported as still active.
- One public project with a loop added by changing one constant: caught in 3 of 3 runs.
- I found no runaway loop in the public projects. That says nothing about parts my traffic did not reach.

## 1. Headline: a loop that starts 23 days later

```
node dist/cli.js fixtures/runaway-checkpoint/wrangler.jsonc
```

Three runs with nothing else of mine running, raw output in `experiments/raw/headline/`. Each covered 23.0 idle days in 20.0 s and exited 1.

| run | alarms | rows written | projected per month |
| --- | --- | --- | --- |
| 1 | 8,445 | 16,868 | $2,424.58 |
| 2 | 8,148 | 16,274 | $2,147.66 |
| 3 | 9,395 | 18,768 | $2,442.19 |

The first 22 alarms are the healthy daily ones. The dollar figures are for one object at this machine's speed. In section 2 the same fixture, run beside two others, gave $575 to $850. The report this is modelled on describes about 600 alarms per second.

## 2. Fixtures

```
node scripts/experiments.mjs 3 3
```

3 runs each, 3 at a time, 10 s of real time each. `idleHours` is virtual.

| f | i | exit | status | trend | ended | idleHours | realSec | alarms | deliveries | rowsRead | rowsWritten | usdMonth |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| amplify-queue | 1 | 0 | PASS | stopped | quiet | 0.0026 | 1.9 | 0 | 40 | 0 | 0 | 0 |
| amplify-queue | 2 | 0 | PASS | stopped | quiet | 0.0026 | 2 | 0 | 40 | 0 | 0 | 0 |
| amplify-queue | 3 | 0 | PASS | stopped | quiet | 0.0026 | 2 | 0 | 40 | 0 | 0 | 0 |
| held-awake | 1 | 0 | PASS | steady | time limit | 0.0028 | 10 | 0 | 0 | 0 | 0 | 4.1472 |
| held-awake | 2 | 0 | PASS | steady | time limit | 0.0028 | 10.1 | 0 | 0 | 0 | 0 | 4.1472 |
| held-awake | 3 | 0 | PASS | steady | time limit | 0.0028 | 10.1 | 0 | 0 | 0 | 0 | 4.1472 |
| ok-alarm-backoff | 1 | 0 | PASS | stopped | quiet | 0.0709 | 0.5 | 8 | 0 | 8 | 14 | 0 |
| ok-alarm-backoff | 2 | 0 | PASS | stopped | quiet | 0.071 | 0.8 | 8 | 0 | 8 | 14 | 0 |
| ok-alarm-backoff | 3 | 0 | PASS | stopped | quiet | 0.0709 | 0.4 | 8 | 0 | 8 | 14 | 0 |
| ok-alarm-stops | 1 | 0 | PASS | stopped | quiet | 0.0084 | 0.3 | 3 | 0 | 5 | 7 | 0 |
| ok-alarm-stops | 2 | 0 | PASS | stopped | quiet | 0.0084 | 0.3 | 3 | 0 | 5 | 7 | 0 |
| ok-alarm-stops | 3 | 0 | PASS | stopped | quiet | 0.0084 | 0.2 | 3 | 0 | 5 | 7 | 0 |
| ok-alarm-throws | 1 | 0 | PASS | stopped | quiet | 0.0353 | 0.3 | 7 | 0 | 0 | 0 | 0 |
| ok-alarm-throws | 2 | 0 | PASS | stopped | quiet | 0.0353 | 0.3 | 7 | 0 | 0 | 0 | 0 |
| ok-alarm-throws | 3 | 0 | PASS | stopped | quiet | 0.0353 | 0.3 | 7 | 0 | 0 | 0 | 0 |
| ok-hourly-cleanup | 1 | 0 | PASS | steady | window | 1080 | 7.6 | 1079 | 0 | 0 | 2158 | 0.0015 |
| ok-hourly-cleanup | 2 | 0 | PASS | steady | window | 1080 | 7.6 | 1079 | 0 | 0 | 2158 | 0.0015 |
| ok-hourly-cleanup | 3 | 0 | PASS | steady | window | 1080 | 7.3 | 1079 | 0 | 0 | 2158 | 0.0015 |
| ok-queue-dlq | 1 | 0 | PASS | stopped | quiet | 0.0307 | 0.7 | 0 | 20 | 0 | 0 | 0 |
| ok-queue-dlq | 2 | 0 | PASS | stopped | quiet | 0.0307 | 0.8 | 0 | 20 | 0 | 0 | 0 |
| ok-queue-dlq | 3 | 0 | PASS | stopped | quiet | 0.0307 | 0.7 | 0 | 20 | 0 | 0 | 0 |
| runaway-alarm-now | 1 | 1 | FAIL | steady | time limit | 0.0028 | 10 | 4001 | 0 | 4001 | 8002 | 2206.6042 |
| runaway-alarm-now | 2 | 1 | FAIL | steady | time limit | 0.0028 | 10 | 4078 | 0 | 4078 | 8156 | 2213.1232 |
| runaway-alarm-now | 3 | 1 | FAIL | steady | time limit | 0.0028 | 10 | 4107 | 0 | 4107 | 8214 | 2246.3711 |
| runaway-checkpoint | 1 | 1 | FAIL | growing | time limit | 552.0028 | 10 | 1821 | 0 | 3620 | 3620 | 625.1276 |
| runaway-checkpoint | 2 | 1 | FAIL | growing | time limit | 552.0028 | 10 | 1729 | 0 | 3436 | 3436 | 575.0975 |
| runaway-checkpoint | 3 | 1 | FAIL | growing | time limit | 552.0028 | 10 | 2352 | 0 | 4682 | 4682 | 849.5064 |
| runaway-onstart | 1 | 0 | PASS | steady | time limit | 28.2013 | 10 | 1692 | 0 | 1432278 | 3384 | 1.024 |
| runaway-onstart | 2 | 0 | PASS | steady | time limit | 27.7346 | 10 | 1664 | 0 | 1385280 | 3328 | 1.0239 |
| runaway-onstart | 3 | 0 | PASS | steady | time limit | 27.5846 | 10 | 1655 | 0 | 1370340 | 3310 | 1.0239 |
| runaway-queue | 1 | 1 | FAIL | steady | time limit | 0.0204 | 10 | 0 | 330 | 0 | 0 | 130.6107 |
| runaway-queue | 2 | 1 | FAIL | steady | time limit | 0.0204 | 10 | 0 | 330 | 0 | 0 | 131.6222 |
| runaway-queue | 3 | 1 | FAIL | steady | time limit | 0.021 | 10.1 | 0 | 340 | 0 | 0 | 131.738 |

What each one is:

- `runaway-checkpoint`, `runaway-onstart`, `runaway-queue`: the shapes of the three reports. `runaway-queue` leaves out the deduplication that ended the real loop.
- `runaway-alarm-now`: the smallest loop.
- `amplify-queue`: the queue report as written, with the loop ending after 7 trips. **A miss, if you expected the tool to catch that incident.** Five requests caused 40 deliveries and 70 KV writes, then it stopped, and the verdict is PASS.
- `ok-alarm-stops`, `ok-alarm-backoff`, `ok-alarm-throws`, `ok-queue-dlq`: look like loops, but end.
- `ok-hourly-cleanup`: never ends, costs under a cent. PASS, reported as still active.
- `held-awake`: a `setInterval` that keeps an object in memory. $4.15 a month of duration, just under the default budget. Cloudflare's docs say a pending operation prevents eviction for up to 15 minutes, so a real object with one interval may be billed for less.

`runaway-onstart` reads one more row on each wake. Its $1.02 assumes that growth continues for 30 days.

## 3. Is the virtual clock honest?

```
sh scripts/calibrate.sh && node scripts/calibration-table.mjs
```

The same fixtures with `--real-time`, where workerd schedules, retries and evicts on its own, and then on the virtual clock.

| fixture | clock | idle s covered | took s | ended | alarms | retries | deliveries | constructions | rows read | rows written | queue ops | last activity s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| runaway-onstart | real | 300.0 | 300.0 | time limit | 4 | 0 | 0 | 4 | 10 | 8 | 0 | 240.1 |
| runaway-onstart | virtual | 300.0 | 0.1 | window | 5 | 0 | 0 | 5 | 15 | 10 | 0 | 300.0 |
| ok-alarm-backoff | real | 255.5 | 255.5 | quiet | 8 | 0 | 0 | 4 | 8 | 14 | 0 | 255.3 |
| ok-alarm-backoff | virtual | 255.3 | 0.3 | quiet | 8 | 0 | 0 | 4 | 8 | 14 | 0 | 255.1 |
| ok-alarm-throws | real | 139.0 | 139.0 | quiet | 7 | 6 | 0 | 3 | 0 | 0 | 0 | 138.8 |
| ok-alarm-throws | virtual | 127.2 | 0.3 | quiet | 7 | 6 | 0 | 3 | 0 | 0 | 0 | 127.0 |
| ok-queue-dlq | real | 110.5 | 110.5 | quiet | 0 | 0 | 20 | 0 | 0 | 0 | 30 | 110.1 |
| ok-queue-dlq | virtual | 110.4 | 0.8 | quiet | 0 | 0 | 20 | 0 | 0 | 0 | 30 | 110.2 |
| runaway-queue | real | 30.1 | 30.1 | time limit | 0 | 0 | 135 | 0 | 0 | 0 | 405 | 30.1 |
| runaway-queue | virtual | 30.1 | 5.8 | window | 0 | 0 | 130 | 0 | 0 | 0 | 390 | 30.1 |

- Constructions match, so rebuilding an object after 10 idle virtual seconds behaves like workerd's own eviction here.
- `runaway-onstart` differs by one alarm because the fifth is due at exactly 300 s. In an earlier calibration it fell the other way round.
- `ok-alarm-throws` took 139 s for real and 127 s on the virtual clock. The count is the same. The virtual schedule uses the documented delays exactly. I think workerd adds jitter, but did not confirm it.
- `runaway-queue` made 135 deliveries for real and 130 on the virtual clock, 4% fewer.

This compares against local workerd, not against Cloudflare's production network. I had no account to compare a real bill with.

## 4. Public projects

```
node scripts/public.mjs "" 3
```

Outbound calls were stubbed, so these ran against fake upstreams. Installed with `npm install --ignore-scripts`.

| project | run | status | traffic | trend | ended | idle days | alarms | deliveries | rows read | rows written | usd/month | stubbed calls |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| actors-durable-objects | 1 | PASS | 5 (5x200) | stopped | quiet | 0.000 | 1 | 0 | 12 | 5 | 0.0000 | 0 |
| actors-durable-objects | 2 | PASS | 5 (5x200) | stopped | quiet | 0.000 | 1 | 0 | 12 | 5 | 0.0000 | 0 |
| actors-durable-objects | 3 | PASS | 5 (5x200) | stopped | quiet | 0.000 | 1 | 0 | 12 | 5 | 0.0000 | 0 |
| agents-starter | 1 | PASS | 3 (3x101) | stopped | quiet | 0.000 | 0 | 0 | 0 | 0 | 0.0000 | 0 |
| agents-starter | 2 | PASS | 3 (3x101) | stopped | quiet | 0.000 | 0 | 0 | 0 | 0 | 0.0000 | 0 |
| agents-starter | 3 | PASS | 3 (3x101) | stopped | quiet | 0.000 | 0 | 0 | 0 | 0 | 0.0000 | 0 |
| builds-notifications-queued | 1 | PASS | 5 (5x200 (queue)) | stopped | quiet | 0.000 | 0 | 5 | 0 | 0 | 0.0000 | 0 |
| builds-notifications-queued | 2 | PASS | 5 (5x200 (queue)) | stopped | quiet | 0.000 | 0 | 5 | 0 | 0 | 0.0000 | 0 |
| builds-notifications-queued | 3 | PASS | 5 (5x200 (queue)) | stopped | quiet | 0.000 | 0 | 5 | 0 | 0 | 0.0000 | 0 |
| builds-notifications-template | 1 | INCONCLUSIVE | 5 (5x200) | stopped | quiet | 0.000 | 0 | 0 | 0 | 0 | 0.0000 | 0 |
| builds-notifications-template | 2 | INCONCLUSIVE | 5 (5x200) | stopped | quiet | 0.000 | 0 | 0 | 0 | 0 | 0.0000 | 0 |
| builds-notifications-template | 3 | INCONCLUSIVE | 5 (5x200) | stopped | quiet | 0.000 | 0 | 0 | 0 | 0 | 0.0000 | 0 |
| cap-worker | 1 | PASS | 5 (5x200) | steady | time limit | 1.820 | 2621 | 0 | 5285 | 5247 | 0.0930 | 0 |
| cap-worker | 2 | PASS | 5 (5x200) | steady | time limit | 1.804 | 2598 | 0 | 5239 | 5201 | 0.0930 | 0 |
| cap-worker | 3 | PASS | 5 (5x200) | steady | time limit | 1.814 | 2612 | 0 | 5267 | 5229 | 0.0930 | 0 |
| chat-state-example | 1 | PASS | 10 (10x200) | stopped | quiet | 0.001 | 10 | 0 | 121 | 19 | 0.0000 | 0 |
| chat-state-example | 2 | PASS | 10 (10x200) | stopped | quiet | 0.001 | 10 | 0 | 121 | 19 | 0.0000 | 0 |
| chat-state-example | 3 | PASS | 10 (10x200) | stopped | quiet | 0.001 | 10 | 0 | 121 | 19 | 0.0000 | 0 |
| do-taskmanager | 1 | PASS | 1 (1x200) | steady | time limit | 0.107 | 1543 | 0 | 3087 | 6171 | 1.7932 | 0 |
| do-taskmanager | 2 | PASS | 1 (1x200) | steady | time limit | 0.109 | 1562 | 0 | 3125 | 6247 | 1.7932 | 0 |
| do-taskmanager | 3 | PASS | 1 (1x200) | steady | time limit | 0.107 | 1532 | 0 | 3065 | 6127 | 1.7932 | 0 |
| docs-alarms-api-upstream-down | 1 | PASS | 5 (5x200) | stopped | quiet | 0.000 | 1 | 0 | 5 | 0 | 0.0000 | 1 |
| docs-alarms-api-upstream-down | 2 | PASS | 5 (5x200) | stopped | quiet | 0.000 | 1 | 0 | 5 | 0 | 0.0000 | 1 |
| docs-alarms-api-upstream-down | 3 | PASS | 5 (5x200) | stopped | quiet | 0.000 | 1 | 0 | 5 | 0 | 0.0000 | 1 |
| docs-alarms-api | 1 | PASS | 5 (5x200) | stopped | quiet | 0.000 | 1 | 0 | 5 | 0 | 0.0000 | 1 |
| docs-alarms-api | 2 | PASS | 5 (5x200) | stopped | quiet | 0.000 | 1 | 0 | 5 | 0 | 0.0000 | 1 |
| docs-alarms-api | 3 | PASS | 5 (5x200) | stopped | quiet | 0.000 | 1 | 0 | 5 | 0 | 0.0000 | 1 |
| docs-scheduler | 1 | PASS | 5 (5x200) | steady | time limit | 15.368 | 2215 | 0 | 2217 | 4429 | 0.0093 | 0 |
| docs-scheduler | 2 | PASS | 5 (5x200) | steady | time limit | 15.320 | 2208 | 0 | 2210 | 4415 | 0.0093 | 0 |
| docs-scheduler | 3 | PASS | 5 (5x200) | steady | time limit | 15.257 | 2199 | 0 | 2201 | 4397 | 0.0093 | 0 |
| docs-ttl | 1 | PASS | 5 (5x200) | stopped | quiet | 0.000 | 1 | 0 | 0 | 0 | 0.0000 | 0 |
| docs-ttl | 2 | PASS | 5 (5x200) | stopped | quiet | 0.000 | 1 | 0 | 0 | 0 | 0.0000 | 0 |
| docs-ttl | 3 | PASS | 5 (5x200) | stopped | quiet | 0.000 | 1 | 0 | 0 | 0 | 0.0000 | 0 |
| durable-chat-template | 1 | PASS | 3 (3x101) | stopped | quiet | 0.000 | 0 | 0 | 0 | 0 | 0.0000 | 0 |
| durable-chat-template | 2 | PASS | 3 (3x101) | stopped | quiet | 0.000 | 0 | 0 | 0 | 0 | 0.0000 | 0 |
| durable-chat-template | 3 | PASS | 3 (3x101) | stopped | quiet | 0.000 | 0 | 0 | 0 | 0 | 0.0000 | 0 |
| mutated-cap-worker | 1 | FAIL | 5 (5x200) | steady | time limit | 0.000 | 3884 | 0 | 23304 | 3884 | 1228.2390 | 0 |
| mutated-cap-worker | 2 | FAIL | 5 (5x200) | steady | time limit | 0.000 | 3912 | 0 | 23472 | 3912 | 1233.3855 | 0 |
| mutated-cap-worker | 3 | FAIL | 5 (5x200) | steady | time limit | 0.000 | 3879 | 0 | 23274 | 3879 | 1225.3560 | 0 |
| pagedb-hn-tail | 1 | PASS | 1 (1x200 (cron)) | steady | time limit | 0.051 | 439 | 0 | 1321 | 1327 | 0.8621 | 0 |
| pagedb-hn-tail | 2 | PASS | 1 (1x200 (cron)) | steady | time limit | 0.051 | 438 | 0 | 1318 | 1324 | 0.8621 | 0 |
| pagedb-hn-tail | 3 | PASS | 1 (1x200 (cron)) | steady | time limit | 0.051 | 444 | 0 | 1336 | 1342 | 0.8620 | 0 |
| queues-web-crawler | 1 | PASS | 5 (5x200) | stopped | quiet | 0.003 | 0 | 20 | 0 | 0 | 0.0000 | 0 |
| queues-web-crawler | 2 | PASS | 5 (5x200) | stopped | quiet | 0.003 | 0 | 20 | 0 | 0 | 0.0000 | 0 |
| queues-web-crawler | 3 | PASS | 5 (5x200) | stopped | quiet | 0.003 | 0 | 20 | 0 | 0 | 0.0000 | 0 |
| soroban-rpc-down | 1 | INCONCLUSIVE | 5 (5x500 (cron)) | stopped | quiet | 0.000 | 0 | 0 | 0 | 0 | 0.0000 | 5 |
| soroban-rpc-down | 2 | INCONCLUSIVE | 5 (5x500 (cron)) | stopped | quiet | 0.000 | 0 | 0 | 0 | 0 | 0.0000 | 5 |
| soroban-rpc-down | 3 | INCONCLUSIVE | 5 (5x500 (cron)) | stopped | quiet | 0.000 | 0 | 0 | 0 | 0 | 0.0000 | 5 |
| soroban-rpc-stubbed | 1 | PASS | 5 (5x200 (cron)) | steady | time limit | 0.062 | 1074 | 0 | 0 | 2148 | 1.1193 | 1077 |
| soroban-rpc-stubbed | 2 | PASS | 5 (5x200 (cron)) | steady | time limit | 0.063 | 1089 | 0 | 0 | 2178 | 1.1192 | 1092 |
| soroban-rpc-stubbed | 3 | PASS | 5 (5x200 (cron)) | steady | time limit | 0.062 | 1073 | 0 | 0 | 2146 | 1.1193 | 1076 |

| directory | source | commit |
| --- | --- | --- |
| templates | github.com/cloudflare/templates | 9674298a |
| agents-starter | github.com/cloudflare/agents-starter | 389de4b3 |
| queues-web-crawler | github.com/cloudflare/queues-web-crawler | 7d9bd009 |
| actors | github.com/cloudflare/actors | 6bbf82b2 |
| cap-worker | github.com/xyTom/cap-worker | 39eb690b |
| soroban-events-queue | github.com/kalepail/soroban-events-queue | 35728f78 |
| pagedb | github.com/nyacg/pagedb | 7922eea6 |
| chat-state | github.com/dcartertwo/chat-state-cloudflare-do | 79f0c4ce |
| do-taskmanager | github.com/evanderkoogh/do-taskmanager | 14c296de |
| docs-* | developers.cloudflare.com, pages in RESEARCH.md and the [alarms](https://developers.cloudflare.com/durable-objects/examples/alarms-api/) and [TTL](https://developers.cloudflare.com/durable-objects/examples/durable-object-ttl/) examples | read 2026-12-23 |

Changes I had to make:

- `queues-web-crawler`: filled in the placeholder names, replaced the removed `node_compat` with `nodejs_compat`, newer compatibility date.
- `docs-ttl`: the docs elide a line with `...`; I returned a response there. `docs-scheduler`: the docs show only the class; I added a Worker that schedules one one-off and one 10 minute event.
- `mutated-cap-worker`: `CLEANUP_INTERVAL_MS` changed from 60 seconds to 0. Nothing else. This is my bug, not the project's.

How far to trust each result:

- `cap-worker`, `do-taskmanager`, `docs-scheduler`, `pagedb-hn-tail` and `soroban-rpc-stubbed` are deliberate pollers or cleanup timers. All were correctly reported as never stopping, at $0.01 to $1.79 a month per object.
- `pagedb-hn-tail` had no database behind it, so every tick took the error path and still re-armed. Its real cost is higher.
- `soroban-rpc-down` is INCONCLUSIVE, as it should be: every cron call failed. With a stubbed RPC server it shows the 5 second poll.
- `builds-notifications-template` is INCONCLUSIVE with plain requests, because nothing reached its queue consumer. With `QUEUE` messages it passed.
- `queues-web-crawler` could not crawl, because Browser Run was removed. Only its retry path ran: 5 messages, 20 deliveries, then dropped.
- `agents-starter` had no AI binding. A chat was opened and closed, no model call was made, and no schedule was created. A weak test.
- `durable-chat-template` has no alarm or queue. It is a control.

## 5. Not run

- `cloudflare/containers-demos`: uses alarms, needs Docker, which was off.
- Many objects at once. Every project ran with a handful of objects at most.
- `megaconfidence/web2kindle`: its alarm loop only starts after a browser render.
- `losfair/dlock`: its custom build runs `npm install`, and I did not want to run that.
- `Nathan13888/VisitorBadgeReloaded`: its custom build needs Bun.
- `remorses/gitchamber`: installed, but its alarms depend on fetching real repositories.
- `templates/ai-brand-visibility-template`: uses a queue, but the work is a Workers AI call.

## 6. An unexplained test failure

One full `npm test` run failed `passes cheap hourly work` (it took 31.7 s, normally 6 to 10 s) and `bills an object held in memory by a timer`. The test helper threw away the error text, so I do not know the cause. It now keeps it. The machine was at 100% CPU soon after.

I could not reproduce it: a targeted run of the pair passed, the fixture tests passed with six busy processes alongside, three partial copies passed side by side, and the next full run passed 19 of 19. The tests use a 4 second time limit, so a stalled machine is a possible cause, not a proven one. Expect a CI runner under heavy load to need a larger `--max-real`.

## 7. Bugs these runs found in idlebill

Fixed before the final numbers above:

- Queue batch timeouts were counted from the wrong moment, so retries looked like an endless loop (`ok-queue-dlq`).
- The queue clock could move before the broker had set its retry timers, which delayed messages.
- Static assets in front of a Worker swallowed the control requests (`cap-worker`).
- Waking an object used RPC, which old compatibility dates do not have (`do-taskmanager`).
- A queue consumer that never ran was reported as PASS (`builds-notifications-template`). This is why INCONCLUSIVE now covers it.
