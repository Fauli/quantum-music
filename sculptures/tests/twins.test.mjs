import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {bits,eventCount} from '../reef/data.mjs';
import {printFile} from '../reef/print.mjs';
import {count,statistics,experiment,shuffleIndex,bellTest,readOrder,describe} from '../twins/data.mjs';
import {planResults} from '../twins/lesson.mjs';
import {score} from '../twins/music.mjs';
import {anatomy,printShape} from '../twins/shape.mjs';

const record=JSON.parse(readFileSync(new URL('../hardware/twins.json',import.meta.url)));
const {linked,independent,check}=statistics(record);
const mixed=experiment(record,'shuffle');

test('the two saved IBM shot sequences retain both halves, order and bit orientation',()=>{
  assert.equal(record.job_id,'dci74qkf4m3s73ccufmg');
  for(const [mode,digest] of Object.entries({
    twins:'089f27fa0d8dca746a74f1e6f2aab0edc4fe1809a77fed81af86bccf9a515b4e',
    independent:'271c90385a64388619543d5e3d219e6f1ef00e22192eb02000194e402af96bab'
  })){
    const {order,sha256}=record.recordings[mode];
    assert.equal(sha256,digest);
    assert.equal(createHash('sha256').update(order).digest('hex'),digest);
    assert.equal(order.length,16384);
    assert.throws(()=>readOrder({order:order.slice(1)}));
    assert.throws(()=>readOrder({order:'Z'+order.slice(1)}));
  }
  const {a,b}=linked.pairs[0];
  assert.equal(bits(b)+bits(a),'0010101101');
  assert.equal(describe(a),'Row 3 · Column 5 · Down');
  assert.deepEqual(linked.totals,{square:770,row:2788,direction:4567});
  assert.deepEqual(independent.totals,{square:568,row:2330,direction:4188});
  assert.equal(eventCount(linked.matches,2/256),0);
  assert.equal(eventCount(linked.matches,3/256),1);
  assert.equal(eventCount(linked.matches,4/256),2);
});

test('shuffling preserves both sculptures and reassigns the right voice exactly once',()=>{
  assert.equal(new Set(shuffleIndex(37)).size,count);
  assert.equal(mixed.totals.square,594);
  assert.deepEqual(mixed.pairs,experiment(record,'shuffle',37).pairs);
  assert.notDeepEqual(mixed.links,experiment(record,'shuffle',38).links);
  assert.deepEqual(anatomy(mixed),anatomy(linked));
  assert.notDeepEqual(printShape(mixed),printShape(linked));
  for(const [i,p] of mixed.pairs.entries()){
    assert.equal(p.a,linked.pairs[i].a);
    assert.equal(p.b,linked.pairs[p.rightIndex].b);
  }
});

test('the duet uses the recorded directions and counts every thread exactly once',()=>{
  for(const performance of [linked,independent,mixed]){
    const beats=score(performance);
    assert.equal(beats.length,128);
    assert.equal(beats.at(-1).time,31.75);
    assert.equal(beats.reduce((n,e)=>n+e.matches,0),performance.totals.square);
    const ranks=Array(16).fill(0);
    for(const {index,cell,rank,time} of performance.matches){
      const {a,b}=performance.pairs[index];
      assert.equal(a>>1,cell);assert.equal(b>>1,cell);
      assert.equal(time,index/256);
      assert.equal(rank,ranks[cell]++);
    }
    assert.deepEqual(ranks,performance.links);
    for(const [i,e] of beats.entries()){
      const {a,b}=performance.pairs[64*i];
      assert.equal(e.together,(a&1)===(b&1));
      if(e.together)assert.equal(e.answer-e.pitch,7);
    }
  }
});

test('all 16 advance plans miss at least one round, and the four IBM checks score independently',()=>{
  for(let i=0;i<16;i++){
    const plan=[0,1,2,3].map(k=>(i>>k)&1);
    assert.ok([1,3].includes(planResults(plan).filter(r=>r.win).length));
  }
  assert.deepEqual(check.trials.map(t=>t.wins),[6878,6932,6805,6882]);
  assert.equal(check.wins,27497);assert.equal(check.total,32768);
  assert.equal(check.S,2.713134765625);
  assert.throws(()=>bellTest({...record,checks:record.checks.slice(1)}));
});

test('the twins STL is 180 mm wide, connected, closed and consistently oriented',()=>{
  const {indices,positions,stl,size}=printFile(printShape(linked));
  const n=positions.length/3,edges=new Map(),parents=Uint32Array.from({length:n},(_,i)=>i);
  function root(i){while(i!==parents[i]){parents[i]=parents[parents[i]];i=parents[i]}return i}
  assert.ok(Math.abs(size.x-180)<.001);
  assert.equal(stl.byteLength,84+50*indices.length/3);
  for(let i=0;i<indices.length;i+=3)for(let j=0;j<3;j++){
    const a=indices[i+j],b=indices[i+(j+1)%3],k=Math.min(a,b)*n+Math.max(a,b);
    assert.notEqual(a,b);
    const dir=a<b?1:-1;
    if(edges.has(k)){assert.equal(edges.get(k),-dir);edges.set(k,0)}
    else edges.set(k,dir);
    parents[root(a)]=root(b);
  }
  assert.ok([...edges.values()].every(v=>v===0));
  assert.equal(new Set(parents.map((_,i)=>root(i))).size,1);
});
