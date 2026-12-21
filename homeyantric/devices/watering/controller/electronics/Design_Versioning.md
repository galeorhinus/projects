# Electronics design identification

Scope: watering controller electronics only. Owner approved independent C/B/L/A tracking 2026-12-16 and the descriptive implementation naming below 2026-12-20. Mechanical C02-series identifiers retain their existing meaning. Fully qualify identifiers by subsystem when necessary.

## Preferred implementation identifier

Use `XX-YYY-R##`: two-letter assembly family, three-letter descriptive technology/variation, and two-digit numeric revision (starting R01).

| Family | Meaning | Historical term |
| --- | --- | --- |
| PB | Hand-wired stock protoboard | PROT |
| HA | Factory-fabricated custom PCB designed for hand assembly | HAND |
| FA | Factory-fabricated custom PCB designed for factory assembly (PCBA) | FACT |

| Family | Variant | Meaning |
| --- | --- | --- |
| PB | PPD | Paired-pad protoboard |
| PB | FHG | Five-hole grouped-pad protoboard |
| PB | ISO | Isolated-pad protoboard |
| PB | STR | Stripboard (continuous copper strips) |
| HA, FA | THT | Through-hole technology |
| HA, FA | SMT | Surface-mount technology |
| HA, FA | MIX | Mixed through-hole and surface-mount technology |

Use meaningful alphabetic abbreviations for distinct variants; never use bare A/B/C suffixes or revision letters. Do not reuse a complete family/variant code for unrelated designs. When another independent design shares a technology, register a distinct meaningful three-letter variant code, or obtain owner approval for an extension of the naming format. Do not increment a revision to distinguish parallel alternatives. Technology codes may be shared across families with the same meaning. Each implementation has an independent numeric revision sequence. Revisions indicate changes to that design, not a different assembly process or board topology. Record the actual assembly scope (bare, partial, complete) separately; a shared PCB may support more than one assembly route without becoming a different electrical design. Assign a separate implementation name only when that route is a defined design variant. An identifier does not imply a release.

## Independent engineering records and legacy traceability

| Record | Meaning | Revision trigger |
| --- | --- | --- |
| Circuit (legacy Cnnn Rnn; descriptive C-YYY-Rnn) | Schematic, logical netlist, component specifications, GPIO and external connector electrical pin assignments | Change electrical contract, parts specification or connectivity |
| Bare board (legacy Bnnn Rnn; descriptive B-YYY-Rnn) | Generic protoboard or custom fabricated PCB, outline, hole pattern, copper topology, material/stackup as applicable | Change board definition or fabrication data; new board family for distinct stock/topology |
| Implementation (XX-YYY-Rnn; legacy Lnnn Rnn) | Exact circuit/board revision pair, cut outline, placement, footprints, bridges, routing, assembly drawings | Change physical implementation or referenced revision |
| Optional release (legacy Annn Rnn) | Exact C/B/L revisions and build/qualification references | Change released configuration; allocate only when warranted |

The preferred implementation name is the primary name in new handoffs, discussion and active artifact/directory names. Existing C/B/L IDs remain immutable technical keys. Owner approved migration of active files on 2026-12-20; see [path migration record](Naming_Migration.md) on main for old-to-new paths and exact historical refs. Descriptive circuit/board names are aliases of the underlying records and revisions, not a new design or a requirement to duplicate files. New variants receive descriptive registered aliases; legacy numeric entity IDs may still be reserved as technical keys for compatibility. Use exact `Rnn` revisions independently for circuit, board and implementation; they need not match.

| Preferred implementation | Exact legacy references | State |
| --- | --- | --- |
| PB-PPD-R01 | C001 R01 / B001 R01 / L001 R01 (E006) | Historical reference for current physical build |
| PB-PPD-R02 | C001 R01 logical baseline / B001 R01 / L001 R02 | Provisional Stage 1 as-built reconciliation; connector mapping and Stage 2 audit pending; not qualified |
| PB-FHG-R01 | C001 R01 / B002 R01 / L002 R01 | Provisional five-hole layout, not build-ready |
| HA-THT-R01 | C001 R01 / B005 R01 / L005 R01 (HAND R01) | Separate through-hole digital review; no fabrication/assembly release |
| FA-MIX-R01 | C001 R02 / B003 R01 / L003 R01 | Separate compact PCB review, full factory PCBA option; no fabrication/assembly release |

C-WTR-R01 maps to C001 R01 (integrated watering controller, not restricted to multiple outlets); C-WTR-R02 maps to the existing candidate C001 R02 on the compact PCB review branch. B-PPD-R01 and B-FHG-R01 map to B001 and B002 R01 respectively; B-CMP-R01 and B-THT-R01 map to the compact B003 and through-hole B005 review boards. The variable-voltage C002/B004/L004 R01 reservation is not assigned a preferred implementation code until its board and assembly technology are defined. The [registry](Design_Registry.json) records branch-only references and commit pins. Branch-only work is not merged or released by this naming decision. Consult the current main policy and registry before allocating IDs or continuing work on review branches. Pinned pre-migration commits preserve original filenames and evidence. Review branch migrations are naming-only; they do not merge or release the PCB designs.

A new independent electrical design can use a distinct circuit name. An electrical change increments the circuit revision even if geometry is unchanged; an affected implementation must explicitly reference the new revision and be revalidated. A different physical board or route alone does not increment the circuit. For custom fabricated PCBs board and layout may be tightly coupled; record exact fabrication and layout versions, not a new circuit solely because copper is manufactured rather than hand wired. Stock-board cutting belongs to the implementation, not the stock board definition. Document-only clarifications and regenerated identical exports do not increment design revision; Git records those edits. Never reuse a released revision for changed design content. Track design status independently (reserved, proposal, digitally checked, built, electrically/physically qualified, released). Retain old revisions.

[Design registry](Design_Registry.json) indexes current IDs. New artifacts live under circuits/, boards/, layouts/, and assemblies/ when needed. Active revision directories use preferred identifiers (e.g. circuits/C-WTR-R01 and layouts/PB-PPD-R01). Active E005–E007 artifacts are renamed; earlier E002–E004 studies and historical revisions/releases stay in their original paths. Historical files are recoverable from pinned pre-migration Git revisions; the registry maps active paths without duplicating source/binaries. E-series may continue as development checkpoint IDs, not a single shared design revision counter. New layouts should consume the circuit logical netlist and board copper model independently; compare all terminal nets, verify no split or shorted nets, no illegal occupied holes, pin pitch and cut margins. A net check is not current rating, mechanical fit, EMC or hardware qualification. Existing E006 checker is retained, not refactored by this migration.
