// Tiny procedural soundtrack: soft music-box chords by day, crickets at night, tool sfx.
export class Audio {
  ctx: AudioContext | null = null; master!: GainNode; music!: GainNode; sfxG!: GainNode; amb!: GainNode;
  private next = 0; private bar = 0; private noise!: AudioBuffer;
  mood: 'day' | 'night' | 'memory' | 'rain' = 'day';
  muted = false;

  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const C = (window.AudioContext || (window as any).webkitAudioContext); if (!C) return;
    this.ctx = new C(); const c = this.ctx;
    this.master = c.createGain(); this.master.gain.value = 0.8; this.master.connect(c.destination);
    const verb = c.createConvolver(); verb.buffer = this.impulse(2.4); const wet = c.createGain(); wet.gain.value = 0.35; verb.connect(wet).connect(this.master);
    this.music = c.createGain(); this.music.gain.value = 0.5; this.music.connect(this.master); this.music.connect(verb);
    this.sfxG = c.createGain(); this.sfxG.gain.value = 0.5; this.sfxG.connect(this.master);
    this.amb = c.createGain(); this.amb.gain.value = 0.0; this.amb.connect(this.master);
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource(); src.buffer = this.noise; src.loop = true; const bp = c.createBiquadFilter(); bp.type = 'lowpass'; bp.frequency.value = 900; src.connect(bp).connect(this.amb); src.start();
    this.next = c.currentTime + 0.3;
  }
  private impulse(sec: number) { const c = this.ctx!; const b = c.createBuffer(2, c.sampleRate * sec, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3); } return b; }
  setMute(m: boolean) { this.muted = m; if (this.master) this.master.gain.value = m ? 0 : 0.8; }

  private note(f: number, t: number, dur: number, vol: number, type: OscillatorType = 'triangle', out?: AudioNode) {
    const c = this.ctx!; const o = c.createOscillator(); const g = c.createGain(); o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g).connect(out ?? this.music); o.start(t); o.stop(t + dur + 0.05);
  }
  private hz(m: number) { return 440 * Math.pow(2, (m - 69) / 12); }
  // instruments
  private guitar(m: number, t: number, vol: number) { // nylon pluck
    const c = this.ctx!; const f = this.hz(m);
    for (const [type, mul, v] of [['triangle', 1, 1], ['sawtooth', 1, 0.25], ['sine', 2, 0.3]] as [OscillatorType, number, number][]) {
      const o = c.createOscillator(); o.type = type; o.frequency.value = f * mul; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(2600, t); lp.frequency.exponentialRampToValueAtTime(500, t + 0.6);
      const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * v, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0005, t + 1.4);
      o.connect(lp).connect(g).connect(this.music); o.start(t); o.stop(t + 1.5);
    }
  }
  private piano(m: number, t: number, vol: number, len = 1.8) {
    const f = this.hz(m); this.note(f, t, len, vol, 'sine'); this.note(f * 2, t, len * 0.5, vol * 0.35, 'sine'); this.note(f * 3, t, len * 0.25, vol * 0.12, 'triangle');
  }
  private flute(m: number, t: number, dur: number, vol: number) {
    const c = this.ctx!; const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = this.hz(m);
    const lfo = c.createOscillator(); lfo.frequency.value = 5.2; const lg = c.createGain(); lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(this.hz(m) * 0.006, t + 0.25); lfo.connect(lg).connect(o.frequency);
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.06); g.gain.setValueAtTime(vol * 0.85, t + Math.max(0.07, dur - 0.08)); g.gain.linearRampToValueAtTime(0, t + dur + 0.05);
    const o2 = c.createOscillator(); o2.type = 'triangle'; o2.frequency.value = this.hz(m) * 2; const g2 = c.createGain(); g2.gain.value = 0.08; o2.connect(g2).connect(g);
    o.connect(g).connect(this.music); o.start(t); o2.start(t); lfo.start(t); o.stop(t + dur + 0.1); o2.stop(t + dur + 0.1); lfo.stop(t + dur + 0.1);
  }
  private bell(m: number, t: number, vol: number) { const f = this.hz(m); this.note(f, t, 1.6, vol, 'sine'); this.note(f * 4.2, t, 0.25, vol * 0.25, 'sine'); }
  private shaker(t: number, vol: number) { const c = this.ctx!; const s = c.createBufferSource(); s.buffer = this.noise; const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 6000; const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.06); s.connect(f).connect(g).connect(this.music); s.start(t, Math.random()); s.stop(t + 0.08); }
  private bass(m: number, t: number, dur: number, vol: number) { this.note(this.hz(m), t, dur, vol, 'sine'); this.note(this.hz(m) * 2, t, dur * 0.4, vol * 0.2, 'triangle'); }

  // Original songs in a cozy farm-game spirit. [midi, beat, length]
  private songs = {
    day: { bpm: 96, chords: [[53, 57, 60, 64], [55, 58, 62, 65], [57, 60, 64, 67], [58, 62, 65, 69], [55, 58, 62, 65], [52, 55, 58, 60], [53, 57, 60, 64], [55, 58, 60, 65]], roots: [41, 43, 45, 46, 43, 48, 41, 48],
      mel: [[[69, 0, 1], [72, 1, 1], [76, 2, 1.5], [74, 3.5, 0.5]], [[72, 0, 1], [70, 1, 1], [69, 2, 1], [67, 3, 1]], [[69, 0, 1.5], [72, 1.5, 0.5], [76, 2, 1], [79, 3, 1]], [[77, 0, 2], [74, 2, 1], [72, 3, 1]],
        [[70, 0, 1], [74, 1, 1], [77, 2, 1], [76, 3, 0.5], [74, 3.5, 0.5]], [[72, 0, 1], [76, 1, 0.5], [79, 1.5, 1.5], [70, 3, 1]], [[69, 0, 1], [67, 1, 0.5], [69, 1.5, 0.5], [72, 2, 2]], [[67, 2, 1], [69, 3, 1]]] },
    night: { bpm: 70, chords: [[57, 60, 64, 67], [53, 57, 60, 64], [48, 52, 55, 59], [55, 59, 62, 64]], roots: [45, 41, 48, 43],
      mel: [[[76, 0, 2], [74, 2, 1], [72, 3, 1]], [[69, 0, 3], [72, 3, 1]], [[67, 0, 1], [72, 1, 1], [76, 2, 2]], [[74, 0, 3]]] },
  };
  private loop = 0;
  update(rain: boolean) {
    const c = this.ctx; if (!c) return;
    this.amb.gain.setTargetAtTime(rain ? 0.09 : this.mood === 'night' ? 0.012 : 0.018, c.currentTime, 1.5);
    while (this.next < c.currentTime + 0.6) {
      const t0 = this.next; const memory = this.mood === 'memory';
      const song = this.mood === 'day' ? this.songs.day : memory ? this.songs.day : this.songs.night;
      const bpm = memory ? 72 : song.bpm; const beat = 60 / bpm; const n = song.chords.length; const bar = this.bar % n;
      if (bar === 0 && this.bar > 0) this.loop++;
      const ch = song.chords[bar], root = song.roots[bar];
      if (memory) {
        ch.forEach((m, i) => this.piano(m, t0 + i * 0.03, 0.035, 3));
        for (const [m, b, d] of song.mel[bar] as number[][]) this.bell(m + 12, t0 + b * beat, 0.06 * Math.min(1, d + 0.4));
      } else if (this.mood === 'day') {
        // bossa-style guitar comp + bass + flute melody + shaker
        this.bass(root, t0, beat * 1.4, 0.16); this.bass(root + 7, t0 + beat * 2, beat * 1.2, 0.12);
        for (const b of [0, 1.5, 2.5, 3.5]) ch.forEach((m, i) => this.guitar(m, t0 + b * beat + i * 0.012, b === 0 ? 0.05 : 0.035));
        for (let i = 0; i < 8; i++) this.shaker(t0 + i * beat / 2, i % 2 ? 0.02 : 0.035);
        const play = this.loop % 3 !== 2; // breathe every third loop
        if (play) for (const [m, b, d] of song.mel[bar] as number[][]) this.flute(m + (this.loop % 2 ? 0 : 0), t0 + b * beat, d * beat * 0.92, 0.07);
        else for (let i = 0; i < 4; i++) this.piano(ch[(i + bar) % 4] + 12, t0 + i * beat, 0.04);
      } else {
        // night: soft piano arpeggios, sparse melody, crickets
        this.bass(root, t0, beat * 3.5, 0.1);
        for (let i = 0; i < 8; i++) this.piano(ch[[0, 1, 2, 3, 2, 1, 2, 3][i]] + (i > 3 ? 12 : 0), t0 + i * beat / 2, 0.04, 1.4);
        if (this.loop % 2 === 1) for (const [m, b, d] of song.mel[bar] as number[][]) this.flute(m, t0 + b * beat, d * beat, 0.045);
        if (Math.random() < 0.7) for (let i = 0; i < 6; i++) this.note(4200 + Math.random() * 300, t0 + Math.random() * beat * 4, 0.04, 0.01, 'square', this.sfxG);
      }
      if (this.mood === 'day' && Math.random() < 0.3) { const b0 = t0 + Math.random() * beat * 3; for (let i = 0; i < 3; i++) this.note(2400 + Math.random() * 1200, b0 + i * 0.09, 0.07, 0.015, 'sine', this.sfxG); }
      this.next += beat * 4; this.bar++;
    }
  }
  sfx(kind: 'hoe' | 'water' | 'chop' | 'rock' | 'pick' | 'coin' | 'talk' | 'heart' | 'plant' | 'step' | 'splash' | 'ui' | 'fail') {
    const c = this.ctx; if (!c) return; const t = c.currentTime;
    const burst = (dur: number, freq: number, vol: number, type: BiquadFilterType = 'bandpass') => { const s = c.createBufferSource(); s.buffer = this.noise; const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); s.connect(f).connect(g).connect(this.sfxG); s.start(t, Math.random()); s.stop(t + dur); };
    switch (kind) {
      case 'hoe': burst(0.12, 500, 0.5); this.note(110, t, 0.1, 0.2, 'sine', this.sfxG); break;
      case 'water': burst(0.4, 2500, 0.25, 'highpass'); break;
      case 'chop': burst(0.08, 900, 0.6); this.note(180, t, 0.12, 0.3, 'square', this.sfxG); break;
      case 'rock': burst(0.06, 2400, 0.5); this.note(900, t, 0.08, 0.1, 'square', this.sfxG); break;
      case 'pick': this.note(880, t, 0.08, 0.1, 'sine', this.sfxG); this.note(1320, t + 0.06, 0.12, 0.1, 'sine', this.sfxG); break;
      case 'coin': this.note(1318, t, 0.1, 0.1, 'square', this.sfxG); this.note(1760, t + 0.08, 0.25, 0.1, 'square', this.sfxG); break;
      case 'talk': this.note(520 + Math.random() * 120, t, 0.05, 0.05, 'square', this.sfxG); break;
      case 'heart': [660, 830, 990, 1320].forEach((f, i) => this.note(f, t + i * 0.09, 0.4, 0.08, 'sine', this.sfxG)); break;
      case 'plant': burst(0.08, 300, 0.4, 'lowpass'); break;
      case 'step': burst(0.03, 1200, 0.05); break;
      case 'splash': burst(0.5, 1500, 0.4); break;
      case 'ui': this.note(990, t, 0.05, 0.06, 'square', this.sfxG); break;
      case 'fail': this.note(160, t, 0.15, 0.15, 'square', this.sfxG); break;
    }
  }
}
