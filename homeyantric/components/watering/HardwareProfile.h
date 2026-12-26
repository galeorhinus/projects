#pragma once
// What a watering controller is made of. One firmware serves every version: each controller keeps a
// profile, and the profile decides the pins. Plain C++ so that test/hardware_profile can check it.
#include <cstdint>
#include <string>

namespace watering {

constexpr int kMaxOutlets = 5;
constexpr int kMaxSoil = 3;
constexpr int8_t kNoPin = -1;

// Parts that a controller may lack. The pump is always there, and Valve says what turns the outlets.
enum Part : uint8_t { Scale = 1, Flow = 2, Buzzer = 4, Display = 8, Buttons = 16 };
struct PartName { Part part; const char *id; };
extern const PartName kParts[5];

enum class Valve : uint8_t {
    None,    // the pump feeds one outlet directly
    Geared,  // servo valve, encoder behind two equal gears, so it turns against the valve
    Direct,  // servo valve, encoder magnet on the valve shaft
};
const char *valveId(Valve valve);

struct Pins {
    int8_t servo, pump, sda, scl;  // the display shares sda and scl with the encoder
    int8_t scaleData, scaleClock;
    int8_t buzzer, flow;
    int8_t next, water, stop;  // buttons, to ground
    int8_t soil[kMaxSoil];
};

struct Board {
    const char *id;    // saved on controllers, so never rename or reuse one
    const char *name;  // shown to people
    uint8_t parts;     // parts whose pins are settled on this board
    int soil;          // soil sensor inputs
    Pins pins;
};
extern const Board kBoards[2];
const Board *findBoard(const std::string &id);

struct Profile {
    std::string board;
    Valve valve = Valve::None;
    int outlets = 1;
    uint8_t parts = 0;
    int soil = 0;
};

// Null when the profile fits this firmware, otherwise the field that does not: "board", "outlets",
// "parts" or "soil".
const char *profileProblem(const Profile &profile);

// +1 or -1: which way the encoder counts when the valve turns forwards. Calibration measures it and
// must agree. 0 without a valve.
int encoderDirection(Valve valve);

// The saved form. parseProfile refuses anything it does not fully understand, such as a profile
// from newer firmware, because a wrong guess could drive the wrong pin.
std::string formatProfile(const Profile &profile);
bool parseProfile(const std::string &text, Profile *out);

bool parseValve(const std::string &id, Valve *out);
bool parsePart(const std::string &id, uint8_t *parts);  // adds the part; false if unknown or repeated

}  // namespace watering
