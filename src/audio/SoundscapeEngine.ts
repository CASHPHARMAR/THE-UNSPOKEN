// 100% Procedural Web Audio API Soundscape & Tactile Micro-SFX Engine

export interface SoundscapeLevels {
  rain: number; // 0..1
  hearth: number; // 0..1
  piano: number; // 0..1
}

class SoundscapeEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private pannerNode: StereoPannerNode | null = null;
  private rainGain: GainNode | null = null;
  private hearthGain: GainNode | null = null;
  private pianoGain: GainNode | null = null;
  private pianoInterval: number | null = null;
  private initialized = false;

  private muted = false;
  private levels: SoundscapeLevels = { rain: 0, hearth: 0, piano: 0 };

  constructor() {
    if (typeof window !== "undefined") {
      this.muted = window.localStorage.getItem("unspoken-muted") === "true";
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
    if (!this.initialized && this.ctx) {
      this.setupGraph(this.ctx);
      this.initialized = true;
    }
    return this.ctx;
  }

  private setupGraph(ctx: AudioContext) {
    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.7;
    if (typeof ctx.createStereoPanner === "function") {
      this.pannerNode = ctx.createStereoPanner();
      this.pannerNode.pan.value = 0;
      this.masterGain.connect(this.pannerNode);
      this.pannerNode.connect(ctx.destination);
    } else {
      this.masterGain.connect(ctx.destination);
    }

    // 1. Procedural Pink/Brown Noise Buffer for Rain & Hearth
    const bufferSize = ctx.sampleRate * 3;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.03 * white) / 1.03;
      lastOut = data[i];
    }

    // Rain channel (bandpass around 900Hz)
    const rainSource = ctx.createBufferSource();
    rainSource.buffer = noiseBuffer;
    rainSource.loop = true;
    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = "bandpass";
    rainFilter.frequency.value = 950;
    rainFilter.Q.value = 0.65;
    this.rainGain = ctx.createGain();
    this.rainGain.gain.value = 0;
    rainSource.connect(rainFilter);
    rainFilter.connect(this.rainGain);
    this.rainGain.connect(this.masterGain);
    rainSource.start();

    // Midnight Hearth channel (warm lowpass around 210Hz)
    const hearthSource = ctx.createBufferSource();
    hearthSource.buffer = noiseBuffer;
    hearthSource.loop = true;
    const hearthFilter = ctx.createBiquadFilter();
    hearthFilter.type = "lowpass";
    hearthFilter.frequency.value = 220;
    this.hearthGain = ctx.createGain();
    this.hearthGain.gain.value = 0;
    hearthSource.connect(hearthFilter);
    hearthFilter.connect(this.hearthGain);
    this.hearthGain.connect(this.masterGain);
    hearthSource.start();

    // Soft Felt Piano Channel
    this.pianoGain = ctx.createGain();
    this.pianoGain.gain.value = 0;
    this.pianoGain.connect(this.masterGain);

    const scaleHz = [220, 261.63, 293.66, 329.63, 392.0, 440.0, 523.25];
    this.pianoInterval = window.setInterval(() => {
      if (!this.ctx || this.muted || this.levels.piano <= 0.02) return;
      if (Math.random() > 0.65) return;
      const now = this.ctx.currentTime;
      const freq = scaleHz[Math.floor(Math.random() * scaleHz.length)];
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);

      env.gain.setValueAtTime(0.0001, now);
      env.gain.exponentialRampToValueAtTime(0.06, now + 0.08);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 3.2);

      osc.connect(env);
      if (this.pianoGain) env.connect(this.pianoGain);
      osc.start(now);
      osc.stop(now + 3.3);
    }, 1800);
  }

  public setLevels(next: SoundscapeLevels) {
    this.levels = next;
    const hasAny = next.rain > 0.01 || next.hearth > 0.01 || next.piano > 0.01;
    if (!hasAny && !this.initialized) return;

    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.rainGain?.gain.setTargetAtTime(next.rain * 0.45, now, 0.25);
    this.hearthGain?.gain.setTargetAtTime(next.hearth * 0.65, now, 0.25);
    this.pianoGain?.gain.setTargetAtTime(next.piano * 0.9, now, 0.25);
  }

  public getLevels(): SoundscapeLevels {
    return { ...this.levels };
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (typeof window !== "undefined") {
      window.localStorage.setItem("unspoken-muted", String(muted));
    }
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(
        muted ? 0 : 0.7,
        this.ctx.currentTime,
        0.1
      );
    }
  }

  public setSpatialRoomBalance(pan: number, nearWindowWeight: number) {
    if (!this.ctx) return;
    if (this.pannerNode) {
      const clamped = Math.max(-0.75, Math.min(0.75, pan));
      this.pannerNode.pan.setTargetAtTime(clamped, this.ctx.currentTime, 0.08);
    }
    const now = this.ctx.currentTime;
    const windowBoost = 1 + Math.max(0, Math.min(1, nearWindowWeight)) * 0.4;
    const deskBoost = 1 + (1 - Math.max(0, Math.min(1, nearWindowWeight))) * 0.25;
    this.rainGain?.gain.setTargetAtTime(this.levels.rain * 0.45 * windowBoost, now, 0.2);
    this.hearthGain?.gain.setTargetAtTime(this.levels.hearth * 0.65 * deskBoost, now, 0.2);
  }

  public setSpatialPan(pan: number) {
    this.setSpatialRoomBalance(pan, 0.5);
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public playPageTurn() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const dur = 0.24;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) {
      const env = Math.sin((i / ch.length) * Math.PI);
      ch[i] = (Math.random() * 2 - 1) * env * 0.14;
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 1800;
    filter.Q.value = 1.1;

    const gain = ctx.createGain();
    gain.gain.value = 0.22;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start();
  }

  public playCandleSnuff() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const dur = 0.35;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) {
      const decay = 1 - i / ch.length;
      ch[i] = (Math.random() * 2 - 1) * decay * decay * 0.18;
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(1400, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(220, ctx.currentTime + dur);

    const gain = ctx.createGain();
    gain.gain.value = 0.28;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start();
  }

  public playCandleRelight() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.16);
    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(0.045, now + 0.02);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
    osc.connect(env);
    env.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  public playFolioChime() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(587.33, now);
    osc.frequency.exponentialRampToValueAtTime(659.25, now + 0.18);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(0.035, now + 0.03);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);

    osc.connect(env);
    env.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.5);
  }

  public fadeOutForSleep() {
    if (!this.ctx || !this.masterGain) return;
    this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 1.4);
  }

  public dispose() {
    if (this.pianoInterval !== null) {
      clearInterval(this.pianoInterval);
      this.pianoInterval = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}

export const soundscape = new SoundscapeEngine();
