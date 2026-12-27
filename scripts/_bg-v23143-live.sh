#!/bin/bash
export PATH="/workspace/.tools/node/node-v22.14.0-linux-x64/bin:$PATH"
export LD_LIBRARY_PATH="/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu:/workspace/.tools/chromedeps/lib/x86_64-linux-gnu:/workspace/.tools/libs/usr/lib/x86_64-linux-gnu:/workspace/.tools/libs/lib/x86_64-linux-gnu"
export PLAYWRIGHT_BROWSERS_PATH="/workspace/.cache/ms-playwright"
export LANG=ko_KR.UTF-8
cd /workspace/work/moaplan
node scripts/v23143-live-shots.mjs > qa-results/_v23143_live_shots.log 2>&1
echo "LIVE_DONE $(date)" >> qa-results/_v23143_live_shots.log
