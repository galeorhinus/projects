#!/bin/sh
# Checks the time zone rule the web pages work out against this computer's zone files. Needs node and python3.
set -e
cd "$(dirname "$0")"
# Greenland and Gaza change their clocks on days a rule cannot say; they can be up to a week out.
# Havana: glibc reads its own file wrongly in March; the rule matches the one written in that file.
node check.js | python3 check.py America/Nuuk America/Godthab America/Scoresbysund Asia/Gaza Asia/Hebron America/Havana
