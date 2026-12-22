# Experiments

Run on 2026-12-23. Windows 11, Node 24.24.0, Miniflare 5.20261217.1, workerd 1.20261217.1, Wrangler 4.177.0. The machine was shared with other work, which affects the speed of tight loops. Every table below was written by a script from the raw output in `experiments/raw/`.

## Summary

- Four runaway fixtures. Three failed the default $5 budget in 3 of 3 runs. The fourth, `runaway-onstart`, passed in 3 of 3 because it costs about $1 a month. It is reported as "still active", and `--must-stop` fails it.
- Seven other fixtures, 21 runs, no false FAIL.
- 16 setups over 13 public projects and docs examples, 3 runs each with 1 to 10 requests. None went over budget. 14 setups passed and 2 were INCONCLUSIVE. Five of the 14 never stop by design, and were reported as still active.
- With 50 rounds of requests instead, one of the 16 failed: `do-taskmanager`, correctly. See section 5.
- Work per request: `amplify-queue` costs $79.90 per million requests. The nine public setups that did work and stopped cost $1.20 to $25.11.
- One public project with a loop added by changing one constant: caught in 3 of 3 runs.
- A wider survey ran 29 more public projects with 1 and 50 rounds. All passed. It turned up one real defect, in a Cloudflare example (small in money), and six bugs in idlebill itself. See section 9.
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

Found by the wider survey (section 9), after the numbers in sections 1 to 5 were taken:

- **WebSocket messages were lost** for objects that set `webSocketMessage` on the instance instead of the class. The Agents SDK 0.38 does this, so its agents looked idle because they never got the message (`agents-push-notifications`). `agents-starter` in section 4 used an older version and did get its messages.
- D1 migrations were not applied, so Workers met an empty database (`omnimail`, `isupmap`).
- A queue working off its backlog was priced as if it went on all month (`omnimail`).
- A FAIL did not say when the time limit had cut the watch short (`agents-playground`).
- With `--json`, notices from Wrangler could end up in the output, before the JSON.
- Requests given without `--request` were ignored without a word. Now that is an error.

## 9. A wider survey

The rule for choosing projects was written and committed before any of them ran: [experiments/SELECTION.md](experiments/SELECTION.md). Each project ran once with 1 round of requests and once with 50, one at a time, for up to 10 s of real time after the traffic.

```
node scripts/survey.mjs
```

| | projects |
| --- | --- |
| looked at | 75 |
| not a match after reading the source (`yaos`, `noteflare`, `actors-playground`) | 3 |
| not run, reasons below | 40 |
| would not bundle or start | 3 |
| **ran at both sizes** | **29**, from 25 repositories; 8 are Cloudflare's own |
| PASS at both sizes | 29 |
| FAIL | 0 |
| INCONCLUSIVE | 0 |

With the 13 from section 4 that makes 42 public projects. 29 new ones is one short of the 30 I aimed for.

| project | rounds | status | responses | after traffic | watched | alarms | deliveries | usd/month idle | usd/million requests | main error |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| chatgpt-plugin-scheduler | 1 | PASS | 1x200 (queue) | decaying | 40.3s | 0 | 1 | 0.0000 | 0.80 (mixed) |  |
| chatgpt-plugin-scheduler | 50 | PASS | 50x200 (queue) | decaying | 40.2s | 0 | 50 | 0.0000 | 0.80 (mixed) |  |
| open-orange-jobs | 1 | PASS | 1x200 (queue) | stopped | 5.0s | 0 | 3 | 0.0000 | 7.80 |  |
| open-orange-jobs | 50 | PASS | 50x200 (queue) | stopped | 1.3s | 0 | 150 | 0.0000 | 7.80 |  |
| helloesp | 1 | PASS | 1x200 | steady | 1.12h | 134 | 0 | 0.1898 | 47.54 (mixed) |  |
| helloesp | 50 | PASS | 50x200 | steady | 1.18h | 142 | 0 | 0.1902 | 1.28 (mixed) |  |
| partykit-alarm-restart | 1 | PASS | 2x200 | stopped | 5.2s | 2 | 0 | 0.0000 | 4.12 |  |
| partykit-alarm-restart | 50 | PASS | 100x200 | stopped | 5.2s | 100 | 0 | 0.0000 | 4.12 |  |
| agents-push-notifications | 1 | PASS | 1x101 | stopped | 59.8s | 1 | 0 | 0.0000 | 38.13 |  |
| agents-push-notifications | 50 | PASS | 50x101 | stopped | 59.0s | 50 | 0 | 0.0000 | 37.83 |  |
| partykit-todo-sync | 1 | PASS | 1x101 | steady | 45.0d | 45 | 0 | 0.0000 | 7.89 (mixed) |  |
| partykit-todo-sync | 50 | PASS | 50x101 | steady | 28.0d | 1365 | 0 | 0.0017 | 9.31 (mixed) |  |
| agents-playground | 1 | PASS | 1x101 | stopped | 0.25h | 31 | 0 | 0.0000 | 194.63 |  |
| agents-playground | 50 | PASS | 50x101 | stopped | 0.25h | 1556 | 0 | 0.0000 | 195.21 |  |
| agents-nightly-perf | 1 | PASS | 1x200 | stopped | 0.2s | 1 | 0 | 0.0000 | 33.67 |  |
| agents-nightly-perf | 50 | PASS | 50x200 | stopped | 0.2s | 50 | 0 | 0.0000 | 33.49 |  |
| agents-nightly-upgrade | 1 | PASS | 1x200 | stopped | 60.0s | 1 | 0 | 0.0000 | 44.35 |  |
| agents-nightly-upgrade | 50 | PASS | 50x200 | stopped | 0.02h | 50 | 0 | 0.0000 | 44.08 |  |
| letterdrop | 1 | PASS | 1x200 (queue) | stopped | 31.0s | 0 | 1 | 0.0000 | 1.20 |  |
| letterdrop | 50 | PASS | 50x200 (queue) | stopped | 0.3s | 0 | 50 | 0.0000 | 1.20 |  |
| frostbase-storage | 1 | PASS | 1x200 1x201 | steady | 45.0d | 44 | 0 | 0.0001 | 54.42 (mixed) |  |
| frostbase-storage | 50 | PASS | 50x200 50x201 | steady | 12.0d | 576 | 0 | 0.0062 | 54.14 (mixed) |  |
| second-brain-mcp | 1 | PASS | 1x200 (queue) | stopped | 0.10h | 0 | 7 | 0.0000 | 5.40 |  |
| second-brain-mcp | 50 | PASS | 50x200 (queue) | stopped | 0.09h | 0 | 350 | 0.0000 | 5.40 |  |
| punctual | 1 | PASS | 1x404 1x200 (queue) | stopped | 5.5s | 0 | 1 | 0.0000 | 0.75 |  |
| punctual | 50 | PASS | 50x404 50x200 (queue) | stopped | 0.2s | 0 | 50 | 0.0000 | 0.75 |  |
| pi-durable-cloudflare | 1 | PASS | 1x101 | stopped | 0.4s | 0 | 0 | 0.0000 | 104.96 |  |
| pi-durable-cloudflare | 50 | PASS | 50x101 | stopped | 0.4s | 0 | 0 | 0.0000 | 104.85 |  |
| omnimail | 1 | PASS | 1x200 (queue) | stopped | 0.2s | 0 | 1 | 0.0000 | 1.20 |  |
| omnimail | 50 | PASS | 50x200 (queue) | stopped | 0.2s | 0 | 50 | 0.0000 | 1.20 |  |
| relay-kit | 1 | PASS | 1x101 | stopped | 59.5s | 1 | 0 | 0.0000 | 2.61 |  |
| relay-kit | 50 | PASS | 50x101 | stopped | 59.8s | 50 | 0 | 0.0000 | 2.60 |  |
| workers-sdk-dev-registry | 1 | PASS | 1x200 (queue) | stopped | 0.3s | 0 | 1 | 0.0000 | 1.20 |  |
| workers-sdk-dev-registry | 50 | PASS | 50x200 (queue) | stopped | 0.3s | 0 | 50 | 0.0000 | 1.20 |  |
| agentpeerchat | 1 | PASS | 1x200 3x201 | stopped | 0.13h | 5 | 0 | 0.0000 | 16.40 |  |
| agentpeerchat | 50 | PASS | 50x200 101x201 | stopped | 0.13h | 250 | 0 | 0.0000 | 19.05 |  |
| lofi-lobby | 1 | PASS | 1x101 | stopped | 0.2s | 0 | 0 | 0.0000 | 4.52 |  |
| lofi-lobby | 50 | PASS | 50x101 | stopped | 0.3s | 0 | 0 | 0.0000 | 3.11 |  |
| elm-chat | 1 | PASS | 1x201 | stopped | 0.17h | 1 | 0 | 0.0000 | 3.62 |  |
| elm-chat | 50 | PASS | 50x201 | stopped | 0.17h | 50 | 0 | 0.0000 | 3.61 |  |
| wdl-do-demo | 1 | PASS | 1x200 | stopped | 0.04h | 7 | 0 | 0.0000 | 2.79 | Room: SQL is not enabled for this Durable Object class. To enable it,  |
| wdl-do-demo | 50 | PASS | 50x200 | stopped | 0.04h | 350 | 0 | 0.0000 | 2.52 | Room: SQL is not enabled for this Durable Object class. To enable it,  |
| hono-do-batcher | 1 | PASS | 1x200 | stopped | 10.2s | 1 | 0 | 0.0000 | 8.71 |  |
| hono-do-batcher | 50 | PASS | 50x200 | stopped | 9.2s | 1 | 0 | 0.0000 | 2.58 |  |
| solid-objects-cart | 1 | PASS | 1x200 1x202 | stopped | 30.0d | 4 | 0 | 0.0000 | 49.77 |  |
| solid-objects-cart | 50 | PASS | 50x200 50x202 | stopped | 30.0d | 102 | 0 | 0.0000 | 30.84 |  |
| isupmap | 1 | PASS | 1x200 (queue) | stopped | 0.02h | 0 | 1 | 0.0000 | 9.21 |  |
| isupmap | 50 | PASS | 50x200 (queue) | stopped | 0.02h | 0 | 50 | 0.0000 | 4.30 |  |
| kitchen-frame | 1 | PASS | 1x201 | stopped | 2.00h | 1 | 0 | 0.0000 | 3.61 |  |
| kitchen-frame | 50 | PASS | 20x201 30x429 | stopped | 2.00h | 20 | 0 | 0.0000 | 2.10 |  |
| git-on-cloudflare | 1 | PASS | 1x200 (queue) | stopped | 0.2s | 0 | 1 | 0.0000 | 6.20 |  |
| git-on-cloudflare | 50 | PASS | 50x200 (queue) | stopped | 0.2s | 0 | 50 | 0.0000 | 6.20 |  |
| komodo-alert | 1 | PASS | 1x200 | stopped | 0.03h | 3 | 0 | 0.0000 | 8.14 |  |
| komodo-alert | 50 | PASS | 50x200 | stopped | 0.03h | 104 | 0 | 0.0000 | 8.10 |  |
| hookforms | 1 | PASS | 1x200 (queue) | stopped | 0.22h | 0 | 5 | 0.0000 | 3.60 |  |
| hookforms | 50 | PASS | 50x200 (queue) | stopped | 0.21h | 0 | 250 | 0.0000 | 3.60 |  |
| usend | 1 | PASS | 1x201 | stopped | 1.00h | 3 | 0 | 0.0000 | 8.50 |  |
| usend | 50 | PASS | 30x201 20x429 | stopped | 1.00h | 61 | 0 | 0.0000 | 5.94 |  |

### What I followed up

**`cloudflare/partykit`, `fixtures/todo-sync`: a real defect, small in money.** The projected cost grew with traffic, and the alarm never stopped: 45 alarms in 45 idle days for one room.

- `src/server.ts:89`: `onAlarm()` deletes old todos through `sql2()`. `sql2()` books an alarm 24 hours ahead for every insert, update and delete (line 27). So the cleanup books the next cleanup, and each room that was ever written to wakes once a day for good.
- `src/server.ts:90`: the cleanup compares `deleted_at` with a number of milliseconds. `deleted_at` is set with `CURRENT_TIMESTAMP` (line 78), which SQLite stores as text, and text is never smaller than a number. No deleted todo is ever removed.
- Checked twice: with the survey runs, and with a separate script that calls the fixture's own handlers in workerd and reads the rows back. A todo deleted 24 hours ago was still there and a new alarm was set. With a five line fix it was gone, newer ones stayed, and no alarm was set.
- idlebill could only find the first half. It counts work; it cannot know that a `DELETE` was meant to match something.

**`frostbase-storage`: intended.** Each project's storage agent wakes once a day to clear abandoned uploads (`agents/storage/src/agent.ts:377`, booked with `idempotent: true`, so repeats do not pile up). 50 projects cost 50 times as much as one: $0.006 a month.

**`helloesp`: intended.** `worker/worker.js:4038` re-arms every 30 seconds. The comment above it says why and gives the cost. It is one object, so 1 and 50 rounds both project $0.19 a month.

**`agents-playground`: a false FAIL, caused by a short watch.** With 50 rounds and 10 s of real time it failed at $23.00 a month. Its agents delete themselves 15 minutes after the last visitor leaves (`examples/playground/src/shared/playground-agent.ts:3`), and the run had only covered the first 3.7 minutes. Watched for longer, it stops after 15 minutes and passes. That is the row in the table; the first result is in `experiments/raw/survey-playground-50-short-watch.json`. A FAIL now says when the time limit cut the watch short.

**`omnimail`: a false FAIL, caused by idlebill.** Its consumer refuses to work until every D1 migration is recorded, and idlebill applied none. With 50 rounds the retries were priced as if they went on all month: $51.04. idlebill now applies migrations, and a queue that is only working off its backlog is INCONCLUSIVE instead of FAIL.

**`chatgpt-plugin-scheduler`: a weakness that ends by itself.** `shared/github.js:85` retries a failing GitHub call up to 100 times inside one queue delivery, doubling the wait with no upper limit. If GitHub stays down, the wait passes the 15 minutes a queue consumer may run, long before 100 tries. The delivery is then cut off and the queue's own retries take over. That costs time, not money, and the example is from 2024, so I left it.

**`wdl-do-demo`: does not suit workerd.** It is written for another runtime and uses SQL in a class declared with `new_classes`, which workerd refuses. The alarm fails 7 times and stops, as documented.

### How far to trust it

- **29 passes are not 29 clean projects.** I sent the shortest route to one alarm or queue in each. Other routes were not tried.
- In two projects no alarm ran. `pi-durable-cloudflare` needs a language model to get that far, so only a session was opened. `lofi-lobby` cancels its alarm when the last visitor leaves.
- In `chatgpt-plugin-scheduler`, `git-on-cloudflare`, `punctual` and `second-brain-mcp` the queue consumer ran but the Durable Object did not.
- Outbound calls got a 503, so mostly the failure paths ran.
- **Not random, and not quite in order.** Near the end I took community projects with few packages first, because each install costs time. About 20 matching community repositories were never reached, among them `diffinery`, `do-computer`, `concile`, `cfw-mailbox`, `unprice`, `dsh-edge` and `TinyFloor`. 8 clones failed.
- The Worker examples in `workers-sdk` that use `cloudflare.config.ts` have no Wrangler config, so the rule leaves them out.

### Projects that ran

| project | source | commit | config | changes |
| --- | --- | --- | --- | --- |
| chatgpt-plugin-scheduler | github.com/cloudflare/chatgpt-plugin | 9106aece | example-retrieval-plugin/scheduler/wrangler.toml |  |
| open-orange-jobs | github.com/rivet-dev/open-orange | a1e9654f | examples/multi-worker/jobs/wrangler.jsonc |  |
| helloesp | github.com/Tech1k/helloesp | a07b7fcb | worker/wrangler.toml |  |
| partykit-alarm-restart | github.com/cloudflare/partykit | f0a2e97d | fixtures/alarm-restart-e2e/wrangler.jsonc |  |
| agents-push-notifications | github.com/cloudflare/agents | 85980c88 | examples/push-notifications/wrangler.jsonc | added an empty assets folder and assets.directory, which the Vite plugin normally fills in; throwaway VAPID keys generated locally, because the text test is rejected |
| partykit-todo-sync | github.com/cloudflare/partykit | f0a2e97d | fixtures/todo-sync/wrangler.jsonc |  |
| agents-playground | github.com/cloudflare/agents | 85980c88 | examples/playground/wrangler.jsonc | added an empty assets folder and assets.directory, which the Vite plugin normally fills in; watched for up to 90 s instead of 10 s, because with 10 s the 50-round run ended before the agents delete themselves and gave a false FAIL at $23/month |
| agents-nightly-perf | github.com/cloudflare/agents | 85980c88 | nightly/perf/wrangler.jsonc |  |
| agents-nightly-upgrade | github.com/cloudflare/agents | 85980c88 | nightly/upgrade/wrangler.jsonc | PROBE_KEY=test |
| letterdrop | github.com/i365dev/LetterDrop | 0a6ab27d | app/wrangler.toml | added main (it is passed on the command line in package.json); node_compat replaced by nodejs_compat |
| frostbase-storage | github.com/frostbase-dev/frostbase | 6060592f | agents/storage/wrangler.jsonc |  |
| second-brain-mcp | github.com/YudiG12/second-brain-mcp | a3c2f06a | wrangler.jsonc |  |
| punctual | github.com/CCCrafts/punctual | 379d67da | wrangler.toml | ENCRYPTION_KEY_V1 and SIGNING_KEY set to test; placeholder BASE_URL filled in |
| pi-durable-cloudflare | github.com/earendil-works/pi-durable-cloudflare | b68bf924 | wrangler.jsonc | added an empty assets folder and assets.directory, which the Vite plugin normally fills in |
| omnimail | github.com/mibgb65-cloud/OmniMail | 49442e11 | wrangler.jsonc | added an empty dist folder |
| relay-kit | github.com/nanami-0713/relay-kit | d74e224e | workers/relay/wrangler.toml |  |
| workers-sdk-dev-registry | github.com/cloudflare/workers-sdk | ba7384c8 | fixtures/dev-registry/wrangler.worker-entrypoint.jsonc |  |
| agentpeerchat | github.com/AgenticsWorks/AgentPeerChat | 9edfadf1 | wrangler.jsonc | SETUP_SECRET is the text test repeated, because 24 characters are required |
| lofi-lobby | github.com/YudiG12/lofi-lobby | 0f719f33 | wrangler.toml | empty dist folder added |
| elm-chat | github.com/shawnbure/elm-chat | 4c3c46ca | wrangler.jsonc | its unpublished shared package copied into node_modules, empty web folder added |
| wdl-do-demo | github.com/wdl-dev/wdl | 56558672 | examples/do-demo/wrangler.toml | written for the wdl runtime: it uses SQL in a class declared with new_classes, which workerd refuses, so its alarm fails and is retried until workerd gives up |
| hono-do-batcher | github.com/sor4chi/hono-do | 4a1526f9 | examples/batcher/wrangler.toml | main added (the project passes it on the command line); published hono-do instead of the workspace copy |
| solid-objects-cart | github.com/cardmagic/solid-objects-js | 938cd5b1 | examples/cloudflare/wrangler.jsonc | published solid-objects 1.2.3 instead of the repository build |
| isupmap | github.com/Jaironlanda/isupmap | 2034a155 | wrangler.jsonc | schema.sql and schema-reports.sql applied as migrations; the two empty database ids filled in |
| kitchen-frame | github.com/huntsyea/kitchen-frame | 8a5305ad | dashboard/wrangler.jsonc | AGENT_TOKEN and DASHBOARD_KEY set to test, empty assets folder added |
| git-on-cloudflare | github.com/zllovesuki/git-on-cloudflare | 9c6b4b18 | wrangler.jsonc | empty dist/client folder added |
| komodo-alert | github.com/mattsmallman/komodo-alert-to-telegram | fa412c80 | wrangler.toml | all secrets set to test |
| hookforms | github.com/bts-io/hookforms-cloud | 953781d4 | wrangler.jsonc | Gmail secrets set to test, empty database and KV ids filled in |
| usend | github.com/frankfika/usend | 022ea2dc | wrangler.jsonc | empty dist folder added |

### Would not bundle or start

| project | source | commit | reason |
| --- | --- | --- | --- |
| resolvehq | github.com/mirza-rizvi/ResolveHQ | f8387462 | does not bundle: its entry imports `resolve-server/app`, which its own build provides |
| shrimpreel | github.com/qianshuixia/shrimpreel | 6283f71d | does not bundle: it needs a module that only the TanStack Start build creates |
| durabcast | github.com/napolab/durabcast | 4a0b58e5 | does not start: its entry file also exports a number, and workerd accepts only handlers there |

### Not run

| project | source | commit | reason |
| --- | --- | --- | --- |
| ai-brand-visibility-template | github.com/cloudflare/templates | 9674298a | its entry imports a module that only a framework build creates (virtual:react-router/server-build), so Wrangler cannot bundle the source |
| voice-agent-template | github.com/cloudflare/templates | 9674298a | schedules only after a voice conversation, which needs Workers AI |
| agents-voice-agent | github.com/cloudflare/agents | 85980c88 | schedules only when a language model calls its reminder tool; also did not install in 3 minutes |
| agent-think | github.com/cloudflare/agents | 85980c88 | needs containers |
| meet | github.com/cloudflare/meet | ed9d95f1 | main is ./build/index.js, the output of a Remix build; joining a room also needs a Calls app |
| computer-think-compare-runtimes | github.com/cloudflare/computer | bb1cb941 | needs containers |
| containers-demos-compute | github.com/cloudflare/containers-demos | 6565f8e7 | needs containers |
| containers-demos-load-balancer | github.com/cloudflare/containers-demos | 6565f8e7 | needs containers |
| containers-demos-sqlite | github.com/cloudflare/containers-demos | 6565f8e7 | needs containers |
| vibesdk | github.com/cloudflare/vibesdk | 32c9e429 | needs containers |
| cloudflare-os-gatekeepers | github.com/cloudflare/cloudflare-os | 0d5a5722 | reachable only by RPC from another Worker, after signing in to a provider; the HTTP route returns a fixed text |
| codra | github.com/devarshishimpi/codra | d4de4d48 | the queue handler starts by opening Postgres through Hyperdrive |
| talorys | github.com/rociiu/talorys | 957e72db | needs an unpublished workspace package, and a login |
| free4chat | github.com/i365dev/free4chat | 72fd580a | its entry imports a module that only a framework build creates (.open-next/worker.js), so Wrangler cannot bundle the source |
| discohook | github.com/discohook/discohook | eb0442f4 | its entry imports a module that only a framework build creates (virtual:react-router/server-build), so Wrangler cannot bundle the source |
| cloudmail | github.com/cloudmail-hq/cloudmail | 8b7a52b0 | its entry imports a module that only a framework build creates (virtual:react-router/server-build), so Wrangler cannot bundle the source |
| mailflare | github.com/coworkinc/mailflare | 6bd59fee | its entry imports a module that only a framework build creates (vinext), so Wrangler cannot bundle the source |
| nextjs-saas-template | github.com/LubomirGeorgiev/cloudflare-workers-nextjs-saas-template | bafd1a74 | its entry imports a module that only a framework build creates (vinext), so Wrangler cannot bundle the source |
| microfeed | github.com/microfeed/microfeed | 7d9da1b8 | its entry imports a module that only a framework build creates (@astrojs/cloudflare), so Wrangler cannot bundle the source |
| insightflare | github.com/RavelloH/InsightFlare | 5a8bfd2e | its entry imports a module that only a framework build creates (@tanstack/react-start), so Wrangler cannot bundle the source |
| caldrin-search-oss | github.com/ankurmans/caldrin-search-oss | c74602f7 | its entry imports a module that only a framework build creates (@tanstack/react-start), so Wrangler cannot bundle the source |
| flaremo | github.com/realchendahuang/FlareMo | ad67a748 | pnpm workspace: its own packages are not published, and it was not installed in the time available |
| chmonitor | github.com/chmonitor/chmonitor | e34129f6 | pnpm workspace: not installed in the time available |
| edge-search | github.com/renruyi/edge-search | dcc4c3f8 | pnpm workspace: not installed in the time available |
| vertov-screen-recorder | github.com/ankurmans/vertov-screen-recorder | 619cd2d8 | needs containers |
| synch | github.com/hjinco/synch | 1ceaf016 | custom build command |
| cloudssh | github.com/newbietan/CloudSSH | f29ebd8d | custom build command |
| scroll-remote | github.com/shizaishiwo323/scroll-remote | 097e2001 | custom build command |
| nodewarden | github.com/shuaiplus/nodewarden | b5931f9c | custom build command |
| classifier-dev | github.com/mrmps/classifier-dev | f39f8816 | the only alarm is in paid long-context jobs, which need a funded account |
| claros | github.com/claroshq/claros | 2d33c072 | imports its own packages from dist, so they have to be built first |
| workers-queue-demo | github.com/ryan-mars/workers-queue-demo | d0ea3800 | has a build command |
| openskycam-dashboard | github.com/Deibler/openskycam | 561e80d3 | has a build command |
| crickauction-battles | github.com/Shaurya01836/crickauction | 7de80585 | every match needs a signed-in Firebase account |
| whatsapp-mcp | github.com/felipeadeildo/whatsapp-mcp | 5bc34ea5 | alarms start only after pairing a WhatsApp account |
| free-llm-router | github.com/XuexGao/free-llm-router | 9ba964dd | needs provider accounts |
| cloudbox | github.com/acoyfellow/cloudbox | 4696c72f | main is build output that is not in the repository |
| spore | github.com/acoyfellow/spore | 9f6bb8ae | needs Artifacts and Browser bindings |
| amber-approvals | github.com/acoyfellow/amber | 711c1aea | imports the repository source, which needs its development packages |
| tsumugi-basic | github.com/chan-mai/Tsumugi | 70beefb7 | needs its workspace package built and a second Worker |
