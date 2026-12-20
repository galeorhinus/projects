# Watering controller electronics — independent power design options

Owner decision, 2026-12-18. Maintain both independent choices in parallel, not as successive circuit revisions. No release, order or build authorized.

| Option | Circuit | Bare board | Layout | Status |
| --- | --- | --- | --- | --- |
| 5V Design | [C001 R02](circuits/C-WTR-R02/README.md) | [B003 R01](boards/B-CMP-R01/README.md) | [L003 R01](layouts/FA-MIX-R01/README.md) | Existing editable routed review, PCB DRC passed (not qualified) |
| Variable Voltage Design | [C002 R01](circuits/C002_R01/README.md) | [B004 R01](boards/B004_R01/README.md) | [L004 R01](layouts/L004_R01/README.md) | Architecture selected; schematic, board geometry and routing pending |

## 5V Design

Existing 45 x 58.5 mm custom PCB review retains its previously proposed single-regulated-5-V input, directly feeding the 5 V pump branch, servo and electronics. The historical pump is rated 12 V, and its reduced-voltage operation remains to be qualified. No converter. **Never apply 12 V to B003.** Existing C001 R01/R02, B001/B002/B003 and L001/L002/L003 remain intact.

## Variable Voltage Design

New independent circuit C002 R01: accepts candidate nominal 5 V or 12 V DC input through separate protected VIN and regulated V5 rails. Pump receives the selected supply voltage; a fixed-output TPS552892 buck-boost stage with external SMD shielded inductor and passives regulates V5 regardless of which supported input is selected, without jumper or bypass. Target up to 5 A at 5 V subject to source current, power, thermal and transient qualification; not an assumed guaranteed output or a 3–36 V board rating. Input and pump must be suitable for each other. See detailed [C002 requirements](circuits/C002_R01/README.md).

Retain eight external connector functions and their pin numbers (J3 and J4 supply-pin voltage semantics are different); retain 44-pin ESP32 sockets, 25.4 mm spacing, GPIO map and 3.3 V sensor supply. Aim to retain existing geometry and both mounting holes if fit, thermal/EMI, access and antenna keepout permit. B004 outline and layer stack not determined.

Both designs remain selectable options; changes to one do not supersede or revise the other. Preserve common peripherals and firmware contracts. Coordinate altered voltage semantics, labeling and enclosure fit before any shared interface approval. No A-series assembly release.

## Next

Develop C002 native KiCad schematic, choose regulator passives/inductor, protection and precise voltage/current/thermal constraints, then implement and independently verify B004/L004. Confirm actual actuator currents and hardware fit and qualify both voltages. Separately close the existing 5V Design review gates.
