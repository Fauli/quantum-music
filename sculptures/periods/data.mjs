// Fixed teaching examples only. The charts compare three known spectra.
export const examples={
  15:{bits:4,base:2,cycle:[1,2,4,8],work:[1,2,4,8],width:7},
  21:{bits:5,base:4,cycle:[1,4,16],work:[0,1,2],width:5}
};
export const bits=(n,width)=>n.toString(2).padStart(width,'0');
export const percent=p=>(100*p).toFixed(1)+'%';
export const fmt=n=>n.toLocaleString('en-US');
export const widths=n=>Number.isInteger(n)&&n>=4&&n<=8192?2*n+3:null;

export function recordings(job){
  if(job.schema!=='studio-periods/v1'||job.shots!==4096)throw Error('Unexpected RSA lesson recording');
  const rows={};
  for(const n of [15,21])for(const mode of ['mix','direct']){
    const key=n+'-'+mode;
    const {words,ideal,qubits}=job.experiments[key];
    const data=Uint8Array.from(atob(words),c=>c.charCodeAt(0));
    if(data.length!==job.shots||qubits!==examples[n].width||data.some(x=>x>=2**qubits)||
      ideal.length!==8||!ideal.every(x=>x>=0&&x<=1)||Math.abs(ideal.reduce((s,v)=>s+v,0)-1)>1e-8)
      throw Error('Damaged recording for '+key);
    const counts=Array(8).fill(0);
    for(const word of data)counts[word&7]++;
    rows[key]={data,ideal,counts,probs:counts.map(c=>c/data.length)};
  }
  return rows;
}
export function comparisons(rows,n){
  const observed=rows[n+'-mix'].probs;
  const predictions={2:[.5,0,0,0,.5,0,0,0],3:rows['21-mix'].ideal,4:rows['15-mix'].ideal};
  return [2,3,4].map(period=>{
    const ideal=predictions[period];
    const gap=ideal.reduce((t,p,i)=>t+Math.abs(p-observed[i]),0)/2;
    return {period,ideal,gap};
  }).sort((a,b)=>a.gap-b.gap);
}
// Follow only the paths with remainder 1 in these two eight-step examples.
// A step starts with amplitude 1/√8. The final mix contributes another 1/√8.
export function firstPaths(n,column){
  const paths=n===15?[0,4]:[0,3,6];
  let x=0,y=0;
  const arrows=paths.map(step=>{
    const angle=2*Math.PI*column*step/8; // inverse transform, screen y points down
    const start=[x,y];
    x+=Math.cos(angle);y+=Math.sin(angle);
    return {step,start,end:[x,y]};
  });
  const chance=(x*x+y*y)/64;
  return {arrows,chance:chance<1e-15?0:chance};
}
export function arithmetic(n,period){
  if(!((n===15&&period===4)||(n===21&&period===3)))return null;
  const square=examples[n].base**period, root=Math.sqrt(square);
  const sides=[root-1,root+1];
  // Each side in these two examples is at most nine.
  const factors=sides.map(v=>[9,8,7,6,5,4,3,2,1].find(f=>v%f===0&&n%f===0));
  return {square,root,sides,factors};
}
