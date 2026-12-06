# Design D v7.2d — OpenSCAD assembly

Open `Design_D_v7_2d_Assembly.scad` in OpenSCAD 2021.01 or later, after extracting the entire ZIP. Keep the `lib` folder alongside it. All components use editable native CSG and source-derived polygons, not imported STL meshes.

- F5 previews the assembly. In Customizer, set `part` to `assembly`, `exploded`, or any of the listed Dxxx identifiers. Toggle visibility individually; enable shell or hardware references as needed. `logical_angle` changes the nominal rotor/horn/encoder phase. `rotor_lift` is a visual check only.
- To export a component select its Dxxx ID, F6 render, then File > Export > Export as STL. Each single-component output is in its original print orientation on Z0. `D019` exports one pin; print four. `encoder_print_set` exports the seven encoder pieces. `gear_insert_print_set` exports just the gear and magnet insert. `axle_pins_print_set` exports the accepted R02 axle and four R02 pins. `caps_washer_print_set` exports the three indicated pieces. Individual sleeve and control frame are separate exports.
- All 15 individual STL types are in `STL/`, alongside the encoder and washer/caps combined sets. D017 R02 and D019 R02 replace the R01 axle and pins. All other individual meshes are unchanged from H020 (including D016 R03, D018 R02 and D007 R26). The old four-part print set is retained in H018 only. No need to reprint a part already on hand at the same revision. Check the slicer for the 143 mm tall thin-walled sleeve, overhangs, and bridge behavior. Do not print the assembly mode, which is a visualization, not a manufacturing layout.
- Read `Validation.md` and `H017_Print_and_Assembly_Notes.md` before fabrication. All parts remain prototype fit-test geometry. No 3ds Max installation required. Original MaxScript retained in H017 archive for audit, not duplicated here.

CLI example: `openscad -D 'part="D005"' -o D005_R02_Thrust_Washer.stl Design_D_v7_2d_Assembly.scad`.

H019 fit correction: D007 R26 adds one Ø3.4 screw-tip relief at R28/45°. See Handover.md.

H020 encoder update: enlarged Ø7.55 magnet insert and Ø7.70 gear recess. Journal and axle retained; see Handover.md.

H021 fit confirmation: axle mounting stem Ø3.40, PCB pin stem Ø2.35, journal Ø4.00 unchanged. Existing successful fit-test prints are equivalent to the new R02 parts; no reprint needed.
