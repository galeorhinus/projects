#include "gate.h"
#include <assert.h>
int main(void) {
    gate_t g = {0};
    const char *confirm = "CONFIRM 1234ABCD";
    assert(!command(&g, confirm, 1, true, 0));
    const char *bad[]={"", "CENTER", "PREVIEW 499", "PREVIEW 2501", "PREVIEW 1000x", "PREVIEW -1", "PREVIEW 1234567890123"};
    for (unsigned i=0;i<sizeof bad/sizeof *bad;++i) {
        assert(!command(&g,bad[i],0,true,2) && !g.pulse);
    }
    assert(!command(&g,"PREVIEW 500",0,false,1) && !g.pulse);
    assert(!command(&g,"PREVIEW 500",0,true,1) && g.pulse==500);
    assert(!command(&g,confirm,1,true,0) && !g.pulse);
    for (int test=0;test<5;++test) {
        assert(!command(&g,"PREVIEW 2500",10,true,0x1234abcd) && g.pulse==2500);
        if (test==0) assert(!command(&g,"CANCEL",11,true,0));
        if (test==1) assert(!command(&g,confirm,15010,true,0));
        if (test==2) assert(!command(&g,confirm,11,false,0));
        if (test==3) assert(command(&g,confirm,15009,true,0)==2500);
        if (test==4) {
            assert(!command(&g,"PREVIEW 1200",12,true,55));
            assert(!command(&g,confirm,13,true,0));
        }
        assert(!g.pulse && !command(&g,confirm,14,true,0));
    }
}
