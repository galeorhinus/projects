"""Reads check.js output and compares each rule with the real zone, hour by hour, 2027 to 2030."""
import calendar, os, sys, time

start, end = (calendar.timegm((y, 1, 1, 0, 0, 0)) for y in (2027, 2031))
MAY_DIFFER = set(sys.argv[1:])  # their dates do not follow a "second Sunday" kind of rule

def offsets(tz):
    os.environ["TZ"] = tz
    time.tzset()
    return [time.localtime(t).tm_gmtoff for t in range(start, end, 3600)]

bad = checked = 0
known = {}
for line in sys.stdin:
    zone, rule = line.rstrip("\n").split("\t")
    if not os.path.exists('/usr/share/zoneinfo/' + zone): continue  # an old name this computer leaves out
    real = offsets(zone)
    if rule not in known: known[rule] = offsets(rule)
    wrong = sum(a != b for a, b in zip(real, known[rule]))
    checked += 1
    if wrong and zone not in MAY_DIFFER:
        bad += 1
        print(f"{zone}: {rule} is wrong for {wrong} hours in four years")
print(f"{checked} zones, {bad} wrong")
sys.exit(bad != 0)
