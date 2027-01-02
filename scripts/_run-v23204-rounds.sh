#!/bin/bash
. /workspace/env.sh
cd /workspace/work/moaplan
rm -f qa-results/_v23204_rounds_done.txt
for c in 1 2 3 4; do
  node scripts/qa-pool-run.mjs --only "$(cat qa-results/round20b10-chunk${c}-ids.txt)" --out qa-results/round20b10-c${c}.json --batch v23.204-r20b10-c${c} > qa-results/_v23204_pool_c${c}.log 2>&1
done
for c in 1 2; do
  node scripts/a10-live-matrix.mjs --only "$(cat qa-results/a10-r33b4-chunk${c}-ids.txt)" --out qa-results/a10-r33b4-c${c}.json > qa-results/_v23204_a10_c${c}.log 2>&1
done
echo DONE > qa-results/_v23204_rounds_done.txt
