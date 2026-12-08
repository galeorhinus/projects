#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p STL
parts=(base carrier insert)
if [[ "${1:-}" == all ]]; then parts+=(rotor adapter driven axle); fi
for p in "${parts[@]}"; do
  openscad --hardwarnings -o "STL/C02_${p}.stl" -D "part=\"$p\"" C02_Dry_Fit.scad
done
