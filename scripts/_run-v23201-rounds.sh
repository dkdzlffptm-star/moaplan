#!/bin/bash
export PATH="/workspace/.tools/node/node-v22.14.0-linux-x64/bin:$PATH"
cd /workspace/work/moaplan
rm -f qa-results/_v23201_rounds_done.txt
for c in 1 2 3 4; do
  node scripts/qa-pool-run.mjs --only "$(cat qa-results/round20b7-chunk${c}-ids.txt)" --out qa-results/round20b7-c${c}.json --batch v23.201-r20b7-c${c} > qa-results/_v23201_pool_c${c}.log 2>&1
done
for c in 1 2; do
  node scripts/a10-live-matrix.mjs --only "$(cat qa-results/a10-r33b1-chunk${c}-ids.txt)" --out qa-results/a10-r33b1-c${c}.json > qa-results/_v23201_a10_c${c}.log 2>&1
done
echo DONE > qa-results/_v23201_rounds_done.txt
