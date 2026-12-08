#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p STL
openscad --hardwarnings -o STL/C02a_carrier.stl -D 'part="carrier"' C02a_Dry_Fit.scad
