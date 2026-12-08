#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p STL
openscad --hardwarnings -o STL/C02b_adapter.stl -D 'part="adapter"' C02b_Dry_Fit.scad
