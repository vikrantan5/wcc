// Procedural game audio — Web Audio API synthesised SFX, no external assets.
// Categories: bat contact, bounce, stump rattle, whoosh, crowd ambience/cheer, UI, stings.

class GameAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private crowdBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private crowdSource: AudioBufferSourceNode | null = null;
  private crowdFilter: BiquadFilterNode | null = null;
  private musicNodes: OscillatorNode[] = [];
  private vols = { sfx: 0.8, crowd: 0.7, music: 0.35 };

  ensure(): void {
    if (this.ctx) {
      if (this.ctx.state === "suspended") void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 1;
    this.master.connect(this.ctx.destination);
    this.sfxBus = this.ctx.createGain();
    this.sfxBus.connect(this.master);
    this.crowdBus = this.ctx.createGain();
    this.crowdBus.connect(this.master);
    this.musicBus = this.ctx.createGain();
    this.musicBus.connect(this.master);
    this.applyVolumes();
  }

  setVolumes(sfx: number, crowd: number, music: number): void {
    this.vols = { sfx, crowd, music };
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.sfxBus || !this.crowdBus || !this.musicBus) return;
    this.sfxBus.gain.value = this.vols.sfx;
    this.crowdBus.gain.value = this.vols.crowd;
    this.musicBus.gain.value = this.vols.music * 0.5;
  }

  private noiseBuffer(seconds: number): AudioBuffer {
    const ctx = this.ctx!;
    const buf = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  private blip(freq: number, dur: number, type: OscillatorType, gain: number, slideTo?: number): void {
    if (!this.ctx || !this.sfxBus) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(this.sfxBus);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private noiseHit(dur: number, freq: number, q: number, gain: number): void {
    if (!this.ctx || !this.sfxBus) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer(dur + 0.05);
    const f = this.ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = freq;
    f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f).connect(g).connect(this.sfxBus);
    src.start(t);
    src.stop(t + dur + 0.05);
  }

  batHit(power: number): void {
    this.ensure();
    this.noiseHit(0.09, 1800 + power * 2600, 1.2, 0.5 + power * 0.5);
    this.blip(140 + power * 60, 0.12, "sine", 0.5 + power * 0.4, 60);
  }

  bounce(): void {
    this.ensure();
    this.noiseHit(0.05, 900, 2.5, 0.22);
  }

  whoosh(): void {
    this.ensure();
    this.noiseHit(0.22, 500, 0.8, 0.16);
  }

  stumps(): void {
    this.ensure();
    [0, 0.07, 0.15].forEach((delay, i) => {
      window.setTimeout(() => {
        this.noiseHit(0.07, 1200 + i * 300, 3, 0.5);
        this.blip(220 - i * 30, 0.1, "triangle", 0.35, 90);
      }, delay * 1000);
    });
  }

  catchThud(): void {
    this.ensure();
    this.noiseHit(0.08, 500, 1.5, 0.4);
  }

  ui(): void {
    this.ensure();
    this.blip(660, 0.06, "square", 0.08, 520);
  }

  cheer(intensity: number): void {
    this.ensure();
    if (!this.ctx || !this.crowdBus) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer(2.6);
    const f = this.ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.setValueAtTime(400, t);
    f.frequency.linearRampToValueAtTime(900 + intensity * 700, t + 0.35);
    f.frequency.linearRampToValueAtTime(500, t + 2.2);
    f.Q.value = 0.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(0.55 * intensity, t + 0.3);
    g.gain.exponentialRampToValueAtTime(0.001, t + 2.5);
    src.connect(f).connect(g).connect(this.crowdBus);
    src.start(t);
    src.stop(t + 2.6);
  }

  sting(kind: "six" | "wicket" | "milestone" | "win"): void {
    this.ensure();
    const notes = kind === "wicket" ? [392, 330, 262] : kind === "six" ? [523, 659, 784, 1046] : kind === "win" ? [523, 659, 784, 1046, 784, 1046] : [523, 659, 784];
    notes.forEach((n, i) => {
      window.setTimeout(() => this.blip(n, 0.18, "triangle", 0.22), i * 90);
    });
  }

  startCrowd(level: number): void {
    this.ensure();
    if (!this.ctx || !this.crowdBus || this.crowdSource) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer(3);
    src.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = 480;
    const g = this.ctx.createGain();
    g.gain.value = 0.12 * level;
    src.connect(f).connect(g).connect(this.crowdBus);
    src.start();
    this.crowdSource = src;
    this.crowdFilter = f;
    // slow breathing modulation of the ambience
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.13;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 0.045 * level;
    lfo.connect(lfoGain).connect(g.gain);
    lfo.start();
  }

  exciteCrowd(level: number): void {
    if (this.crowdFilter && this.ctx) {
      const t = this.ctx.currentTime;
      this.crowdFilter.frequency.cancelScheduledValues(t);
      this.crowdFilter.frequency.setValueAtTime(480, t);
      this.crowdFilter.frequency.linearRampToValueAtTime(1400, t + 0.4);
      this.crowdFilter.frequency.linearRampToValueAtTime(480, t + 2.4);
    }
  }

  stopCrowd(): void {
    try {
      this.crowdSource?.stop();
    } catch {
      // already stopped
    }
    this.crowdSource = null;
  }

  startMusic(): void {
    this.ensure();
    if (!this.ctx || !this.musicBus || this.musicNodes.length) return;
    const t = this.ctx.currentTime;
    [110, 164.8, 220].forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      osc.type = "sine";
      osc.frequency.value = freq;
      const g = this.ctx!.createGain();
      g.gain.value = 0;
      g.gain.linearRampToValueAtTime(0.05 - i * 0.01, t + 2);
      osc.connect(g).connect(this.musicBus!);
      osc.start(t);
      this.musicNodes.push(osc);
    });
  }

  stopMusic(): void {
    this.musicNodes.forEach((o) => {
      try {
        o.stop();
      } catch {
        // already stopped
      }
    });
    this.musicNodes = [];
  }

  applySettings(sfx: number, crowd: number, music: number): void {
    this.ensure();
    this.setVolumes(sfx, crowd, music);
  }
}

export const audio = new GameAudio();
