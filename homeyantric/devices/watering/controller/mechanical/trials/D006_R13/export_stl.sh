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
"$scad" --version
"$scad" --hardwarnings -o D006_R13_Horn_Adapter_T60.stl D006_R13_Horn_Adapter_T60.scad
echo "Exported $PWD/D006_R13_Horn_Adapter_T60.stl"
