import {fuseBranches} from '../coral.mjs';
import {meshDimensions,binarySTL} from '../mesh.mjs';
import {printShape} from './shape.mjs';

export function solid(score,height=180){
  if(![120,150,180,210].includes(height))throw RangeError('Unsupported height');
  const {segments,foot}=printShape(score);
  const mesh=fuseBranches(segments,224,{foot,blend:1.15});
  if(mesh.discardedIslands)throw Error('Disconnected mesh');
  const factor=height/meshDimensions(mesh).y;
  const positions=new Float32Array(mesh.vertices.length*3),indices=new Uint32Array(mesh.triangles.length*3);
  mesh.vertices.forEach((p,i)=>{
    for(let k=0;k<3;k++)p[k]=Math.fround(p[k]*factor);
    positions.set(p,i*3);
  });
  mesh.triangles.forEach((p,i)=>indices.set(p,i*3));
  return {positions,indices,size:meshDimensions(mesh),stl:binarySTL({...mesh,form:'braid'})};
}
