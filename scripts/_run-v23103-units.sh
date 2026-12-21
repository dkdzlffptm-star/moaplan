#!/bin/bash
cd /workspace/work/moaplan
export LANG=ko_KR.UTF-8
export LC_ALL=ko_KR.UTF-8
names=""
for n in $(seq 2334 2399); do names="$names verify:v${n}:unit"; done
names="$names verify:v23100:unit verify:v23101:unit verify:v23102:unit verify:v23103:unit"
: > qa-results/_v23103_units.log
fail=0
for n in $names; do
  out=$(timeout 120 npm run -s "$n" 2>&1)
  if echo "$out" | grep -q "^FAIL"; then
    fail=$((fail+1))
    echo "### $n FAIL" >> qa-results/_v23103_units.log
    echo "$out" | grep "^FAIL" | head -8 >> qa-results/_v23103_units.log
  else
    tail=$(echo "$out" | grep "^====" | tail -1)
    echo "### $n ok $tail" >> qa-results/_v23103_units.log
  fi
done
echo "단위 $(echo $names | wc -w)종 · 실패 $fail" >> qa-results/_v23103_units.log
