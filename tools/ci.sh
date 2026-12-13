#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
python3 tools/check.py
for lab in labs/[0-9]*; do
  if [ -d "$lab" ]; then
    make -C "$lab" ci
  fi
done
