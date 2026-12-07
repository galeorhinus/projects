# D006 R13 T60 horn adapter — print trial

2026-12-07 | ChatGPT | Base `0bb9f5d4b320d00421e24e4a30acda35547943dc` | H021 Design D v7.2d is still the released baseline; do not substitute this part silently. R13/T60 is a physically unverified trial, not a new assembly release.

## Reason and design

Owner reports the non-geared Ø24 barrel obstructs axial insertion of the servo/horn with the D016 encoder gear already installed. Remove the lower screw-head recess skirt, preserve the existing screw-bearing plane (assembly Z35.2), reduce the remaining non-geared barrel to Ø20, and retain its index notch. Add a trailing-side collar taper to support the first gear-tooth layers in the existing collar-down print orientation. Owner reports printer can handle a 60° overhang; angle is measured from vertical (30° above bed). Taper is adjustable 45–60°; default 60° gives 0.866 mm height. No gear, cradle, rotor, magnet or firmware change.

| Dimension | R12 | Trial R13 T60 |
| --- | ---: | ---: |
| Lower barrel OD | 24 | 20 |
| Printed height | 14 | 10.8 |
| Drive gear OD / teeth | 24 / 28 | unchanged |
| Module / pressure angle | 0.8 / 20° | unchanged |
| Collar bed OD | 21 | 21 |
| Screw holes / PCD | Ø3.2 / 14 | unchanged |
| Straight key engagement at rest | 8.7 | 8.7 |
| Axial clearance at rest / full lift | 1.6 / 0.6 | unchanged, assuming zero central screw-head intrusion |

Nominal radial barrel-to-encoder-tooth clearance: 19.2 − 8.8 − 10 = 0.4 mm. The taper is above the nominal encoder tooth band (Z40.5–43.5) and its Ø24 section is within the drive relief at Z44; collar/cradle radial clearance calculated from the source is at least 0.30 mm. These are ideal aligned envelope calculations, not a swept assembly Boolean or physical clearance measurement. Nominal Ø5.5 screw heads at R7 extend to R9.75, leaving only 0.25 mm to the Ø20 outer radius; check actual head seating and strength before powered operation. Keep the pump disconnected, do not force servo or encoder.

## Source and export

The committed self-contained SCAD is byte-identical to the locally rendered T60 trial (Git blob `8d6afdf59eda7ef67b6cd826e24b35adb63e5178`; SHA-256 `631007fc243b88960f2157a5a2e48d95b55aaafca57c21c3edefc8927ac6dcbb`).

Run from this directory:

```sh
bash export_stl.sh
```

Or run `openscad --hardwarnings -o D006_R13_Horn_Adapter_T60.stl D006_R13_Horn_Adapter_T60.scad`. The default part is adapter, collar face down at Z0. Local validated STL exists in the originating ChatGPT session but was not transferred to GitHub because the connector cannot directly upload the workspace file. Re-export locally; check dimensions and mesh before printing. The locally generated STL SHA-256 is `defe9a91ae46486f834f69e3fb40890fb0b463711ac3f8da5bd14c5bfa09e175`; different OpenSCAD versions/export formats may yield different bytes. Codex may commit a locally regenerated, validated STL alongside this source; record version and checks.

## Digital evidence and physical gate

Local OpenSCAD 2021.01 render log reports a simple solid and no warnings. Reinspection of the actual ASCII STL on 2026-12-07 using trimesh: one connected component, watertight, consistent winding, 5748 triangles, bounds 24 × 24 × 10.8 mm at print Z0, signed volume 2759.864 mm³. No new full assembly interference sweep or structural analysis. Nominal geometry and printability do not establish actual fit.

Print only D006. Inspect slicer tooth layers and taper. Check screw heads fully seat, key entry and axial lift remain free, encoder gear rotates freely and meshes during lowering without forcing, servo fully seats and there is no collar/cradle rubbing throughout the safe travel. Check backlash and torque under supervised pump-disabled conditions. Record physical feedback here and in the active controller handoff. Integrate into v7.2e only after approval; preserve H021 inventory and checksum files.
