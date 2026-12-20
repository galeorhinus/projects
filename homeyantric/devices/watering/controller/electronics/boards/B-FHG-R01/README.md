# B-FHG-R01 — five-hole grouped-pad protoboard

Legacy technical key: B002 R01. See [naming policy](../../Design_Versioning.md).

Registered 2026-12-16 from owner's two listing screenshots. Nominal stock size 100 × 150 mm; advertised double-sided. Photo shows six banks of horizontal five-hole connected pads separated by five interior longitudinal bus strips; edge pad/rail topology, bus continuity and exact count/pitch need confirmation on actual hardware. Nominal 2.54 mm pitch is an assumption until measured. If confirmed, repeating bank-plus-bus pitch is 15.24 mm. Do not assume electrical continuity through plating or that any edge holes join a bus without checking. Record actual thickness, hole/rail dimensions, complete grid, edge geometry and both-side continuity before generating the authoritative board model. Five-hole rows differ electrically from B001's paired pads; do not reuse B001 coordinates or net checker topology.

Owner intends a 70 × 50 mm cut for a second controller. The cut is part of L002, not this stock board definition. No finalized cut lines or physical model; no copper measurements, build or purchase implied. Preserve whole pad groups or explicitly model severed copper, both faces and edge clearance. No actual image files imported in this checkpoint; photo evidence is owner-supplied in conversation.

## Photo-derived model — 2026-12-16

[Model](model.json) and [stock drawing with candidate cut](stock.svg). Counted 55 rows in the listing image; core has 35 columns (six banks × five holes + five bus columns). Nominal grid pitch 2.54 mm; origin is a drawing approximation only. Edge pads omitted from usable core; not assigned electrically. Verify on physical board before cutting. Generator resides in [L002](../../layouts/PB-FHG-R01/generate.js).
