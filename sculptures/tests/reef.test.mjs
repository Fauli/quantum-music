import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {bits,decode,duration,eventCount,ghostCodes,notes,packOrder,replayData,shotEvidence} from '../reef/data.mjs';
import {hash} from '../reef/recordings.mjs';
import {blueprint} from '../reef/shape.mjs';
import {printFile} from '../reef/print.mjs';
import {Performance} from '../reef/sound.mjs';
import {landingMaps,shotPair,stairRows} from '../reef/story.mjs';
import {arrivals} from '../reef/walkthrough.mjs';
import {galleryLabels} from '../reef/labels.mjs';

const load=name=>JSON.parse(readFileSync(new URL('../hardware/'+name+'.json',import.meta.url)));
const catalog=load('runs'),archive=load('replays');
const runs=replayData({runs:catalog.runs.filter(r=>archive.recordings[r.job_id])},archive);
const third=runs.find(r=>r.data.job_id==='dcejoqd97ukc738snkrg');

test('the offline viewer embeds its resources and the labels include every recorded bell',()=>{
  const html=readFileSync(new URL('../ghost-reef.html',import.meta.url),'utf8');
  assert.doesNotMatch(html,/<(?:script|img|audio|iframe)\b[^>]*\bsrc=/i);
  assert.doesNotMatch(html,/\/\* REEF_(CSS|JS) \*\//);
  const music=readFileSync(new URL('../../visualizer/dist/index.html',import.meta.url),'utf8');
  assert.ok(music===html.replace('data-entry="reef"','data-entry="midi"').replace('<title>Ghost Reef','<title>MIDI Lab'));
  for(const id of ['walk-play','music-template','note-inspector','normal-grid','quantum-grid','waves'])
    assert.ok(html.includes('"'+id+'"'));
  const sheet=galleryLabels(runs);
  assert.equal(sheet,readFileSync(new URL('../ghost-reef-labels.html',import.meta.url),'utf8'));
  assert.equal(sheet.split('<section>').length-1,Math.ceil((runs.length+1)/4));
  assert.equal(sheet.split('<article>').length-1,runs.length+1);
  assert.equal(sheet.split('<circle ').length-1,runs.reduce((n,r)=>n+r.events.length,0));
  for(const r of runs){
    assert.ok(sheet.includes(r.data.job_id));
    assert.ok(html.includes(r.digest));
  }
});

test('the saved IBM performances keep their numbers, shot order, timing and counts',()=>{
  const recordings=[
    ['dce7fsl97ukc738s5ao0',259,'4c956805cb183c56f6f14706b6ac8c386dbf98c74f550bfd392a07ad85a253c7'],
    ['dcejoh0m0k8s738mmdlg',344,'8def998d52be52024bc9715e30642e2b85e4d6533db19c97ebd3e607b3dfd71d'],
    ['dcejoqd97ukc738snkrg',335,'4edb17cc707755dde026ff5c8566ffba27a8783b864c4d9f9f8b36f11674b7f7'],
    ['dci6rgss3rfc73b94pqg',318,'e552cf58de58db67a362938b53e70fbcae4730ffecb9ff6500f2de221d879a89'],
    ['dci6rhkf4m3s73ccu4b0',289,'84b911fb2f49e60e9c7f1edf7b173b9252478b3e842b738ff4a23b4512f867b5']
  ];
  for(const [i,[id,count,digest]] of recordings.entries()){
    const run=runs[i];
    assert.equal(run.number,i+1);
    assert.equal(run.data.job_id,id);
    assert.equal(hash(packOrder(run.data,Array.from(run.codes,bits))),digest);
    assert.equal(run.digest,digest);
    assert.equal(run.events.length,count);
    assert.equal(eventCount(run.events,duration),count);
    for(const e of run.events){
      assert.equal(e.time,(e.shot-1)/256);
      assert.equal(eventCount(run.events,e.time),e.index+1);
      assert.equal(eventCount(run.events,e.time-1/512),e.index);
      assert.equal(shotEvidence(run,e.shot).voice,e.voice);
      assert.equal(e.code,ghostCodes[e.voice]);
    }
  }
});

test('the staircase and shot decoder agree for all eight possible walks',()=>{
  for(let mask=0;mask<8;mask++){
    const moves=[0,1,2].map(i=>mask&(1<<i)?-1:1);
    const rows=stairRows(moves);
    assert.equal(rows[0],4);
    const end=rows.at(-1);
    assert.ok([1,3,5,7].includes(end));
    if(end===1)assert.deepEqual(rows,[4,3,2,1]);
    if(end===7)assert.deepEqual(rows,[4,5,6,7]);
    const code=((end-1)<<2)|Number(moves[2]<0);
    assert.equal(decode(code).ghost,false);
  }
});

test('the story compares recorded shots on one square without changing an answer',()=>{
  for(const run of runs){
    for(const e of run.events){
      const {here,opposite}=shotPair(run,e.shot);
      const other=shotEvidence(run,opposite);
      assert.equal(here.x,other.x);
      assert.equal(here.y,other.y);
      assert.notEqual(here.coin,other.coin);
      assert.equal(other.ghost,false);
    }
  }
  assert.equal(shotPair(third,8).opposite,59);
  assert.equal(shotPair(third,59).opposite,8);
});

test('the guide compares two exact walks with the selected recorded landings',()=>{
  for(const run of runs){
    const {ordinary,ideal,recorded}=landingMaps(run);
    for(const map of [ordinary,ideal,recorded]){
      assert.ok(Math.abs(map.reduce((a,b)=>a+b,0)-1)<1e-12);
      assert.equal(map.filter(p=>p>0).length,16);
    }
    assert.ok(Math.abs(ordinary[25]-ordinary[27])<1e-12);
    assert.ok(ideal[25]>ordinary[25]&&ideal[27]<ordinary[27]);
    assert.deepEqual(recorded,run.data.hardware_probabilities);
    assert.ok(ideal.every((p,i)=>Math.abs(p-run.data.ideal_probabilities[i])<1e-12));
  }
});

test('each turn shows the full distribution, with chip data only for the recorded finish',()=>{
  for(const phase of [90,180,270]){
    for(let turn=0;turn<=3;turn++){
      const {ordinary,ideal,recorded}=landingMaps(third,turn,phase);
      assert.equal(recorded,turn===3&&phase===180?third.data.hardware_probabilities:null);
      for(const map of [ordinary,ideal]){
        assert.ok(Math.abs(map.reduce((a,b)=>a+b,0)-1)<1e-12);
        if(turn===0)for(const i of [34,38])assert.ok(Math.abs(map[i]-.5)<1e-12);
      }
      const agree=ordinary.every((p,i)=>Math.abs(p-ideal[i])<1e-12);
      assert.equal(agree,turn<2||(phase===180&&turn===2));
    }
  }
});

test('the two waves add to the full simulated odds, including between presets',()=>{
  for(let phase=90;phase<=270;phase+=5){
    const waves=arrivals(third.data.recipe.angle,phase);
    const maps=landingMaps(third,2,phase);
    assert.ok(Math.abs(waves.ordinary-maps.ordinary[20])<1e-12);
    assert.ok(Math.abs(waves.quantum-maps.ideal[20])<1e-12);
    assert.equal((100*waves.ordinary).toFixed(1),'6.5');
    assert.ok(Math.abs(maps.ideal[52]+maps.ideal[20]-2*waves.ordinary)<1e-12);
  }
  assert.deepEqual([90,180,270].map(p=>(100*landingMaps(third,2,p).ideal[20]).toFixed(1)),['0.3','6.5','12.6']);
});

test('a ghost needs a contradiction between the final direction and the row',()=>{
  assert.deepEqual(Array.from({length:32},(_,i)=>i).filter(i=>decode(i).ghost),ghostCodes);
  const shot=shotEvidence(third,8);
  assert.deepEqual(shot,{shot:8,bits:'11101',x:5,y:7,coin:1,ghost:true,voice:6,time:7/256});
  assert.equal(notes[shot.voice],'E5');
  assert.equal(shotEvidence(third,1).ghost,false);
  for(const i of [0,-1,1.2,8193])assert.throws(()=>shotEvidence(third,i),RangeError);
});

test('missing or altered shot records cannot turn into a performance',()=>{
  const one={runs:[third.data]},broken=structuredClone(archive);
  const record=broken.recordings[third.data.job_id];
  record.order='0'+record.order.slice(1);
  assert.throws(()=>replayData(one,broken),/disagrees/);
  record.order='';
  assert.throws(()=>replayData(one,broken),/complete shot order/);
  assert.throws(()=>packOrder({shots:1},['1112']),/five-bit/);
});

test('the same fan supports every recording and every ghost has one bud',()=>{
  const ideal=blueprint(third.weights,[]);
  assert.equal(ideal.base.length,16*7);
  assert.deepEqual(ideal.buds,[]);
  for(const run of runs){
    const shape=blueprint(run.weights,run.groups);
    assert.deepEqual(shape.base,ideal.base);
    assert.deepEqual(shape,blueprint(run.weights,run.groups));
    assert.equal(shape.plumes.length,8);
    assert.deepEqual(shape.buds.map(b=>b.voice),run.events.map(e=>e.voice));
    assert.deepEqual(shape.buds.map(b=>b.index),run.events.map(e=>e.index));
  }
});

test('loop lookahead schedules each ghost once across the boundary and seeking restores it',()=>{
  let now=0;
  const p=new Performance([],()=>assert.fail('loop must keep playing')),bells=[];
  p.clock=()=>now;p.loop=true;p.silent=true;p.events=third.events;
  p.bell=e=>bells.push(e.shot);
  try{
    p.start();
    for(let i=1;i<=32*32;i++){now=i/32;p.schedule()}
    assert.deepEqual(bells,[...third.events,...third.events.filter(e=>e.time<.12)].map(e=>e.shot));
    assert.equal(p.time(),0);
    p.pause();p.seek(7/256);bells.length=0;p.start();
    assert.equal(bells[0],8);
  }finally{p.pause()}
});

test('the print preview and closed Z-up STL use identical geometry',()=>{
  const {positions,indices,size,stl}=printFile(blueprint(third.weights,third.groups));
  const view=new DataView(stl),edges=new Map(),n=positions.length/3;
  assert.ok(Math.abs(size.x-180)<.001);
  assert.equal(view.getUint32(80,true),indices.length/3);
  assert.equal(stl.byteLength,84+50*indices.length/3);
  let base=0;
  for(let i=0,off=84;i<indices.length;i+=3,off+=50){
    let flat=true;
    for(let k=0;k<3;k++){
      const a=indices[i+k],b=indices[i+(k+1)%3];
      const key=Math.min(a,b)*n+Math.max(a,b);
      const previous=edges.get(key);
      const dir=a<b?1:-1;
      if(previous===undefined)edges.set(key,dir);
      else{assert.equal(previous,-dir);edges.set(key,0)}
      const start=off+12+k*12;
      assert.equal(view.getFloat32(start,true),positions[3*a]);
      assert.equal(view.getFloat32(start+4,true),-positions[3*a+2]);
      const z=view.getFloat32(start+8,true);
      assert.equal(z,positions[3*a+1]);assert.ok(z>=0);
      flat=flat&&z===0;
    }
    if(flat)base++;
  }
  assert.ok(base>100);
  for(const edge of edges.values())assert.equal(edge,0);
});
