#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p STL
openscad --hardwarnings -o STL/C02j_axle.stl -D 'part="axle"' C02j_Dry_Fit.scad
openscad --hardwarnings -o STL/C02j_axle_journal_4p0.stl -D 'part="axle"' -D axle_journal_d=4.0 C02j_Dry_Fit.scad
