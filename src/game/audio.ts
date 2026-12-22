import type { GameEvent } from './types';

export class HorrorAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private initialized = false;
  private heartbeatAcc = 0;

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.72, this.ctx.currentTime, 0.04);
    }
  }

  toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.72;
      this.masterGain.connect(this.ctx.destination);

      // Shared white noise buffer for shotgun, scrapes, wind, clinger shrieks
      const len = Math.floor(this.ctx.sampleRate * 1.5);
      this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      // R35-inspired VR38DETT V6 engine bed: tighter six-cylinder pulse with twin-turbo upper harmonics.
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 310;
      filter.Q.value = 2.1;

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0.0;

      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 45; // 900 rpm x 3 firing events per second (four-stroke V6)

      this.engineSubOsc = this.ctx.createOscillator();
      this.engineSubOsc.type = 'triangle';
      this.engineSubOsc.frequency.value = 22.5;

      this.engineOsc.connect(filter);
      this.engineSubOsc.connect(filter);
      filter.connect(this.engineGain);
      this.engineGain.connect(this.masterGain);

      this.engineOsc.start();
      this.engineSubOsc.start();
      this.initialized = true;
    } catch {
      // Ignore audio init errors in headless/restricted environments
    }
  }

  updateContinuous(dt: number, active: boolean, speedRatio: number, nitro: boolean, heartbeat: number): void {
    if (!this.ctx || !this.engineGain || !this.engineOsc || !this.engineSubOsc) return;
    const now = this.ctx.currentTime;
    const targetGain = active ? 0.12 + speedRatio * 0.15 + (nitro ? 0.045 : 0) : 0.0;
    this.engineGain.gain.setTargetAtTime(targetGain, now, 0.08);
    // V6 firing cadence rises with RPM; the sub layer adds the deep VR38 exhaust body.
    const freq = 45 + speedRatio * 112 + (nitro ? 18 : 0);
    this.engineOsc.frequency.setTargetAtTime(freq, now, 0.06);
    this.engineSubOsc.frequency.setTargetAtTime(freq * 0.5, now, 0.06);

    if (active && heartbeat > 0.28) {
      const interval = Math.max(0.36, 1.05 - heartbeat * 0.62);
      this.heartbeatAcc += dt;
      if (this.heartbeatAcc >= interval) {
        this.heartbeatAcc = 0;
        this.playHeartbeat(heartbeat);
      }
    } else {
      this.heartbeatAcc = 0;
    }
  }

  private playHeartbeat(intensity: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const beat = (offset: number, vol: number, pitch: number) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(pitch, now + offset);
      osc.frequency.exponentialRampToValueAtTime(28, now + offset + 0.14);
      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.linearRampToValueAtTime(vol * intensity, now + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.18);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.2);
    };
    beat(0, 0.38, 66);
    beat(0.16, 0.24, 56);
  }

  private playNoiseBurst(duration: number, filterFreq: number, filterType: BiquadFilterType, vol: number, q = 1.2): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.value = q;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  playEvent(event: GameEvent): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const jitter = 0.92 + Math.random() * 0.16;

    switch (event.type) {
      case 'fire_shotgun': {
        this.playNoiseBurst(0.28, 1200 * jitter, 'lowpass', 0.55, 0.9);
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(140 * jitter, now);
        osc.frequency.exponentialRampToValueAtTime(34, now + 0.22);
        gain.gain.setValueAtTime(0.45, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.26);
        break;
      }
      case 'fire_mg': {
        this.playNoiseBurst(0.065, 2200 * jitter, 'bandpass', 0.2, 1.5);
        break;
      }
      case 'sideswipe': {
        this.playNoiseBurst(0.2, 620 * jitter, 'bandpass', 0.28, 2.2);
        break;
      }
      case 'collision_heavy':
      case 'kill_rival': {
        const heavy = event.type === 'kill_rival';
        this.playNoiseBurst(heavy ? 0.65 : 0.34, heavy ? 540 : 880, 'lowpass', heavy ? 0.65 : 0.45, 0.8);
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(heavy ? 95 : 130, now);
        osc.frequency.exponentialRampToValueAtTime(24, now + (heavy ? 0.5 : 0.22));
        gain.gain.setValueAtTime(heavy ? 0.35 : 0.24, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.55 : 0.24));
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + (heavy ? 0.58 : 0.26));
        break;
      }
      case 'collision_scrape': {
        this.playNoiseBurst(0.16, 2600 * jitter, 'highpass', 0.22, 3.0);
        break;
      }
      case 'clinger_lunge': {
        // Eerie shriek!
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(420, now);
        osc.frequency.exponentialRampToValueAtTime(1280, now + 0.18);
        osc.frequency.exponentialRampToValueAtTime(260, now + 0.55);
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 1100;
        filter.Q.value = 4.5;
        gain.gain.setValueAtTime(0.01, now);
        gain.gain.linearRampToValueAtTime(0.28, now + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.6);
        break;
      }
      case 'clinger_scratch': {
        this.playNoiseBurst(0.22, 3400 * jitter, 'highpass', 0.34, 4.2);
        break;
      }
      case 'clinger_killed':
      case 'clinger_flung':
      case 'stalker_splat': {
        this.playNoiseBurst(0.24, 900 * jitter, 'bandpass', 0.32, 1.4);
        break;
      }
      case 'headlight_zap': {
        this.playNoiseBurst(0.18, 3900, 'bandpass', 0.18, 6.0);
        break;
      }
      case 'wiper_pulse': {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(240, now);
        osc.frequency.exponentialRampToValueAtTime(1400, now + 0.25);
        gain.gain.setValueAtTime(0.24, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.4);
        break;
      }
      case 'mirror_haunt': {
        // Low haunting metallic drone sting
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(185, now);
        osc.frequency.linearRampToValueAtTime(92, now + 0.45);
        gain.gain.setValueAtTime(0.01, now);
        gain.gain.linearRampToValueAtTime(0.22, now + 0.06);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.5);
        break;
      }
      case 'enemy_telegraph': {
        // Aggressive rusted air-horn warning
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(175, now);
        gain.gain.setValueAtTime(0.14, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.34);
        break;
      }
      case 'pickup': {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.14);
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.24);
        break;
      }
      case 'lap_complete': {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(320, now);
        osc.frequency.setValueAtTime(480, now + 0.1);
        gain.gain.setValueAtTime(0.24, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.4);
        break;
      }
      case 'race_victory': {
        [330, 440, 554, 660].forEach((freq, i) => {
          if (!this.ctx || !this.masterGain) return;
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.value = freq;
          gain.gain.setValueAtTime(0.2, now + i * 0.09);
          gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.45);
          osc.connect(gain);
          gain.connect(this.masterGain);
          osc.start(now + i * 0.09);
          osc.stop(now + i * 0.09 + 0.48);
        });
        break;
      }
      case 'player_wrecked': {
        this.playNoiseBurst(0.9, 420, 'lowpass', 0.65, 0.7);
        break;
      }
      case 'race_finished': {
        this.playNoiseBurst(0.35, 900, 'bandpass', 0.22, 1.0);
        break;
      }
      default:
        break;
    }
  }

  dispose(): void {
    try {
      this.engineOsc?.stop();
      this.engineSubOsc?.stop();
      void this.ctx?.close();
    } catch {
      // ignore
    }
    this.ctx = null;
    this.initialized = false;
  }
}
