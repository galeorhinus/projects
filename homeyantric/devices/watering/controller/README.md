# Integrated watering controller

Mechanical design (selector, cradle, enclosure) in mechanical/; electronics in electronics/. Production firmware remains ../../../components/watering/. Read Handover.md and ../docs/Interface_Specifications.md. Keep mechanical, electronics and firmware revisions independent.

## Controller variants

Existing mechanical/ is the Design D multi-outlet baseline. [single-outlet/](single-outlet/) owns the new independent direct-outlet controller; OLED display, LED and buzzer are required for that variant. Shared electronics remain in electronics/; variant-specific electronics layout may reside within the single-outlet folder. See [variant register](../docs/Controller_Variants.md). No paths moved.
