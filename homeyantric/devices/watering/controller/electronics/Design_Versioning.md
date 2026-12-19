# Electronics design identification

Approved by owner 2026-12-16. Scope: watering controller electronics only; mechanical C02-series identifiers retain their existing meaning. Fully qualify identifiers by subsystem when necessary.

| Family | Meaning | Revision trigger |
| --- | --- | --- |
| Cnnn Rnn | Electrical design: schematic, logical netlist, component specifications, GPIO and external connector electrical pin assignments | Change electrical contract, parts specification or connectivity |
| Bnnn Rnn | Bare board: generic protoboard or custom fabricated PCB, outline, hole pattern, copper topology, material/stackup as applicable | Change board definition or fabrication data; new board family for distinct stock/topology |
| Lnnn Rnn | Implementation of one exact C and B revision: cut outline, placement, footprints, bridges, wire/trace routing, assembly drawings | Change physical implementation or referenced revision; a new board family gets a new layout ID |
| Annn Rnn | Optional released assembly configuration, exact C/B/L revisions and build/qualification references | Change released configuration; do not allocate until an actual release is warranted |

Use three-digit entity IDs and two-digit revisions, starting R01; directories use e.g. C001_R01. A new independent electrical design (e.g. direct single-outlet) can use a new C ID. An electrical change increments C revision even if geometry is unchanged; an affected layout must explicitly reference the new revision and be revalidated. A different physical board or route alone does not increment C. For custom manufactured PCBs B and L may be tightly coupled; record exact fabrication and layout versions, not a new C solely because copper is manufactured rather than hand wired. Stock-board cutting belongs to L, not the stock B definition. Document-only clarifications and regenerated identical exports do not increment design revision; Git records those edits. Never reuse a released revision for changed design content. Track design status independently (reserved, proposal, digitally checked, built, electrically/physically qualified, released). Retain old revisions.

[Design registry](Design_Registry.json) indexes current IDs. New artifacts live under circuits/, boards/, layouts/, and assemblies/ when needed. Legacy E-series files remain in their original locations so existing scripts and links continue to work; the registry and revision READMEs map them without duplicating source/binaries. E-series may continue as development checkpoint IDs, not a single shared design revision counter. New layouts should consume the circuit logical netlist and board copper model independently; compare all terminal nets, verify no split or shorted nets, no illegal occupied holes, pin pitch and cut margins. A net check is not current rating, mechanical fit, EMC or hardware qualification. Existing E006 checker is retained, not refactored by this migration.

## HAND R01 · 2026-12-19 · Codex

Base `b6cc58440096b4118f4d1082c692aed6cc524654`. Use HAND for hand-assembled custom layouts. HAND R01 maps to L005 R01 on B005 R01. The name complements the existing IDs. Keep the hand layout, protoboards and factory designs on independent revision tracks. The separate review branches already use B003/L003 and B004/L004, so this checkpoint reserves neither pair again.
