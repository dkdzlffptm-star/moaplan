#!/bin/bash
. /workspace/env.sh
cd /workspace/work/moaplan
export LANG=ko_KR.UTF-8
export LC_ALL=ko_KR.UTF-8
names=$(python3 - <<'PY'
import json
d=json.load(open('package.json'))['scripts']
sel=[]
for k in d:
    if not k.endswith(':unit'): continue
    tag=k.split(':')[1].replace('v','')
    if tag.isdigit():
        n=int(tag)
        if 2334<=n<=2399 or 23100<=n<=23137: sel.append(k)
print(' '.join(sorted(sel, key=lambda x:(int(x.split(':')[1].replace('v','')), x))))
PY
)
[ -f qa-results/_v23137_units.log ] || : > qa-results/_v23137_units.log
fail=0
for n in $names; do
  if grep -q "^### $n " qa-results/_v23137_units.log; then continue; fi
  out=$(timeout 120 npm run -s "$n" 2>&1)
  if echo "$out" | grep -q "^FAIL"; then
    fail=$((fail+1))
    echo "### $n FAIL" >> qa-results/_v23137_units.log
    echo "$out" | grep "^FAIL" | head -8 >> qa-results/_v23137_units.log
  else
    tail=$(echo "$out" | grep "^====" | tail -1)
    echo "### $n ok $tail" >> qa-results/_v23137_units.log
  fi
done
echo "단위 $(echo $names | wc -w)종 · 실패 $fail" >> qa-results/_v23137_units.log
