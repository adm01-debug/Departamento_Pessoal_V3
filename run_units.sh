#!/usr/bin/env bash

set -u

cd /mnt/c/temp/dpv3-425

for f in scripts/autofix/lib.unit.mjs scripts/graphify-local.unit.mjs scripts/automation.unit.mjs; do

  echo "== $f =="

  timeout 300 node "$f" 2>&1 | grep -E "pass|fail" | tail -3

  echo

done

