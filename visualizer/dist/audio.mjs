// A small preview instrument, not a General MIDI sound bank.
export class Player {
  constructor(onTick, onEnd) { this.onTick = onTick; this.onEnd = onEnd; this.position = 0; this.muted = new Set(); this.nodes = new Set(); this.loop = true; this.volume = 0.45; }
  setSong(song, mode) { this.pause(); this.song = song; this.mode = mode; this.bpm = song.bpm; this.position = 0; this.onTick(0); }
  async ready() {
    const ticket = this.ticket;
    this.context ||= new AudioContext();
    await this.context.resume();
    if (ticket !== this.ticket || this.playing) return false;
    if (!this.master) {
      this.master = this.context.createGain(); this.master.gain.value = this.volume;
      const limiter = this.context.createDynamicsCompressor(); limiter.threshold.value = -12; limiter.ratio.value = 8;
      this.master.connect(limiter).connect(this.context.destination);
    }
    return true;
  }
  async audition(note) {
    this.pause();
    if (await this.ready()) this.tone(note,this.context.currentTime+.01,Math.min(2,note.lengthSeconds/this.speed));
  }
  async play() {
    if (!this.song || this.playing) return;
    this.pause(); // Stop any solo note audition before the timeline starts.
    if (!await this.ready()) return;
    if (this.position >= this.song.duration) this.position = 0;
    this.playing = true; this.origin = this.context.currentTime; this.startPosition = this.position;
    this.cursor = this.song.notes.findIndex(n => n.seconds >= this.position - 0.00001);
    if (this.cursor < 0) this.cursor = this.song.notes.length;
    // Resume notes crossing the seek/pause position, important for ambient chords.
    for (const n of this.song.notes) if (n.seconds < this.position && n.seconds + n.lengthSeconds > this.position && !this.muted.has(n.track)) {
      this.tone(n, this.context.currentTime + 0.01, (n.seconds + n.lengthSeconds - this.position) / this.speed);
    }
    this.timer = setInterval(() => this.schedule(), 25); this.schedule();
  }
  get speed() { return this.song ? this.bpm / this.song.bpm : 1; }
  now() { return this.playing ? this.startPosition + (this.context.currentTime - this.origin) * this.speed : this.position; }
  schedule() {
    if (!this.playing) return;
    this.position = Math.min(this.song.duration, this.now());
    this.onTick(this.position);
    const until = this.position + 0.12 * this.speed;
    while (this.cursor < this.song.notes.length && this.song.notes[this.cursor].seconds < until) {
      const n = this.song.notes[this.cursor++];
      if (!this.muted.has(n.track)) this.tone(n, Math.max(this.context.currentTime + 0.002, this.origin + (n.seconds - this.startPosition) / this.speed), n.lengthSeconds / this.speed);
    }
    if (this.position >= this.song.duration) {
      this.pause(); this.position = 0;
      if (this.loop) this.play().catch(() => this.onEnd()); else { this.onTick(0); this.onEnd(); }
    }
  }
  pause() {
    this.ticket = (this.ticket || 0) + 1;
    if (this.playing) this.position = Math.min(this.song.duration, this.now());
    this.playing = false; clearInterval(this.timer);
    for (const node of this.nodes) { try { node.stop(); } catch {} }
    this.nodes.clear();
  }
  stop() { this.pause(); this.position = 0; this.onTick(0); }
  seek(seconds) { const resume = this.playing; this.pause(); this.position = Math.max(0, Math.min(seconds, this.song.duration)); this.onTick(this.position); if (resume) this.play(); }
  setTempo(bpm) { const resume = this.playing; this.pause(); this.bpm = bpm; if (resume) this.play(); }
  setMute(track, muted) { const resume = this.playing; this.pause(); if (muted) this.muted.add(track); else this.muted.delete(track); if (resume) this.play(); }
  setVolume(value) { this.volume = value; if (this.master) this.master.gain.setTargetAtTime(value, this.context.currentTime, 0.02); }
  tone(note, start, length) {
    const ctx = this.context, bass = note.pitch < 54, ambient = this.mode === 'ambient';
    const amp = ctx.createGain(), filter = ctx.createBiquadFilter();
    const release = ambient ? 0.45 : 0.08, attack = ambient ? Math.min(0.3, length / 3) : 0.005;
    const gain = note.velocity / 127 * (bass ? 0.24 : ambient ? 0.07 : 0.12);
    amp.gain.setValueAtTime(0, start); amp.gain.linearRampToValueAtTime(gain, start + attack);
    amp.gain.exponentialRampToValueAtTime(Math.max(0.001, gain * (ambient ? 0.8 : 0.3)), start + Math.max(attack + 0.005, length));
    amp.gain.exponentialRampToValueAtTime(0.0001, start + length + release);
    filter.type = 'lowpass'; filter.Q.value = ambient ? 0.5 : 2;
    filter.frequency.setValueAtTime(ambient ? 1600 : bass ? 1800 : 4200, start);
    filter.frequency.exponentialRampToValueAtTime(ambient ? 900 : bass ? 220 : 1100, start + Math.max(0.03, length));
    const pan = ctx.createStereoPanner(); pan.pan.value = bass ? -0.12 : 0.22;
    filter.connect(amp).connect(pan).connect(this.master);
    const osc = ctx.createOscillator(); osc.type = ambient ? 'triangle' : bass ? 'sawtooth' : 'square';
    osc.frequency.value = 440 * 2 ** ((note.pitch - 69) / 12);
    osc.connect(filter); this.nodes.add(osc);
    osc.onended = () => { this.nodes.delete(osc); osc.disconnect(); filter.disconnect(); amp.disconnect(); pan.disconnect(); };
    osc.start(start); osc.stop(start + length + release + 0.01);
  }
}
