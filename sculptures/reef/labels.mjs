import {duration, notes} from './data.mjs';

function score(run,weights) {
  // Each mark in a hardware score is one bell. Time runs left to right.
  const shapes=run
    ? run.events.map(e=>'<circle cx="'+(2+e.time/duration*396).toFixed(2)+'" cy="'+(46-6*e.voice)+'" r="1.45"/>')
    : weights.map((p,i)=>{
      const h=45*p/Math.max(...weights);
      return '<rect x="'+(2+i*25)+'" y="'+(48-h)+'" width="20" height="'+h+'"/>';
    });
  return '<svg viewBox="0 0 400 50" aria-hidden="true">'+shapes.join('')+'</svg>';
}

function label(run,weights) {
  const first=run?.events[0],total=run?.events.length;
  const tag=run?'IBM '+String(run.number).padStart(2,'0'):'Ideal';
  const explanation=run
    ? '<p>Stand on step 4 of a staircase. Take three steps, each one up or down. Can you finish on step '+(first?.code<8?'1 if the last move was up?':'7 if the last move was down?')+'</p>'+
      (first?'<p>That’s the answer the chip returned on shot '+first.shot+'. A result like that is a ghost. This one gets a gold bud and the note '+notes[first.voice]+'.</p>':'<p>All the answers in this recording fit the rules of the game.</p>')+
      '<p>This recording contains <b>'+total+' ghosts in 8,192 shots ('+(100*total/run.data.shots).toFixed(2)+'%)</b>. A gate or the readout could have gone wrong. Each ghost still gets a note.</p>'
    : '<p>Imagine a chessboard. Each turn you move one square sideways, then one up or down. Where might you land after three turns?</p>'+
      '<p>In a quantum walk, the possible routes can overlap like ripples in water. Some build each other up. Others cancel out. That changes the odds of landing on each square.</p>'+
      '<p>One branch grows for each of the <b>16 possible landing squares</b>. The taller the bar above, the better the odds and the bigger the branch. Every reef starts with this fan.</p>';
  return '<article><header>Quantum Wave Studio <span>'+tag+'</span></header><h1>Ghost <i>Reef</i></h1>'+
    score(run,weights)+'<small>'+(run?'32 seconds of bells · time → &nbsp; pitch ↑':'16 predicted positions · probability ↑')+'</small>'+
    explanation+'<footer>'+(run?run.data.backend.replaceAll('&','&amp;').replaceAll('<','&lt;')+' &nbsp; / &nbsp; '+run.data.job_id:'Duet · Three-step quantum walk · Exact simulation')+'</footer></article>';
}

export function galleryLabels(runs) {
  const cards=[null,...runs].map(run=>label(run,runs[0].weights));
  const sheets=[];
  for(let i=0;i<cards.length;i+=4)sheets.push('<section>'+cards.slice(i,i+4).join('')+'</section>');
  return `<!doctype html><html lang="en"><meta charset="utf-8">
<title>Ghost Reef · Gallery labels</title>
<style>
@page{size:A4 portrait;margin:11mm}
*{box-sizing:border-box}
body{margin:0;color:#152e32;font:10.1pt/1.35 Georgia,serif;background:#f1f3f2}
section{display:grid;grid-template-columns:repeat(2,91mm);gap:4mm;width:186mm;margin:7mm auto}
article{display:flex;flex-direction:column;min-height:128mm;border:.3mm solid #a2b2ac;padding:6mm 6.5mm;break-inside:avoid;background:white}
header,small,footer{font:7.1pt/1.25 Arial,sans-serif;letter-spacing:.07em;color:#285e5c}
header{display:flex;justify-content:space-between;letter-spacing:.13em;text-transform:uppercase;font-weight:bold}
h1{font:normal 28pt/1 Georgia,serif;letter-spacing:-.055em;margin:3mm 0}
i,span{color:#96511f}
svg{width:100%;height:10mm;fill:#186561}
small{margin:1mm 0 1.4mm}
p{margin:2.6mm 0 0}
footer{margin-top:auto;padding-top:3mm;letter-spacing:.03em}
@media screen and (max-width:710px){section{grid-template-columns:1fr;width:min(95%,91mm)}}
@media print{body{background:white}section{margin:0 auto}section+section{break-before:page}article{height:130mm}}
</style><main>`+sheets.join('')+'</main></html>';
}
