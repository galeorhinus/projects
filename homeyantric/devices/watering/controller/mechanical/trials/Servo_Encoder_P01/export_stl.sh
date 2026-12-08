#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
if [[ -n "${OPENSCAD:-}" ]]; then
  scad="$OPENSCAD"
elif command -v openscad >/dev/null 2>&1; then
  scad="$(command -v openscad)"
elif [[ -x /Applications/OpenSCAD.app/Contents/MacOS/OpenSCAD ]]; then
  scad=/Applications/OpenSCAD.app/Contents/MacOS/OpenSCAD
elif [[ -x /Applications/OpenSCAD.app/Contents/MacOS/openscad ]]; then
  scad=/Applications/OpenSCAD.app/Contents/MacOS/openscad
else
  echo "OpenSCAD not found. Set OPENSCAD to the path of its executable." >&2
  exit 1
fi
mkdir -p STL
"$scad" --version
for part in base ear_bridge cartridge pcb_bridge drive driven axle insert; do
  "$scad" --hardwarnings -D "part=\"$part\"" -o "STL/P01_${part}.stl" Servo_Encoder_P01.scad
done
echo "Exported eight trial parts to $PWD/STL"
