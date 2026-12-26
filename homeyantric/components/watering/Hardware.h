#pragma once
// The hardware profile saved on this controller.
#include "HardwareProfile.h"

namespace watering {

// Call once after nvs_flash_init, before anything asks for the hardware.
void loadHardware();

// "ok", "unset" when nothing has been chosen, or "unknown" when the saved profile is not one this
// firmware understands.
const char *hardwareStatus();

// False unless the status is "ok". Drivers must get their pins here and must not touch a pin when
// it says no, so the pump and valve stay off on hardware that nobody has described.
bool hardware(Profile *profile, Pins *pins = nullptr);

// Stops the pump, then saves. False when the profile does not fit or could not be saved.
bool saveHardware(const Profile &profile);

}  // namespace watering
