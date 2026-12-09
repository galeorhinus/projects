#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p STL
openscad --hardwarnings -o STL/C02h_axle.stl -D 'part="axle"' C02h_Dry_Fit.scad
openscad --hardwarnings -o STL/C02h_axle_pilot_2p3.stl -D 'part="axle"' -D axle_journal_d=4.0 -D axle_pilot_d=2.3 C02h_Dry_Fit.scad
