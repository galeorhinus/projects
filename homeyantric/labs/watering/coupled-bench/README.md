# Coupled valve bench - sensor telemetry and manual one-shot output

Independent ESP32-S3/IDF 5.2.2 bench firmware. Reuses H024's AS5600 component; does not run H024, production networking, servo-center, pump control or an encoder feedback loop. Sensor-only wiring stays IO1 SDA / IO47 SCL at 100 kHz. Native USB Serial/JTAG console. GPIO4 is the servo signal; share ground, keep external servo +5 V separate from USB/board power. Pump disconnected.

Boot has no saved pulse or automatic center. Watch SENSOR lines (~4 Hz); reading the angle never sends PWM. To cancel a pending selection type CANCEL and press Return. PREVIEW followed by a space and a pulse width in integer microseconds only selects a candidate. The displayed confirmation token is specific to that preview and expires after 15 seconds. Only the matching CONFIRM line authorizes three 50 Hz frames on GPIO4 (60 ms total), then signal low. No repeat/hold. Any other complete command clears the previous token; missing/bad field also clears it. The 500-2500 us envelope is an electrical command bound, not a verified travel range for any assembly.

**Not an emergency stop or travel limit.** The servo can move on power-up, travel substantially on first command, or continue holding/moving after the signal ends. No current measurement or stall cutoff. A valid encoder field is not a known safe pulse. Do not use the photographed angle of 20K-02 as a pulse conversion. Keep servo supply off for first boot. Before attaching servo power, verify waveform and idle level with scope or logic analyzer on an unloaded GPIO4, including startup/reset, malformed commands, expiry and any reconnect. Only proceed to powered testing with separately reviewed mechanical limits and physical cutoff.

Build from this directory with IDF 5.2.2 active (no flash):

    D=$(mktemp -d)
    idf.py -B "$D/build" -D IDF_TARGET=esp32s3 -D SDKCONFIG="$D/sdkconfig" build
    cc -std=c11 -Wall -Wextra -Werror -Imain main/gate.c tests/test_gate.c -o "$D/test_gate"
    "$D/test_gate"

Chat/terminal example for passive verification after a separately approved deployment: open the USB serial console and observe SENSOR lines only. No application command needed. This image would replace H024; do not flash automatically.

Validation (Codex, 2026-12-07; base 6e1ea73c): ESP-IDF v5.2.2 ESP32-S3 build passed, app 0x3b350 bytes in a 0x100000 slot. Host gate assertions passed. Software-only; no port opened, flash, waveform measurement or physical motion test.

## Unloaded GPIO4 to GPIO10 loopback

Keep the servo signal, servo supply and pump disconnected. Fit only a jumper from IO4 (output) to IO10 (input; carrier row L16 in the documented antenna-up orientation). Do not connect 5 V. Loopback is an optional build configuration, not part of the earlier deployed image. Use a fresh build/config directory and add this argument to the build command above:

    -D 'SDKCONFIG_DEFAULTS=sdkconfig.defaults;sdkconfig.loopback'

After approved flash, observe LOOP GPIO10=0 and a stable edge count without sending commands. After a deliberately confirmed unloaded test width, expect six alternating edges, three measured high intervals at that width, two rising-edge intervals near 20000 us, and final level low. The input must have been quiet low for 250 ms first; the check includes 100 ms after TX completion. The software tolerance of 50 us is a bench screening criterion, not servo accuracy. The weak input pulldown reads low even with a missing jumper: idle alone is not evidence of a working output. Keep the servo disconnected for this test even if the waveform passes.

Timestamps are taken in a GPIO interrupt on the same ESP32; interrupt latency affects accuracy. This can detect missing, extra or badly timed pulses after observer startup, not analog voltage, rise times or ROM/reset behavior before capture starts. Unexpected edges outside the test window appear in the cumulative counter; investigate before connecting a servo.

Loopback validation (2026-12-07, base d393b428): IDF 5.2.2 ESP32-S3 build passed (244976 bytes); host gate tests passed. No flash or physical pulse capture in this checkpoint.
