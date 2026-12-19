import {simulateWalk} from '../walk.mjs';
import {shotEvidence} from './data.mjs';

const byId=id=>document.getElementById(id);

// This little puzzle follows only the vertical part of the walk. The
// recorded data gives the last move, never a history of measured positions.
export function stairRows(moves) {
  const rows=[4];
  for(const delta of moves)rows.push(rows.at(-1)+delta);
  return rows;
}

export function shotPair(run,shot) {
  const here=shotEvidence(run,shot);
  const other=run.codes.indexOf(run.codes[shot-1]^1);
  return {here,opposite:other===-1?null:other+1};
}

// Both models use the same starting squares and transition probabilities.
// Keep the chip results separate, including shots with an impossible coin.
export function landingMaps(run,steps=3,sourcePhase=run.data.recipe.sourcePhase){
  return {
    ordinary:simulateWalk({...run.data.recipe,steps,classical:true}).probabilities,
    ideal:simulateWalk({...run.data.recipe,steps,sourcePhase}).probabilities,
    recorded:steps===3&&sourcePhase===run.data.recipe.sourcePhase?run.data.hardware_probabilities:null
  };
}

export function svg(tag,attrs={},label=''){
  const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value);
  node.textContent=label;
  return node;
}

export function setupStairs(){
  const moves=[1,1,1],buttons=[...document.querySelectorAll('.moves button')];
  const y=row=>194-(row-1)*30;
  for(let row=1;row<=7;row++){
    byId('stair-grid').append(svg('text',{x:9,y:y(row)+5},row),
      svg('line',{x1:28,y1:y(row),x2:380,y2:y(row)}));
  }
  function update(){
    const rows=stairRows(moves);
    const points=rows.map((row,i)=>[50+100*i,y(row)]);
    byId('stair-path').setAttribute('points',points.join(' '));
    byId('stair-points').replaceChildren(...points.map(([cx,cy],i)=>svg('circle',{cx,cy,r:i===3?9:6})));
    byId('stair-title').textContent='From step '+rows.join(' to ')+'.';
    buttons.forEach((button,i)=>{
      const up=moves[i]===1;
      button.textContent=up?'↑ Up':'↓ Down';
      button.setAttribute('aria-label','Move '+(i+1)+' goes '+(up?'up':'down')+'. Flip this move.');
    });
    const last=rows.at(-1);
    byId('walk-result').textContent=last===7?'Three moves up get you to 7.':
      last===1?'Three moves down. That’s the only way to reach 1.':
      'You landed on '+last+'. To reach 7 you need all three moves to go up.';
  }
  buttons.forEach((button,i)=>button.onclick=()=>{moves[i]*=-1;update()});
  update();
}
