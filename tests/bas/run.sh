#!/bin/sh
# Runs the BAS processing module on OneScript with a small stand-in database (no 1C platform needed),
# once with the fields of BAS Accounting 2.1 and once with those of BAS KUP 2.5.
# tests/bas/run.sh [exchange file, path inside the project; tests/bas/sample.json by default]
cd "$(dirname "$0")/../.." || exit 1
file=${1:-tests/bas/sample.json}
bad=0
for conf in acc kup; do
  docker run --rm --network none -v "$PWD":/repo:ro -w /repo --entrypoint oscript evilbeaver/onescript:2.0.2 tests/bas/test.os $conf "$file" || bad=1
done
exit $bad
