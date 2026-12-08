#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p STL
parts=(base carrier adapter driven)
if [[ "${1:-}" == all ]]; then parts+=(rotor axle insert); fi
for part in "${parts[@]}"; do
  openscad --hardwarnings -o "STL/C02d_${part}.stl" -D "part=\"${part}\"" C02d_Dry_Fit.scad
done
