// Standard MIDI file reader. Browser-local; no upload service or dependencies.
export function parseMidi(input) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (bytes.length > 5_000_000) throw Error('Please choose a MIDI file smaller than 5 MB.');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let pos = 0, limit = bytes.length;
  function need(n) { if (pos + n > limit) throw Error('This MIDI file is truncated.'); }
  function u8() { need(1); return bytes[pos++]; }
  function u16() { need(2); const n = view.getUint16(pos); pos += 2; return n; }
  function u32() { need(4); const n = view.getUint32(pos); pos += 4; return n; }
  function text(n) { need(n); const s = new TextDecoder().decode(bytes.slice(pos, pos + n)); pos += n; return s; }
  function vlq() { let v = 0; for (let n = 0; n < 4; n++) { const b = u8(); v = v * 128 + (b & 127); if (!(b & 128)) return v; } throw Error('Invalid MIDI variable-length number.'); }
  if (text(4) !== 'MThd') throw Error('Choose a standard .mid file. This file has no MIDI header.');
  const header = u32(); if (header < 6) throw Error('Invalid MIDI header.');
  const format = u16(), trackCount = u16(), ppq = u16();
  if (format > 1) throw Error('This viewer supports MIDI format 0 and 1, not asynchronous format 2.');
  if (!trackCount || trackCount > 256 || !ppq) throw Error('Invalid MIDI track count or timing.');
  if (ppq & 0x8000) throw Error('SMPTE-timed files are not supported. Export with musical beat timing.');
  need(header - 6); pos += header - 6;
  const tracks = [], tempoEvents = [{tick: 0, tempo: 500000}], signatures = [];
  let totalTicks = 0, noteCount = 0, controllerCount = 0;
  for (let t = 0; t < trackCount; t++) {
    if (text(4) !== 'MTrk') throw Error('Invalid MIDI track header.');
    const size = u32(); need(size); const end = pos + size; limit = end;
    let tick = 0, running = null, name = `Track ${t + 1}`;
    const active = new Map(), notes = [];
    while (pos < end) {
      tick += vlq(); let status = u8();
      if (status < 128) { if (running === null) throw Error('Invalid MIDI running status.'); pos--; status = running; }
      else if (status < 240) running = status;
      if (status === 255) {
        const type = u8(), length = vlq(); need(length); const stop = pos + length;
        if (type === 3) name = text(length).slice(0, 100);
        if (type === 81 && length === 3) {
          const tempo = u8() * 65536 + u8() * 256 + u8();
          if (!tempo) throw Error('Invalid zero MIDI tempo.');
          tempoEvents.push({tick, tempo});
        }
        if (type === 88 && length >= 2) {
          const numerator = u8(), denominator = 2 ** u8();
          if (!numerator || denominator > 128) throw Error('Invalid time signature.');
          signatures.push({tick, numerator, denominator});
        }
        pos = stop;
        if (type === 47) { pos = end; break; }
      } else if (status === 240 || status === 247) {
        const n = vlq(); need(n); pos += n; running = null;
      } else if (status < 240) {
        const kind = status >> 4, channel = status & 15;
        const a = u8(), b = (kind === 12 || kind === 13) ? 0 : u8();
        if (a > 127 || b > 127) throw Error('Invalid MIDI data byte.');
        const key = `${channel}:${a}`;
        if (kind === 9 && b) {
          if (++noteCount > 5000) throw Error('This viewer supports up to 5,000 notes. Export a shorter selection.');
          if (!active.has(key)) active.set(key, []);
          active.get(key).push({tick, pitch: a, velocity: b, channel, track: t});
        } else if (kind === 8 || (kind === 9 && b === 0)) {
          const note = active.get(key)?.shift();
          if (note) notes.push({...note, duration: Math.max(1, tick - note.tick)});
        } else if (kind === 11 || kind === 14) controllerCount++;
      } else throw Error('Unsupported MIDI system event.');
    }
    for (const queue of active.values()) for (const note of queue) notes.push({...note, duration: Math.max(1, tick - note.tick)});
    tracks.push({id: t, name, notes}); totalTicks = Math.max(totalTicks, tick);
    limit = bytes.length; pos = end;
  }
  tempoEvents.sort((a, b) => a.tick - b.tick);
  const tempoMap = [];
  for (const event of tempoEvents) {
    if (tempoMap.at(-1)?.tick === event.tick) tempoMap.pop();
    tempoMap.push({...event});
  }
  for (let i = 0; i < tempoMap.length; i++) {
    const prev = tempoMap[i - 1];
    tempoMap[i].seconds = prev ? prev.seconds + (tempoMap[i].tick - prev.tick) / ppq * prev.tempo / 1e6 : 0;
  }
  const tickToSeconds = tick => {
    let e = tempoMap[0]; for (const v of tempoMap) { if (v.tick > tick) break; e = v; }
    return e.seconds + (tick - e.tick) / ppq * e.tempo / 1e6;
  };
  const secondsToTick = seconds => {
    let e = tempoMap[0]; for (const v of tempoMap) { if (v.seconds > seconds) break; e = v; }
    return e.tick + (seconds - e.seconds) * 1e6 / e.tempo * ppq;
  };
  const notes = tracks.flatMap(t => t.notes).sort((a, b) => a.tick - b.tick || a.track - b.track || a.pitch - b.pitch);
  if (!notes.length) throw Error('This MIDI file has no playable notes.');
  totalTicks = Math.max(totalTicks, ...notes.map(n => n.tick + n.duration));
  notes.forEach((n, i) => { n.id = i; n.seconds = tickToSeconds(n.tick); n.lengthSeconds = tickToSeconds(n.tick + n.duration) - n.seconds; });
  signatures.sort((a, b) => a.tick - b.tick);
  return {format, ppq, tracks: tracks.filter(t => t.notes.length), notes, totalTicks, tempoMap,
    duration: tickToSeconds(totalTicks), bpm: 60e6 / tempoMap[0].tempo, tickToSeconds, secondsToTick,
    timeSignature: signatures[0] || {numerator: 4, denominator: 4}, signatureChanges: signatures.length > 1, controllerCount};
}

export const noteName = pitch => ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'][pitch % 12] + (Math.floor(pitch / 12) - 1);

export function attachTrace(midi, report) {
  const rows = report?.visualization?.notes;
  if (!Array.isArray(rows) || rows.length !== midi.notes.length || report.visualization.ticks_per_beat !== midi.ppq) throw Error('The JSON note trace does not match this MIDI.');
  const key = n => `${n.start}:${n.duration}:${n.note}:${n.velocity}:${n.channel}`;
  const lookup = new Map();
  for (const n of rows) { const k = key(n); if (!lookup.has(k)) lookup.set(k, []); lookup.get(k).push(n); }
  const assigned = [];
  for (const n of midi.notes) {
    const row = lookup.get(key({start: n.tick, duration: n.duration, note: n.pitch, velocity: n.velocity, channel: n.channel}))?.shift();
    if (!row) throw Error('The JSON note trace does not match this MIDI.');
    const words = report.sampled_bitstrings;
    for (const i of [row.measurement_index, row.pitch_measurement_index]) {
      if (!Number.isInteger(i) || typeof words?.[i] !== 'string' || !/^[01]{8,16}$/.test(words[i]) || words[i].length !== report.quantum?.qubits) throw Error('This report contains an invalid measurement reference.');
    }
    assigned.push(row);
  }
  // Only attach after every note matches, so a bad report cannot partially apply.
  midi.notes.forEach((n, i) => { n.trace = assigned[i]; });
}
