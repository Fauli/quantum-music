import {samples,unpack,sortTag} from '../experiments/data.mjs';

export const columns=160,rows=88,area=columns*rows;
export const groups=['all','a','b'];
export const bases=['erase','path'];
export const perPixel=3;
export const points=area*perPixel;

export function readInk(job){
  const data=unpack(job);
  return Object.fromEntries(bases.map(basis=>[basis,[data[basis+'-32'],data[basis+'-24']]]));
}

// Both filters see the same indexed draws. The lookup never depends on the
// filter, the mask, the screen width or time. Each bag of 1024 is a permutation.
export function deal(){
  let state=9238;
  const order=new Uint16Array(points);
  for(let i=0;i<points;i++){
    const j=i%samples;
    state=(Math.imul(1664525,state)+1013904223)>>>0;
    const k=i-j+Math.floor((state/4294967296)*(j+1));
    order[i]=order[k];order[k]=j;
  }
  return order;
}
const order=deal();
export function lookup(frames,mask,i){
  const ink=mask[Math.floor(i/perPixel)];
  const index=order[i],word=frames[ink].words[index];
  return {ink,index,word};
}
export const bright=(word,group)=>!(word&1)&&(group==='all'||(word===0?'a':'b')===group);

export function expose(frames,mask){
  if(mask.length!==area)throw Error('Wrong canvas size');
  const codes=new Uint8Array(points);
  for(let i=0;i<points;i++)codes[i]=frames[mask[Math.floor(i/perPixel)]].words[order[i]];
  return codes;
}
export function stats(frames,group){
  return frames.map(f=>{
    const {lit,total,rate}=sortTag(f,group);
    return {lit,total,rate,share:lit/samples};
  });
}

// Each beat scans five columns. Count the visible points in eight horizontal
// bands. The busiest band chooses a note and the total controls its weight.
export function scan(codes,group){
  const bands=Array.from({length:32},()=>Array(8).fill(0));
  let total=0;
  codes.forEach((word,i)=>{
    if(!bright(word,group))return;
    const pixel=Math.floor(i/perPixel);
    bands[Math.floor(pixel%columns/5)][Math.floor(pixel/columns/11)]++;
    total++;
  });
  const beats=bands.map((counts,i)=>({
    column:i,hits:counts.reduce((s,n)=>s+n,0),
    band:counts.indexOf(Math.max(...counts))
  }));
  return {total,beats};
}

// Pack the drawing itself. No user input is executed, and expansion is
// bounded by the 160 x 88 grid even for a corrupted postcard link.
export function pack(mask){
  if(mask.length!==area)throw Error('Wrong canvas size');
  const bytes=new Uint8Array(area/8);
  mask.forEach((b,i)=>{bytes[i>>3]|=(b&1)<<(i&7)});
  let runs=[];
  for(let i=0;i<bytes.length;){
    const v=bytes[i];let n=1;
    while(n<255&&bytes[i+n]===v)n++;
    runs.push(n,v);i+=n;
  }
  const short=runs.length<bytes.length;
  return (short?'r':'b')+btoa(String.fromCharCode(...(short?runs:bytes))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
}
export function unpackMask(text){
  if(!text||text.length>2350||!/^([rb])[\w-]+$/.test(text))return null;
  let s;
  try{s=atob(text.slice(1).replaceAll('-','+').replaceAll('_','/'))}catch{return null}
  const bytes=new Uint8Array(area/8);
  if(text[0]==='b'){
    if(s.length!==bytes.length)return null;
    for(let i=0;i<s.length;i++)bytes[i]=s.charCodeAt(i);
  }else{
    if(s.length%2)return null;
    let k=0;
    for(let i=0;i<s.length;i+=2){
      const n=s.charCodeAt(i);
      if(!n||k+n>bytes.length)return null;
      bytes.fill(s.charCodeAt(i+1),k,k+n);k+=n;
    }
    if(k!==bytes.length)return null;
  }
  return Uint8Array.from({length:area},(_,i)=>(bytes[i>>3]>>(i&7))&1);
}
