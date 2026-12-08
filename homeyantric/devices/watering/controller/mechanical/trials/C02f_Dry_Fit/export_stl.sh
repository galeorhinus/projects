#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p STL
for part in base carrier; do
  openscad --hardwarnings -o "STL/C02f_${part}.stl" -D "part=\"${part}\"" C02f_Dry_Fit.scad
done
