# C02k — three-outlet mechanical dry-fit set

2026-12-15 | ChatGPT | Base 7a83ea8b07bca2958e6f9182481c547675900a0a. Owner requests entire latest mechanical assembly with three outlets. C02j source blob 9a6594e4ed0cd0abde5aab14e971806c74ac56ab and H021 source libraries verified against local Git blob hashes. Preserve H021 release and independent variant. Millimetres.

Three equal 120° spaced outlets, one central inlet. Retain H021 physical stator axes 162°, 42°, 282° (logical 0°, 120°, 240° under theta=162-logical_angle). Remove barbs and passages at 102° and 342° and corresponding cover marks. Retain original parking marks; not verified shutoff positions. Existing funnel profiles, rotor, hydraulic mounting, tube/barb interfaces and C02j drive/encoder components unchanged. No firmware change. Coordinate variant-specific outlet calibration before operation; ratio −1 applies to C02 trial only.

## Print set
Eleven individual STL parts: stator (C02k), frame (H021 D002 R09), extended rotor (C01), cover (C02k), thrust washer (H021 D005 R02), common base and carrier (C02g), adapter/driven (C02d 23T), axle (C02j Ø4.1 journal, Ø2.4 pilot, slot3.6×1.3×0.6), raised magnet insert (C02). Enclosure sleeve, end caps and electronics frame excluded because H021 packaging is incompatible and new enclosure not finalized. Complete functional mechanical core only.

## Validation
Native trial blob 1169ae416b9fe61301659a2f5bab765628c57460 and variant selector library blob 867ab542aac66c402d1ea19eccbf249cae32f11f match local rendered source. OpenSCAD --hardwarnings CGAL renders all eleven and assembly CSG exit0. Trimesh4.11.1: every mesh one connected watertight consistently wound solid, positive volume and print Z0 within1e-5. Stator 22808 faces, dimensions90.0126×52×18, volume20578.1467 mm³. At print Z0.2,2,4,7.8,9,12,15,17.5, inlet and three retained port axes open; deleted axes solid through plate and no barbs beyond plate. Sampled retained barb walls present. No pressure, flow, seal, full assembly collision, slicer, print, magnetic or hardware qualification. Do not energize or pressurize until validated. Standard M3/M2.5 socket head constraints retained. Verify axle grip, clearance and sensor field, actual screw lengths and supports.

Run bash export_stl.sh for all eleven individual parts; ZIP and source bundle supplied in chat, binary meshes not committed. Preserve H021 release, firmware and shared interface register; this is an independent mechanical trial, not released replacement.
