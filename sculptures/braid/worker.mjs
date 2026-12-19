import {solid} from './print.mjs';
self.onmessage=({data})=>{
  try{
    const result=solid(data.score,data.height);
    self.postMessage(result,[result.positions.buffer,result.indices.buffer,result.stl]);
  }catch(error){self.postMessage({error:error.message})}
};
