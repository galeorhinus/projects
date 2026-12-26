#!/bin/sh
# Checks the watering hardware profiles and the pump lock on this computer. Needs a C++20 compiler.
set -e
cd "$(dirname "$0")"
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
w=../../components/watering
${CXX:-c++} -std=c++20 -Wall -Wextra -Werror -Istub -I$w \
    test_hardware_profile.cpp $w/HardwareProfile.cpp $w/Hardware.cpp $w/Pump.cpp -o "$out/test"
"$out/test"
