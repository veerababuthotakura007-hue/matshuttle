/**
 * Procedural Web Audio API engine for MathSpace Racing.
 * Synthesizes spaceship turbine hum, acceleration/deceleration sweeps,
 * correct/incorrect chimes, turbo boost roar, button ticks, race finish fanfare,
 * and an upbeat warm synthwave arcade background loop.
 * Starts cleanly only after first user interaction to obey autoplay policies.
 */
export class GameAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;

  private engineOscA: OscillatorNode | null = null;
  private engineOscB: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;

  private musicTimer: number | null = null;
  private musicStep = 0;

  private sfxEnabled = true;
  private musicEnabled = true;
  private sfxVolume = 0.75;
  private musicVolume = 0.45;
  private unlocked = false;
  private isPlayingRace = false;

  public unlock(): void {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.9;
    this.masterGain.connect(this.ctx.destination);

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = this.sfxEnabled ? this.sfxVolume : 0;
    this.sfxGain.connect(this.masterGain);

    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = this.musicEnabled ? this.musicVolume : 0;
    this.musicGain.connect(this.masterGain);

    this.initEngineSound();
    this.startMusicLoop();
    this.unlocked = true;
  }

  public applySettings(opts: {
    musicEnabled: boolean;
    sfxEnabled: boolean;
    musicVolume: number;
    sfxVolume: number;
  }): void {
    this.musicEnabled = opts.musicEnabled;
    this.sfxEnabled = opts.sfxEnabled;
    this.musicVolume = opts.musicVolume;
    this.sfxVolume = opts.sfxVolume;

    if (this.ctx && this.sfxGain && this.musicGain) {
      const now = this.ctx.currentTime;
      this.sfxGain.gain.setTargetAtTime(this.sfxEnabled ? this.sfxVolume : 0, now, 0.05);
      this.musicGain.gain.setTargetAtTime(this.musicEnabled ? this.musicVolume : 0, now, 0.08);
    }
  }

  public setRaceActive(active: boolean): void {
    this.isPlayingRace = active;
    if (this.ctx && this.engineGain) {
      const now = this.ctx.currentTime;
      this.engineGain.gain.setTargetAtTime(active ? 0.14 : 0.025, now, 0.2);
    }
  }

  public updateEngine(speed: number, turboActive: boolean): void {
    if (!this.ctx || !this.engineOscA || !this.engineOscB || !this.engineFilter || !this.engineGain) {
      return;
    }
    const norm = Math.max(0, Math.min(1, (speed - 40) / 310));
    const now = this.ctx.currentTime;
    const baseFreq = 58 + norm * 92 + (turboActive ? 28 : 0);
    this.engineOscA.frequency.setTargetAtTime(baseFreq, now, 0.08);
    this.engineOscB.frequency.setTargetAtTime(baseFreq * 1.503, now, 0.08);
    this.engineFilter.frequency.setTargetAtTime(240 + norm * 920 + (turboActive ? 450 : 0), now, 0.08);
    const targetGain = this.isPlayingRace ? 0.1 + norm * 0.09 + (turboActive ? 0.04 : 0) : 0.022;
    this.engineGain.gain.setTargetAtTime(targetGain, now, 0.12);
  }

  private initEngineSound(): void {
    if (!this.ctx || !this.sfxGain) return;

    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 360;
    this.engineFilter.Q.value = 3.2;

    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0.02;

    this.engineOscA = this.ctx.createOscillator();
    this.engineOscA.type = 'sawtooth';
    this.engineOscA.frequency.value = 72;

    this.engineOscB = this.ctx.createOscillator();
    this.engineOscB.type = 'triangle';
    this.engineOscB.frequency.value = 108;

    this.engineOscA.connect(this.engineFilter);
    this.engineOscB.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.sfxGain);

    this.engineOscA.start();
    this.engineOscB.start();
  }

  private startMusicLoop(): void {
    if (this.musicTimer !== null) return;
    // Warm driving arcade synthwave pulse in D minor / Dorian-ish golden vibe
    const bassPattern = [73.42, 73.42, 87.31, 73.42, 65.41, 65.41, 82.41, 98.0];
    const arpPattern = [293.66, 349.23, 440.0, 523.25, 440.0, 349.23, 392.0, 440.0];

    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicGain || !this.musicEnabled || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const step = this.musicStep % 8;
      const bar = Math.floor(this.musicStep / 8) % 4;
      const transposition = bar === 2 ? 1.12246 : bar === 3 ? 0.8909 : 1; // subtle lift

      // Bass note
      const bassOsc = this.ctx.createOscillator();
      const bassFilter = this.ctx.createBiquadFilter();
      const bassEnv = this.ctx.createGain();
      bassOsc.type = 'sawtooth';
      bassOsc.frequency.setValueAtTime(bassPattern[step] * transposition, now);
      bassFilter.type = 'lowpass';
      bassFilter.frequency.setValueAtTime(this.isPlayingRace ? 520 : 280, now);
      bassFilter.frequency.exponentialRampToValueAtTime(140, now + 0.19);
      bassEnv.gain.setValueAtTime(0.001, now);
      bassEnv.gain.linearRampToValueAtTime(this.isPlayingRace ? 0.22 : 0.1, now + 0.015);
      bassEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
      bassOsc.connect(bassFilter);
      bassFilter.connect(bassEnv);
      bassEnv.connect(this.musicGain);
      bassOsc.start(now);
      bassOsc.stop(now + 0.23);

      // Soft warm arp chime during active race
      if (this.isPlayingRace || step % 2 === 0) {
        const arpOsc = this.ctx.createOscillator();
        const arpEnv = this.ctx.createGain();
        arpOsc.type = 'triangle';
        arpOsc.frequency.setValueAtTime(arpPattern[step] * transposition, now);
        arpEnv.gain.setValueAtTime(0.001, now);
        arpEnv.gain.linearRampToValueAtTime(this.isPlayingRace ? 0.08 : 0.035, now + 0.01);
        arpEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
        arpOsc.connect(arpEnv);
        arpEnv.connect(this.musicGain);
        arpOsc.start(now);
        arpOsc.stop(now + 0.19);
      }

      // Kick pulse on downbeats during race
      if (this.isPlayingRace && step % 2 === 0) {
        const kick = this.ctx.createOscillator();
        const kickEnv = this.ctx.createGain();
        kick.type = 'sine';
        kick.frequency.setValueAtTime(135, now);
        kick.frequency.exponentialRampToValueAtTime(42, now + 0.12);
        kickEnv.gain.setValueAtTime(0.24, now);
        kickEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        kick.connect(kickEnv);
        kickEnv.connect(this.musicGain);
        kick.start(now);
        kick.stop(now + 0.15);
      }

      this.musicStep++;
    }, 185);
  }

  public playClick(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || !this.sfxEnabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(840, now + 0.05);
    env.gain.setValueAtTime(0.16, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playSteer(): void {
    if (!this.ctx || !this.sfxGain || !this.sfxEnabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.07);
    env.gain.setValueAtTime(0.1, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playCorrect(streak: number): void {
    if (!this.ctx || !this.sfxGain || !this.sfxEnabled) return;
    const now = this.ctx.currentTime;
    const boost = Math.min(streak * 22, 160);
    const notes = [523.25 + boost, 659.25 + boost, 783.99 + boost];

    notes.forEach((freq, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = i === 2 ? 'sawtooth' : 'triangle';
      const t = now + i * 0.05;
      osc.frequency.setValueAtTime(freq, t);
      env.gain.setValueAtTime(0.001, t);
      env.gain.linearRampToValueAtTime(i === 2 ? 0.14 : 0.2, t + 0.015);
      env.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      osc.connect(env);
      env.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.28);
    });
  }

  public playAccelWhoosh(): void {
    if (!this.ctx || !this.sfxGain || !this.sfxEnabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.3);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(360, now);
    filter.frequency.exponentialRampToValueAtTime(1400, now + 0.3);
    env.gain.setValueAtTime(0.11, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    osc.connect(filter);
    filter.connect(env);
    env.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.36);
  }

  public playWrong(): void {
    if (!this.ctx || !this.sfxGain || !this.sfxEnabled) return;
    const now = this.ctx.currentTime;
    const freqs = [195, 138];
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'sawtooth';
      const t = now + idx * 0.09;
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.72, t + 0.22);
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 520;
      env.gain.setValueAtTime(0.22, t);
      env.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(filter);
      filter.connect(env);
      env.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  public playTurboBoost(): void {
    if (!this.ctx || !this.sfxGain || !this.sfxEnabled) return;
    const now = this.ctx.currentTime;
    const chord = [440, 554.37, 659.25, 880];
    chord.forEach((freq, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'sawtooth';
      const t = now + i * 0.035;
      osc.frequency.setValueAtTime(freq * 0.8, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.25, t + 0.55);
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2200, t);
      env.gain.setValueAtTime(0.11, t);
      env.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
      osc.connect(filter);
      filter.connect(env);
      env.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.68);
    });
  }

  public playRaceFinish(): void {
    if (!this.ctx || !this.sfxGain || !this.sfxEnabled) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.11;
      osc.frequency.setValueAtTime(freq, t);
      env.gain.setValueAtTime(0.001, t);
      env.gain.linearRampToValueAtTime(0.24, t + 0.02);
      env.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      osc.connect(env);
      env.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.58);
    });
  }

  public dispose(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    try {
      this.engineOscA?.stop();
      this.engineOscB?.stop();
      void this.ctx?.close();
    } catch {
      // Ignore already closed
    }
    this.ctx = null;
    this.unlocked = false;
  }
}
