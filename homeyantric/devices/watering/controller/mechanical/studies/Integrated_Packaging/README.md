# Design D — integrated 3D packaging study

2026-12-07 | ChatGPT | base `672de87b366b64706bc114f245311eaa7671adc8`. Owner asked to reconsider servo orientation, relocate pump into the pocket between servo and encoder, and compare protoboard positions using elevation as well as plan. This is an envelope study, not printable geometry or a new release. P01 remains untouched.

## Inputs and method

- H021 selector, frame and cover: actual released STL vertices from verified archive SHA256 `4707573f6ae6cdc6856ab62aaac772eae070091523aff24315117cdec92e7296`. H021 assembly source Git blob matches `4ba2f1a1d61c851af99e029e3818bc9b7a4dfddd`. Inverse print transforms used for plan hulls; retain existing selector datum. Core hull spans Z0–29; stator hull Z−8–0, with integrated old pump extension out to X64.013; lower plumbing represented by R25 Z−38…−8, includes barbs reaching Z−18. The no-wing presets assume hypothetical local stator support removal (X>28.2); not a fabrication change or a proven hydraulic modification.
- Servo envelope 40×20×40.4 at Z51.75–92.15, original ear seat Z61.25; P01 near/far supports and removable ear bridge represented by rectangular envelopes. Drive/driven Ø35, 32.5 centers, 26:26, Z40–44. Compact future encoder-cartridge reservation R20.5 at Z29–46.7 (NOT existing P01's 68 mm-wide flange geometry). Reserve swept 5.5 mm radial retreat and Ø35 vertical servo gear extraction with cover removed. Fixed carrier reservations are exclusion envelopes, not solid components or tested mounting geometry.
- Pump reference Ø33.2, Z−6.1…88; candidate mounting/plumbing reserve R19.6 at Z−28…88. Actual inlet/outlet fittings, mounting and hose routing unmeasured.
- ESP32 measured overall length 63.79 mm, nominal 28 mm width; candidate removable populated protoboard/tray 75×45×25, combined 92×45×25 bounding reserve includes connector/antenna end space (not a verified RF keepout). Actual wiring, components, USB insertion and panel openings pending. Separate 45×30×20 power electronics reserve, not measured hardware. Flow sensor, cable bend radii, external connector dimensions and electrical/wet partition geometry not modeled.
- Screened 60 orientation/wing combinations: servo 0/42/90/180/270°, encoder offset ±75/90/105°, with/without old wing. Pump positions on 5 mm XY grid −70…70, at least 35 mm from origin; board centers on 5 mm grid −75…75; multiple elevations and orthogonal board permutations; retained wing and trimmed scenarios separately. Sampled plane polygons with Z intervals; 2 mm nominal separation along Z or between plan footprints, 3 mm outside plan margins. Score XY area + 0.5×|W−D|, then look for power reserve in top candidates. Counts 150,392,910 feasible pump/board combinations across evaluated grids (not unique layouts; some parameter combinations may repeat). Not continuous/global optimization or full solid collision proof. Encoder support envelope must be redesigned to fit.
- Bottom Z−41 and top Z98 give 139 mm; assumes 20 mm under barb tips plus 3 mm bottom allowance and 5.85 mm over servo reference including top panel. Lower floor and top wiring clearance remain conditional; no actual tubing bend or hose routing qualification.

## Candidate results

Exact study bounds (mm), bounding rectangular volume (L); display estimates round each dimension outward. Best sampled candidate per category with power reserve.

|Preset|Board configuration|Wing|Servo / encoder deg|Pump XY|Board XYZ extents|Board centre XY; bottom Z|Envelope W×D×H|L|
|---|---|---|---|---|---|---|---|---:|
|0|Lower horizontal|Keep|42/327|−5,−50|45,92,25|55,−15; 2|121.40×110.34×139|1.862|
|1|Upper horizontal|Keep|180/75|−35,45|45,92,25|45,20; 67|128.10×98.50×139|1.754|
|2|Portrait vertical|Keep|90/0|45,45|45,25,92|0,55; −35|96.60×115.50×139|1.551|
|3|Landscape vertical|Keep|90/0|45,−45|92,25,45|20,45; −35|98.00×128.10×139|1.745|
|4|Lower horizontal|Trim hypothetical|42/147|0,50|45,92,25|−55,15; −27|120.44×111.13×139|1.860|
|5|Upper horizontal|Trim hypothetical|42/297|−50,15|92,45,25|−20,−45; 67|113.35×108.24×139|1.705|
|6|Portrait vertical|Trim hypothetical|0/90|45,40|25,45,92|55,−5; −35|115.50×93.10×139|1.495|
|7|Landscape vertical|Trim hypothetical|42/297|−50,10|92,25,45|−15,−45; −35|113.35×98.24×139|1.548|
|8|User pocket lower horizontal|Keep|90/180|−35,45|45,92,25|55,5; 2|142.00×112.60×139|2.222|
|9|User pocket upper horizontal|Keep|90/180|−35,45|45,92,25|45,5; 50|132.00×112.60×139|2.066|
|10|User pocket portrait|Keep|90/180|−35,45|45,25,92|35,45; −35|128.51×112.60×139|2.011|
|11|User pocket landscape|Keep|90/180|−35,45|25,92,45|40,5; 48|128.51×112.60×139|2.011|

Preferred preset 2: mirrored encoder/pump pocket relative to owner's illustration; keep H021 stator and old pump-support extension for now. Servo 90°, encoder 0°, pump (45,45), tray reserve (0,55) Z−35..57, power reserve (−3.5,48) Z68..88. Housing bounds X−29..67.6, Y−45..70.5, Z−41..98. About 40% smaller rectangular volume than earlier P01 estimate 145×120×149, but not a new released shell. Removing old wing saves only ~3.6% in best portrait result (compare 2/6), not worth doing before hardware review. Left-pocket variant 10 remains available for comparison. Plan projections intentionally overlap if Z-separated.

## Study use and validation

Open `Integrated_Packaging_Study.scad`; choose layout 0–11 in Customizer, or 12 for manually set parameters. Custom shell bounds must also be adjusted manually; no live optimizer/collision solver. View iso/plan/front/right or standard OpenSCAD orthographic views. Toggle shell wireframe, service volumes, other reserves and actual selector; flip board to compare USB/antenna orientation. Blue selector, gray pump/servo, orange gears, green electronics, purple removable bridge/power reserve, translucent clearances. Original hydraulic source modules reused via relative library path. This visualization must not be exported for manufacturing.

OpenSCAD 2021.01 CSG compile passed for all 12 presets and default custom layout with `--hardwarnings --camera=0,0,0,62,0,35,450`; echoed shell extents match study. Initial CLI camera auto-centering warning resolved by explicit camera option, no geometry change. Source SHA256 `185f89752a9e1640811e1e4fb367b37ffb7af153dafbf8e44b4b20b7066a7906`, Git blob `0c4c8fe9c388daec4f58b5627e0f0404befb7708`. CSG evaluation and slab-envelope search only; no full CGAL assembly render, hardware, printed-part or service motion validation. Original P01 design would not fit these envelopes unchanged.

Next: owner selects preferred layout; physically measure pump fittings, populated protoboard, plugs, flow sensor and tubing bend; design compact common base, independent encoder cartridge and pump bracket around them; preserve existing three selector mounting axes and hydraulic outlet datum independently of servo angle. Verify actual fasteners, cartridge/retraction, lift, wiring, service access, RF keepout, wet/dry barrier, tube bends and panel clearance before fabrication. No new firmware ratio or GPIO changes, no shell size frozen.
