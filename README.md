# idlebill

Find out before deploy whether a Cloudflare Worker keeps spending after traffic stops.

Durable Object alarms and queue consumers can keep themselves going with no users. idlebill runs your Worker in workerd, sends a little traffic, stops, and measures what still happens: alarms, queue operations, rows read and written, KV and D1 use, and object duration. It prices that per month and exits non-zero if it is over budget.

The verdict comes from what the Worker did. It does not read your source.

This is a prototype. It is not affiliated with Cloudflare.

## Example

`fixtures/runaway-checkpoint` copies the shape of a [reported $10,811 bill](https://aiidelist.com/blog/cloudflare-10811-bill-codex-durable-objects-alarm-loop). It runs one alarm a day and looks healthy. When its 30 day checkpoint gets close to expiry, it starts re-arming the alarm for right now.

```
$ node dist/cli.js fixtures/runaway-checkpoint/wrangler.jsonc
idlebill: runaway-checkpoint

traffic     5 sent (5x 200), then none
watched     23.0 days of idle time in 20.0s (virtual clock, 23 jumps), ended by: time limit
after       still active, speeding up
idle total  do_requests 8,445, do_rows_read 16,868, do_rows_written 16,868, alarms 8,445, do_constructions 23

                                   per idle hour         per month    list price
  DO requests (incl. alarms)           1,564,538     1,126,467,452       $168.97
  DO duration (GB-s)                          47            33,836         $0.42
  DO SQLite rows read                  3,129,076     2,252,934,904         $2.25
  DO SQLite rows written               3,129,076     2,252,934,904     $2,252.93
  total                                                                $2,424.58
  after included allowances                                            $2,371.76

Rates come from the last 9.7s of the watch, 1 object(s) seen, 1 with an alarm pending.
This loop runs as fast as the machine allows, so production speed, and cost, will differ.

Prices: Cloudflare pricing pages read on 2026-12-23. CPU time and stored data are not included.
FAIL: projected $2,424.58/month while idle is over the $5.00 budget
```

It got to day 23 in seconds because the clock skips the time when nothing is happening.

## Use

Needs Node 22.19 or newer. Not published to npm.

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
| `--window TIME` | Idle time to cover, default 45d |
| `--max-real TIME` | Real time to spend on it, default 20s |
| `--real-time` | Do not skip idle time |
| `--outbound STATUS\|FILE` | How outbound calls are answered, default 503. They never leave the machine |
| `--scale N` | Multiply the projection, for example by your number of objects |
| `--env NAME`, `--json` | Wrangler environment, full result as JSON |

Exit codes: 0 within budget, 1 over budget, 2 inconclusive or error.

## How it handles long alarms

The Worker sees a virtual clock. While a handler or a timer is running, the clock runs at normal speed. When nothing is running, it jumps to the next alarm or queue delivery. A tight loop is therefore timed for real, and a one hour alarm costs milliseconds.

After 10 idle seconds of virtual time the object is rebuilt, as Cloudflare does when it hibernates one. Loops caused by `setAlarm()` in a constructor depend on this.

I ran five fixtures on both clocks. Alarm, retry and constructor counts matched, apart from one alarm that fell exactly on the end of the window. A tight queue loop made 135 deliveries for real and 130 on the virtual clock. The table is in [EXPERIMENTS.md](EXPERIMENTS.md).

## Limits

- **Tight loops: trust the verdict, not the dollar figure.** The rate is your machine's. The fixture above gave $575 to $2,442 a month across six runs on one machine. Production will differ again.
- **One object in, one object out.** A cheap loop on one object passes. The code posted with a [reported $34,895 bill](https://news.ycombinator.com/item?id=47787042) costs about $1 a month for one object, so it passes the default budget. Use `--must-stop` or `--scale`.
- **It only sees what your traffic triggers.**
- **It does not catch amplification that ends.** In `fixtures/amplify-queue` each request causes 8 queue deliveries and then stops. That is a pass.
- **Objects held awake by a timer are priced as if held all month.** Cloudflare says one pending timer prevents eviction for at most 15 minutes, so treat that figure as an upper bound.
- Not measured: CPU time, stored data, R2, Workflows, containers, Durable Object facets, rows removed by `deleteAll()`, D1 calls through `raw()`, `exec()` and `first(column)`.
- Workers AI, Browser Run, Vectorize, Hyperdrive and other remote bindings are removed. Bindings to other Workers are stubbed. Cron triggers fire only if you ask.
- SQLite's own clock (`datetime('now')`), KV expiry and `performance.now()` stay on real time.
- Alarm retries follow the documented schedule without the runtime's jitter.
- Queue clock control uses Miniflare internals, so the Miniflare version is pinned.
- Prices are in [src/prices.json](src/prices.json), each with its source page and the date it was read.

## Tests

`npm test` runs 19 tests, 11 of them against fixtures in workerd. One full run on a busy machine failed two of them, and I could not reproduce it. See EXPERIMENTS.md. Background and prior work are in [RESEARCH.md](RESEARCH.md).
