# H024 — standalone AS5600 encoder diagnostic

Codex, 2026-12-06. Pin audit against firmware `f8167404` and mechanical H021 import `c9550d56`. Implemented for ESP-IDF 5.2.2; see [validation](VALIDATION.md) for host tests and compile results. No wiring, flashing or physical sensor validation performed by this checkpoint. No servo, pump, Wi-Fi, RPCs, OTP writes or motion-control loop. Goal: characterize the sensor on the owner's hiBCTR 44-pin S3-WROOM-1 N16R8 carrier (2 × 22, measured 25.40 mm row spacing).

## Wire, build and monitor

Use a **dedicated ESP32-S3 diagnostic board**. Power down before wiring. Verify actual carrier labels, breakout voltage and pull-ups first; the proposed GPIOs are not confirmed on your carrier. Disconnect pump and servo power.

| AS5600 breakout | ESP32-S3 header |
| --- | --- |
| 3.3 V-compatible supply | 3V3 (follow the specific breakout's 3.3 V wiring instructions) |
| GND | GND |
| SDA | IO1, provisional |
| SCL | IO47, provisional |

Use external pull-ups to **3.3 V only** (check for existing breakout pull-ups before adding any). Verify DIR's existing strap with power off; do not short an opposing strap. Bring the magnet and gear into the intended H021 orientation for field checks. Keep the GPIO4 servo disconnected.

From this directory with ESP-IDF **5.2.2** activated:

```sh
idf.py -B build -D IDF_TARGET=esp32s3 -D SDKCONFIG="$PWD/build/sdkconfig" reconfigure
idf.py -B build menuconfig   # H024 read-only encoder diagnostic: confirm pins, select CSV if wanted
idf.py -B build build
```

Only after wiring and board identity have been verified, **the operator** can run the following. Assign `PORT` to the actual device. This is a standalone diagnostic image, **not** an OTA update: flashing writes a bootloader, the lab's default single-app partition table, and the diagnostic firmware. Do not flash an installed watering/bed/light or servo bench device unless its recovery plan has been approved. No erase is required by this procedure.

```sh
PORT=/dev/cu.YOUR_VERIFIED_PORT
idf.py -B build -p "$PORT" flash monitor
# For later sessions, without reflashing:
idf.py -B build -p "$PORT" monitor
```

Default output is one human-readable line per sample. Select **Emit tagged CSV** for collection. The default console is UART0 at 115200 baud; on a dual-port board use the USB-to-UART bridge for that console. Capture serial output; keep only lines beginning with `H024,` to exclude boot/IDF logs. The first such row is the column header (a reset emits another). Timestamps are milliseconds since boot, not wall time. Count and angle fields are signed where applicable. Invalid communications leave sensor and motion columns empty; invalid field or ambiguous motion keeps the sensor readings but blanks the motion columns. `valid` means valid encoder tracking, not confirmed valve alignment. A reference row has zero delta; unwrapped counts start at its raw position. Never join segments across resets, gaps or magnet loss.

## Source and reuse

- `components/as5600/`: portable C component. Inject a synchronous register-read callback bound to the target device; it owns no bus, pins, sleep, logging or actuator state. The caller owns the tracking context. Include the component via `EXTRA_COMPONENT_DIRS` in a future approved consumer, rather than copying its logic. C++ callers can include the public header.
- `main/poller.c`: tested session state machine. Probe on startup and reconnect, discard partial reads, retry at 100/200/400/800/1000 ms (bounded), and restart tracking from a reference. Healthy samples have a 50 ms inter-sample delay (not a real-time rate guarantee); a gap over 150 ms restarts continuity. Standard I2C transfers use a 25 ms timeout, with bus reset attempted on timeout. A permanently stuck bus or absent pull-ups still requires physical correction.
- `main/diagnostic.c`: IDF master-bus adapter and serial output. Only targets 7-bit address 0x36 at 100 kHz; no register-value writes, scan of unrelated devices or actuator initialization. Raw displacement is **encoder** displacement; no rotor inference.

Host-only checks (no IDF, sensor or serial port required):

```sh
cmake -S tests -B /tmp/h024-tests
cmake --build /tmp/h024-tests
ctest --test-dir /tmp/h024-tests --output-on-failure
```

## Candidate bus and exclusions

**Propose SDA = GPIO1, SCL = GPIO47**, both configurable. Neither is allocated by the reviewed S3 watering startup, bench GPIO4 PWM, indicator or commissioning configuration. Both are exposed as GPIO by the N16R8 *module*, neither is a strap, native USB pin, UART0 pin or octal-PSRAM connection. This is a firmware-compatible candidate, **not a verified header pinout**. Module numbers, carrier header positions and GPIO numbers are different. 44 pins and row spacing do not identify carrier routing. Do not substitute a DevKitC diagram for the hiBCTR revision.

| GPIO on S3 | Evidence and decision |
| --- | --- |
| 8 / 9 | BoardConfig.h assigns addressable indicator data to 8. main/main.cpp skips status LED init, button setup and LED/button tasks in watering, but bed/light use commissioning indicators and Wi-Fi state. BedConfig.h also assigns 9 to a bed transfer relay in a configuration. Not intrinsically unavailable to a standalone lab; reject the pair as a future shared recommendation. Wi-Fi provisioning is not itself an I2C consumer. |
| 4; 0; 15/16/17 | Reserve bench servo signal; boot/commission button; RGB status/commission channels respectively. Other role-specific lighting pins are 13/14/18/21. Bed S3 also uses GPIO2 ADC. |
| 0/3/45/46; 19/20; 43/44 | Avoid straps; native USB Serial/JTAG; console/UART bridge. Keep both programming paths available. |
| 26–37; 39–42; onboard peripherals | Exclude flash/PSRAM region for this 16 MB flash / 8 MB octal PSRAM part; avoid external JTAG pins and any carrier buttons, LEDs, or solder-bridge nets. Do not assume the bench's selectable MOSFET GPIO is reserved by its firmware: check it against both I2C pins before enabling any future driver. |

Board gate before wiring: confirm actual module marking and board revision on both faces. Identify **IO1** and **IO47** on its own pinout; check unpowered continuity and that no LED/driver claims either net; confirm the actual I/O voltage domain for this module. Document labeled photos, connector orientation, GPIOs and supply/pull-ups. If either pin is shared/not exposed, stop and reselect; do not implicitly revert to 8/9. Confirm breakout 3.3 V compatibility and DIR strap (never short an existing opposing strap), external SDA/SCL pull-ups to 3.3 V and common ground. Disconnect pump and servo power; no 5 V pull-ups on the ESP32 bus. Use 100 kHz and short leads for the first test.

References: [Espressif module datasheet, part variants and pin definitions](https://documentation.espressif.com/esp32-s3-wroom-1_wroom-1u_datasheet_en.pdf), [IDF S3 GPIO restrictions](https://docs.espressif.com/projects/esp-idf/en/v5.2.1/esp32s3/api-reference/peripherals/gpio.html), [ams AS5600 datasheet, register map](https://prod-parts-data.s3.amazonaws.com/AS5600-ASOT/datasheet/1_AS5600-ASOT-Osram-datasheet-116051199.pdf).

## Diagnostic contract and physical acceptance

1. Independent IDF 5.2.2 project. App owns bus setup/pins, sampling and serial output. Keep register reads, decoding, validity flags and error returns in a small driver taking an injected I2C device/transport handle. Later expose that same component to the servo lab and watering role via CMake, without importing their UI or actuation policy or modifying the existing serial protocol.
2. Probe **7-bit 0x36** with a bounded timeout. Burst-read status (0x0B) and RAW ANGLE (0x0C/0x0D); read AGC (0x1A) and 12-bit magnitude (0x1B/0x1C). Raw = ((high & 0x0F) << 8) | low. Degrees = raw × 360/4096: encoder angle only. Report MD bit 5 (detected), ML bit 4 (too weak), MH bit 3 (too strong), and the raw status byte.
3. Example output fields: timestamp_ms, address, probe/read result, raw12, encoder_deg, MD/ML/MH, AGC, magnitude, signed_delta, unwrapped_counts, cumulative_errors, valid. Distinguish NACK/timeout from a real zero angle or missing magnet; never reuse a stale value as current. Retry with backoff. Mark field-invalid samples; reset continuity on gaps or sensor loss.
4. At e.g. 20 samples/s, signed delta is ((current − previous + 6144) mod 4096) − 2048. Test 4095→0 = +1 and 0→4095 = −1. Reject ambiguous half-turns; unwrapping requires less than half a turn **between valid samples**. First sample establishes a reference, not an absolute multi-turn position.
5. Host fixtures: decode 0/2048/4095, all three status flags, read failure, recovery, two wrap directions. Hardware log: no device, device but no magnet, normal field, gently varied gap, both directions through zero. Record board/breakout identity, DIR, magnet and gap, wiring and timestamps. Do not force the servo gearbox to turn. H021's nominal gear factor −1.4 and CAD phase are not measured rotor feedback; verify sign, offset, backlash and repeatability separately before any motion proposal.

Exit gate: reproducible ACK and stable samples, observed field quality and wrap, evidence of disconnect detection and no actuator initialization. Keep final pin approval and closed-loop control pending independently.
