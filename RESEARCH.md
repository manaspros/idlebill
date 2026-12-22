# Research

All pages were read on 2026-12-23. The incident reports are secondhand unless marked otherwise. I did not see any invoice, and could not check any of the authors' code.

## What the reports say

### 1. $10,811, a Durable Object alarm loop

Source: https://aiidelist.com/blog/cloudflare-10811-bill-codex-durable-objects-alarm-loop

- Invoice of $10,811.41. The developer says Cloudflare Support processed a $10,701.41 refund. The article says the money's arrival was not confirmed.
- Affected period: September 23 to October 6, 2026.
- Cause, as quoted from a support reply the developer posted: `PiSessionDO`'s `alarm()` called `setAlarm(Date.now())` once a checkpoint entered its refresh window. About 600 invocations per second. SQLite rows read and written were the main cost.
- The part that matters most here: the checkpoint lived 30 days and was refreshed in its last 7, so the code committed on August 31 looked healthy until September 23. A short local test would have passed.
- The article notes that the repository and session logs were not independently audited.

### 2. $34,895, a Durable Object that schedules an alarm on every wake

Source given: https://www.promptzone.com/anika_bose/durable-objects-bug-bills-34k-in-days-b7p.md. It is a rewrite of a Hacker News post, and adds claims the post does not make (for example about AWS caps). The primary source is the post itself: https://news.ycombinator.com/item?id=47787042

- `onStart()` called `setAlarm(Date.now() + 60_000)` on every wake without checking `getAlarm()`.
- "60+ preview Worker deployments each creating independent DO instances", and a peak of "~930 billion row reads/day".
- **The posted code does not explain the posted bill.** A 60 second alarm fires 1,440 times a day per object. For 60 objects that is 86,400 wakes, so 930 billion rows would need about 10.8 million rows per wake. Either there were far more objects, or something else was also looping. My fixture of the posted code costs about $1 a month for one object, not thousands.

### 3. $36,000, a queue loop

Source: https://ppc.land/developer-faces-36-000-cloudflare-bill-after-queue-loop-post-says/, reporting a Reddit post.

- A queue consumer called the service's own API without `write_mode: "sync"`, so the API queued the job again.
- **This was not an endless loop, and not a zero-user one.** The loop ended when an idempotency key deduplicated the content, after "five to ten queue round trips". The service had 81 users, and the author later wrote that the traffic was "majorly bots".
- The article points out that the figures do not reconcile: the title says $36,000, the text $35,000, and the line items add up to $30,773.
- So this is amplification per request, which an idle check does not catch. See `amplify-queue` in EXPERIMENTS.md.

### 4. Cloudflare's own answer: spending limits

Source: https://infoq.com/news/2026/12/cloudflare-spending-limits, and the docs at https://developers.cloudflare.com/durable-objects/platform/spend-management/

- Beta, for Workers and Durable Objects only, per product across the account. Queues, KV and D1 are not covered yet.
- Spend shows up with a lag of up to about 10 minutes, and enforcement is asynchronous.
- The docs say new `setAlarm()` calls are rejected and pending alarms are held, and that a limit "does not guarantee a maximum invoice amount".
- It limits the damage in production, and it stops healthy work in the same account too. It does not tell you before deploy.

### Similar cases found along the way

- https://dev.to/agardnerit/the-cloudflare-durable-object-that-would-not-die-how-a-60-second-retry-loop-ate-every-cloudflare-ahp A 24 hour self-destruct alarm failed, then re-armed every 60 seconds. Also a delayed start.
- https://dev.to/riversea/a-durable-object-i-thought-was-idle-cost-me-40mo-heres-exactly-why-2d20 A 30 second alarm on 15 objects, reported at $40 a month.

## Does this already exist?

I found no tool that runs a Worker, stops the traffic, and measures what continues. That is a search result, not proof.

| Tool | What it does | Gap |
| --- | --- | --- |
| [Vitest integration](https://developers.cloudflare.com/workers/testing/vitest-integration/test-apis/) | `runDurableObjectAlarm()` runs a pending alarm immediately; `evictDurableObject()` evicts | You write the test, so you must already suspect the loop. No clock control for alarms, no billing units |
| Miniflare / `wrangler dev` | Runs alarms and queues locally | On the real clock, with no counts or cost |
| [Meter in cloudflare/agents](https://github.com/cloudflare/agents/blob/main/nightly/perf/meter.ts) | Cloudflare's own nightly perf harness. Wraps `ctx.storage` and counts rows, KV calls and `setAlarm` | The closest prior work, and the same counting technique. Internal to that repo, per scenario, does not look at idle behaviour |
| [cloudflare-runaway-bill-audit](https://github.com/pc418/cloudflare-runaway-bill-audit) | An agent skill. Scans config, then a model reads the source for these same mistakes | Same goal, by reading code. Does not run it |
| [cloudflare-spend-guard](https://github.com/i-zrhe2016/cloudflare-spend-guard) | A Worker that polls analytics and publishes a stop flag | After deploy |
| [Workers cost estimator](https://flaviocopes.com/tools/workers-cost/) | Browser form | You type in the usage |
| Spending limits (above) | Pauses a product at a threshold | After spend begins |

Searched: npm and GitHub repositories for combinations of cloudflare, durable object, alarm, loop, runaway, cost, billing, budget and guard; `cloudflare/workers-sdk` and `cloudflare/agents` issues; the Cloudflare docs; and two web searches.

The gap is therefore: a check that runs the code, needs no test written for the bug, and can reach a loop that starts weeks later.

## Name

`runaway` is taken on npm (an unrelated CPU watchdog). `idlebill` returned nothing on npm or in a GitHub repository search. The package uses it; the folder keeps the working name.

## Facts the design depends on

From the Cloudflare docs:

- Alarm invocations are billed as Durable Object requests, and each `setAlarm()` as one row written. [pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/)
- A throwing alarm is retried with exponential backoff from 2 seconds, up to 6 times. [alarms](https://developers.cloudflare.com/durable-objects/api/alarms/)
- An object that can hibernate does so after 10 seconds idle, and its constructor runs again on the next event. Timers and standard WebSockets prevent that. [lifecycle](https://developers.cloudflare.com/durable-objects/concepts/durable-object-lifecycle/)
- Queues bill one operation per 64 KB written, read or deleted, and each retry is another read. [pricing](https://developers.cloudflare.com/queues/platform/pricing/)
- Queue defaults are batch size 10, batch timeout 5 seconds and 3 retries. [batching](https://developers.cloudflare.com/queues/configuration/batching-retries/)

From reading the installed Miniflare source (5.20261217.1): its queue broker defaults to batch size 5, timeout 1 second and 2 retries, which differ from the documented ones. idlebill sets the documented values.
