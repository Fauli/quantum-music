import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {parseMidi, attachTrace} from './dist/midi.mjs';
import {describeNote} from './dist/explain.mjs';
import {Player} from './dist/audio.mjs';

for (const mode of ['techno','ambient']) test(`${mode}: MIDI timing and every trace match the Python export`, () => {
  const stem = new URL(`./dist/examples/${mode}-structured-16q-120`, import.meta.url);
  const midi = parseMidi(fs.readFileSync(new URL(stem + '.mid')));
  const report = JSON.parse(fs.readFileSync(new URL(stem + '.json')));
  assert.equal(midi.bpm, 120); assert.equal(midi.duration, 32); assert.equal(midi.tracks.length, 2);
  attachTrace(midi, report);
  assert.equal(midi.notes.length, report.visualization.notes.length);
  assert.ok(midi.notes.every(n => n.trace && n.seconds >= 0 && n.seconds + n.lengthSeconds <= 32));
  assert.equal(midi.secondsToTick(16), midi.totalTicks / 2);
  for(const n of midi.notes){
    const desc=describeNote(n,report);
    const recordedChoice=n.trace.explanation.match(/choice (\d+)/)?.[1];
    if(recordedChoice!==undefined)assert.equal(desc.choice,Number(recordedChoice));
    assert.ok(desc.text.length&&!desc.text.includes('undefined'));
  }
  assert.equal(describeNote(midi.notes[0],report).fixed,true);
  if(mode==='techno'){
    const second=midi.notes[1],example=describeNote(second,report);
    assert.deepEqual([second.pitch,second.velocity,second.duration,second.trace.step],[46,83,44,1]);
    assert.deepEqual([example.word,example.code,example.choice,example.fixed],['1000111000111110','110',6,false]);
    assert.match(example.text,/4 \+ 2 \+ 0 = 6.*step 7.*B♭2/);
    const recall=describeNote(midi.notes.find(n=>n.trace.step===38&&n.channel===0),report);
    assert.equal(recall.recalled,true);
    assert.equal(recall.pitchWord,report.sampled_bitstrings[6]);
    assert.match(recall.text,/shot 7 /);
  }else{
    const pad=describeNote(midi.notes.find(n=>n.channel===1),report);
    assert.match(pad.text,/chord/);
    assert.equal(pad.bass,false);
    assert.equal(pad.fixed,false);
  }
  const other = structuredClone(report); other.visualization.notes[0].note++;
  assert.throws(() => attachTrace(midi, other), /does not match/);
});

test('an untraced MIDI never claims to know which measurement chose a note',()=>{
  assert.equal(describeNote({pitch:46},null),null);
});

const be32 = n => [n>>>24,(n>>>16)&255,(n>>>8)&255,n&255];
function midiFile(events, format=0, division=480) {
  return Uint8Array.from([77,84,104,100,0,0,0,6,0,format,0,1,division>>8,division&255,77,84,114,107,...be32(events.length),...events]);
}
test('running status, zero-velocity note off, tempo changes and time signature', () => {
  const bytes = midiFile([
    0,255,88,4,3,2,24,8, 0,255,81,3,7,161,32,
    0,144,60,90, 0x83,0x60,60,0,
    0,255,81,3,15,66,64,
    0,144,64,80, 0x83,0x60,128,64,0, 0,255,47,0]);
  const m=parseMidi(bytes); assert.equal(m.notes.length,2); assert.equal(m.notes[0].lengthSeconds,.5);
  assert.equal(m.notes[1].lengthSeconds,1); assert.equal(m.duration,1.5);
  assert.equal(m.secondsToTick(1),720); assert.equal(m.timeSignature.numerator,3);
});
test('malformed, unsupported and empty MIDI files fail clearly',()=>{
  assert.throws(()=>parseMidi(Uint8Array.from([1,2,3])),/truncated/);
  assert.throws(()=>parseMidi(midiFile([0,255,47,0],2)),/format 2/);
  assert.throws(()=>parseMidi(midiFile([0,255,47,0],0,0xe728)),/SMPTE/);
  assert.throws(()=>parseMidi(midiFile([0,255,47,0])),/no playable notes/);
  assert.throws(()=>parseMidi(midiFile([0,60,90])),/running status/);
  assert.throws(()=>parseMidi(midiFile([0,255,81,3,0,0,0])),/zero MIDI tempo/);
});
test('player initializes a song before notifying its UI',()=>{
  let player; player=new Player(()=>{ if(player.song) assert.ok(Number.isFinite(player.speed)); },()=>{});
  const song={bpm:120,duration:32}; player.setSong(song,'techno');
  assert.equal(player.speed,1); assert.equal(player.position,0); player.setTempo(90); assert.equal(player.speed,.75);
});
test('pause cancels an in-flight audio start',async()=>{
  let resolve; globalThis.AudioContext=class { currentTime=0; resume(){return new Promise(r=>{resolve=r;});} };
  const p=new Player(()=>{},()=>{});p.setSong({bpm:120,duration:1},'techno');
  const start=p.play();p.pause();resolve();await start;assert.equal(p.playing,false);
  delete globalThis.AudioContext;
});
