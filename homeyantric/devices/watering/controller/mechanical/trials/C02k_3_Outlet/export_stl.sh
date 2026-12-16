#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p STL
for p in stator frame rotor cover washer base carrier adapter driven axle insert; do
  openscad --hardwarnings -o "STL/C02k_${p}.stl" -D "part=\"${p}\"" C02k_3_Outlet.scad
done
