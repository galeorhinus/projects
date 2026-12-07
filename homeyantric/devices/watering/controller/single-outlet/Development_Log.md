# Single-outlet development log

## 2026-12-07 — Initial requirements
Owner confirmed a direct single-outlet controller omitting selector, servo and magnetic encoder; added LCD, LED and buzzer. Established variant directory, independent handoff and specifications. 20×4 I2C LCD, RGB LED and passive piezo are suggestions, not selected parts. Existing mechanical/firmware paths preserved; no geometry, GPIO, schematic, build or hardware changes. Base `19b6b10609eb16bea3a81bec433d41f42a38dc63`. Next: choose/measure components and start enclosure study.

## 2026-12-07 — Display correction
Owner clarified OLED rather than LCD, supplying a listing image for a 0.96-inch 128×64 SSD1306 I2C blue/yellow module. Earlier 20×4 LCD proposal superseded. Separate status LED and buzzer retained. Exact board dimensions, supply, pull-ups and address pending. No purchase, wiring, CAD, firmware or tests performed. Base `fbd021185865ecf58f34b2152eb92b8a317a6a93`.
