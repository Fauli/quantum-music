import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chances,pairChances,sample} from '../intro/app.mjs';
import {notes,replayData,shotEvidence} from '../reef/data.mjs';

const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
test('the one-qubit lesson follows H, a phase gate and H at all 181 settings',()=>{
  for(let d=0;d<=180;d++){
    const phi=d*Math.PI/180;
    const expected=[1,-1].map(sign=>Math.hypot(.5+sign*.5*Math.cos(phi),.5*Math.sin(phi))**2);
    const actual=chances(d);
    expected.forEach((p,i)=>assert.ok(Math.abs(p-actual[i])<1e-12));
    assert.deepEqual(chances(d,true),[.5,.5]);
  }
  assert.deepEqual(sample(100,chances(0)[0],()=>.9999),Array(100).fill(0));
  assert.deepEqual(sample(100,chances(180)[0],()=>0),Array(100).fill(1));
  assert.deepEqual(sample(2,.5,(()=>{const list=[.499,.501];return ()=>list.shift()})()),[0,1]);
});

test('measuring copies and the plus Bell state in both bases keeps each individual bit fair',()=>{
  assert.deepEqual(pairChances(false),{copy:[.5,0,0,.5],bell:[.5,0,0,.5]});
  assert.deepEqual(pairChances(true),{copy:[.25,.25,.25,.25],bell:[.5,0,0,.5]});
  for(const rotated of [true,false])for(const p of Object.values(pairChances(rotated))){
    assert.equal(p[0]+p[1],.5);
    assert.equal(p[0]+p[2],.5);
    assert.equal(p.reduce((a,b)=>a+b),1);
  }
});

test('the opening example agrees with the original IBM shot, row, column and bell',()=>{
  const runs=JSON.parse(read('../hardware/runs.json')).runs;
  const archive=JSON.parse(read('../hardware/replays.json'));
  const third=replayData({runs:runs.filter(r=>archive.recordings[r.job_id])},archive)[2];
  assert.equal(third.data.job_id,'dcejoqd97ukc738snkrg');
  const {bits,y,x,coin,voice}=shotEvidence(third,8);
  assert.deepEqual([bits,y,x,coin,notes[voice]],['11101',7,5,1,'E5']);
  assert.deepEqual(third.events.filter(e=>e.shot<=12).map(e=>e.shot),[8]);
});

test('the built intro ships in both players and has all its links and controls',()=>{
  for(const f of ['../ghost-reef.html','../../visualizer/dist/index.html']){
    const page=read(f).split('<script>')[0];
    assert.match(page,/id="intro-tab" aria-label="General Intro"/);
    const section=page.split('id="intro-view"')[1].split('</main>')[0];
    for(const [,id] of section.matchAll(/href="#([^"]+)"/g))assert.ok(page.includes('id="'+id+'"'),id);
    for(const [,id] of read('../intro/app.mjs').matchAll(/\$\('([\w-]+)'\)/g))
      assert.ok(section.includes('id="qi-'+id+'"'),id);
    assert.equal(new Set([...section.matchAll(/data-go="([^"]+)"/g)].map(m=>m[1])).size,10);
  }
});

test('visitor explanations and the guides avoid collective first-person narration',()=>{
  for(const file of [
    '../intro/app.mjs','../intro/view.html','../reef/page.html','../reef/app.mjs','../reef/labels.mjs',
    '../reef/walkthrough.mjs','../reef/story.mjs','../shaders/view.html','../shaders/app.mjs',
    '../twins/view.html','../twins/app.mjs','../twins/lesson.mjs','../experiments/view.html',
    '../ink/view.html','../ink/app.mjs','../periods/view.html','../periods/app.mjs','../experiments/app.mjs','../experiments/lesson.mjs','../index.html','../learning.mjs',
    '../comparison.html','../comparison.mjs','../../visualizer/player.html','../../visualizer/dist/app.mjs',
    '../../visualizer/dist/explain.mjs','../README.md','../../README.md','../../visualizer/README.md'
  ])assert.doesNotMatch(read(file).replace(/en-us|us-east/gi,''),/\b(we|us|our|ours|ourselves)\b/i,file);
});
