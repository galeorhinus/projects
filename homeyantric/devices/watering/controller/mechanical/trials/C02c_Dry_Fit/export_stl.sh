#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p STL
openscad --hardwarnings -o STL/C02c_adapter_BENCH_ONLY.stl -D 'part="adapter"' C02c_Dry_Fit.scad
