#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p STL
openscad --hardwarnings -o STL/C02e_base.stl -D 'part="base"' C02e_Dry_Fit.scad
