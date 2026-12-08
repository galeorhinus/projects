#include "gate.h"
#include <stdio.h>
#include <string.h>

unsigned command(gate_t *g, const char *line, int64_t now, bool ok, unsigned nonce)
{
    gate_t prior = *g;
    *g = (gate_t){0};
    if (!ok) return 0;
    char confirm[24];
    snprintf(confirm, sizeof confirm, "CONFIRM %08X", prior.token);
    if (prior.pulse && now < prior.expires && !strcmp(line, confirm)) return prior.pulse;
    if (strncmp(line, "PREVIEW ", 8)) return 0;
    unsigned width = 0;
    const char *p = line + 8;
    if (!*p) return 0;
    for (; *p; ++p) {
        if (*p < '0' || *p > '9' || width > 2500) return 0;
        width = width * 10 + (*p - '0');
    }
    if (width >= 500 && width <= 2500) *g = (gate_t){width, nonce, now + 15000};
    return 0;
}
