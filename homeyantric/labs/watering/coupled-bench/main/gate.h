#pragma once
#include <stdbool.h>
#include <stdint.h>
typedef struct { unsigned pulse, token; int64_t expires; } gate_t;
// Returns an authorized one-shot width, or 0. Every command consumes any prior preview.
unsigned command(gate_t *g, const char *line, int64_t now_ms, bool field_ok, unsigned nonce);
