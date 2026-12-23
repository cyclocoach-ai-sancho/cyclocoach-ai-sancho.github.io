// R37B research mathematical primitives. Not a browser sensor reader, no coaching output.
const finiteVector=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
const unit=v=>{if(!finiteVector(v))throw Error('invalid vector');const n=Math.hypot(...v);if(!n)throw Error('zero vector');return v.map(x=>x/n);};
// up vector defined by independently verified device sign convention, longitudinal axis calibrated to forward bicycle axis.
export function angleRadians(up,forward){const u=unit(up),f=unit(forward);const dot=u.reduce((s,x,i)=>s+x*f[i],0);return Math.asin(Math.max(-1,Math.min(1,dot)));}
export function gradePercent(angle){if(!Number.isFinite(angle)||Math.abs(angle)>=Math.PI/2)throw Error('invalid inclination');return Math.tan(angle)*100;}
// Signed forward and reverse measurements in the device's travelling direction on the same static plane.
// Angle bias is invariant only for a repeatable, coplanar alignment and identical sensor orientation relative to the reference.
export function reversal(forwardAngle,reverseAngle){if(![forwardAngle,reverseAngle].every(Number.isFinite))throw Error('invalid angles');const offset=(forwardAngle+reverseAngle)/2,angle=(forwardAngle-reverseAngle)/2;return {offsetRadians:offset,angleRadians:angle,gradePercent:gradePercent(angle),status:'INDICATIVE-STATIC'};}
// horizontal longitudinal acceleration interpreted erroneously as gravity on an otherwise level bike.
export function falseGradeFromAcceleration(a,g=9.80665){if(!Number.isFinite(a)||!Number.isFinite(g)||g<=0)throw Error('invalid acceleration');return 100*a/g;}
