#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p STL
for part in base carrier axle; do
  openscad --hardwarnings -o "STL/C02g_${part}.stl" -D "part=\"${part}\"" C02g_Dry_Fit.scad
done
