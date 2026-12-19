import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {experiment} from '../twins/data.mjs';
import {score} from '../twins/music.mjs';
import {duration} from '../reef/data.mjs';
import {relief,droplets,makeTrack,blockSize,signalAt,options,setParams,sources,scenes} from '../shaders/signal.mjs';

const record=JSON.parse(readFileSync(new URL('../hardware/twins.json',import.meta.url)));
const linked=makeTrack(experiment(record));

test('the first two one-second groups use the measured squares, rows and moves',()=>{
  assert.equal(blockSize,256);
  assert.deepEqual(linked[0],{first:0,matches:20,rows:62,moves:130,
    cells:[0,0,0,0,4,0,2,1,2,4,4,1,0,1,1,0]});
  assert.deepEqual(linked[1],{first:256,matches:30,rows:99,moves:151,
    cells:[0,0,2,1,5,2,5,3,1,3,3,4,0,0,1,0]});
  assert.throws(()=>makeTrack({pairs:[]}));
});

test('each recording accounts for all 8,192 pairs exactly once, and matches the four beats per second',()=>{
  for(const mode of sources){
    const data=experiment(record,mode),track=makeTrack(data),beats=score(data);
    assert.equal(track.length,duration);
    assert.equal(track.at(-1).first+blockSize,8192);
    for(const [i,g] of track.entries()){
      assert.equal(g.first,i*256);
      assert.equal(g.cells.reduce((a,b)=>a+b),g.matches);
      assert.equal(g.matches,beats.slice(4*i,4*i+4).reduce((n,b)=>n+b.matches,0));
    }
    for(const [key,field] of [['square','matches'],['row','rows'],['direction','moves']]){
      assert.equal(track.reduce((s,g)=>s+g[field],0),data.totals[key]);
    }
    assert.deepEqual(data.links,data.links.map((_,i)=>track.reduce((s,g)=>s+g.cells[i],0)));
  }
});

test('the shader uniforms interpolate counts continuously through the loop and respond to the input slider',()=>{
  const start=signalAt(linked,0),end=signalAt(linked,32);
  assert.deepEqual(start,end);
  assert.deepEqual(start.signal,[0,-18/24,-5/35]);
  assert.deepEqual(start.cells,linked[0].cells);
  assert.deepEqual(signalAt(linked,.5).signal,[5/12,.5/24,5.5/35]);
  assert.equal(signalAt(linked,.5).cells[2],1);
  assert.equal(signalAt(linked,1,.5).cells[4],3);
  assert.equal(signalAt(linked,.25).weight,.15625);
  assert.deepEqual(signalAt(linked,-.5),signalAt(linked,31.5));
  const near=signalAt(linked,32-1e-6);
  assert.ok(near.signal.every((x,i)=>Math.abs(x-start.signal[i])<1e-9));
  for(const mode of sources){
    const track=makeTrack(experiment(record,mode));
    for(let t=0;t<duration;t+=.125){
      const zero=signalAt(track,t,0);
      assert.ok(zero.signal.every(v=>v===0));
      assert.ok(zero.cells.every(v=>v===1));
      assert.ok(signalAt(track,t).signal.every(v=>Math.abs(v)<=1));
    }
  }
});

test('frame links preserve the comparison, camera, source and scene and leave other studio views clean',()=>{
  const params=new URLSearchParams('view=shaders');
  for(const scene of scenes)for(const source of sources){
    const state={scene,source,strength:.37,position:18.547,frozen:true,drag:[.42,-.843],split:61};
    setParams(params,state);
    assert.deepEqual(options(params),state);
  }
  const dirty=new URLSearchParams('scene=unknown&source=other&x=42&signal=-3&frame=NaN&split=900');
  assert.deepEqual(options(dirty),{scene:'horizon',source:'twins',strength:0,position:0,
    drag:[1,0],split:95,frozen:true});
  setParams(params);
  assert.equal(params.toString(),'view=shaders');
  assert.equal(options(params).frozen,false);
});

test('the neutral picture collapses all drops and every recording drives visible geometry',()=>{
  assert.equal(relief(signalAt(linked,0).cells),1.5);
  assert.equal(relief(signalAt(linked,0,.5).cells),.75);
  for(const mode of sources){
    const track=makeTrack(experiment(record,mode));
    const start=droplets(signalAt(track,0),0,[.5,-.5]);
    const end=droplets(signalAt(track,32),Math.PI*2,[.5,-.5]);
    assert.ok(start.every((x,i)=>Math.abs(x-end[i])<1e-6));
    for(let t=0;t<duration;t+=.25){
      const on=signalAt(track,t),off=signalAt(track,t,0);
      assert.equal(relief(off.cells),0);assert.ok(relief(on.cells)>.5);
      const angle=t*Math.PI/16;
      for(const drag of [[0,0],[-1,1],[1,-1]]){
        const round=droplets(off,angle,drag),live=droplets(on,angle,drag);
        assert.equal(live.length,64);assert.ok(live.every(Number.isFinite));
        let outside=0;
        for(let j=0;j<64;j+=4){
          const [x,y,z,r]=live.slice(j,j+4);
          assert.ok(Math.hypot(...round.slice(j,j+3))+round[j+3]<.254);
          assert.ok(r>0&&Math.hypot(x,y,z)+r<.72);
          if(Math.hypot(x,y,z)+r>.254+.035*on.signal[0])outside++;
        }
        assert.ok(outside>=1);
      }
    }
  }
});

test('all three artworks have an independent shader and a direct split control',()=>{
  const view=readFileSync(new URL('../shaders/view.html',import.meta.url),'utf8');
  assert.match(view,/id="fx-show"/);
  for(const [i,scene] of scenes.entries()){
    assert.ok(view.includes('data-scene="'+scene+'"'));
    assert.ok(view.includes(['Lightwell','Quicksilver','Ink Peaks'][i]));
    const code=readFileSync(new URL('../shaders/'+scene+'.glsl',import.meta.url),'utf8');
    assert.match(code,/vec3 shade\(vec2 p\)/);
    assert.match(code,/lift/);
  }
});

test('a split can pin a different recorded or shuffled board to the left',()=>{
  for(const against of sources){
    const p=new URLSearchParams('split=50&against='+against);
    const state=options(p);
    assert.equal(state.against,against==='twins'?undefined:against);
    setParams(p,state);
    assert.deepEqual(options(p),state);
    setParams(p);assert.equal(p.toString(),'');
  }
  for(const invalid of ['against=independent','against=nope&split=12','against=twins&source=twins&split=70'])
    assert.equal(options(new URLSearchParams(invalid)).against,undefined);
});
