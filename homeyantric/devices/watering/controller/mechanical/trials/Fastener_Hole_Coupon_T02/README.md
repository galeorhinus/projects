# M2.5 / M3 PETG hole calibration coupon T02 — compact
2026-12-22 | ChatGPT | base 21eb0c0b77a7398d23028bd50bc764bb117a935d.

Owner requests a thinner, more compact coupon to reduce printing time and material. T02 retains all 24 nominal diameters (0.1 mm increments), Ø9 bosses and 6 mm blind pilot depth; 78×40×6.8 mm envelope, 2.4 mm deck/clearance thickness, 0.8 mm boss floor, 0.4 mm engraved labels. CAD volume 9682.622 mm³ (59.9% less than T01); direct OpenSCAD render and mesh checks passed. Thinner clearance plate and boss floor are for fit screening only; actual P11 mounting thickness and strength remain to be checked. Physical/slicer results pending, no finalized hole standards or released interface change.

## Print and test
Use the same PETG, 0.4 mm nozzle if that is the normal installed nozzle, walls, XY/hole compensation, flow and first-layer settings as the actual parts. Print entry face down and flip. No drilling, reaming, or tapping before fit tests. Test M2.5 TAP 2.0–2.4, CLR 2.5–3.1; M3 TAP 2.5–2.9, CLR 3.0–3.6. Nominal CAD dimensions, actual holes may be undersized. For TAP start largest and work smaller with actual hand-driven screws; do not bottom out in the 6 mm blind hole (0.8 mm floor), inspect stripping/cracking and reinsertion; CLR smallest reliably free-passing hole plus appropriate tolerance. Record results and print settings. T02 is a diameter-screening tool, not a torque or strength qualification; validate passage in actual part thickness and separately test horizontal holes. Existing P11 2.6 pilot/3.4 clearance unchanged.

## Digital export
Direct OpenSCAD 2021.01 CGAL render completed, simple solid. Binary STL delivered locally: 47,536 triangles, 23,742 unique vertices, zero degenerate faces or nonmanifold edges, consistent winding, one connected component. Nominal bounds 78×40×6.8, volume 9682.622 mm³. Z=1 section confirms all 24 nominal diameters within 0.001 mm; Z=2.5 and 5.9 verify ten pilots, Z=6.1 no open holes. SHA256 0bdf3c210341d026229f3e65b72c30f742ee613bb220be4a3132f3712b1e1588. No physical or slicer qualification.

## Owner physical fit results — 2026-12-22
Owner reports M2.5 pilot 2.4 mm, M2.5 clearance 2.9 mm, M3 pilot 2.9 mm, M3 clearance 3.4 mm and approves these as the project's PETG CAD hole standards. This supersedes the earlier pending physical fit status, not the unqualified strength/slicer details. See [FS01](../../../../docs/Fastener_Hole_Standards.md) for scope and limitations. No changes to the coupon geometry or existing controller parts.
