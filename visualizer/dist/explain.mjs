import {noteName} from './midi.mjs';

// The inspector follows arrangement.py. Pitch and expression may use
// different shots, and the downbeat bass sometimes ignores pitch bits.
export function describeNote(n,report) {
  if(!n.trace||!report)return null;
  const t=n.trace,seq=report.sequence,bass=n.channel===0,structured=seq.arrangement==='structured';
  const ambient=seq.mode==='ambient';
  const word=report.sampled_bitstrings[t.measurement_index];
  const pitchWord=report.sampled_bitstrings[t.pitch_measurement_index];
  const voice=bits=>bass?bits.slice(bits.length/2):bits.slice(0,bits.length/2);
  const code=voice(pitchWord).slice(-3),choice=parseInt(code,2);
  const recalled=t.measurement_index!==t.pitch_measurement_index;
  const fixed=structured&&bass&&(ambient?t.step%4===0:t.step%16===0);
  const name=noteName(n.pitch);
  const selection=code+' gives '+[...code].map((b,i)=>Number(b)*2**(2-i)).join(' + ')+' = '+choice+'. ';
  let text;
  if(fixed){
    text='The chord sets this bass note. '+name+' is the root, the note the chord is built on. '+(ambient?'It comes back every two bars.':'It marks the start of the bar.')+' This shot still helps set the strength and length of the note.';
  }else if(structured&&ambient&&bass){
    text=selection+'The answering bass note uses '+([2,6].includes(choice)?'the fifth of the chord':'the root of the chord')+'. That gives '+name+'.';
  }else if(structured&&ambient){
    const chord=t.explanation?.match(/selects a (.+?) on harmony/)?.[1]||'chord';
    text=selection+'That choice gives a '+chord+'. '+name+' is one of the notes in it. The notes arrive a little apart so you can hear them join in.';
  }else if(structured){
    const degree=t.explanation?.match(/scale degree (\d+)/)?.[1];
    text=selection+'That number selects '+(degree?'step '+degree+' in the '+seq.root+' '+seq.scale+' scale':'a note in the current chord')+'. ';
    if(recalled)text+='The pitch idea comes back from shot '+(t.pitch_measurement_index+1)+' in the first two bars. ';
    if(t.explanation?.includes('end-of-bar fill')){
      const second=report.visualization.notes.some(row=>row.channel===t.channel&&row.step===t.step&&row.start<t.start);
      text+='This step splits into two quick notes. ';
      if(second&&!bass)text+='The second note goes up one step in the scale. ';
    }
    text+='That gives '+name+' in the '+(bass?'bass':'lead')+' part.';
  }else{
    text=selection+'That’s a starting point in the '+seq.root+' '+seq.scale+' scale. The music rules turn it into '+name+'.';
  }
  return {word,pitchWord,recalled,fixed,bass,choice,code,text};
}
