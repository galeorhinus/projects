// Shared by the bench and the host-side contract tests.
const Calibration = (() => {
  const angles = [0,60,120,180,240];
  const cad = [0,300,240,180,120];
  const blank = () => ({
    schema_version:2, jig_version:'v1.0i', assembly_id:'', servo_model:'', notes:'',
    safe_min_us:500, safe_max_us:2500, logical_angles:angles.slice(),
    measured_us:Array(5).fill(null), reverse_us:Array(5).fill(null),
    approach:'untracked', pulse_direction:null, calibrated_at:null
  });
  const safe = (p,n) => Number.isInteger(n) && n>=p.safe_min_us && n<=p.safe_max_us;
  const limits = (lo,hi) => Number.isInteger(lo) && Number.isInteger(hi) && lo>=500 && hi<=2500 && hi-lo>=2;
  function shape(p) {
    if (!p || ![1,2].includes(p.schema_version) || p.jig_version!=='v1.0i') throw Error('Unsupported profile or jig version.');
    if (typeof p.assembly_id!=='string' || !p.assembly_id.trim() || p.assembly_id!==p.assembly_id.trim()) throw Error('Enter an assembly ID.');
    for (const k of ['servo_model','notes']) if (typeof p[k]!=='string') throw Error('Invalid '+k);
    if (!limits(p.safe_min_us,p.safe_max_us)) throw Error('Invalid safe limits (500–2500 µs, span at least 2 µs).');
    if (!Array.isArray(p.logical_angles) || p.logical_angles.length!==5 || !angles.every((a,i)=>a===p.logical_angles[i])) throw Error('Expected five canonical angles.');
    for (const k of ['measured_us','reverse_us']) {
      if (!Array.isArray(p[k]) || p[k].length!==5 || !p[k].every(v=>v===null || safe(p,v))) throw Error('Invalid or out-of-limit '+k);
    }
    if (!['untracked','increasing_logical','decreasing_logical'].includes(p.approach)) throw Error('Invalid primary approach.');
    if (![null,1,-1].includes(p.pulse_direction)) throw Error('Invalid rotation direction.');
    if (p.calibrated_at!==null && (typeof p.calibrated_at!=='string' || !Number.isFinite(Date.parse(p.calibrated_at)) || new Date(p.calibrated_at).toISOString()!==p.calibrated_at)) throw Error('Invalid calibration timestamp.');
  }
  function importProfile(raw) {
    if (!raw || typeof raw!=='object' || Array.isArray(raw)) throw Error('Expected a profile object.');
    const p=Object.assign({servo_model:'',notes:'',reverse_us:Array(5).fill(null)},raw);
    shape(p);
    if (p.calibrated_at!==null) production(p);
    return p;
  }
  function validate(p) {
    shape(p);
    if (p.measured_us.includes(null)) throw Error('Capture all five primary measurements.');
    if (p.schema_version===2) {
      if (p.reverse_us.includes(null)) throw Error('Capture all five decreasing-PWM readings.');
      if (p.reverse_us.slice(1).some((v,i)=>(v-p.reverse_us[i])*p.pulse_direction<=0))
        throw Error('Decreasing-PWM readings must be strictly monotonic.');
    }
    if (!p.pulse_direction) throw Error('Recheck confirmed marks: pulse widths must consistently rise or fall.');
    for (let i=1;i<5;i++) if ((p.measured_us[i]-p.measured_us[i-1])*p.pulse_direction<=0)
      throw Error('Primary values must be strictly monotonic in the observed direction.');
  }
  function knot(p,i) {
    if (p.schema_version===1) return p.measured_us[i];
    return p.measured_us[i]===null || p.reverse_us[i]===null ? null : (p.measured_us[i]+p.reverse_us[i])/2;
  }
  function logicalAt(p,pulse) {
    validate(p);
    for (let i=0;i<4;i++) {
      const a=knot(p,i), b=knot(p,i+1), fraction=(pulse-a)/(b-a);
      if (fraction>=0 && fraction<=1) return angles[i]+60*fraction;
    }
    return null;
  }
  function interpolate(p,a) {
    validate(p);
    if (!Number.isFinite(a) || a<0 || a>240) throw Error('Selector angle must be between 0° and 240°.');
    const i=Math.min(3,Math.floor(a/60));
    return Math.round(knot(p,i)+(a-angles[i])*(knot(p,i+1)-knot(p,i))/60);
  }
  function outlets(p,n) {
    if (!Number.isInteger(n) || n<1 || n>6) throw Error('Choose one to six outlets.');
    return Array.from({length:n+1},(_,k)=>{
      const angle=240*k/n;
      return {k,angle,pulse:interpolate(p,angle)};
    });
  }
  function slope(p,i) {
    const a=knot(p,i), b=knot(p,i+1);
    return a==null || b==null ? null : (b-a)/60;
  }
  function difference(p,i) {
    if (p.measured_us[i]===null || p.reverse_us[i]===null) return null;
    const us=p.reverse_us[i]-p.measured_us[i];
    // Use the segment on the side of the offset, falling back at the endpoints.
    const side=us*p.pulse_direction<0 ? i-1 : i;
    const s=slope(p,Math.min(3,Math.max(0,side)));
    return {us,deg:s ? us/s : null};
  }
  function estimate(p,i) {
    if (p.measured_us[i]!==null) return p.measured_us[i];
    if (i===2 && !p.measured_us.some(Number.isInteger)) return 1500;
    if (!p.pulse_direction) return null;
    const known=angles.map((a,j)=>({a,v:p.measured_us[j]})).filter(x=>x.v!==null);
    const l=known.filter(x=>x.a<angles[i]).pop(), r=known.find(x=>x.a>angles[i]);
    if (l && r) return Math.round(l.v+(angles[i]-l.a)*(r.v-l.v)/(r.a-l.a));
    // No physical estimate outside the measured span. Approach uncovered marks by hand.
    return i===2 ? 1500 : null;
  }
  function production(p) {
    validate(p);
    if (!p.calibrated_at) throw Error('Complete and validate this profile first.');
  }
  function csv(p) {
    production(p);
    return ['logical_deg,cad_deg,primary_us,reverse_us,reverse_minus_primary_us,estimated_delta_deg,curve_us,hysteresis_us',
      ...angles.map((a,i)=>{
        const d=difference(p,i);
        return [a,cad[i],p.measured_us[i],p.reverse_us[i],d && d.us,d && d.deg!==null ? d.deg.toFixed(3):'',knot(p,i),d && Math.abs(d.us)].join(',');
      })].join('\n')+'\n';
  }
  function header(p) {
    production(p);
    return '#pragma once\n#include <stdint.h>\n\nstatic const uint16_t selector_angle_deg[5] = {'+angles.join(', ')+'};\nstatic const uint16_t selector_pulse_us[5] = {'+angles.map(a=>interpolate(p,a)).join(', ')+'};\n';
  }
  return {angles,cad,knot,logicalAt,blank,safe,limits,shape,importProfile,validate,production,interpolate,outlets,slope,difference,estimate,csv,header};
})();
if (typeof module!=='undefined') module.exports=Calibration;
