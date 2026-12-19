import {columns,rows,area} from './data.mjs';

function moth(c){
  // Etch left and right wings out of the same paths.
  c.save();c.translate(80,0);
  for(const sign of [-1,1]){
    c.save();c.scale(sign,1);
    const path=(shape,cut=false)=>{
      c.fillStyle=cut?'black':'white';c.fill(new Path2D(shape));
    };
    const spot=(x,y,r,cut=false)=>{
      c.fillStyle=cut?'black':'white';c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
    };
    path('M1 40 Q14 20 35 14 Q56 5 73 8 Q69 13 67 21 Q66 28 58 33 Q57 39 50 40 Q47 46 38 44 Q23 50 1 40');
    path('M1 45 Q20 49 36 45 Q47 42 54 52 Q49 52 49 57 Q41 53 39 63 C35 75 48 76 50 84 C42 82 28 76 28 66 C22 71 18 70 15 65 Q5 65 1 45');
    path('M5 38 Q21 17 62 11 Q40 15 34 25 Q26 23 5 38',true);
    path('M7 41 Q25 29 56 26 Q31 31 25 36 Q16 36 7 41',true);
    path('M9 43 Q39 36 51 33 L39 39 Q30 38 25 42Z',true);
    path('M7 48 Q24 50 30 63 Q19 55 7 48',true);
    path('M7 49 Q19 58 19 65 L16 61 Q16 59 7 49',true);
    path('M2 31 Q5 13 18 9 Q8 15 5 29Z');
    spot(15,11,1.6);
    spot(43,24,8,true);spot(43,24,5);spot(41,23,3,true);spot(44,22,1.4);
    spot(31,54,6,true);spot(31,54,3.3);
    spot(60,17,2.5,true);spot(55,24,1.7,true);spot(47,51,2,true);
    spot(53,70,1.7);spot(60,59,1.2);spot(69,45,1.35);
    c.restore();
  }
  c.restore();c.fillStyle='white';
  c.fill(new Path2D('M80 29 C73 29 76 54 80 64 C84 54 87 29 80 29'));
  c.beginPath();c.arc(80,26,3.5,0,7);c.fill();
  c.beginPath();c.arc(80,11,6,0,7);c.fill();
  c.fillStyle='black';c.beginPath();c.arc(82,9,5.4,0,7);c.fill();
}
function whale(c){
  function shape(d,cut=false){
    c.fillStyle=cut?'black':'white';c.fill(new Path2D(d));
  }
  shape('M11 35 C11 14 51 19 76 34 C94 44 101 57 120 45 Q130 35 128 26 Q134 33 127 45 C115 70 53 73 22 53 Q7 47 11 35');
  shape('M129 33 C126 19 106 30 101 15 C113 20 123 9 131 25 Q137 9 156 12 Q153 23 143 23 Q135 24 129 33');
  shape('M11 38 Q40 56 69 43 Q46 60 11 41',true);
  for(let i=0;i<4;i++){
    c.save();c.translate(3*i,2*i);
    shape('M28 48 Q47 63 76 55 Q47 60 28 48',true);c.restore();
  }
  shape('M55 45 Q79 47 98 79 Q69 73 55 45',true);
  shape('M56 49 Q74 53 92 77 Q67 73 56 49');
  shape('M37 18 Q28 6 22 11 Q29 2 37 13 Q43 0 54 9 Q44 6 37 18');
  c.fillStyle='black';c.beginPath();c.arc(45,39,3.5,0,7);c.fill();
  c.fillStyle='white';c.beginPath();c.arc(46,38,1.3,0,7);c.fill();
  for(const [x,y,r] of [[13,16,2],[19,9,1],[91,25,2],[80,19,1],[144,47,1.5],[125,63,2],[101,68,1.2]]){
    c.beginPath();c.arc(x,y,r,0,7);c.fill();
  }
}

function snail(c){
  // Long eyestalks, a spiral shell and a little constellation in its wake.
  c.fillStyle='white';
  c.fill(new Path2D('M6 69 Q32 69 43 57 Q57 52 83 58 Q100 66 110 44 C114 34 126 34 132 41 C138 48 129 54 122 54 Q113 57 124 65 Q138 75 109 74 C80 72 33 81 6 69'));
  c.strokeStyle='white';c.lineWidth=3;c.lineCap='round';
  for(const [x,y,tip,u] of [[119,40,113,18],[127,41,145,24]]){
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo((x+tip)/2,y-13,tip,u);c.stroke();
    c.beginPath();c.arc(tip,u,5,0,7);c.fill();
    c.fillStyle='black';c.beginPath();c.arc(tip+1.7,u-1.2,2.5,0,7);c.fill();c.fillStyle='white';
  }
  c.beginPath();c.arc(68,38,29.5,0,7);c.fill();
  c.strokeStyle='black';c.lineWidth=3.6;c.beginPath();
  for(let i=0;i<=210;i++){
    const r=2+i*.125,a=.058*i-.45;
    c.lineTo(68+Math.cos(a)*r,38+Math.sin(a)*r);
  }
  c.stroke();
  c.beginPath();c.moveTo(40,51);c.bezierCurveTo(49,70,88,78,98,46);c.stroke();
  c.lineWidth=2;c.beginPath();c.moveTo(122,48);c.quadraticCurveTo(127,51,132,47);c.stroke();
  for(const [x,y,r] of [[19,34,6],[34,19,3],[26,51,2],[104,31,2],[143,63,4],[19,79,1.5],[45,81,1.3],[72,80,2]]){
    c.beginPath();c.moveTo(x,y-r);c.lineTo(x+r*.34,y-r*.34);c.lineTo(x+r,y);c.lineTo(x+r*.34,y+r*.34);c.lineTo(x,y+r);c.lineTo(x-r*.34,y+r*.34);c.lineTo(x-r,y);c.lineTo(x-r*.34,y-r*.34);c.fill();
  }
}

export function stamp(name,word=''){
  const paper=document.createElement('canvas');
  paper.width=columns*3;paper.height=rows*3;
  const c=paper.getContext('2d');c.scale(3,3);
  c.fillStyle='black';c.fillRect(0,0,columns,rows);c.fillStyle='white';
  if(name==='moth')moth(c);
  if(name==='whale')whale(c);
  if(name==='snail')snail(c);
  if(name==='type'){
    c.textAlign='center';c.textBaseline='middle';
    c.font='900 65px system-ui, sans-serif';
    const w=c.measureText(word).width;
    c.translate(80,44);c.scale(Math.min(1,145/Math.max(1,w)),1);
    c.fillText(word,0,-2);
  }
  const bytes=c.getImageData(0,0,paper.width,paper.height).data;
  return Uint8Array.from({length:area},(_,i)=>{
    const k=3*(i%columns)+Math.floor(i/columns)*3*paper.width;
    let b=0;
    for(let j=0;j<9;j++)b+=bytes[4*(k+j%3+Math.floor(j/3)*paper.width)];
    return +(b>1020);
  });
}

export function editor(canvas,changed){
  const c=canvas.getContext('2d');
  canvas.width=columns;canvas.height=rows;
  let mask,history=[],pen=true,previous;
  function paint(){
    c.fillStyle='#111a2e';c.fillRect(0,0,columns,rows);
    c.fillStyle='#ffcc8c';
    mask.forEach((on,i)=>{if(on)c.fillRect(i%columns,Math.floor(i/columns),1,1)});
    changed(history.length>0,mask.includes(1));
  }
  function remember(){
    history.push(mask.slice());if(history.length>40)history.shift();
  }
  function stroke(e){
    const r=canvas.getBoundingClientRect();
    const x=(e.clientX-r.left)*columns/r.width,y=(e.clientY-r.top)*rows/r.height;
    const [px,py]=previous??[x,y];
    const count=Math.max(1,Math.ceil(Math.hypot(x-px,y-py)));
    for(let i=1;i<=count;i++){
      const a=px+(x-px)*i/count,b=py+(y-py)*i/count;
      for(let v=Math.floor(b)-4;v<=b+4;v++)for(let u=Math.floor(a)-4;u<=a+4;u++)
        if(v>=0&&v<rows&&u>=0&&u<columns&&(a-u-.5)**2+(b-v-.5)**2<=(pen?6:16))
          mask[v*columns+u]=+pen;
    }
    previous=[x,y];paint();
  }
  canvas.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);remember();previous=null;stroke(e);
  };
  canvas.onpointermove=e=>{if(e.isPrimary&&canvas.hasPointerCapture(e.pointerId))stroke(e)};
  canvas.onlostpointercapture=()=>{previous=null};
  return {
    open(m){mask=m.slice();history=[];pen=true;paint()},
    replace(m){remember();mask=m;paint()},
    undo(){if(history.length){mask=history.pop();paint()}},
    pen(on){pen=on},
    value(){return mask.slice()}
  };
}
