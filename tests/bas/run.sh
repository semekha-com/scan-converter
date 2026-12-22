#!/bin/sh
# Runs the BAS processing module on OneScript with a small stand-in database (no 1C platform needed).
# tests/bas/run.sh [exchange file exported from the cabinet, path inside the project]
cd "$(dirname "$0")/../.." && docker run --rm --network none -v "$PWD":/repo:ro -w /repo --entrypoint oscript evilbeaver/onescript:2.0.2 tests/bas/test.os "$@"
