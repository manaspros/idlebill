# idlebill

Find out before deploy whether a Cloudflare Worker keeps spending after traffic stops.

Durable Object alarms and queue consumers can keep themselves going with no users. idlebill runs your Worker in workerd, sends a little traffic, stops, and measures what still happens: alarms, queue operations, rows read and written, KV and D1 use, and object duration. It prices that per month and exits non-zero if it is over budget.

The verdict comes from what the Worker did. It does not read your source.

This is a prototype, built with AI assistance (Claude). It is not affiliated with Cloudflare.

![idlebill finding a loop that starts on day 23](demo/headline.svg)

## Example

`fixtures/runaway-checkpoint` copies the shape of a [reported $10,811 bill](https://aiidelist.com/blog/cloudflare-10811-bill-codex-durable-objects-alarm-loop). It runs one alarm a day and looks healthy. When its 30 day checkpoint gets close to expiry, it starts re-arming the alarm for right now.

```
$ node dist/cli.js fixtures/runaway-checkpoint/wrangler.jsonc
idlebill: runaway-checkpoint

traffic     5 sent (5x 200), then none
watched     23.0 days of idle time in 20.0s (virtual clock, 23 jumps), ended by: time limit
after       still active, speeding up
idle total  do_requests 5,134, do_rows_read 10,246, do_rows_written 10,246, alarms 5,134,
            do_constructions 23

                                   per idle hour         per month    list price
  DO requests (incl. alarms)             973,260       700,747,364       $105.11
  DO duration (GB-s)                          47            34,143         $0.43
  DO SQLite rows read                  1,946,520     1,401,494,728         $1.40
  DO SQLite rows written               1,946,520     1,401,494,728     $1,401.49
  total                                                                $1,508.44
  after included allowances                                            $1,456.46

Rates come from the last 9.5s of the watch, 1 object(s) seen, 1 with an alarm pending.
This loop runs as fast as the machine allows, so production speed, and cost, will differ.

per request sent (traffic plus the first 10.0min after it; background work is mixed in, as it never
  stopped)
  Worker requests 1, DO requests (incl. alarms) 1, DO SQLite rows read 1.2, DO SQLite rows written
  2.4
  $2.85 per million requests at list price

Prices: Cloudflare pricing pages read on 2026-12-23. CPU time and stored data are not included.
FAIL (idle): projected $1,508.44/month while idle is over the $5.00 budget; only 23.0 days of the
  45.0 days window was watched before --max-real ran out
```

It got to day 23 in seconds because the clock skips the time when nothing is happening.

## Use

Needs Node 22.19 or newer, because Miniflare and Wrangler do. On an older version it says so and exits 2. Not published to npm.

```
npm install && npm run build
node dist/cli.js path/to/wrangler.jsonc --request 'POST /start {"id":"{i}"}' --budget 5
```

Send requests that make your Worker do its real work. If every request fails, or none reaches a Durable Object or queue consumer, the result is INCONCLUSIVE and not a pass.

| Option | Meaning |
| --- | --- |
| `--request "METHOD /path BODY"` | Repeatable. `CRON <expression>` fires the scheduled handler, `QUEUE <name> JSON` puts a message on a queue |
| `--count N` | Rounds of requests, default 5 |
| `--traffic FILE` | A JS module that gets a fetch function, for WebSockets or login flows |
| `--budget USD` | Fail above this idle cost per month, default 5. Uses list price, before included allowances |
| `--must-stop` | Fail if anything is still active, whatever it costs |
| `--max-per-million USD` | Also fail if a million requests, with all the work they set off, would cost more than this. Off by default |
| `--window TIME` | Idle time that must be covered. If `--max-real` runs out first, the result is INCONCLUSIVE. Without it, idlebill covers up to 45d, as far as it gets, and a PASS says how far that was |
| `--max-real TIME` | Real time to spend on it, default 20s |
| `--real-time` | Do not skip idle time |
| `--outbound STATUS\|FILE` | How outbound calls are answered, default 503. They never leave the machine |
| `--scale N` | Multiply the projection, for example by your number of objects |
| `--env NAME`, `--json` | Wrangler environment, full result as JSON |

Exit codes: 0 within budget, 1 over budget, 2 inconclusive or error.

## Work per request

Some expensive loops do end. In the [reported $36,000 queue bill](https://ppc.land/developer-faces-36-000-cloudflare-bill-after-queue-loop-post-says/), each write went round the queue 5 to 10 times and then stopped. The idle verdict passes that, correctly: nothing is left running.

So idlebill also adds up everything the traffic set off, until it stopped, and divides by the requests sent:

```
$ node dist/cli.js fixtures/amplify-queue/wrangler.jsonc --request 'POST /v1/memory {"id":"m{i}"}' --max-per-million 40
idlebill: amplify-queue

traffic     5 sent (5x 202), then none
watched     9.1s of idle time in 1.4s (virtual clock, 8 jumps), ended by: quiet
after       stopped by itself, last activity 8.9s after traffic
idle total  queue_ops 115, kv_writes 70, service_calls 35, queue_sends 35, queue_deliveries 40

per request sent (traffic plus everything after it, until it stopped)
  Worker requests 1, Queue operations 24, KV keys written 14
  8 queue deliveries per request
  $79.90 per million requests at list price

Prices: Cloudflare pricing pages read on 2026-12-23. CPU time and stored data are not included.
PASS (idle): nothing is scheduled, queued or running any more
FAIL (per request): $79.90 per million requests is over the $40.00 limit
```

For comparison, the nine public Workers setups I ran that did real work and then stopped cost $1.20 to $25.11 per million requests. The highest was a chat agent whose first connection creates its tables. `--max-per-million 40` would have passed all of them, but that is a small sample. Run your own Worker first and set the limit above what it does today.

If the Worker never stops, only the first 10 idle minutes are counted, and there is no telling which of that work a request caused. Being over the limit is then INCONCLUSIVE, not a FAIL. First-time setup, such as creating tables, is included, so use a higher `--count` for a fairer average.

## GitHub Actions

```yaml
name: idle cost
on: pull_request
permissions:
  contents: read
jobs:
  idlebill:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@v4
      # If your Worker imports packages, install them here with your own package manager.
      - uses: manaspros/idlebill@main
        with:
          config: wrangler.jsonc
          requests: |
            POST /start {"id":"{i}"}
          budget: 5
```

Replace the request with one that matters to your Worker. `main` can change under you, so pin a commit SHA for anything you rely on.

All inputs are optional: `config`, `requests` (one per line), `budget`, `window`, `max-real`, `must-stop` and `max-per-million`. They mean the same as the options above. The step fails on exit code 1 or 2, sets the output `exit-code`, and writes the verdict to the job summary. It needs no Cloudflare token.

The action builds idlebill in its own folder with npm. If the job's Node is too old for idlebill, it installs Node 24, and later steps in the job get that version too.

What has been run: the scripts in `action.yml`, outside GitHub, on Ubuntu under WSL with Node 24. `ok-alarm-stops` exited 0 and `runaway-checkpoint` exited 1. The packages came from a local cache, and I put Node 24 in place by hand instead of through `actions/setup-node`. The action itself had not run on GitHub when this was written. The `action` job in [CI](.github/workflows/ci.yml) runs those two fixtures through it there, so check its latest run. Windows and macOS runners are untested.

Set `window: 45d` to insist on the full 45 days. A Worker with an alarm every minute will not get that far in 20 seconds, so raise `max-real` or ask for a shorter window.

## How it handles long alarms

The Worker sees a virtual clock. While a handler or a timer is running, the clock runs at normal speed. When nothing is running, it jumps to the next alarm or queue delivery. A tight loop is therefore timed for real, and a one hour alarm costs milliseconds.

After 10 idle seconds of virtual time the object is rebuilt, as Cloudflare does when it hibernates one. Loops caused by `setAlarm()` in a constructor depend on this.

I ran five fixtures on both clocks. Alarm, retry and constructor counts matched, apart from one alarm that fell exactly on the end of the window. A tight queue loop made 135 deliveries for real and 130 on the virtual clock. The table is in [EXPERIMENTS.md](EXPERIMENTS.md).

## Limits

- **Tight loops: trust the verdict, not the dollar figure.** The rate is your machine's. The fixture above gave $575 to $2,620 a month across 15 runs on Windows, and $144 in Ubuntu on the same machine. Production will differ again.
- **One object in, one object out.** A cheap loop on one object passes. The code posted with a [reported $34,895 bill](https://news.ycombinator.com/item?id=47787042) costs about $1 a month for one object, so it passes the default budget. Use `--must-stop` or `--scale`.
- **It only sees what your traffic triggers.**
- **Amplification that ends is only caught if you set `--max-per-million`.** You have to choose the limit.
- **A PASS or a FAIL can be partial.** If `--max-real` runs out, a later loop was not seen, and neither was work that would have stopped soon after. The verdict says so. Raise `--max-real`, or set `--window` to turn such a PASS into INCONCLUSIVE.
- D1 migrations from the config are applied before the traffic. Other seed data is not.
- **Objects held awake by a timer are priced as if held all month.** Cloudflare says one pending timer prevents eviction for at most 15 minutes, so treat that figure as an upper bound.
- Not measured: CPU time, stored data, R2, Workflows, containers, Durable Object facets, rows removed by `deleteAll()`, D1 calls through `raw()`, `exec()` and `first(column)`.
- Workers AI, Browser Run, Vectorize, Hyperdrive and other remote bindings are removed. Bindings to other Workers are stubbed. Cron triggers fire only if you ask.
- SQLite's own clock (`datetime('now')`), KV expiry and `performance.now()` stay on real time.
- Alarm retries follow the documented schedule without the runtime's jitter.
- Queue clock control uses Miniflare internals, so the Miniflare version is pinned.
- Prices are in [src/prices.json](src/prices.json), each with its source page and the date it was read.

## Tests

`npm test` runs 33 tests, most of them against fixtures in workerd. It took about three minutes on a laptop. Background and prior work are in [RESEARCH.md](RESEARCH.md).
