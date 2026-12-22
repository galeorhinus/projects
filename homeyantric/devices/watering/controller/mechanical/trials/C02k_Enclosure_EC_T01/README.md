# C02k EC T01 — dry-end PCB carrier fit coupon

2026-12-21 | ChatGPT | implementation base `039dd91bc06dee647e0f7b46162f56b1925e86de`.

Owner directs a provisional **95 × 70 mm outer cross-section** for the compact C02k enclosure and a PCB-fit coupon before full cap CAD. This supersedes using the stale L01 106 × 73 mm face for design, but does not freeze the lid, enclosure or mounting interface. C02g base measured digitally 90.0126 × 61.1506; C02k retains 100° encoder, 42° servo, shell-aligned PCB and 23:23 drive. A 95 × 70 outer target still requires full C02k/pump/sensor/connector/hose clearance verification. Cross-tank integrated-lid architecture and latest L02-T04 rim geometry remain separate, unchanged.

## Owner measurements and provisional coupon dimensions (mm)

- PB-PPD-R02 populated protoboard: 70 long, irregular cut width 48.6–50.2, nominal 1.6 thick; 4.8 unobstructed edge margins on both 70 mm sides, minimal connector overhang (allow a few mm). Component face 25 and rear solder/diode face 12.5 measured from their respective board surfaces: stack 39.1. With 3 nominal clearance each side, internal axial target46 plus 3 cap =49; this replaces the earlier provisional 35+3 estimate; final integration pending.
- Opposed slot roots50.8, slot height2.0, lip engagement3.0, wall2.4, upper lip2, rear board underside15.5 from cap inner face. Coupon PETG base3, full width55.6, length28 (20 active lip, 8 tab extension), height22.5. No actual full cap, fastener, connector, hydraulic, housing or disk geometry revised.
- Nominal total width clearance0.6 at widest, 2.2 at narrowest; worst lateral shift retains 0.8 theoretical engagement on opposite side; fit and possible compliant shim pending.
- Two sacrificial PLA strips occupy upper-lip slot voids, root relief0.1, direct zero-Z-gap contact to PETG roof and lower ledge, raised tabs outside active lip. Printed together on shared nozzle; purge sufficiently, no purge into structural PETG. Part names preserve coordinate placement: PLA starts at Z18.5 on PETG ledges. Generic 3MF includes two material meshes in one component assembly but is not a tested printer profile. If importer merges them, import both aligned STLs together as parts, not separately placed. No generated supports intended; verify slice.

## Reproduce and validate

From the trial directory, create print/ and export the PETG and PLA modes as binary STLs with identical origin. Use OpenSCAD `openscad --hardwarnings --export-format binstl -o print/C02k_EC_T01_PETG_Coupon.stl -D 'part="PETG"' C02k_EC_T01_PCB_Fit_Coupon.scad` and equivalent PLA command. Run `python3 validate_and_pack.py` from the trial directory to check both STLs and create the generic 3MF. Binary files delivered separately, not in Git.

Digital result: CGAL simple PETG one solid72 triangles, volume9981.5985 mm³, bounds 55.6×28×22.5 at Z0; PLA two solids40 triangles total, volumes223.29997 and223.29982 mm³; bounds x2.5..53.1 y0..28 z18.5..23.5. STL edge pairing, winding, connected components, positive volumes and nondegenerate faces verified. CGAL intersection shows contact faces only (one exterior volume; no volumetric intersection). Generic 3MF ZIP/XML and two component references checked. PETG SHA256 3d44743899e65e19f465417bddc8065e3acc563b0c0f0ea8a71686205aa3d033; PLA f2d7dfaac754877045b1232ddcb809312d5ec2f751a94cb33d3bdc9d3668b223. No physical fit, slicer import, material release, load or powered validation.

Next: print coupon PETG + PLA, cool, pull tabs and clean slots, slide disconnected PCB without forcing; verify widths, solder/diode clearance, play and lip strength; then design full cap and integrate actual C02k, pump, flow sensor and lid. No change to released H021, firmware or hydraulics.

## Owner correction — 2026-12-22
The unobstructed 4.8 mm margins are on the two **short (~50 mm) edges**, not the long 70 mm edges as assumed above. EC T01 remains a historical slot-profile coupon only; its opposed root spacing does not represent the corrected board mount. Rotate rail engagement 90 degrees within the board plane, preserving USB dryward orientation. Candidate root spacing 70.6 mm is provisional pending actual length and fit; check USB and connector access, and revise rear wiring envelope to reflect the corrected margins. No new CAD or print approval.
