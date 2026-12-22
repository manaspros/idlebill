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
| resolvehq | 1 | ERROR |  |  |  |  |  |  |  | d not resolve "resolve-server/app" worker.ts:1:16: 1 │ import app from "resolve-server/app"; ╵ ~~~~~~~~~~~~~~~~~~~~ To fix this, you can add an entry to "alias" in your Wrangler configuration. For more guidance see: http#bundling-issues 🪵 Logs were written to "wrangler-2026-12-22_22-48-15_820.log"  |
| resolvehq | 50 | ERROR |  |  |  |  |  |  |  | d not resolve "resolve-server/app" worker.ts:1:16: 1 │ import app from "resolve-server/app"; ╵ ~~~~~~~~~~~~~~~~~~~~ To fix this, you can add an entry to "alias" in your Wrangler configuration. For more guidance see: http#bundling-issues 🪵 Logs were written to "wrangler-2026-12-22_22-48-25_988.log"  |
| relay-kit | 1 | PASS | 1x101 | stopped | 59.5s | 1 | 0 | 0.0000 | 2.61 |  |
| relay-kit | 50 | PASS | 50x101 | stopped | 59.8s | 50 | 0 | 0.0000 | 2.60 |  |
| workers-sdk-dev-registry | 1 | PASS | 1x200 (queue) | stopped | 0.3s | 0 | 1 | 0.0000 | 1.20 |  |
| workers-sdk-dev-registry | 50 | PASS | 50x200 (queue) | stopped | 0.3s | 0 | 50 | 0.0000 | 1.20 |  |
| agentpeerchat | 1 | PASS | 1x200 3x201 | stopped | 0.13h | 5 | 0 | 0.0000 | 16.40 |  |
| agentpeerchat | 50 | PASS | 50x200 101x201 | stopped | 0.13h | 250 | 0 | 0.0000 | 19.05 |  |
| shrimpreel | 1 | ERROR |  |  |  |  |  |  |  | .js:14:43: 14 │ ... { tsrStartManifest } = await import("tanstack-start-manifest:v"); ╵ ~~~~~~~~~~~~~~~~~~~~~~~~~~~ To fix this, you can add an entry to "alias" in your Wrangler configuration. For more guidance see: http#bundling-issues 🪵 Logs were written to "wrangler-2026-12-22_22-52-44_103.log"  |
| shrimpreel | 50 | ERROR |  |  |  |  |  |  |  | .js:14:43: 14 │ ... { tsrStartManifest } = await import("tanstack-start-manifest:v"); ╵ ~~~~~~~~~~~~~~~~~~~~~~~~~~~ To fix this, you can add an entry to "alias" in your Wrangler configuration. For more guidance see: http#bundling-issues 🪵 Logs were written to "wrangler-2026-12-22_22-52-56_515.log"  |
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
| durabcast | 1 | ERROR |  |  |  |  |  |  |  | d/server/server\\entry.rs:270","message":"Worker \"core:entry\"'s binding \"MINIFLARE_PROXY:core:idlebill-control:WORKER\" refers to service \"core:user:durabcast-test\" with a named entrypoint \"__IdlebillControl\", but \"core:user:durabcast-test\" has no such named entrypoint.","context_depth":0}  |
| durabcast | 50 | ERROR |  |  |  |  |  |  |  | d/server/server\\entry.rs:270","message":"Worker \"core:entry\"'s binding \"MINIFLARE_PROXY:core:idlebill-control:WORKER\" refers to service \"core:user:durabcast-test\" with a named entrypoint \"__IdlebillControl\", but \"core:user:durabcast-test\" has no such named entrypoint.","context_depth":0}  |
| git-on-cloudflare | 1 | PASS | 1x200 (queue) | stopped | 0.2s | 0 | 1 | 0.0000 | 6.20 |  |
| git-on-cloudflare | 50 | PASS | 50x200 (queue) | stopped | 0.2s | 0 | 50 | 0.0000 | 6.20 |  |
| komodo-alert | 1 | PASS | 1x200 | stopped | 0.03h | 3 | 0 | 0.0000 | 8.14 |  |
| komodo-alert | 50 | PASS | 50x200 | stopped | 0.03h | 104 | 0 | 0.0000 | 8.10 |  |
| hookforms | 1 | PASS | 1x200 (queue) | stopped | 0.22h | 0 | 5 | 0.0000 | 3.60 |  |
| hookforms | 50 | PASS | 50x200 (queue) | stopped | 0.21h | 0 | 250 | 0.0000 | 3.60 |  |
| usend | 1 | PASS | 1x201 | stopped | 1.00h | 3 | 0 | 0.0000 | 8.50 |  |
| usend | 50 | PASS | 30x201 20x429 | stopped | 1.00h | 61 | 0 | 0.0000 | 5.94 |  |
