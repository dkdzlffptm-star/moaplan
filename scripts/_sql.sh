#!/bin/bash
set -euo pipefail
cd /workspace/work/moaplan
TOKEN=$(grep -E '^SUPABASE_ACCESS_TOKEN=' /workspace/.secrets/moaplan.env | cut -d= -f2-)
REF=$(grep -E '^SUPABASE_PROJECT_REF=' /workspace/.secrets/moaplan.env | cut -d= -f2-)
QUERY="$1"
python3 - "$TOKEN" "$REF" "$QUERY" <<'PY'
import json, sys, urllib.request
token, ref, query = sys.argv[1], sys.argv[2], sys.argv[3]
req = urllib.request.Request(
    f'https://api.supabase.com/v1/projects/{ref}/database/query',
    data=json.dumps({'query': query}).encode(),
    headers={'Authorization': f'Bearer {token}', 'Content-Type': 'application/json'},
    method='POST',
)
with urllib.request.urlopen(req, timeout=60) as res:
    print(res.read().decode())
PY
