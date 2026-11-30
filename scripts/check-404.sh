#!/usr/bin/env bash
# Verify that unknown routes return HTTP 404 and real pages return 200.
# Usage: scripts/check-404.sh https://your-site.netlify.app [extra-real-path ...]
set -u

BASE="${1:-}"
if [ -z "$BASE" ]; then
  echo "Usage: $0 https://your-site.example [extra-real-path ...]"
  exit 2
fi
BASE="${BASE%/}"
shift

fail=0

check() {
  local path="$1" expect="$2"
  local code
  code=$(curl -s -o /dev/null -w "%{http_code}" -L --max-redirs 0 "${BASE}${path}")
  if [ "$code" = "$expect" ]; then
    printf "PASS  %-45s expected %s got %s\n" "$path" "$expect" "$code"
  else
    printf "FAIL  %-45s expected %s got %s\n" "$path" "$expect" "$code"
    fail=1
  fi
}

echo "== Must return 404 =="
check "/this-does-not-exist" 404
check "/abuot" 404
check "/a/b/c/d" 404
check "/file.php" 404
check "/x-$(date +%s)" 404
check "/$(printf 'a%.0s' $(seq 1 200))" 404

echo "== Must return 200 =="
check "/" 200
for p in "$@"; do
  check "$p" 200
done

echo
if [ "$fail" -eq 0 ]; then
  echo "ALL CHECKS PASSED"
else
  echo "SOME CHECKS FAILED: do not submit until fixed"
fi
exit "$fail"
