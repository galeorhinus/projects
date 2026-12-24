#!/bin/sh
# Checks the setup rules on this computer. Needs a C++17 compiler.
set -e
cd "$(dirname "$0")"
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
${CXX:-c++} -std=c++17 -Wall -Wextra -Werror -I../../components/wifiProvisioning/include \
    test_setup_logic.cpp ../../components/wifiProvisioning/SetupLogic.cpp -o "$out/test"
"$out/test"
