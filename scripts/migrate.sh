#!/bin/bash
# Apply one or more migrations to the remote Supabase project.
# Usage:
#   ./scripts/migrate.sh                      # apply all .sql files in supabase/migrations/
#   ./scripts/migrate.sh 018_new_feature.sql  # apply a specific file

PROJECT_REF="wxjbgjmlmllepsrttqdl"
TOKEN="sbp_fc45122164ad74e6c4dc3b7d6b98bb5e345c28de"
MIGRATIONS_DIR="$(dirname "$0")/../supabase/migrations"

apply_file() {
  local file="$1"
  local name="$(basename "$file")"
  local sql
  sql=$(cat "$file")

  local result
  result=$(curl -s -X POST "https://api.supabase.com/v1/projects/${PROJECT_REF}/database/query" \
    -H "Authorization: Bearer ${TOKEN}" \
    -H "Content-Type: application/json" \
    -d "{\"query\": $(python3 -c 'import json,sys; print(json.dumps(sys.stdin.read()))' <<< "$sql")}")

  if echo "$result" | grep -q '"message"'; then
    echo "❌ ${name}: $(echo "$result" | python3 -c 'import json,sys; print(json.load(sys.stdin).get("message","error"))')"
  else
    echo "✅ ${name}"
  fi
}

if [ -n "$1" ]; then
  # Apply specific file
  file="$MIGRATIONS_DIR/$1"
  if [ ! -f "$file" ]; then
    echo "File not found: $file"
    exit 1
  fi
  apply_file "$file"
else
  # Apply all files in order
  for file in "$MIGRATIONS_DIR"/*.sql; do
    apply_file "$file"
  done
fi
