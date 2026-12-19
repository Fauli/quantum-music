import {fuseBranches} from '../coral.mjs';
import {capsules} from './shape.mjs';
import {binarySTL,meshDimensions} from '../mesh.mjs';
export function printable(shape) {
  return {...fuseBranches(shape.segments??capsules(shape),shape.segments?194:176,
    {foot:shape.foot,blend:.88}),form:shape.segments?'twins':'reef'};
}
export function printFile(shape,width=180) {
  const mesh=printable(shape), factor=width/meshDimensions(mesh).x;
  const positions=new Float32Array(mesh.vertices.length*3),indices=new Uint32Array(mesh.triangles.length*3);
  mesh.vertices.forEach((p,i)=>{
    for(let k=0;k<3;k++)p[k]=Math.fround(p[k]*factor);
    positions.set(p,i*3);
  });
  mesh.triangles.forEach((t,i)=>indices.set(t,i*3));
  return {positions,indices,stl:binarySTL(mesh),size:meshDimensions(mesh),scale:factor};
}
