#pragma once
// This device's copy of the household: saving it, checking PINs and passes, and meeting other devices.
#include <functional>
#include <string>
#include <vector>
#include "Household.h"

namespace home {

enum class Check { Ok, Wrong, Locked };

void begin();  // after nvs_flash_init
bool hasPin();
// `waitSeconds` is how long to wait when the answer is Locked.
Check checkPin(const std::string &pin, unsigned *waitSeconds);
bool checkPass(const std::string &token);
bool setPin(const std::string &pin);  // also ends every pass

// Returns the pass, or an empty string when the list is full. It is shown once and never again.
std::string addPass(const std::string &name, uint32_t *id);
bool cancelPass(uint32_t id);
std::vector<Pass> passes();  // without the cancelled ones

// Starts sharing with other devices. `peers` returns the addresses of those on the network.
void startSharing(std::function<std::vector<std::string>()> peers);
void shareSoon();

// The other side of sharing. Each returns false when the message is not from this household.
bool answerSync(const std::vector<uint8_t> &message, std::vector<uint8_t> *reply);
Check answerJoin(const std::string &pin, const std::vector<uint8_t> &theirs, std::vector<uint8_t> *reply, unsigned *waitSeconds);

}  // namespace home
