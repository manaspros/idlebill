#!/bin/sh
# Same fixtures on the real clock, to check the virtual one. Takes 5 minutes.
d=experiments/raw/calibration; mkdir -p $d
R='POST /v1/memory {"id":"m{i}"}'
rt() { f=$1; t=$2; shift 2; node dist/cli.js fixtures/$f/wrangler.jsonc --real-time --max-real $t --json "$@" </dev/null > $d/$f.real.json 2>&1; }
vt() { f=$1; w=$2; shift 2; node dist/cli.js fixtures/$f/wrangler.jsonc --window $w --json "$@" </dev/null > $d/$f.virtual.json 2>&1; }
rt runaway-onstart 300s & rt ok-alarm-backoff 300s & rt ok-alarm-throws 200s & rt ok-queue-dlq 150s & rt runaway-queue 30s --request "$R" &
wait
vt runaway-onstart 300s; vt ok-alarm-backoff 300s; vt ok-alarm-throws 200s; vt ok-queue-dlq 150s; vt runaway-queue 30s --request "$R"
