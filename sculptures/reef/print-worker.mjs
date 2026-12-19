import {printFile} from './print.mjs';
self.onmessage=({data})=>{
  try {
    const result=printFile(data.shape,data.width);
    self.postMessage(result,[result.positions.buffer,result.indices.buffer,result.stl]);
  }catch(error){self.postMessage({error:error.message})}
};
