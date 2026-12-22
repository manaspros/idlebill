# Selection rule for the wider survey

Written on 2026-12-23, before any of these projects was run. The 13 projects from the earlier experiments are not counted again as new, and do not count against the rule.

## What counts as a project

One deployable Worker: a directory with a Wrangler config and its source. A repository with several Workers can give several projects. Repositories are counted separately.

## Which projects

A project is a candidate if both hold, checked by searching the files next to the config, without `node_modules` and tests:

1. The config declares a Durable Object class in the same Worker, or a queue consumer.
2. The source calls `setAlarm(`, or `schedule(` / `scheduleEvery(` / `queue(` on a Cloudflare Agents SDK object, or exports a `queue` handler.

Candidates come from two lists, in this order.

- **Cloudflare:** every candidate in the `templates`, `agents`, `partykit`, `workers-sdk` (fixtures), `containers-demos`, `workers-chat-demo`, `actors`, `meet`, `computer`, `vibesdk`, `cloudflare-os` and `cloudflare-docs` repositories, and any other `cloudflare/` repository that GitHub code search returns for `setAlarm` or for a queue consumer in a Wrangler config. At most 6 Workers from one repository, taken in alphabetical order of path, so that one repository cannot fill the sample.
- **Community:** repositories found by GitHub search for the topics `durable-objects`, `cloudflare-durable-objects`, `cloudflare-queues` and `cloudflare-workers` with a text match on "alarm", "queue" or "scheduler", at least 10 stars, not a fork, not archived. Taken in order of stars. One Worker per repository, the first candidate by path.

Stop when the lists run out or after about two hours.

## Tried but not run

A project stays in the list, with a reason, if it:

- needs containers, Python or Rust,
- needs a custom build command (community projects only: I do not run their build scripts),
- cannot be installed with `--ignore-scripts` in 3 minutes, or does not bundle,
- cannot reach its alarm or queue without a real outside service or a login I would have to fake.

## Traffic

I read the source and choose the request that leads to the alarm or queue by the shortest route. The same requests are sent for 1 round and for 50 rounds, with `{i}` giving each round its own id where the API takes one. I change the traffic only if requests fail or never reach a handler, not because of a verdict.

Edits to a project are limited to filling in placeholder names, adding a missing empty assets folder, and replacing workspace versions with published ones. Each edit is recorded. Outbound calls get a stub, 503 unless stated. No credentials; where a variable is required it gets the text `test`.

## What is followed up

Everything that fails the default $5 budget at either size, and everything whose projected idle cost at 50 rounds is more than 5 times the cost at 1 round. For each I find the line that causes it and decide between a real defect, a demo simplification, and intended behaviour.
