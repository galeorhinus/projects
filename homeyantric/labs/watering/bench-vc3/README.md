# VC3 — combined bench firmware (valve, pump and scale on one port)

Claude, 2026-12-21, base `d5b0e6e6`. **Review branch `watering/vc3-combined-bench`.** Flashed 2026-12-21 (owner approved) to ESP32-S3 MAC 98:88:E0:04:4A:00; first boot checks below. Encoder, servo and pump not yet tested with VC3.

For the integrated controller board (PB-PPD-R02), where one ESP32-S3 has the AS5600 encoder (J6), servo (J2), pump MOSFET (J4) and HX711 scale (J1). A USB port can be opened by one program only, so the workbench needs one firmware that speaks both protocols on one port. Design: ChatGPT's 2026-12-21 combined Stage 1 firmware proposal in [the watering handoff](../../../devices/watering/handoff/Handover.md).

## What it is

- **Valve and pump: VC2, unchanged.** This project compiles [`../valve-commission/main/bench.c`](../valve-commission/main/bench.c) and `model.c` with `VC3=1`. Three `#ifdef VC3` hooks add weighing; without the flag the preprocessed VC2 source differs only in the line numbers the error-check macros print. Every VC2 rule still holds: pump and servo never together, everything off at boot, `VC1 OFF` stops all, board-enforced pump deadline, 1 s host lease. `VC1 VERSION` answers **VC3**.
- **Weighing: WT1 protocol 1, unchanged lines and commands** ([`main/weigh.c`](main/weigh.c), ported from [`../weight-test/main/weight_test.c`](../weight-test/main/weight_test.c), which is unchanged). HX711 on GPIO5 DT / GPIO6 SCK, average 10, timeout 500 ms.
- **One serial reader** (the valve loop). Lines starting `WT1 ` go to the weighing channel and are answered `WT1 ACK …`; they **do not renew the actuator lease**, so only valve-link traffic keeps a held pulse, the encoder stream or a pump run alive. Everything else is VC2.
- **Separate HX711 task, pinned to core 1, priority 5, 1 ms poll** (`CONFIG_FREERTOS_HZ=1000`; the valve loop's 20 ms period is unchanged because it uses `pdMS_TO_TICKS`). So bounded I2C waits, servo refills and USB output on the valve loop (core 0) never delay a conversion read, and a missing or faulty HX711 (timeouts) never blocks valve or pump safety. A missing encoder never stops weighing. Monitor state is shared under a mutex; each line is printed with one call outside it.
- **Output on the port:** VC1 STATE (10 Hz) and, while leased, VC1 E (per `RATE`), plus WT1 S (each conversion, about 10 Hz) and WT1 H (2 Hz).
- **Line endings:** as VC2, a line ends with `\n` and a `\r` makes the line invalid. (Standalone WT1 also accepted `\r`.) The workbench sends `\n`.

## Workbench

Connect in **USB · real valve** mode as usual. When the board answers VC3, the **Weighing** tab shares the valve link's port automatically (pill: *Connected · VC3 via valve link*); its own Connect button is disabled. If the encoder is not answering, the valve link refuses as before and says so; the Weighing tab can then connect to the same board on its own for weighing only. The valve and weighing boards of the older two-board setup (VC2 + WT1) still work as before. Tests: [`workbench-vc3-smoke.py`](../../servo-center/tests/workbench-vc3-smoke.py) (fake VC3 port).

## Build

    source ~/esp/esp-idf/export.sh
    D=<scratch dir>
    idf.py -B "$D/build" -D IDF_TARGET=esp32s3 -D SDKCONFIG="$D/sdkconfig" build

ESP-IDF v5.2.2. Standalone VC2 (`../valve-commission`) and WT1 (`../weight-test`) build the same way and remain the recovery images.

## Flashing (operator approval required)

Not flashed. Proposed first run, only after approval, on a known-good carrier (not the quarantined board with 1.9 Ω 3V3–GND): USB only with J3 disconnected; servo, pump and AS5600 cables disconnected; then check boot-off (gate 0 V), WT1 telemetry with J1, then AS5600 with J6, then P05/P06 loaded tests one at a time. Flashing the app does not erase NVS, so a valve calibration stored by VC2 on the same ESP32 (namespace `vc1`) stays.

## Test status (2026-12-21)

| Check | Result |
|---|---|
| VC3 ESP32-S3 build | PASS, no warnings; 0x4c450 bytes, 70 % of the app partition free |
| VC2 standalone build | PASS, 0x4b650 bytes (same size as before); preprocessed `bench.c` identical apart from error-check line numbers |
| WT1 standalone build | PASS, 0x2e040 bytes |
| Host tests | valve `tests/targets.c` PASS; `test_hx711.c` PASS |
| Workbench | new `workbench-vc3-smoke.py` PASS; weighing, USB, pump, simulator, commission, browser smoke tests, profile and WT1 model tests, WT1 dashboard smoke PASS |
| Flash, 2026-12-21 | Owner approved. MAC 98:88:E0:04:4A:00 (the WT1 bench ESP32, previously running WT1), /dev/cu.usbmodem14401. Bootloader, partition table and app written, all hashes verified |
| First boot, 2026-12-21 (Claude, read-only commands; setup assumed USB only with actuator and encoder cables off, as requested, not seen) | `VC1 VERSION` → VC3; `PUMP GET` → off, 0 runs; `VC1 CAL NONE` (no valve calibration on this ESP32); WT1 INFO 1 5 6 10 500; in about 9 s: 100 WT1 S, HX711 OK at 10.86 Hz, 0 timeouts / invalid / saturated, raw about 183 220 counts; VC1 STATE about 10 Hz with no encoder tracking (no AS5600 connected); VC1 E about 25 Hz instead of 50 because each loop waits out the I2C timeout without an encoder (same as VC2); no panic or reset |
| Outlet count in the calibration record (branch `watering/outlet-count`, not flashed) | VC3 build PASS, no warnings, 0x4c730 bytes, 70 % free; VC2 build PASS, 0x4b950 bytes; host tests PASS (version 2 round trip, three-outlet record, version 1 text and NVS blob upgrade, rejected counts) |
| Flash of the outlet-count build, 2026-12-22 | Owner approved. Rebuilt from `watering/outlet-count` a6ee1221 (0x4c730, no warnings). MAC 98:88:e0:04:4a:00 confirmed by `read_mac` first, now on /dev/cu.usbmodem14301. Bootloader, partition table and app written, all hashes verified; NVS not erased |
| Boot after that flash, 2026-12-22 (Claude, read-only commands plus `VC1 OFF`) | `VC1 VERSION` → VC3; `PING` → PONG; WT1 INFO 1 5 6 10 500; HX711 OK about 10.87 Hz, 0 timeouts. `VC1 STATE` shows the encoder tracking (continuous 1, raw 362, AGC 53), so the AS5600 now answers on J6. `VC1 CAL GET` → `2 1 5 561 1727 2 2400 358 1 2727 500 2500 561 1059 1502 1955 2400 1797910628 4554fec6`: a commissioned **five-outlet** calibration saved 2026-12-21 21:37 CST under the earlier VC3 build (version 1 record), now read back as version 2 with outlets 5. That is the first hardware run of the version 1 to version 2 upgrade. The valve fitted is the three-outlet one, so it needs commissioning again as 3 outlets |
| Still untested on hardware | Gate voltage at boot (meter), AS5600 on J6, servo on J2, pump on J4, HX711 timing with the encoder stream at 50 Hz, lease and pump deadline under full telemetry |
