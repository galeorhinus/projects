// Correlate each acknowledgement, including read-only captures, with its request.
class BenchSerial {
  constructor(onLost) { this.onLost=onLost; }
  async open() {
    this.port=await navigator.serial.requestPort();
    await this.port.open({baudRate:115200});
    this.reader=this.port.readable.getReader();
    this.writer=this.port.writable.getWriter();
    this.listening=this.readLines();
  }
  async readLines() {
    let buffer='';
    const decoder=new TextDecoder();
    try {
      for (;;) {
        const {done,value}=await this.reader.read();
        if (done) break;
        const lines=(buffer+decoder.decode(value,{stream:true})).split('\n');
        buffer=lines.pop().slice(-512);
        lines.forEach(line=>this.reply(line.trim()));
      }
    } catch (_) { /* The pending request and UI see the same loss below. */ }
    if (!this.closing) {
      if (this.pending) this.pending.reject(Error('USB disconnected.'));
      this.onLost();
    }
  }
  reply(line) {
    if (!this.pending) return;
    const fields=line.split(' ');
    if (fields[0]!=='ACK' || fields[1]!==this.pending.id) return;
    if (fields[2]==='ERROR') return this.pending.reject(Error('Controller rejected the command. Check limits.'));
    if (fields.length!==7 || !fields.slice(2).every(s=>/^\d+$/.test(s)))
      return this.pending.reject(Error('Invalid acknowledgement.'));
    const [on,pulse,target,lo,hi]=fields.slice(2).map(Number);
    if (![0,1].includes(on) || !Calibration.limits(lo,hi) ||
        (on ? pulse<lo || pulse>hi || target<lo || target>hi : pulse!==0))
      return this.pending.reject(Error('Invalid controller state.'));
    this.pending.resolve({on:!!on,pulse,target,lo,hi});
  }
  async request(command) {
    if (!this.writer || this.pending) throw Error('Controller unavailable.');
    const id=Array.from(crypto.getRandomValues(new Uint32Array(2)),v=>v.toString(16).padStart(8,'0')).join('');
    let timer;
    try {
      const response=new Promise((resolve,reject)=>{
        this.pending={id,resolve,reject};
        timer=setTimeout(()=>reject(Error('No matching acknowledgement. Reconnect and check firmware.')),1800);
      });
      const [,state]=await Promise.all([this.writer.write(new TextEncoder().encode('@'+id+' '+command+'\n')),response]);
      return state;
    } finally { clearTimeout(timer); this.pending=null; }
  }
  async close() {
    this.closing=true;
    if (this.reader) {
      await this.reader.cancel().catch(()=>{});
      await this.listening;
      this.reader.releaseLock();
    }
    if (this.writer) this.writer.releaseLock();
    if (this.port) await this.port.close().catch(()=>{});
  }
}
