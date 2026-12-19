import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { comparisonFields, comparisonCollection } from '../comparison-data.mjs';
import { buildSculpture, binarySTL } from '../mesh.mjs';

const data=JSON.parse(readFileSync(new URL('../hardware/duet-comparison.json',import.meta.url)));
const catalog=JSON.parse(readFileSync(new URL('../hardware/runs.json',import.meta.url)));

test('recorded IBM counts reproduce the displayed distribution without discarded shots',()=>{
  const expected=new Array(data.recipe.size**2).fill(0);
  let total=0;
  const bits=data.encoding.compressed_bits_per_axis, mask=(1<<bits)-1;
  for(const [bitstring,count] of Object.entries(data.raw_counts)){
    assert.equal(bitstring.length,data.physical_qubits);assert.ok(/^[01]+$/.test(bitstring));
    const value=parseInt(bitstring,2);
    const x=2*((value>>1)&mask)+data.encoding.x;
    const y=2*((value>>(1+bits))&mask)+data.encoding.y;
    expected[y*data.recipe.size+x]+=count;total+=count;
  }
  assert.equal(total,data.shots);
  expected.forEach((n,i)=>assert.ok(Math.abs(n/total-data.hardware_probabilities[i])<1e-12));
  const tv=data.ideal_probabilities.reduce((sum,p,i)=>sum+Math.abs(p-data.hardware_probabilities[i]),0)/2;
  assert.ok(Math.abs(tv-data.total_variation_distance)<1e-12);
});

test('separate IBM jobs keep their own counts and share one fixed scale across the collection',()=>{
  const before=JSON.stringify(catalog);
  const collection=comparisonCollection(catalog.runs);
  assert.ok(collection.runs.length>=5);
  assert.equal(new Set(collection.runs.map(run=>run.data.job_id)).size,collection.runs.length);
  for(const run of collection.runs){
    for(const field of Object.values(run.fields))assert.equal(field.normalizationPeak,collection.referencePeak);
    assert.ok(collection.probabilityPeak>=run.results.hardware.peak);
    assert.equal(Object.values(run.data.raw_counts).reduce((a,b)=>a+b,0),run.data.shots);
  }
  assert.equal(JSON.stringify(catalog),before,'loading or switching must not rewrite a recorded run');
});

test('collections reject duplicate jobs, changed recipes, and counts inconsistent with the displayed map',()=>{
  assert.throws(()=>comparisonCollection([data,data]),/same IBM job/);
  const other=structuredClone(data);other.job_id='another-job';other.recipe.steps++;
  assert.throws(()=>comparisonCollection([data,other]),/same sculpture recipe/);
  const corrupted=structuredClone(data);corrupted.raw_counts[Object.keys(corrupted.raw_counts)[0]]++;
  assert.throws(()=>comparisonCollection([corrupted]),/raw IBM counts/);
});

test('per-job hardware exports match the common-scale browser geometry and retain provenance',()=>{
  const collection=comparisonCollection(catalog.runs);
  for(const {data:run,fields} of collection.runs){
    const dir=new URL(`../hardware/runs/${run.job_id}/`,import.meta.url);
    const experiment=JSON.parse(readFileSync(new URL('duet-hardware.json',dir)));
    assert.equal(experiment.hardwareJob.id,run.job_id);
    assert.equal(experiment.mapping.sharedHeightReferencePeak,collection.referencePeak);
    assert.deepEqual(experiment.probabilities,run.hardware_probabilities);
    const mesh=buildSculpture(fields.hardware,{form:run.recipe.form,height:run.recipe.height});
    assert.deepEqual(readFileSync(new URL('duet-hardware.stl',dir)),Buffer.from(binarySTL(mesh)));
  }
});

test('hardware and simulated surfaces share one probability-to-height denominator',()=>{
  const {fields,referencePeak}=comparisonFields(data);
  for(const field of Object.values(fields)){
    assert.equal(field.normalizationPeak,referencePeak);
    assert.ok(Math.abs(Math.max(...field.values)**2-field.peak/referencePeak)<1e-12);
  }
  assert.ok(Math.max(...fields.ideal.values)<1,'independent rescaling must not inflate the ideal surface');
});
