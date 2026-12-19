import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildCoral, coralSkeleton, measurementSeed } from '../coral.mjs';
import { comparisonCollection } from '../comparison-data.mjs';
import { binarySTL } from '../mesh.mjs';
const collection=comparisonCollection(JSON.parse(readFileSync(new URL('../hardware/runs.json',import.meta.url))).runs);

test('coral preserves measured weights and separates deterministic composition from growth',()=>{
  const {data,results}=collection.runs[0],p=results.hardware.probabilities,original=Array.from(p),seed=measurementSeed(data.raw_counts);
  assert.equal(seed,measurementSeed(Object.fromEntries(Object.entries(data.raw_counts).reverse())));
  const options={seed,referencePeak:collection.probabilityPeak};
  const a=coralSkeleton(p,options),b=coralSkeleton(p,options);
  assert.deepEqual(a,b);
  assert.ok(Math.abs(a.weights.reduce((a,b)=>a+b,0)-1)<1e-12);
  assert.deepEqual(a.weights,original.filter((_,i)=>i%8%2===1&&Math.floor(i/8)%2===1));
  assert.notDeepEqual(a.segments,coralSkeleton(p,{...options,seed:seed+1}).segments);
  assert.notDeepEqual(a.segments,coralSkeleton(results.ideal.probabilities,options).segments);
  assert.deepEqual(Array.from(p),original);
  assert.throws(()=>buildCoral(p,{curl:9}),RangeError);
  assert.throws(()=>buildCoral([NaN]),RangeError);
});

function inspectSolid(mesh) {
  const edges=new Map(),neighbors=mesh.vertices.map(()=>[]);let volume=0;
  for(const t of mesh.triangles){
    const[a,b,c]=t.map(i=>mesh.vertices[i]);assert.ok([...a,...b,...c].every(Number.isFinite));
    const u=b.map((v,i)=>v-a[i]),v=c.map((v,i)=>v-a[i]);
    assert.ok(Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])>1e-12,'nondegenerate triangle');
    volume+=(a[0]*(b[1]*c[2]-b[2]*c[1])+a[1]*(b[2]*c[0]-b[0]*c[2])+a[2]*(b[0]*c[1]-b[1]*c[0]))/6;
    for(let i=0;i<3;i++){const a=t[i],b=t[(i+1)%3],key=`${Math.min(a,b)},${Math.max(a,b)}`,e=edges.get(key)||[0,0];e[0]++;e[1]+=a<b?1:-1;edges.set(key,e);neighbors[a].push(b);neighbors[b].push(a);}
  }
  assert.ok([...edges.values()].every(([count,direction])=>count===2&&direction===0),'watertight, consistent winding');
  assert.ok(volume>1000,'positive solid volume');
  const seen=new Set([0]),stack=[0];while(stack.length)for(const n of neighbors[stack.pop()])if(!seen.has(n)){seen.add(n);stack.push(n);}
  assert.equal(seen.size,mesh.vertices.length,'one connected surface');
  assert.ok(Math.min(...mesh.vertices.map(v=>v[1]))>=0,'flat floor is not crossed');
  return volume;
}

test('all saved corals and growth extremes export one closed, consistently wound solid',()=>{
  const settings=[...collection.runs.map(entry=>({entry,spread:1,curl:1})),
    {entry:collection.runs[2],spread:.6,curl:.3},{entry:collection.runs[2],spread:1.5,curl:1.8}];
  for(const {entry,spread,curl} of settings){
    const options={seed:measurementSeed(entry.data.raw_counts),referencePeak:collection.probabilityPeak,spread,curl};
    const mesh=buildCoral(entry.results.hardware.probabilities,options);
    inspectSolid(mesh);
    const bytes=binarySTL(mesh),view=new DataView(bytes);
    assert.equal(view.getUint32(80,true),mesh.triangles.length);
    assert.equal(bytes.byteLength,84+50*mesh.triangles.length);
    for(let offset=84;offset<bytes.byteLength;offset+=50){
      const normal=[0,4,8].map(k=>view.getFloat32(offset+k,true));
      assert.ok(Math.abs(Math.hypot(...normal)-1)<1e-6,'STL unit normals');
    }
  }
});
