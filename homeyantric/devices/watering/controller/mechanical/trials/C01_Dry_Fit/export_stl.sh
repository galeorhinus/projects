#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
scad="${OPENSCAD:-openscad}"
if ! command -v "$scad" >/dev/null && [[ -x /Applications/OpenSCAD.app/Contents/MacOS/OpenSCAD ]]; then scad=/Applications/OpenSCAD.app/Contents/MacOS/OpenSCAD; fi
mkdir -p STL
for part in base ear_bridge cartridge pcb_bridge rotor adapter driven axle insert; do
 "$scad" --hardwarnings -D "part=\"$part\"" -o "STL/C01_${part}.stl" C01_Dry_Fit.scad
done
