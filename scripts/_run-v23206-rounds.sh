#!/bin/bash
. /workspace/env.sh
cd /workspace/work/moaplan
for c in 1 2 3 4; do
  node scripts/qa-pool-run.mjs --only "$(cat qa-results/round21b1-chunk${c}-ids.txt)" --out qa-results/round21b1-c${c}.json --batch v23.206-r21b1-c${c} > qa-results/_v23206_pool_c${c}.log 2>&1
done
for c in 1 2 3 4; do
  node scripts/a10-live-matrix.mjs --only "$(cat qa-results/a10-r34b1-chunk${c}-ids.txt)" --out qa-results/a10-r34b1-c${c}.json > qa-results/_v23206_a10_c${c}.log 2>&1
done
echo DONE > qa-results/_v23206_rounds_done.txt
