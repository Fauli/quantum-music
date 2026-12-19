import {parseMidi, noteName, attachTrace} from './midi.mjs';
import {Player} from './audio.mjs';
import {describeNote} from './explain.mjs';

export function mountMusic(root,examples,goWalks) {

const $ = id => root.getElementById(id);
const NS = 'http://www.w3.org/2000/svg';
const colors = ['#c5f978', '#b5a2ff', '#7cd7dd', '#efb783', '#e995c1'];
let song, report, mode = 'techno', selected = 0, stage = 0, midiBytes, fileName, blobURL, request = 0;
let rollWidth = 1120, low = 36, high = 84, plotTop = 52, plotHeight = 270;
const left = 46, right = 16;
const player = new Player(updatePlayhead, () => { $('play').textContent = 'Play'; });
const node = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const svg = (tag, attrs = {}, text) => { const e = document.createElementNS(NS, tag); for (const [k,v] of Object.entries(attrs)) e.setAttribute(k,v); if (text != null) e.textContent = text; return e; };
function status(text, error = false) { $('status').textContent = text; $('status').classList.toggle('error', error); }
function clock(seconds) { return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2,'0')}`; }
function beatsPerBar() { return song.timeSignature.numerator * 4 / song.timeSignature.denominator; }
function x(tick) { return left + tick / song.totalTicks * (rollWidth - left - right); }
function y(pitch) { return plotTop + (high - pitch) / (high - low + 1) * plotHeight; }
const noteHeight = () => Math.max(3, plotHeight / (high - low + 1) - 1);

async function verifyReport(bytes, parsed, candidate) {
  if (candidate?.format_version < 4 || !candidate?.midi_sha256) throw Error('This report predates note tracing. Remap its measurements with the updated sequencer to create a new MIDI + JSON pair.');
  if (![8,10,12,14,16].includes(candidate.quantum?.qubits) || !['techno','ambient'].includes(candidate.sequence?.mode) ||
      !Array.isArray(candidate.sampled_bitstrings) || !candidate.sampled_bitstrings.length || !Array.isArray(candidate.used_bitstrings) ||
      candidate.sampled_bitstrings.some(b => typeof b !== 'string' || b.length !== candidate.quantum.qubits || !/^[01]+$/.test(b)) ||
      typeof candidate.backend !== 'string' || !Array.isArray(candidate.visualization?.sections) ||
      candidate.visualization.sections.some(s => !Number.isFinite(s.start) || !Number.isFinite(s.end) || s.start < 0 || s.end > parsed.totalTicks || s.end <= s.start)) throw Error('This JSON is not a valid sequencer report.');
  const digest = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(v => v.toString(16).padStart(2,'0')).join('');
  if (digest !== candidate.midi_sha256) throw Error('That JSON belongs to a different MIDI file. Choose the matching pair.');
  attachTrace(parsed, candidate);
}

function loadExample(nextMode) {
  const ticket = ++request; player.stop(); $('play').textContent = 'Play'; $('play').disabled = true;
  status('Loading saved IBM measurements and MIDI…');
  try {
    const name = `${nextMode}-structured-16q-120`;
    const entry=examples[nextMode], data=entry.report;
    const bytes=Uint8Array.from(atob(entry.midi),c=>c.charCodeAt(0)).buffer, parsed=parseMidi(bytes);
    // The build verifies both embedded hashes. Imported files are checked below.
    attachTrace(parsed,data);
    if (ticket !== request) return;
    setSong(parsed, data, bytes, `${name}.mid`, nextMode, true);
  } catch (e) { if (ticket === request) { status(e.message, true); $('play').disabled = !song; } }
}

function setSong(parsed, data, bytes, name, nextMode, example = false) {
  song = parsed; report = data; midiBytes = bytes; fileName = name; mode = nextMode; selected = 0;
  player.muted.clear(); player.setSong(song, mode); $('play').textContent = 'Play'; $('play').disabled = false;
  $('bpm').value = Math.round(song.bpm * 10) / 10;
  root.host.style.setProperty('--accent', mode === 'ambient' ? 'var(--purple)' : 'var(--lime)');
  for (const id of ['techno','ambient']) { $(id).classList.toggle('selected', example && id === mode); $(id).setAttribute('aria-pressed', example && id === mode); }
  $('piece-title').textContent = example ? (mode === 'ambient' ? 'Drift field' : 'Pulse engine') : name;
  $('piece-description').textContent = report ? `${report.sequence.root} ${report.sequence.scale} · ${report.sequence.arrangement} arrangement · ${report.sequence.mode}` : 'Your MIDI, read directly in this browser. Add its JSON report to reveal the quantum trace.';
  $('source-tag').textContent = report ? `${report.backend === 'ideal simulator' ? 'LOCAL QUANTUM SIMULATOR' : 'SAVED MEASUREMENTS · ' + report.backend.toUpperCase()}` : 'IMPORTED MIDI · ORIGIN UNKNOWN';
  const metrics = [report ? [report.quantum.qubits, 'QUBITS'] : [song.tracks.length, 'TRACKS'], [song.notes.length, 'NOTES'], [+(song.totalTicks / song.ppq / beatsPerBar()).toFixed(1), 'BARS'], [Math.round(song.bpm), 'FILE BPM']];
  $('metrics').replaceChildren(...metrics.map(([value,label]) => { const e = node('div', null, 'metric'); e.append(node('strong', value), node('span', label)); return e; }));
  if (blobURL) URL.revokeObjectURL(blobURL);
  blobURL = URL.createObjectURL(new Blob([bytes], {type:'audio/midi'})); $('download').href = blobURL; $('download').download = name;
  renderTracks(); renderRoll(); inspect(0); renderStage(); renderCounts(); updatePlayhead(0);
  status(report ? 'Every note matches its entry in the recording’s report.' : 'Add the matching JSON report to see where each note came from.');
  if (song.tempoMap.length > 1 || song.signatureChanges || song.controllerCount) status('MIDI loaded with its original tempo changes. Bar labels use the first time signature. The simple synth ignores controllers and pitch bends.');
}

function renderTracks() {
  $('track-controls').replaceChildren(...song.tracks.map((track, i) => {
    const button = node('button', track.name); button.style.setProperty('--track',colors[i % colors.length]);
    button.setAttribute('aria-pressed','true'); button.title = `Mute or unmute ${track.name}`;
    button.onclick = () => { const muted = !player.muted.has(track.id); player.setMute(track.id, muted); button.setAttribute('aria-pressed', !muted); $('roll').querySelectorAll(`[data-track="${track.id}"]`).forEach(n => n.classList.toggle('muted', muted)); };
    return button;
  }));
}

function renderRoll() {
  if (!song) return;
  const viewport = Math.max(700, $('roll-scroll').clientWidth);
  rollWidth = viewport * Number($('zoom').value);
  low = Math.max(0, Math.min(...song.notes.map(n => n.pitch)) - 2); high = Math.min(127, Math.max(...song.notes.map(n => n.pitch)) + 2);
  const height = 365; plotHeight = 270;
  const roll = $('roll'); roll.setAttribute('viewBox',`0 0 ${rollWidth} ${height}`); roll.style.width = `${rollWidth}px`; roll.style.height = `${height}px`;
  const parts = [];
  for (let pitch = low; pitch <= high; pitch++) {
    const py = y(pitch), rowH = plotHeight / (high - low + 1);
    if ([1,3,6,8,10].includes(pitch % 12)) parts.push(svg('rect',{x:left,y:py,width:rollWidth-left-right,height:rowH,fill:'#131f22'}));
    if (pitch % 12 === 0) { parts.push(svg('line',{x1:left,x2:rollWidth-right,y1:py,y2:py,stroke:'#2d3b3e'})); parts.push(svg('text',{x:7,y:py+8,fill:'#93a8a8','font-size':11,'font-family':'monospace'},noteName(pitch))); }
  }
  const barTicks = song.ppq * beatsPerBar(), barCount = Math.ceil(song.totalTicks / barTicks);
  const labelEvery = Math.max(1, Math.ceil(barCount / (rollWidth / 45)));
  for (let bar = 0; bar < barCount; bar++) {
    const px = x(bar * barTicks);
    parts.push(svg('line',{x1:px,x2:px,y1:plotTop,y2:plotTop+plotHeight,stroke:bar % 4 === 0 ? '#435353' : '#29383b','stroke-dasharray':bar % 4 === 0 ? '' : '2 4'}));
    if (bar % labelEvery === 0) parts.push(svg('text',{x:px+3,y:height-12,fill:'#9bb0b0','font-size':12,'font-family':'monospace'},bar+1));
  }
  for (const section of report?.visualization.sections || []) {
    const sx = x(section.start), width = x(section.end)-sx;
    parts.push(svg('rect',{x:sx,y:8,width:Math.max(0,width-2),height:27,rx:4,fill:section.index===2?'#30293d':'#24352a'}));
    parts.push(svg('text',{x:sx+9,y:26,fill:section.index===2?'#c7b7f5':'#c1d7b8','font-size':12},section.name));
  }
  if (!report?.visualization.sections?.length) parts.push(svg('text',{x:left,y:27,fill:'#9bb0b0','font-size':12},'MIDI note timeline'));
  for (const n of song.notes) {
    const trackIndex = song.tracks.findIndex(t => t.id === n.track);
    const rect = svg('rect',{id:`note-${n.id}`,x:x(n.tick),y:y(n.pitch),width:Math.max(2,x(n.tick+n.duration)-x(n.tick)),height:noteHeight(),rx:1.6,fill:colors[trackIndex%colors.length],opacity:0.45+n.velocity/127*0.55,class:`note${player.muted.has(n.track)?' muted':''}`,tabindex:n.id===selected?0:-1,role:'button','data-track':n.track,'aria-label':`${noteName(n.pitch)}, ${song.tracks[trackIndex].name}, bar ${Math.floor(n.tick/barTicks)+1}. Select to trace this note.`});
    rect.append(svg('title',{},`${noteName(n.pitch)} · velocity ${n.velocity} · ${(n.duration/song.ppq).toFixed(2)} beats`));
    rect.onclick = event => { event.stopPropagation(); inspect(n.id); };
    rect.onkeydown = event => {
      if (event.key==='Enter'||event.key===' ') { event.preventDefault(); inspect(n.id); }
      if (event.key==='ArrowRight'||event.key==='ArrowLeft') { event.preventDefault(); const next=(n.id+(event.key==='ArrowRight'?1:-1)+song.notes.length)%song.notes.length; inspect(next); $(`note-${next}`).focus(); }
    };
    parts.push(rect);
  }
  parts.push(svg('line',{id:'playhead',x1:left,x2:left,y1:4,y2:plotTop+plotHeight,stroke:'#f3f6ec','stroke-width':1.5,'pointer-events':'none'}));
  parts.push(svg('circle',{id:'playhead-dot',cx:left,cy:4,r:3,fill:'#f3f6ec','pointer-events':'none'}));
  roll.replaceChildren(...parts); $(`note-${selected}`)?.classList.add('selected');
  roll.onclick = event => { const point = new DOMPoint(event.clientX,event.clientY).matrixTransform(roll.getScreenCTM().inverse()); const tick=Math.max(0,Math.min(song.totalTicks,(point.x-left)/(rollWidth-left-right)*song.totalTicks)); player.seek(song.tickToSeconds(tick)); };
  updatePlayhead(player.position);
}

function updatePlayhead(seconds) {
  if (!song) return;
  const tick = song.secondsToTick(seconds), px=x(tick);
  $('playhead')?.setAttribute('x1',px); $('playhead')?.setAttribute('x2',px); $('playhead-dot')?.setAttribute('cx',px);
  $('time').textContent = `${clock(seconds/player.speed)} / ${clock(song.duration/player.speed)}`;
  $('seek').value = seconds/song.duration*1000;
  $('bar-label').textContent = `Bar ${Math.min(Math.ceil(song.totalTicks/song.ppq/beatsPerBar()), Math.floor(tick/song.ppq/beatsPerBar())+1)}`;
  const scroll=$('roll-scroll'); if (player.playing && (px>scroll.scrollLeft+scroll.clientWidth-20 || px<scroll.scrollLeft)) scroll.scrollLeft=Math.max(0,px-70);
}

function bitDisplay(bits, heading,highlight=null,highLabel=mode==='ambient'?'Pad':'Lead') {
  const wrapper=node('div'), width=bits.length/2;
  wrapper.append(node('p',heading,'bit-heading'));
  const registers=node('div',null,'bit-registers');
  for (const [label, word, upper] of [[highLabel,bits.slice(0,width),true],['Bass',bits.slice(width),false]]) {
    const group=node('div'); group.append(node('div',label,'register-label'));
    const row=node('div',null,'bits');
    [...word].forEach((b,i)=>{
      const index=width-1-i, pitch=highlight!==null&&highlight!==upper&&index<3;
      const cell=node('span',null,`bit${upper?' upper':''}${pitch?' pitch':''}`);
      cell.append(node('b',b));
      if(pitch)cell.append(node('small',String(Number(b)*2**index)));
      cell.title=pitch?'This digit counts for '+2**index+' when it’s a 1':label+' digit '+(i+1);
      row.append(cell);
    });
    group.append(row);registers.append(group);
  }
  wrapper.append(registers);return wrapper;
}

function inspect(id) {
  if (!song) return; $(`note-${selected}`)?.classList.remove('selected'); $(`note-${selected}`)?.setAttribute('tabindex',-1); selected=id;
  $(`note-${id}`)?.classList.add('selected'); $(`note-${id}`)?.setAttribute('tabindex',0);
  const n=song.notes[id], track=song.tracks.find(t=>t.id===n.track);
  $('note-title').textContent=noteName(n.pitch); $('note-subtitle').textContent=`${track.name} · MIDI ${n.pitch}`;
  const facts=[['Starts at',`${(n.tick/song.ppq).toFixed(2)} beats`],['Length',`${(n.duration/song.ppq).toFixed(2)} beats`],['Strength',`${n.velocity} / 127`]];
  $('note-facts').replaceChildren(...facts.flatMap(([k,v])=>[node('dt',k),node('dd',v)]));
  const area=$('note-bits'); area.replaceChildren();
  const note=describeNote(n,report);
  if (note) {
    const {trace}=n;
    area.append(bitDisplay(note.word,'Shot '+(trace.measurement_index+1)+(note.recalled?' · this time around':''),note.recalled||note.fixed?null:note.bass));
    if(note.recalled&&!note.fixed){
      area.append(bitDisplay(note.pitchWord,'Shot '+(trace.pitch_measurement_index+1)+' · earlier phrase',note.bass));
    }
    if(!note.fixed)area.append(node('p','Read the three underlined digits as 4, 2 and 1. Add only the ones switched on.','bit-legend'));
    $('note-explanation').textContent=note.text;
  } else {
    area.append(node('p','This file lists which keys to play, when and how hard.','bit-heading'));
    $('note-explanation').textContent='How did the composer pick this note? MIDI leaves that part out. If you made it with the studio’s sequencer, load the matching JSON report to see the original digits.';
  }
}

function renderStage() {
  const texts = [
    ['Start with two parts.', 'One qubit helps choose the bass. Its partner helps choose the higher part. A gate links them so that what happens to one depends on the other.', 'The circuit turns the phase of each qubit and mixes the possibilities again. Depending on the angles, the two digits can be more likely to agree or disagree. Eight pairs give 16 digits per shot.'],
    ['What did shot 2 return?', 'Each shot starts the circuit from scratch and reads all 16 qubits once. The eight digits on the right belong to the bass. The eight on the left belong to the lead.', 'The recording contains 1,024 shots in their original order. Replaying the piece uses the same digits.'],
    ['Look at the last three bass digits.', 'Think of three switches worth 4, 2 and 1. A 1 means on. In 110, the first two switches are on. That gives 4 + 2 + 0, or 6. The table has eight entries, numbered 0 to 7. In this bar, number 6 picks the seventh note in C minor. Count up from C and you get B♭.', 'The bass part puts that B♭ down low. The first note in the bar follows a different rule. It always lands on the root of the chord, so the downbeat feels familiar.'],
    ['How does B♭ become a sound?', 'MIDI works a bit like sheet music. For this B♭ it tells the instrument which key to play, when to press it, how hard to strike it and when to let go.', 'The browser plays those instructions on a little synthesizer. Take the same MIDI into your music software and try it on a piano. You’ll hear the same notes in a different voice.']
  ];
  const [title,body,extra]=texts[stage];
  $('stage-text').replaceChildren(node('h3',title),node('p',body),node('p',extra));
  const visual=$('stage-visual');visual.replaceChildren();
  if(stage===0){
    const box=node('div',null,'stage-callout');
    box.append(node('div','8 pairs of qubits'),node('div','↓  Read once'),node('div','8 digits for each part'));
    visual.append(box,node('p','The music uses a different program from the reef. Here the digits belong to two instruments. In Ghost Reef they encode a square and a direction.','small'));
  }else if(stage===1){
    visual.append(bitDisplay(examples.techno.report.sampled_bitstrings[1],'Techno · Shot 2',true,'Lead'));
  }else if(stage===2){
    const box=node('div',null,'stage-callout');
    box.append(node('div','110 → 4 + 2 + 0 → 6'),node('div','C   D   E♭   F   G   A♭   B♭'),node('div','7th note → B♭2'));
    visual.append(box,node('p','The scale and the table are musical choices. A different table could turn the same digits into a completely different melody.','small'));
  }else{
    const {visualization,sequence}=examples.techno.report;
    const example=visualization.notes.find(n=>n.channel===0&&n.step===1);
    const box=node('div',null,'stage-callout');
    box.append(node('div','Key '+example.note+' · '+noteName(example.note)),node('div','Strike strength '+example.velocity+' / 127'),node('div','Hold for '+Math.round(example.duration/visualization.ticks_per_beat*60000/sequence.bpm)+' milliseconds at '+sequence.bpm+' BPM'));
    visual.append(box,node('p','Try “Hear it” in the note inspector to listen to a single note.','small'));
  }
}

function selectStage(index, focus=false){stage=index;for(let i=0;i<4;i++){const b=$(`stage-${i}`);b.classList.toggle('active',i===index);b.setAttribute('aria-selected',i===index);b.tabIndex=i===index?0:-1;} $('stage-panel').setAttribute('aria-labelledby',`stage-${index}`);renderStage();if(focus)$(`stage-${index}`).focus();}

function qubits(count){
  for(const q of [8,16]){$(`q${q}`).setAttribute('aria-pressed',q===count);$(`q${q}`).classList.toggle('selected',q===count);}
  const field=$('qubit-map');field.replaceChildren();
  for(const name of ['Bass','High']){const row=node('div',null,'qubit-row');row.append(node('span',name));for(let b=count/2-1;b>=0;b--)row.append(node('div',`b${b}`,`qubit-cell${b>3?' extra':''}`));field.append(row);}
  $('qubit-explanation').textContent=count===8?'Four digits for each part. Three can help choose a pitch and the fourth can help decide whether to play. Together they give 256 possible answers.':'Eight digits for each part make 65,536 possible strings in total. Plenty of different answers end up playing the same note.';
}

function renderCounts(){
  const host=$('histogram');host.replaceChildren();
  if(!report){$('counts-intro').textContent='No quantum report is loaded for this MIDI.';host.append(node('p','Load a matching JSON report to see the measurement counts.','small'));return;}
  const counts=new Map();for(const word of report.sampled_bitstrings)counts.set(word,(counts.get(word)||0)+1);
  const most=[...counts].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,6),max=most[0][1];
  $('counts-intro').textContent=`${report.sampled_bitstrings.length.toLocaleString()} shots produced ${counts.size.toLocaleString()} different answers. This piece uses ${report.used_bitstrings.length} of those shots.`;
  for(const [bits,count]of most){const row=node('div',null,'hist-row'),bar=node('div',null,'hist-bar'),fill=node('div');fill.style.width=`${count/max*100}%`;bar.append(fill);row.append(node('span',bits),bar,node('span',count));host.append(row);}
  host.append(node('p',`Most frequent answers · count per ${report.sampled_bitstrings.length.toLocaleString()} shots`,'hist-note'));
}

$('techno').onclick=()=>loadExample('techno');$('ambient').onclick=()=>loadExample('ambient');
$('play').onclick=async()=>{if(player.playing){player.pause();$('play').textContent='Play';return;} $('play').disabled=true;try{await player.play();$('play').textContent=player.playing?'Pause':'Play';}catch(e){status(`Audio could not start: ${e.message}`,true);}finally{$('play').disabled=false;}};
$('reset').onclick=()=>{player.stop();$('play').textContent='Play';};
$('bpm').onchange=()=>{const value=Number($('bpm').value);if(!Number.isFinite(value)||value<20||value>300){$('bpm').value=player.bpm;status('Choose a playback tempo between 20 and 300 BPM.',true);return;} player.setTempo(value);updatePlayhead(player.position);status('Playback tempo changed. The downloaded MIDI keeps its original tempo.');};
$('loop').onchange=()=>{player.loop=$('loop').checked;};$('volume').oninput=()=>player.setVolume(Number($('volume').value)/100);
$('seek').oninput=()=>{if(song)player.seek(Number($('seek').value)/1000*song.duration);};$('zoom').onchange=renderRoll;
$('next-note').onclick=()=>{if(song)inspect((selected+1)%song.notes.length);};
for(let i=0;i<4;i++){$(`stage-${i}`).onclick=()=>selectStage(i);$(`stage-${i}`).onkeydown=e=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();selectStage(e.key==='Home'?0:e.key==='End'?3:(i+(e.key==='ArrowRight'?1:3))%4,true);}};}
$('q8').onclick=()=>qubits(8);$('q16').onclick=()=>qubits(16);
$('files').onchange=async event=>{
  const files=[...event.target.files];event.target.value='';if(!files.length)return;
  const mids=files.filter(f=>/\.midi?$/i.test(f.name)),jsons=files.filter(f=>/\.json$/i.test(f.name));
  if(mids.length>1||jsons.length>1||(!mids.length&&!jsons.length)){status('Choose one MIDI file and, optionally, its matching JSON report.',true);return;}
  const ticket=++request;player.stop();$('play').textContent='Play';
  try{
    for(const f of files)if(f.size>5_000_000)throw Error('Each file must be smaller than 5 MB.');
    if(!mids.length&&!song)throw Error('Load a MIDI file first, or choose the MIDI and JSON together.');
    const bytes=mids.length?await mids[0].arrayBuffer():midiBytes, parsed=parseMidi(bytes);
    const data=jsons.length?JSON.parse(await jsons[0].text()):null;
    if(data)await verifyReport(bytes,parsed,data);
    if(ticket!==request)return;
    setSong(parsed,data,bytes,mids[0]?.name||fileName,data?.sequence?.mode||'techno');
  }catch(e){if(ticket===request)status(e.message,true);}
};
let resizeTimer;window.addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(renderRoll,100);});
function pause(){player.pause();$('play').textContent='Play'}
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
$('go-walks').onclick=goWalks;
root.querySelector('a[href="#ableton"]').onclick=event=>{
  event.preventDefault();
  $('ableton').scrollIntoView();
};
$('hear').onclick=async()=>{
  if(!song)return;
  pause();
  try{await player.audition(song.notes[selected])}catch(e){status('Could not play this note. '+e.message,true)}
};
$('find-example').onclick=()=>{
  if(!$('techno').classList.contains('selected'))loadExample('techno');
  if(!$('techno').classList.contains('selected'))return;
  const n=song.notes.find(n=>n.channel===0&&n.trace?.step===1);
  if(n){inspect(n.id);$('roll-scroll').scrollLeft=0;root.querySelector('.note-inspector').scrollIntoView({block:'center'});$('hear').focus({preventScroll:true})}
};
qubits(16);renderStage();
return {pause,resize:renderRoll,loadExample,guide:()=>$('process').scrollIntoView()};
}
