#include "HardwareProfile.h"

#include <algorithm>
#include <map>

namespace watering {

const PartName kParts[5] = {
    {Scale, "scale"}, {Flow, "flow"}, {Buzzer, "buzzer"}, {Display, "display"}, {Buttons, "buttons"},
};

// Sources: devices/watering/docs/Hardware_Profiles.md. To add a board, add a row; do not edit the
// pins of a board that has been built, give the new wiring a new id.
const Board kBoards[2] = {
    {"PB-PPD-R02", "70 x 50 mm board (paired holes)", Scale, 0,
     {.servo = 4, .pump = 7, .sda = 1, .scl = 47,
      .scaleData = 5, .scaleClock = 6,
      .buzzer = kNoPin, .flow = kNoPin,
      .next = kNoPin, .water = kNoPin, .stop = kNoPin,
      .soil = {kNoPin, kNoPin, kNoPin}}},
    {"PB-FHG-R02", "Five-hole board (long rails)", Scale | Flow | Buzzer | Display | Buttons, 3,
     {.servo = 4, .pump = 7, .sda = 1, .scl = 2,
      .scaleData = 47, .scaleClock = 21,
      .buzzer = 5, .flow = 11,
      .next = 40, .water = 39, .stop = 38,
      .soil = {8, 9, 10}}},
};

static const struct { Valve valve; const char *id; } kValves[] = {
    {Valve::None, "none"}, {Valve::Geared, "geared"}, {Valve::Direct, "direct"},
};

const Board *findBoard(const std::string &id) {
    for (const Board &board : kBoards)
        if (id == board.id) return &board;
    return nullptr;
}

const char *valveId(Valve valve) {
    for (const auto &v : kValves)
        if (v.valve == valve) return v.id;
    return "";
}

bool parseValve(const std::string &id, Valve *out) {
    for (const auto &v : kValves) {
        if (id != v.id) continue;
        *out = v.valve;
        return true;
    }
    return false;
}

bool parsePart(const std::string &id, uint8_t *parts) {
    for (const PartName &p : kParts) {
        if (id != p.id || (*parts & p.part)) continue;
        *parts |= p.part;
        return true;
    }
    return false;
}

int encoderDirection(Valve valve) {
    return valve == Valve::Geared ? -1 : valve == Valve::Direct ? 1 : 0;
}

const char *profileProblem(const Profile &p) {
    const Board *board = findBoard(p.board);
    if (!board) return "board";
    if (p.outlets < 1 || p.outlets > (p.valve == Valve::None ? 1 : kMaxOutlets)) return "outlets";
    if (p.parts & ~board->parts) return "parts";
    if (p.soil < 0 || p.soil > board->soil) return "soil";
    return nullptr;
}

std::string formatProfile(const Profile &p) {
    std::string parts;
    for (const PartName &part : kParts) {
        if (!(p.parts & part.part)) continue;
        if (!parts.empty()) parts += ',';
        parts += part.id;
    }
    return "v=1;board=" + p.board + ";valve=" + valveId(p.valve) + ";outlets=" + std::to_string(p.outlets) +
           ";parts=" + parts + ";soil=" + std::to_string(p.soil);
}

static bool digit(const std::string &text, int *out) {
    if (text.size() != 1 || text[0] < '0' || text[0] > '9') return false;
    *out = text[0] - '0';
    return true;
}

bool parseProfile(const std::string &text, Profile *out) {
    std::map<std::string, std::string> fields;
    for (size_t start = 0; start <= text.size();) {
        const size_t end = std::min(text.find(';', start), text.size());
        const std::string item = text.substr(start, end - start);
        const size_t equals = item.find('=');
        if (equals == std::string::npos) return false;
        if (!fields.emplace(item.substr(0, equals), item.substr(equals + 1)).second) return false;
        start = end + 1;
    }
    if (fields.size() != 6 || fields["v"] != "1") return false;

    Profile p;
    p.board = fields["board"];
    if (!parseValve(fields["valve"], &p.valve) || !digit(fields["outlets"], &p.outlets) ||
        !digit(fields["soil"], &p.soil))
        return false;
    const std::string &parts = fields["parts"];
    for (size_t start = 0; !parts.empty() && start <= parts.size();) {
        const size_t end = std::min(parts.find(',', start), parts.size());
        if (!parsePart(parts.substr(start, end - start), &p.parts)) return false;
        start = end + 1;
    }
    if (profileProblem(p)) return false;
    *out = p;
    return true;
}

}  // namespace watering
