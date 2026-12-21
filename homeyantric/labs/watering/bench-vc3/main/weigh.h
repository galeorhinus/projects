#pragma once
// WT1 weighing inside VC3. The HX711 is read by its own task pinned to core 1,
// so bounded I2C waits, servo refills and USB output on the valve loop (core 0)
// never delay a conversion read, and a missing or faulty HX711 never blocks the
// valve or pump safety checks. Protocol is WT1 protocol 1, unchanged.
#include <stdbool.h>
// Configure GPIO5 DT / GPIO6 SCK, print WT1 INFO and start the task.
void weigh_start(void);
// True for a host line that belongs to the weighing channel ("WT1 ...").
bool weigh_owns(const char *line);
// Handle one "WT1 ..." command; returns the ACK text. Called from the valve
// loop's single serial reader. Never touches the actuator lease.
const char *weigh_command(const char *line);
