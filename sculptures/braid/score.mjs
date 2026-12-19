// Crossings are read in time order. The code is a set of instructions, never a shot.
export const codes=Array.from({length:16},(_,i)=>i.toString(2).padStart(4,'0'));
export const opening=3.2, rate=256, duration=opening+8+1;
export const voices=['Low strings','High bells'];
export function flip(code,i){
  if(!codes.includes(code)||!Number.isInteger(i)||i<0||i>3)throw RangeError('Unknown crossing');
  return code.slice(0,i)+(1-code[i])+code.slice(i+1);
}

// Bloch coordinates for a pure state. Ising exchanges up to common phase:
// bottom neighbours Rx(±π/2), top neighbours Rz(±π/2).
export function model(code){
  if(!codes.includes(code))throw RangeError('Unknown braid');
  let x=0,y=0,z=1;
  const steps=Array.from(code,(bit,i)=>{
    const d=bit==='0'?1:-1;
    if(i===0||i===3)[y,z]=[-d*z,d*y];
    else [x,y]=[-d*y,d*x];
    return {x,y,z,p1:(1-z)/2};
  });
  // After crossing three, amplitudes can be written (1, i*y)/sqrt(2).
  // Factor out one common phase per output of the final Rx to get signed gains.
  const relative=steps[2].y*(code[3]==='0'?1:-1);
  return {code,steps,ideal:steps[3].p1,gains:[[.5,.5*relative],[.5,-.5*relative]]};
}
export function score(record,code,idealOnly=false){
  const result=model(code),{ideal}=result;
  const bits=idealOnly?String(ideal).repeat(record.shots):record.recordings[code].bits;
  const beads=[];
  let ones=0;
  for(let i=0;i<bits.length;i++){
    const bit=Number(bits[i]);ones+=bit;
    if(bit!==ideal)beads.push({shot:i+1,bit,t:(i+.5)/bits.length,time:opening+i/rate});
  }
  return {...result,idealOnly,bits,beads,ones,zeros:bits.length-ones};
}
export function verify(record,digest){
  if(record.schema!=='singing-braid/v1'||record.shots!==2048||record.codes.join()!==codes.join()||
    Object.keys(record.recordings).length!==16||!record.job_id)throw Error('Missing braid recordings');
  for(const code of codes){
    const {bits,sha256}=record.recordings[code];
    if(!/^[01]{2048}$/.test(bits)||digest(bits)!==sha256)throw Error('Damaged braid '+code);
  }
}
