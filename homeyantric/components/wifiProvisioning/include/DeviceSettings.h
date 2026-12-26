#pragma once
// Settings every HomeYantric device keeps: its name, setup words, time zone and Wi-Fi.
#include <string>
#include "SetupLogic.h"

namespace device {

enum class SetupRequest : uint8_t { None = 0, App = 1, Button = 2 };

// Call once after nvs_flash_init. Applies the saved time zone.
void begin();
// Call once Wi-Fi's own settings can be read. A device that already had Wi-Fi keeps its old address.
void beginName(bool hadWifiBefore);
// Call after esp_wifi_start, when the random number generator is at full strength.
void beginSetupWords();

const std::string &hostname();       // homeyantric-gazom
const std::string &setupSsid();      // HomeYantric-Gazom
const std::string &setupPassword();  // tulip-moss

bool setTimezone(const std::string &posixTz, const std::string &name);
std::string timezone();
std::string timezoneName();

bool setRoom(const std::string &room);
std::string room();

setup::Credentials savedWifi();
bool saveWifi(const setup::Credentials &credentials);

void requestSetup(SetupRequest from);
SetupRequest takeSetupRequest();

// Erases everything except the name, the setup words, the bed's position and travel limits, and the
// watering controller's hardware profile.
bool eraseSettings();

}  // namespace device
