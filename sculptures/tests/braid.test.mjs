import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {score,model,codes,verify,flip,duration,opening,rate} from '../braid/score.mjs';
import {solid} from '../braid/print.mjs';
import {point,strandBeads} from '../braid/shape.mjs';

const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const record=JSON.parse(read('../hardware/braid.json'));
const digest=s=>createHash('sha256').update(s).digest('hex');
test('all sixteen IBM streams retain the original order and ideal comparisons',()=>{
  verify(record,digest);
  assert.equal(record.job_id,'dcj4rhe3bgfs73doj2bg');
  const outcomes=[9,2039,2040,11,2034,7,5,2040,2040,7,9,2034,9,2032,2038,7];
  let n=0;
  for(const [i,code] of codes.entries()){
    const s=score(record,code);
    assert.equal(s.ones,outcomes[i]);
    assert.equal(s.ideal,code.split('1').length%2===0?1:0);
    assert.deepEqual(s.steps.map(p=>p.p1),[.5,.5,.5,s.ideal]);
    assert.equal(score(record,code,true).beads.length,0);
    for(const [bit,[a,b]] of s.gains.entries()){
      assert.equal((a+b)**2,Number(s.ideal===bit));assert.equal(Math.abs(a),.5);
    }
    for(let j=0;j<4;j++){
      assert.equal(model(flip(code,j)).ideal,1-s.ideal);
      const [a,b]=[0,1,2].map(id=>point(code,id,(j+.5)/4)).sort((a,b)=>b[2]-a[2]);
      assert.equal(a[2],11);assert.ok(b[2]<0);
    }
    for(const {shot,bit,time,point:p} of strandBeads(s)){
      assert.equal(s.bits[shot-1],String(bit));assert.notEqual(bit,s.ideal);
      assert.equal(time,opening+(shot-1)/rate);assert.ok(time<duration);
      assert.ok(Math.abs(p[0]-144*((shot-.5)/record.shots-.5))<1e-8);n++;
    }
  }
  assert.equal(n,151);
  const bad=structuredClone(record);bad.recordings['0010'].bits='0'.repeat(2048);
  assert.throws(()=>verify(bad,digest));
});
test('the upright print is one welded, outward-facing, watertight STL with a flat foot',()=>{
  for(const code of process.env.BRAID_ALL?codes:['0000','1101']){
    const {positions:p,indices:t,size,stl}=solid(score(record,code));
    const view=new DataView(stl),count=p.length/3;
    assert.equal(size.y,180);assert.equal(view.getUint32(80,true),t.length/3);
    assert.equal(stl.byteLength,84+50*t.length/3);
    const edges=new Set(),coords=new Set();
    for(let i=0;i<p.length;i+=3){
      assert.ok(p[i+1]>=0);coords.add([p[i],p[i+1],p[i+2]].join());
    }
    assert.equal(coords.size,count,code);
    let volume=0;
    for(let j=0;j<t.length;j+=3){
      for(let k=0;k<3;k++){
        const a=t[j+k],b=t[j+(k+1)%3],key=a*count+b;
        if(edges.has(key))throw Error('Duplicated oriented edge '+code);
        edges.add(key);
      }
      const a=3*t[j],b=3*t[j+1],c=3*t[j+2];
      const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2],u=p[c]-p[a],v=p[c+1]-p[a+1],w=p[c+2]-p[a+2];
      const i=y*w-z*v,m=z*u-x*w,k=x*v-y*u;
      if(!(i*i+m*m+k*k>0))throw Error('Degenerate face '+code);
      volume+=p[a]*i+p[a+1]*m+p[a+2]*k;
    }
    assert.ok(volume>0);
    for(const key of edges)if(!edges.has((key%count)*count+Math.floor(key/count)))throw Error('Open edge '+code);
  }
});

import {music} from '../braid/sound.mjs';
test('the same four opening notes lead to two different chords and an exact IBM score',()=>{
  const openingNotes=music(score(record,'0000')).slice(0,4);
  for(const code of codes){
    const s=score(record,code),notes=music(s);
    assert.deepEqual(notes.slice(0,4),openingNotes);
    assert.equal(music(score(record,code,true)).length,20);
    assert.equal(notes.length,20+s.beads.length);
    for(const [i,n] of notes.slice(4,20).entries()){
      assert.equal(n.voice,s.ideal);assert.equal(n.time,opening+i*.5);
    }
    for(const [i,n] of notes.slice(20).entries()){
      const {time,shot,bit}=s.beads[i];
      assert.deepEqual([n.shot,n.time,n.voice],[shot,time,bit]);
    }
    const alt=model(flip(code,2));
    assert.deepEqual(alt.gains,s.gains.slice().reverse());
    for(let i=0;i<4;i++)assert.equal(flip(code,i)[i],code[i]==='0'?'1':'0');
  }
});
test('both studio entry points include the complete braid and interaction targets',()=>{
  const html=read('../ghost-reef.html');
  for(const site of [html,read('../../visualizer/dist/index.html')]){
    assert.match(site,/id="braid-tab" aria-controls="braid-view"/);
    assert.match(site,/data-go="braid"/);
    assert.doesNotMatch(site,/BRAID_PLAYER|BRAID_WORKER/);
    for(const c of codes)assert.ok(site.includes(record.recordings[c].bits));
    for(const [,id] of read('../braid/app.mjs').matchAll(/\$\('([\w-]+)'\)/g)){
      assert.equal(site.split('<script>')[0].split('id="br-'+id+'"').length,2,id);
    }
  }
});
