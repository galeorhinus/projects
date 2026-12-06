# AS5600 read-only diagnostic proposal

Codex, 2026-12-06. Pin audit against firmware `f8167404` and mechanical H021 import `c9550d56`. Design only: not an ESP-IDF target yet, not wired, built, flashed or tested. No servo, pump, Wi-Fi, RPCs, OTP writes or motion-control loop. Goal: characterize the sensor on the owner's hiBCTR 44-pin S3-WROOM-1 N16R8 carrier (2 × 22, measured 25.40 mm row spacing).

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

## Diagnostic contract and checks

1. Independent IDF 5.2.2 project. App owns bus setup/pins, sampling and serial output. Keep register reads, decoding, validity flags and error returns in a small driver taking an injected I2C device/transport handle. Later expose that same component to the servo lab and watering role via CMake, without importing their UI or actuation policy or modifying the existing serial protocol.
2. Probe **7-bit 0x36** with a bounded timeout. Burst-read status (0x0B) and RAW ANGLE (0x0C/0x0D); read AGC (0x1A) and 12-bit magnitude (0x1B/0x1C). Raw = ((high & 0x0F) << 8) | low. Degrees = raw × 360/4096: encoder angle only. Report MD bit 5 (detected), ML bit 4 (too weak), MH bit 3 (too strong), and the raw status byte.
3. Example output fields: timestamp_ms, address, probe/read result, raw12, encoder_deg, MD/ML/MH, AGC, magnitude, signed_delta, unwrapped_counts, cumulative_errors, valid. Distinguish NACK/timeout from a real zero angle or missing magnet; never reuse a stale value as current. Retry with backoff. Mark field-invalid samples; reset continuity on gaps or sensor loss.
4. At e.g. 20 samples/s, signed delta is ((current − previous + 6144) mod 4096) − 2048. Test 4095→0 = +1 and 0→4095 = −1. Reject ambiguous half-turns; unwrapping requires less than half a turn **between valid samples**. First sample establishes a reference, not an absolute multi-turn position.
5. Host fixtures: decode 0/2048/4095, all three status flags, read failure, recovery, two wrap directions. Hardware log: no device, device but no magnet, normal field, gently varied gap, both directions through zero. Record board/breakout identity, DIR, magnet and gap, wiring and timestamps. Do not force the servo gearbox to turn. H021's nominal gear factor −1.4 and CAD phase are not measured rotor feedback; verify sign, offset, backlash and repeatability separately before any motion proposal.

Exit gate: reproducible ACK and stable samples, observed field quality and wrap, evidence of disconnect detection and no actuator initialization. Keep final pin approval and closed-loop control pending independently.
