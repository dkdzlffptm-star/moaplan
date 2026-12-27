#!/bin/bash
export PATH="/workspace/.tools/node/node-v22.14.0-linux-x64/bin:$PATH"
export LD_LIBRARY_PATH="/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu:/workspace/.tools/chromedeps/lib/x86_64-linux-gnu:/workspace/.tools/libs/usr/lib/x86_64-linux-gnu:/workspace/.tools/libs/lib/x86_64-linux-gnu"
export PLAYWRIGHT_BROWSERS_PATH="/workspace/.cache/ms-playwright"
export LANG=ko_KR.UTF-8
export TMPDIR=/workspace/.tmp/screen
cd /workspace/work/moaplan
for i in $(seq 1 40); do
  node scripts/_run-v23144-screen.mjs --conc 2 --budget 280 $(cat qa-results/_v23144_screen_names.txt) >> qa-results/_v23144_screen_bg.log 2>&1
  remain=$(python3 -c "
import json
d=json.load(open('qa-results/_v23144_screen_status.json'))
names=open('qa-results/_v23144_screen_names.txt').read().split()
print(len([k for k in names if not (k in d and d[k].get('ok') is True)]))")
  if [ "$remain" = "0" ]; then break; fi
done
echo "BG_DONE $(date)" >> qa-results/_v23144_screen_bg.log
