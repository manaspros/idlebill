# Experiments

Run on 2026-12-23. Windows 11, Node 24.24.0, Miniflare 5.20261217.1, workerd 1.20261217.1, Wrangler 4.177.0. The machine was shared with other work, which affects the speed of tight loops. Every table below was written by a script from the raw output in `experiments/raw/`.

## Summary

- Four runaway fixtures. Three failed the default $5 budget in 3 of 3 runs. The fourth, `runaway-onstart`, passed in 3 of 3 because it costs about $1 a month. It is reported as "still active", and `--must-stop` fails it.
- Seven other fixtures, 21 runs, no false FAIL.
- 16 setups over 13 public projects and docs examples, 3 runs each with 1 to 10 requests. None went over budget. 14 setups passed and 2 were INCONCLUSIVE. Five of the 14 never stop by design, and were reported as still active.
- With 50 rounds of requests instead, one of the 16 failed: `do-taskmanager`, correctly. See section 5.
- Work per request: `amplify-queue` costs $79.90 per million requests. The nine public setups that did work and stopped cost $1.20 to $25.11.
- One public project with a loop added by changing one constant: caught in 3 of 3 runs.
- Apart from that demo route, I found no runaway in the public projects. That says nothing about parts my traffic did not reach.

## 1. Headline: a loop that starts 23 days later

```
node dist/cli.js fixtures/runaway-checkpoint/wrangler.jsonc
```

Three runs of the first version, raw output in `experiments/raw/headline/`. Each covered 23.0 idle days in 20.0 s and exited 1.

| run | alarms | rows written | projected per month |
| --- | --- | --- | --- |
| 1 | 8,445 | 16,868 | $2,424.58 |
| 2 | 8,148 | 16,274 | $2,147.66 |
| 3 | 9,395 | 18,768 | $2,442.19 |

The first 22 alarms are the healthy daily ones. The dollar figures are for one object at this machine's speed. The first fixture matrix gave $575 to $850 and the one in section 2 gives $1,977 to $1,983. The recorded run in `demo/headline.txt` is a later one on the current version. The report this is modelled on describes about 600 alarms per second.

The same command also ran in two other places:

- A fresh clone in another folder on Windows, after `npm ci` and a build: exit 1, $2,620.32, and all 25 tests passed.
- Ubuntu 24.04 (WSL 2) with Node 24.24.0, following the README workflow: exit 1, 733 alarms, **$143.61**, and all 25 tests passed. npm read its packages from a cache, because that system had no network.

So the verdict and the 23 days hold, and the monthly figure moves by a factor of 18 on one computer.

## 2. Fixtures

```
node scripts/experiments.mjs 3 3
```

3 runs each, 3 at a time, 10 s of real time each. `idleHours` is virtual.

| f | i | exit | status | trend | ended | idleHours | realSec | alarms | deliveries | rowsRead | rowsWritten | usdMonth | usdPerMillionReq |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| amplify-queue | 1 | 0 | PASS | stopped | quiet | 0.0027 | 2.3 | 0 | 40 | 0 | 0 | 0 | 79.9 |
| amplify-queue | 2 | 0 | PASS | stopped | quiet | 0.0027 | 2.2 | 0 | 40 | 0 | 0 | 0 | 79.9 |
| amplify-queue | 3 | 0 | PASS | stopped | quiet | 0.0026 | 2.2 | 0 | 40 | 0 | 0 | 0 | 79.9 |
| held-awake | 1 | 0 | PASS | steady | time limit | 0.0028 | 10 | 0 | 0 | 0 | 0 | 4.1472 | 3.68 |
| held-awake | 2 | 0 | PASS | steady | time limit | 0.0028 | 10 | 0 | 0 | 0 | 0 | 4.1472 | 3.68 |
| held-awake | 3 | 0 | PASS | steady | time limit | 0.0028 | 10 | 0 | 0 | 0 | 0 | 4.1472 | 3.68 |
| ok-alarm-backoff | 1 | 0 | PASS | stopped | quiet | 0.0709 | 0.3 | 8 | 0 | 8 | 14 | 0 | 5.51 |
| ok-alarm-backoff | 2 | 0 | PASS | stopped | quiet | 0.0709 | 0.3 | 8 | 0 | 8 | 14 | 0 | 5.51 |
| ok-alarm-backoff | 3 | 0 | PASS | stopped | quiet | 0.0709 | 0.3 | 8 | 0 | 8 | 14 | 0 | 5.51 |
| ok-alarm-stops | 1 | 0 | PASS | stopped | quiet | 0.0084 | 0.2 | 3 | 0 | 5 | 7 | 0 | 3.14 |
| ok-alarm-stops | 2 | 0 | PASS | stopped | quiet | 0.0084 | 0.3 | 3 | 0 | 5 | 7 | 0 | 3.14 |
| ok-alarm-stops | 3 | 0 | PASS | stopped | quiet | 0.0084 | 0.3 | 3 | 0 | 5 | 7 | 0 | 3.14 |
| ok-alarm-throws | 1 | 0 | PASS | stopped | quiet | 0.0353 | 0.3 | 7 | 0 | 0 | 0 | 0 | 1.66 |
| ok-alarm-throws | 2 | 0 | PASS | stopped | quiet | 0.0353 | 0.3 | 7 | 0 | 0 | 0 | 0 | 1.66 |
| ok-alarm-throws | 3 | 0 | PASS | stopped | quiet | 0.0353 | 0.3 | 7 | 0 | 0 | 0 | 0 | 1.66 |
| ok-hourly-cleanup | 1 | 0 | PASS | steady | window | 1080 | 6.8 | 1079 | 0 | 0 | 2158 | 0.0015 | 0.65 |
| ok-hourly-cleanup | 2 | 0 | PASS | steady | window | 1080 | 6.9 | 1079 | 0 | 0 | 2158 | 0.0015 | 0.65 |
| ok-hourly-cleanup | 3 | 0 | PASS | steady | window | 1080 | 6.8 | 1079 | 0 | 0 | 2158 | 0.0015 | 0.65 |
| ok-queue-dlq | 1 | 0 | PASS | stopped | quiet | 0.0307 | 0.7 | 0 | 20 | 0 | 0 | 0 | 3.1 |
| ok-queue-dlq | 2 | 0 | PASS | stopped | quiet | 0.0307 | 0.8 | 0 | 20 | 0 | 0 | 0 | 3.1 |
| ok-queue-dlq | 3 | 0 | PASS | stopped | quiet | 0.0307 | 0.8 | 0 | 20 | 0 | 0 | 0 | 3.1 |
| runaway-alarm-now | 1 | 1 | FAIL | steady | time limit | 0.0028 | 10 | 3341 | 0 | 3341 | 6682 | 2122.2209 | 1447.21 |
| runaway-alarm-now | 2 | 1 | FAIL | steady | time limit | 0.0028 | 10 | 3370 | 0 | 3370 | 6740 | 2109.8378 | 1460.53 |
| runaway-alarm-now | 3 | 1 | FAIL | steady | time limit | 0.0028 | 10 | 3354 | 0 | 3354 | 6708 | 2098.3032 | 1452.81 |
| runaway-checkpoint | 1 | 1 | FAIL | growing | time limit | 552.0028 | 10 | 3199 | 0 | 6376 | 6376 | 1983.1571 | 2.85 |
| runaway-checkpoint | 2 | 1 | FAIL | growing | time limit | 552.0028 | 10 | 3203 | 0 | 6384 | 6384 | 1977.4757 | 2.85 |
| runaway-checkpoint | 3 | 1 | FAIL | growing | time limit | 552.0028 | 10 | 3206 | 0 | 6390 | 6390 | 1979.9127 | 2.85 |
| runaway-onstart | 1 | 0 | PASS | steady | time limit | 19.4013 | 10 | 1164 | 0 | 678030 | 2328 | 1.0226 | 5.37 |
| runaway-onstart | 2 | 0 | PASS | steady | time limit | 19.7846 | 10 | 1187 | 0 | 705078 | 2374 | 1.0227 | 5.38 |
| runaway-onstart | 3 | 0 | PASS | steady | time limit | 20.2179 | 10 | 1213 | 0 | 736291 | 2426 | 1.0228 | 5.37 |
| runaway-queue | 1 | 1 | FAIL | steady | time limit | 0.0091 | 10.1 | 0 | 135 | 0 | 0 | 114.6316 | 298.54 |
| runaway-queue | 2 | 1 | FAIL | steady | time limit | 0.0088 | 10 | 0 | 130 | 0 | 0 | 115.1782 | 287.34 |
| runaway-queue | 3 | 1 | FAIL | steady | time limit | 0.0079 | 10 | 0 | 115 | 0 | 0 | 121.2817 | 258.3 |

What each one is:

- `runaway-checkpoint`, `runaway-onstart`, `runaway-queue`: the shapes of the three reports. `runaway-queue` leaves out the deduplication that ended the real loop.
- `runaway-alarm-now`: the smallest loop.
- `amplify-queue`: the queue report as written, with the loop ending after 7 trips. Five requests caused 40 deliveries and 70 KV writes, then it stopped. The idle verdict is PASS. `--max-per-million 40` fails it, in 3 of 3 runs (`experiments/raw/amplify/`).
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

These runs were made before `--max-per-million` was added. The clock has not changed since.

This compares against local workerd, not against Cloudflare's production network. I had no account to compare a real bill with.

## 4. Public projects

```
node scripts/public.mjs "" 3
```

Outbound calls were stubbed, so these ran against fake upstreams. Installed with `npm install --ignore-scripts`.

| project | run | status | traffic | trend | ended | idle days | alarms | deliveries | rows read | rows written | usd/month | stubbed calls | deliveries/request | usd/million requests |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| actors-durable-objects | 1 | PASS | 5 (5x200) | stopped | quiet | 0.000 | 1 | 0 | 12 | 5 | 0.0000 | 0 | 0 | 5.34 |
| actors-durable-objects | 2 | PASS | 5 (5x200) | stopped | quiet | 0.000 | 1 | 0 | 12 | 5 | 0.0000 | 0 | 0 | 5.34 |
| actors-durable-objects | 3 | PASS | 5 (5x200) | stopped | quiet | 0.000 | 2 | 0 | 21 | 6 | 0.0000 | 0 | 0 | 5.59 |
| agents-starter | 1 | PASS | 3 (3x101) | stopped | quiet | 0.000 | 0 | 0 | 0 | 0 | 0.0000 | 0 | 0 | 25.08 |
| agents-starter | 2 | PASS | 3 (3x101) | stopped | quiet | 0.000 | 0 | 0 | 0 | 0 | 0.0000 | 0 | 0 | 25.10 |
| agents-starter | 3 | PASS | 3 (3x101) | stopped | quiet | 0.000 | 0 | 0 | 0 | 0 | 0.0000 | 0 | 0 | 25.11 |
| builds-notifications-queued | 1 | PASS | 5 (5x200 (queue)) | stopped | quiet | 0.000 | 0 | 5 | 0 | 0 | 0.0000 | 0 | 1 | 1.20 |
| builds-notifications-queued | 2 | PASS | 5 (5x200 (queue)) | stopped | quiet | 0.000 | 0 | 5 | 0 | 0 | 0.0000 | 0 | 1 | 1.20 |
| builds-notifications-queued | 3 | PASS | 5 (5x200 (queue)) | stopped | quiet | 0.000 | 0 | 5 | 0 | 0 | 0.0000 | 0 | 1 | 1.20 |
| builds-notifications-template | 1 | INCONCLUSIVE | 5 (5x200) | stopped | quiet | 0.000 | 0 | 0 | 0 | 0 | 0.0000 | 0 | 0 | 0.00 |
| builds-notifications-template | 2 | INCONCLUSIVE | 5 (5x200) | stopped | quiet | 0.000 | 0 | 0 | 0 | 0 | 0.0000 | 0 | 0 | 0.00 |
| builds-notifications-template | 3 | INCONCLUSIVE | 5 (5x200) | stopped | quiet | 0.000 | 0 | 0 | 0 | 0 | 0.0000 | 0 | 0 | 0.00 |
| cap-worker | 1 | PASS | 5 (5x200) | steady | time limit | 1.129 | 1626 | 0 | 3295 | 3257 | 0.0930 | 0 | 0 | 6.17 (mixed) |
| cap-worker | 2 | PASS | 5 (5x200) | steady | time limit | 1.140 | 1642 | 0 | 3327 | 3289 | 0.0930 | 0 | 0 | 6.17 (mixed) |
| cap-worker | 3 | PASS | 5 (5x200) | steady | time limit | 1.144 | 1647 | 0 | 3337 | 3299 | 0.0930 | 0 | 0 | 6.17 (mixed) |
| chat-state-example | 1 | PASS | 10 (10x200) | stopped | quiet | 0.001 | 8 | 0 | 102 | 17 | 0.0000 | 0 | 0 | 6.69 |
| chat-state-example | 2 | PASS | 10 (10x200) | stopped | quiet | 0.001 | 10 | 0 | 121 | 19 | 0.0000 | 0 | 0 | 6.92 |
| chat-state-example | 3 | PASS | 10 (10x200) | stopped | quiet | 0.001 | 10 | 0 | 121 | 19 | 0.0000 | 0 | 0 | 6.92 |
| do-taskmanager | 1 | PASS | 1 (1x200) | steady | time limit | 0.090 | 1295 | 0 | 2591 | 5179 | 1.7929 | 0 | 0 | 417.53 (mixed) |
| do-taskmanager | 2 | PASS | 1 (1x200) | steady | time limit | 0.092 | 1325 | 0 | 2651 | 5299 | 1.7929 | 0 | 0 | 417.51 (mixed) |
| do-taskmanager | 3 | PASS | 1 (1x200) | steady | time limit | 0.092 | 1320 | 0 | 2641 | 5279 | 1.7929 | 0 | 0 | 417.52 (mixed) |
| docs-alarms-api-upstream-down | 1 | PASS | 5 (5x200) | stopped | quiet | 0.000 | 1 | 0 | 5 | 0 | 0.0000 | 1 | 0 | 1.70 |
| docs-alarms-api-upstream-down | 2 | PASS | 5 (5x200) | stopped | quiet | 0.000 | 1 | 0 | 5 | 0 | 0.0000 | 1 | 0 | 1.70 |
| docs-alarms-api-upstream-down | 3 | PASS | 5 (5x200) | stopped | quiet | 0.000 | 1 | 0 | 5 | 0 | 0.0000 | 1 | 0 | 1.69 |
| docs-alarms-api | 1 | PASS | 5 (5x200) | stopped | quiet | 0.000 | 1 | 0 | 5 | 0 | 0.0000 | 1 | 0 | 1.71 |
| docs-alarms-api | 2 | PASS | 5 (5x200) | stopped | quiet | 0.000 | 1 | 0 | 5 | 0 | 0.0000 | 1 | 0 | 1.70 |
| docs-alarms-api | 3 | PASS | 5 (5x200) | stopped | quiet | 0.000 | 1 | 0 | 5 | 0 | 0.0000 | 1 | 0 | 1.70 |
| docs-scheduler | 1 | PASS | 5 (5x200) | steady | time limit | 9.382 | 1353 | 0 | 1355 | 2705 | 0.0093 | 0 | 0 | 3.89 (mixed) |
| docs-scheduler | 2 | PASS | 5 (5x200) | steady | time limit | 9.570 | 1380 | 0 | 1382 | 2759 | 0.0093 | 0 | 0 | 3.89 (mixed) |
| docs-scheduler | 3 | PASS | 5 (5x200) | steady | time limit | 9.549 | 1377 | 0 | 1379 | 2753 | 0.0093 | 0 | 0 | 3.89 (mixed) |
| docs-ttl | 1 | PASS | 5 (5x200) | stopped | quiet | 0.000 | 1 | 0 | 0 | 0 | 0.0000 | 0 | 0 | 1.49 |
| docs-ttl | 2 | PASS | 5 (5x200) | stopped | quiet | 0.000 | 1 | 0 | 0 | 0 | 0.0000 | 0 | 0 | 1.49 |
| docs-ttl | 3 | PASS | 5 (5x200) | stopped | quiet | 0.000 | 1 | 0 | 0 | 0 | 0.0000 | 0 | 0 | 1.49 |
| durable-chat-template | 1 | PASS | 3 (3x101) | stopped | quiet | 0.000 | 0 | 0 | 0 | 0 | 0.0000 | 0 | 0 | 3.14 |
| durable-chat-template | 2 | PASS | 3 (3x101) | stopped | quiet | 0.000 | 0 | 0 | 0 | 0 | 0.0000 | 0 | 0 | 3.13 |
| durable-chat-template | 3 | PASS | 3 (3x101) | stopped | quiet | 0.000 | 0 | 0 | 0 | 0 | 0.0000 | 0 | 0 | 3.14 |
| mutated-cap-worker | 1 | FAIL | 5 (5x200) | steady | time limit | 0.000 | 3362 | 0 | 20172 | 3362 | 1069.4535 | 0 | 0 | 783.48 (mixed) |
| mutated-cap-worker | 2 | FAIL | 5 (5x200) | steady | time limit | 0.000 | 3410 | 0 | 20460 | 3410 | 1074.0707 | 0 | 0 | 794.33 (mixed) |
| mutated-cap-worker | 3 | FAIL | 5 (5x200) | steady | time limit | 0.000 | 3385 | 0 | 20310 | 3385 | 1073.3372 | 0 | 0 | 788.78 (mixed) |
| pagedb-hn-tail | 1 | PASS | 1 (1x200 (cron)) | steady | time limit | 0.042 | 365 | 0 | 1099 | 1105 | 0.8626 | 0 | 0 | 212.05 (mixed) |
| pagedb-hn-tail | 2 | PASS | 1 (1x200 (cron)) | steady | time limit | 0.042 | 365 | 0 | 1099 | 1105 | 0.8627 | 0 | 0 | 212.16 (mixed) |
| pagedb-hn-tail | 3 | PASS | 1 (1x200 (cron)) | steady | time limit | 0.042 | 366 | 0 | 1102 | 1108 | 0.8626 | 0 | 0 | 212.05 (mixed) |
| queues-web-crawler | 1 | PASS | 5 (5x200) | stopped | quiet | 0.003 | 0 | 20 | 0 | 0 | 0.0000 | 0 | 4 | 2.70 |
| queues-web-crawler | 2 | PASS | 5 (5x200) | stopped | quiet | 0.003 | 0 | 20 | 0 | 0 | 0.0000 | 0 | 4 | 2.70 |
| queues-web-crawler | 3 | PASS | 5 (5x200) | stopped | quiet | 0.003 | 0 | 20 | 0 | 0 | 0.0000 | 0 | 4 | 2.70 |
| soroban-rpc-down | 1 | INCONCLUSIVE | 5 (5x500 (cron)) | stopped | quiet | 0.000 | 0 | 0 | 0 | 0 | 0.0000 | 5 | 0 | 0.50 |
| soroban-rpc-down | 2 | INCONCLUSIVE | 5 (5x500 (cron)) | stopped | quiet | 0.000 | 0 | 0 | 0 | 0 | 0.0000 | 5 | 0 | 0.50 |
| soroban-rpc-down | 3 | INCONCLUSIVE | 5 (5x500 (cron)) | stopped | quiet | 0.000 | 0 | 0 | 0 | 0 | 0.0000 | 5 | 0 | 0.51 |
| soroban-rpc-stubbed | 1 | PASS | 5 (5x200 (cron)) | steady | time limit | 0.045 | 778 | 0 | 0 | 1556 | 1.1209 | 781 | 0 | 52.86 (mixed) |
| soroban-rpc-stubbed | 2 | PASS | 5 (5x200 (cron)) | steady | time limit | 0.046 | 789 | 0 | 0 | 1578 | 1.1206 | 792 | 0 | 52.85 (mixed) |
| soroban-rpc-stubbed | 3 | PASS | 5 (5x200 (cron)) | steady | time limit | 0.044 | 762 | 0 | 0 | 1524 | 1.1208 | 765 | 0 | 52.86 (mixed) |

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

## 5. Work per request

`usd/million requests` is the traffic plus everything it set off, divided by requests sent. "mixed" means the Worker never stopped, so 10 minutes of background work is included.

The same projects with 50 rounds of requests, one run each:

```
COUNT=50 node scripts/public.mjs "" 1
```

| project | run | status | traffic | trend | ended | idle days | alarms | deliveries | rows read | rows written | usd/month | stubbed calls | deliveries/request | usd/million requests |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| actors-durable-objects | 1 | PASS | 50 (50x200) | stopped | quiet | 0.000 | 2 | 0 | 153 | 51 | 0.0000 | 0 | 0 | 4.62 |
| agents-starter | 1 | PASS | 3 (3x101) | stopped | quiet | 0.000 | 0 | 0 | 0 | 0 | 0.0000 | 0 | 0 | 25.05 |
| builds-notifications-queued | 1 | PASS | 50 (50x200 (queue)) | stopped | quiet | 0.000 | 0 | 0 | 0 | 0 | 0.0000 | 0 | 1 | 1.20 |
| builds-notifications-template | 1 | INCONCLUSIVE | 50 (50x200) | stopped | quiet | 0.000 | 0 | 0 | 0 | 0 | 0.0000 | 0 | 0 | 0.00 |
| cap-worker | 1 | PASS | 50 (50x200) | steady | time limit | 1.164 | 1676 | 0 | 3890 | 3402 | 0.0930 | 0 | 0 | 1.93 (mixed) |
| chat-state-example | 1 | PASS | 100 (100x200) | stopped | quiet | 0.001 | 100 | 0 | 5701 | 199 | 0.0000 | 0 | 0 | 6.74 |
| do-taskmanager | 1 | FAIL | 50 (50x200) | steady | time limit | 0.005 | 789 | 0 | 4103 | 10522 | 70.7798 | 0 | 0 | 224.38 (mixed) |
| docs-alarms-api-upstream-down | 1 | PASS | 50 (50x200) | stopped | quiet | 0.000 | 1 | 0 | 50 | 0 | 0.0000 | 1 | 0 | 1.48 |
| docs-alarms-api | 1 | PASS | 50 (50x200) | stopped | quiet | 0.000 | 1 | 0 | 50 | 0 | 0.0000 | 1 | 0 | 1.48 |
| docs-scheduler | 1 | PASS | 50 (50x200) | steady | time limit | 11.271 | 1625 | 0 | 1627 | 3249 | 0.0093 | 0 | 0 | 2.73 (mixed) |
| docs-ttl | 1 | PASS | 50 (50x200) | stopped | quiet | 0.000 | 1 | 0 | 0 | 0 | 0.0000 | 0 | 0 | 1.45 |
| durable-chat-template | 1 | PASS | 3 (3x101) | stopped | quiet | 0.000 | 0 | 0 | 0 | 0 | 0.0000 | 0 | 0 | 3.14 |
| mutated-cap-worker | 1 | FAIL | 50 (50x200) | steady | time limit | 0.000 | 3404 | 0 | 173604 | 3404 | 1053.2293 | 0 | 0 | 87.16 (mixed) |
| pagedb-hn-tail | 1 | PASS | 50 (50x200 (cron)) | steady | time limit | 0.044 | 381 | 0 | 1143 | 1143 | 0.8632 | 0 | 0 | 4.71 (mixed) |
| queues-web-crawler | 1 | PASS | 50 (50x200) | stopped | quiet | 0.000 | 0 | 120 | 0 | 0 | 0.0000 | 0 | 4 | 2.70 |
| soroban-rpc-down | 1 | INCONCLUSIVE | 50 (50x500 (cron)) | stopped | quiet | 0.000 | 0 | 0 | 0 | 0 | 0.0000 | 50 | 0 | 0.46 |
| soroban-rpc-stubbed | 1 | PASS | 50 (50x200 (cron)) | steady | time limit | 0.049 | 845 | 0 | 0 | 1690 | 1.1205 | 848 | 0 | 5.69 (mixed) |

- **The gap.** Setups that did work and stopped: $1.20 to $25.11 with the default traffic, $1.20 to $25.05 with 50 rounds. `amplify-queue`: $79.90. A KV write costs $5 per million, so 14 writes make up most of that.
- `agents-starter` is the highest because opening a chat creates tables: 73 rows written over 3 connections. It uses a traffic file, so `COUNT` does not change it.
- **Why "mixed" figures cannot fail the gate.** `pagedb-hn-tail` is a 10 second poller. One cron request gives $212 per million, 50 give $4.71. The difference is the poller, not the requests.
- **`do-taskmanager` is a real finding.** Its demo `/schedule` route adds a new 6 second recurring task on every call, and nothing removes them. One request costs $1.79 a month, 50 cost $70.78, all on one object. My first pass sent only one request and called it a deliberate poller. More traffic shows more.

## 6. Not run

- `cloudflare/containers-demos`: uses alarms, needs Docker, which was off.
- Many objects at once. Every project ran with a handful of objects at most.
- `megaconfidence/web2kindle`: its alarm loop only starts after a browser render.
- `losfair/dlock`: its custom build runs `npm install`, and I did not want to run that.
- `Nathan13888/VisitorBadgeReloaded`: its custom build needs Bun.
- `remorses/gitchamber`: installed, but its alarms depend on fetching real repositories.
- `templates/ai-brand-visibility-template`: uses a queue, but the work is a Workers AI call.

## 7. The test failure, explained

One full test run of the first version failed 2 of 19 tests. There were two separate problems.

**What failed that run: my own time limit.** I had started it with `timeout 100 npm test` on a slow machine, and the limit killed it part way.

- The suite ended after 97.5 s, plus the build before it.
- Wrangler logs every run. In that window there is no log for `held-awake`, which "failed", nor for the last test, which was missing from the output. They were killed before Wrangler had finished.
- The output had the line `✖ test\fixtures.test.mjs`. None of the 6 real assertion failures below print it. Cutting a run short with `timeout 27` does.

**What I found while looking: the tests did depend on speed.** They stopped after 4 seconds of real time, however far the clock had got. 8 full runs passed, 4 of them with 8 busy processes. With 12 busy processes and 10 writing to disk, 6 of 6 runs failed, 1 to 3 tests each. For example, 36 to 58 alarms were seen where 59 or 60 were expected.

**It was also a bug in the tool.** In one of those runs the 23 day fixture exited 0. The limit ran out before the loop began, and the PASS did not say so. Now:

- With `--window`, a watch that falls short is INCONCLUSIVE and exits 2.
- Without it, a PASS says how much was covered.
- The tests end on virtual time or when the Worker stops. A slow machine takes longer and sees the same thing.

After the change, the same load gave 6 passes in 6 runs, and 4 runs without load passed too. No test is retried.

## 8. Bugs these runs found in idlebill

Fixed before the final numbers above:

- Queue batch timeouts were counted from the wrong moment, so retries looked like an endless loop (`ok-queue-dlq`).
- The queue clock could move before the broker had set its retry timers, which delayed messages.
- Static assets in front of a Worker swallowed the control requests (`cap-worker`).
- Waking an object used RPC, which old compatibility dates do not have (`do-taskmanager`).
- A queue consumer that never ran was reported as PASS (`builds-notifications-template`). This is why INCONCLUSIVE now covers it.
- A PASS did not say when the time limit had cut the watch short (section 7).
- `QUEUE` traffic recorded a message after sending it. A full batch could be delivered in between, leaving a message that never seemed to arrive (`builds-notifications-queued` with 50 messages).
- The first per-request gate failed Workers that poll by design (section 5).
