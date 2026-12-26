#!/bin/sh
# Checks how devices agree on the PIN and passes on this computer. Needs a C++17 compiler.
set -e
cd "$(dirname "$0")"
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
${CXX:-c++} -std=c++17 -Wall -Wextra -Werror -I../../components/wifiProvisioning/include \
    test_household.cpp ../../components/wifiProvisioning/Household.cpp -o "$out/test"
"$out/test"
