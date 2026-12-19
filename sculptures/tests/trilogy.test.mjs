import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {crystal,grove} from '../experiments/geometry.mjs';
import {composition} from '../experiments/sound.mjs';
import {
  choices,cursor,decodeWords,depthSweep,fire,fringe,home,initial,mirror,
  paramsFor,pct,samples,sites,steps,suites,timeOf,unpack
} from '../experiments/data.mjs';

const read=suite=>JSON.parse(readFileSync(new URL('../hardware/'+suite+'.json',import.meta.url)));
const light=read('eraser'),chain=read('chain');
const a=unpack(light),b=unpack(chain);

test('the full ordered IBM recordings survive decoding at both widths',()=>{
  assert.equal(light.seconds+chain.seconds,58);
  assert.equal(Object.keys(a).length,96);
  assert.equal(Object.keys(b).length,102);
  for(const [job,decoded,width] of [[light,a,1],[chain,b,2]]){
    assert.equal(job.backend,'ibm_kingston');
    assert.ok(job.max_probability_difference<1e-10);
    for(const [key,{words}] of Object.entries(decoded)){
      assert.equal(words.length,samples);
      const bytes=Buffer.alloc(samples*width);
      words.forEach((word,i)=>bytes.writeUIntLE(word,width*i,width));
      assert.equal(createHash('sha256').update(bytes).digest('hex'),job.experiments[key].sha256);
    }
  }
  assert.throws(()=>decodeWords('',15),/Incomplete/);
  assert.throws(()=>decodeWords(Buffer.alloc(samples,4).toString('base64'),2),/width/);
});

test('Eraser sorts all shots including dark ones, and reads the path control separately',()=>{
  for(const basis of ['path','erase']){
    const [all,x,y]=choices.eraser.map(tag=>fringe(a,basis,tag));
    for(let i=0;i<48;i++){
      assert.equal(x[i].total+y[i].total,all[i].total);
      assert.equal(all[i].total,samples);
      assert.equal(x[i].lit+y[i].lit,all[i].lit);
      assert.ok(Math.abs(x[i].prediction+y[i].prediction-1)<1e-8);
      assert.ok(Math.abs(all[i].prediction-.5)<1e-8);
      if(basis==='path')assert.equal(x[i].prediction,.5);
    }
  }
  assert.deepEqual(a['erase-24'].counts,[506,8,9,501]);
  assert.deepEqual(choices.eraser.map(tag=>pct(fringe(a,'erase',tag)[24].rate)),['50.3%','98.4%','1.8%']);
  assert.deepEqual(a['path-24'].counts,[260,268,259,237]);
});

test('Wildfire preserves site order and Rewind shares its forward snapshots',()=>{
  for(const [key,site] of Object.entries({left:3,centre:7,right:11,dark:-1})){
    const rows=fire(b,key);
    assert.equal(rows.length,17);
    assert.deepEqual(rows[0].ideal.ones,Array.from({length:15},(_,i)=>+(i===site)));
    for(const row of rows)for(let i=0;i<sites;i++)
      assert.equal(row.hits[i],row.words.filter(x=>x&(1<<i)).length);
  }
  assert.deepEqual(['centre-12','dark-12'].map(k=>b[k].hits[7]),[576,178]);
  for(const label of choices.rewind){
    const rows=mirror(b,label);
    for(let i=0;i<=6;i++)assert.equal(rows[i],b['centre-'+i]);
    for(const frame of [...rows,...depthSweep(b,label)])
      assert.equal(frame.returns,frame.words.filter(x=>x===home).length);
    assert.equal(rows[12],depthSweep(b,label)[5]);
  }
  assert.deepEqual(choices.rewind.map(k=>mirror(b,k)[12].returns),[560,118]);
  assert.deepEqual(choices.rewind.map(k=>depthSweep(b,k)[11].returns),[113,259]);
  assert.ok(depthSweep(b,'clean').every(r=>r.ideal.home===1));
});

test('each independent attempt gets exactly one distinct nondegenerate facet',()=>{
  const {points,centres,ids}=crystal();
  assert.equal(ids.length,3*samples);
  const distinct=new Set();
  for(let i=0;i<samples;i++){
    assert.deepEqual(ids.slice(3*i,3*i+3),[i,i,i]);
    distinct.add(centres.slice(9*i,9*i+3).join(','));
    const p=points.slice(9*i,9*i+9);
    const [x,y,z]=p.slice(3,6).map((v,j)=>v-p[j]);
    const [u,v,w]=p.slice(6).map((val,j)=>val-p[j]);
    assert.ok(Math.hypot(y*w-z*v,z*u-x*w,x*v-y*u)>1e-8);
  }
  assert.equal(distinct.size,samples);
  const {branches}=grove();
  assert.equal(new Set(branches.filter((v,i)=>i%3===2)).size,15);
});

test('frame links, timelines and music agree for every mode',()=>{
  for(const piece of suites)for(const mode of choices[piece]){
    const track=piece==='eraser'?fringe(a,'erase',mode):piece==='wildfire'?fire(b,mode):mirror(b,mode);
    assert.equal(track.length,steps[piece]);
    const {events}=composition(piece,track);
    for(const [i,row] of track.entries()){
      const t=timeOf(piece,i);
      assert.equal(cursor(piece,t).i,i);
      assert.equal(cursor(piece,t).mix,0);
      const note=events.find(e=>e.time===t);
      assert.ok(note);
      assert.equal(note.level,piece==='eraser'?.006+.092*row.rate:
        piece==='wildfire'?.052*row.ones[7]:.045+.057*row.rate);
      const url=new URLSearchParams('basis=path&angle=42');
      paramsFor(url,{piece,mode,basis:'erase',t,paused:true});
      const frame=initial(url.get('view'),url);
      assert.deepEqual([frame.piece,frame.mode,frame.t,frame.paused,frame.basis],[piece,mode,t,true,'erase']);
    }
    assert.ok(events.every(e=>e.time>=0&&e.time<32&&Number.isFinite(e.pitch)&&e.level>=0));
    assert.equal(cursor(piece,32).i,track.length-1);
  }
});
