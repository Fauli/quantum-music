import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readInk,pack,unpackMask,deal,area,perPixel,expose,lookup,stats,scan,groups,bright,points} from '../ink/data.mjs';
import {Harp} from '../ink/music.mjs';
const read=f=>readFileSync(new URL(f,import.meta.url),'utf8');
const frames=readInk(JSON.parse(read('../hardware/eraser.json')));
const drawing=Uint8Array.from({length:area},(_,i)=>+(i%160>=80));

test('ink, paper and control use the documented IBM phases and unreweighted counts',()=>{
  assert.deepEqual(frames.erase.map(f=>f.ideal),[[0,.5,.5,0],[.5,0,0,.5]]);
  assert.deepEqual(frames.path.map(f=>f.ideal),Array(2).fill([.25,.25,.25,.25]));
  assert.deepEqual(groups.map(g=>stats(frames.erase,g).map(s=>s.lit)),[[491,515],[7,506],[484,9]]);
  assert.deepEqual(groups.map(g=>stats(frames.path,g).map(s=>s.lit)),[[498,519],[260,260],[238,259]]);
});
test('every full block deals each shot exactly once and retains the marker bit',()=>{
  const order=deal();assert.deepEqual(deal(),order);assert.equal(points,42240);
  for(let start=0;start<points;start+=1024){
    const block=order.slice(start,start+1024);
    assert.equal(new Set(block).size,block.length);
    assert.ok(block.every(v=>v<1024));
  }
  for(const source of Object.values(frames)){
    const codes=expose(source,drawing);
    const full=scan(codes,'all'),a=scan(codes,'a'),b=scan(codes,'b');
    assert.equal(full.total,a.total+b.total);
    for(let k=0;k<32;k++)assert.equal(full.beats[k].hits,a.beats[k].hits+b.beats[k].hits);
    for(let i=0;i<codes.length;i++){
      const ink=drawing[Math.floor(i/perPixel)];
      const expected=source[ink].words[order[i]];
      assert.equal(codes[i],expected);
      assert.equal(+bright(codes[i],'all'),+bright(codes[i],'a') + +bright(codes[i],'b'));
      if(i%331===0)assert.deepEqual(lookup(source,drawing,i),{ink,index:order[i],word:expected});
    }
  }
  assert.throws(()=>expose(frames.erase,[1,0]));
});
test('the scanned score follows the vertical location and energy of the actual spots',()=>{
  const codes=new Uint8Array(points).fill(1);
  codes[0]=0;codes[points-1]=2;
  const {beats,total}=scan(codes,'all');
  assert.equal(total,2);assert.equal(beats[0].band,0);assert.equal(beats[31].band,7);
  const harp=new Harp();harp.read(beats);
  assert.equal(harp.events.length,128);
  assert.equal(harp.events[32].time,8);
  const heard=[];
  harp.tone=(channel,pitch,time,len,gain)=>heard.push({pitch,gain});
  harp.events.slice(0,32).forEach(e=>harp.bell(e,0));
  assert.equal(heard.length,6);assert.ok(heard[0].pitch>heard[3].pitch);
  assert.ok(heard.every(t=>t.gain>0));
});
test('drawing links round-trip both compact and full grids and reject broken input',()=>{
  const full=Uint8Array.from({length:area},(_,i)=>i%7===3?1:0);
  assert.equal(pack(drawing)[0],'r');assert.equal(pack(full)[0],'b');
  for(const mask of [drawing,full,new Uint8Array(area),new Uint8Array(area).fill(1)]){
    const text=pack(mask);
    assert.ok(text.length<=2350);
    assert.match(text,/^[rb][\w-]+$/);
    assert.deepEqual(unpackMask(text),mask);
  }
  for(const invalid of ['','p9','rA','rAAAB','rAAA','r_w','rAA','b00','b/','b'+('0'.repeat(4000)),null]){
    assert.equal(unpackMask(invalid),null);
  }
  assert.throws(()=>pack([1]));
});
test('the studio ships the editor and its local controls in both offline players',()=>{
  for(const f of ['../ghost-reef.html','../../visualizer/dist/index.html']){
    const page=read(f).split('<script>')[0];
    assert.match(page,/id="ink-tab" aria-controls="ink-view"/);
    assert.match(page,/data-go="ink"/);
    assert.doesNotMatch(page,/INK_PLAYER/);
    for(const [,id] of read('../ink/app.mjs').matchAll(/\$\('([\w-]+)'\)/g))
      assert.equal(page.split('id="gi-'+id+'"').length,2,id);
  }
});
