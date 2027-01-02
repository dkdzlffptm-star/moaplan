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
        if 2334<=n<=2399 or 23100<=n<=23204: sel.append(k)
print(' '.join(sorted(sel, key=lambda x:(int(x.split(':')[1].replace('v','')), x))))
PY
)
LOG=qa-results/_v23204_units.log
[ -f $LOG ] || : > $LOG
fail=0
for n in $names; do
  if grep -q "^### $n " $LOG; then continue; fi
  out=$(timeout 150 npm run -s "$n" 2>&1)
  rc=$?
  summary=$(echo "$out" | grep "^====" | tail -1)
  if [ $rc -ne 0 ] || echo "$out" | grep -qE "^FAIL|✘|ERROR"; then
    fail=$((fail+1))
    echo "### $n FAIL rc=$rc" >> $LOG
    { echo "$out" | grep -E "^FAIL|✘|ERROR|No such" | head -8; echo "[tail] $(echo "$out" | tail -2 | tr '\n' ' ')"; } >> $LOG
  else
    echo "### $n ok $summary" >> $LOG
  fi
done
echo "단위 $(echo $names | wc -w)종 · 실패 $fail" >> $LOG
