# PR 7: testing on a bare ESP32-S3 from the MacBook

Author: Claude, 2026-12-24, code at `c63024b`. **Nothing below has been run on a board yet.** What the change does: [wifi-setup-and-pin.md](wifi-setup-and-pin.md).

Use a spare ESP32-S3 N16R8 with nothing connected, not the valve or scale board: step 3 erases it. Flash the watering firmware. Its pump is simulated and drives no pins. Do not flash an installed bed, light or watering device without the owner's approval.

## Steps

1. Get the code in a separate copy, from inside the `projects` folder:

   ```sh
   git fetch origin
   git worktree add ../projects-pr7 claude/project-thread-bcx4ep
   cd ../projects-pr7/homeyantric
   ```

2. Build with ESP-IDF 5.2.2:

   ```sh
   . ~/esp/esp-idf/export.sh
   idf.py -B build_watering_esp32s3 -D IDF_TARGET=esp32s3 -D SDKCONFIG="$PWD/build_watering_esp32s3/sdkconfig" -D SDKCONFIG_DEFAULTS="configs/sdkconfig.defaults;configs/sdkconfig.defaults.watering;configs/sdkconfig.defaults.partitions.esp32s3" build
   ```

3. Plug one cable into the native USB port. The UART port corrupted bulk transfers on this Mac before (see `labs/watering/weight-test/VALIDATION.md`). The right port reports "USB-Serial/JTAG"; otherwise move the cable to the other port. Check that this is the spare board before erasing.

   ```sh
   ls /dev/cu.usbmodem*
   python -m esptool -p /dev/cu.usbmodemXXXX flash_id
   idf.py -B build_watering_esp32s3 -p /dev/cu.usbmodemXXXX erase-flash
   idf.py -B build_watering_esp32s3 -p /dev/cu.usbmodemXXXX flash monitor
   ```

4. The monitor prints "HomeYantric setup network" with its name and password. Press RST if it was missed. Join it on a phone. If the page does not open, go to `http://192.168.4.1`.

`idf.py monitor` needs a real terminal, so the owner may have to run it in their own window. Do not copy the setup password, Wi-Fi details or raw logs into this public repository.

The setup button is BOOT (GPIO 0). Hold it for 3 seconds while the board is running, then let go. Held while the board starts, it selects USB download mode instead. A bare board has no status LED on GPIO 15/16/17, so look for "Button held" in the monitor.

## What this board can test

Numbers follow the list in [wifi-setup-and-pin.md](wifi-setup-and-pin.md#board-tests-before-merging). Start with 1, 2, 3 and 6.

| Test | Bare board | Result |
| --- | --- | --- |
| 1 Setup network, password, QR code | Yes | |
| 2 Wrong Wi-Fi password | Yes | |
| 3 Success page and address | Yes | |
| 4 Router off for 10 minutes | Yes | |
| 5 Update from the current firmware | Address and names only. Flash `main` first, then update over Wi-Fi | |
| 6 Hold the button; old Wi-Fi returns after 10 minutes | Yes | |
| 7 Press stops the bed | No, needs a bed | |
| 8 PIN and passes across two boards | No, needs a second board | |
| 9 Forgotten PIN | Setting a new PIN only; taking it over needs a second board | |
| 10 Clock after a restart | Yes | |
| 11 Failed update goes back | Yes. Upload an update, then switch the router off as soon as the board restarts | |
| 12 Erase everything | The erase only; position and limits need a bed | |

Record the date, commit, who ran it and what was seen. Leave a test empty until it has been run. The owner decides on merging.
