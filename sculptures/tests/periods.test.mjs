import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {bits,widths,recordings,comparisons,arithmetic,firstPaths,percent} from '../periods/data.mjs';
import {exhibits,paramsFor} from '../experiments/data.mjs';
const read=f=>readFileSync(new URL(f,import.meta.url),'utf8');
const job=JSON.parse(read('../hardware/periods.json'));
const rows=recordings(job);

test('the RSA recording preserves the eight column totals in order, including unexpected shots',()=>{
  assert.equal(job.job_id,'dcifjess3rfc73b9htj0');
  for(const [k,{data,counts}] of Object.entries(rows)){
    assert.equal(createHash('sha256').update(data).digest('hex'),job.experiments[k].sha256);
    assert.equal(counts.reduce((a,b)=>a+b),4096);
    assert.equal(data.length,4096);
    if(k.endsWith('-direct'))assert.deepEqual(rows[k].ideal,Array(8).fill(.125));
  }
  assert.equal(bits(rows['15-mix'].data[1],7),'1010000');
  assert.equal(bits(rows['21-direct'].data[0],5),'00110');
  assert.deepEqual(rows['15-mix'].counts,[1045,25,952,38,1023,35,936,42]);
  assert.deepEqual(rows['15-direct'].counts,[584,527,522,451,545,490,542,435]);
  assert.deepEqual(rows['21-mix'].counts,[1173,160,422,756,273,941,288,83]);
  assert.deepEqual(rows['21-direct'].counts,[582,583,520,485,515,497,465,449]);
  const bad=structuredClone(job);bad.experiments['21-mix'].words='AA==';
  assert.throws(()=>recordings(bad));
});
test('the best of three predictions points to each known period and verifies the toy products',()=>{
  for(const [n,r,gap,factors] of [[15,4,'3.9%',[3,5]],[21,3,'11.4%',[7,3]]]){
    const [best,a,b]=comparisons(rows,n);
    assert.equal(best.period,r);
    assert.equal(percent(best.gap),gap);
    assert.ok(best.gap<a.gap&&a.gap<b.gap);
    assert.equal(arithmetic(n,a.period),null);
    const result=arithmetic(n,r);
    assert.deepEqual(result.factors,factors);
    assert.equal(result.sides[0]*result.sides[1],result.square-1);
    assert.equal((result.square-1)%n,0);
    assert.equal(result.factors[0]*result.factors[1],n);
  }
  assert.equal(arithmetic(35,4),null);
});
test('the arrow diagram shows the ideal contribution of only the first remainder',()=>{
  for(let c=0;c<8;c++){
    const a=firstPaths(15,c),b=firstPaths(21,c);
    assert.equal(a.chance,c%2?0:1/16);
    assert.equal(a.chance*4,rows['15-mix'].ideal[c]);
    // Two groups of three paths and one group of two paths for 21.
    const other=(2+2*Math.cos(2*Math.PI*c*3/8))/64;
    assert.ok(Math.abs(2*b.chance+other-rows['21-mix'].ideal[c])<1e-11);
  }
});
test('width is a paper estimate for one design',()=>{
  assert.deepEqual([4,5,76,77,2048,4096,8192].map(widths),[11,13,155,157,4099,8195,16387]);
  for(const invalid of [3,8193,NaN,'5',5.4])assert.equal(widths(invalid),null);
});
test('both entry points have the experiment, its controls and an intro link',()=>{
  assert.ok(exhibits.includes('rsa'));
  const p=new URLSearchParams('n=21&read=direct&other=1');paramsFor(p);
  assert.equal(p.toString(),'other=1');
  for(const f of ['../ghost-reef.html','../../visualizer/dist/index.html']){
    const page=read(f).split('<script>')[0];
    assert.match(page,/data-piece="rsa"/);
    assert.match(page,/data-go="rsa"/);
    for(const [,id] of read('../periods/app.mjs').matchAll(/\$\('([\w-]+)'\)/g))
      assert.equal(page.split('id="rp-'+id+'"').length,2,id);
  }
});
