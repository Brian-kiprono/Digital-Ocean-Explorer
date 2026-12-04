import type { UserSettings, ZoneId } from '../../types/ocean';

/**
 * 100% procedural Web Audio API underwater soundscape engine.
 * Lazy-initialized on user interaction; zero external audio file dependencies.
 */
class OceanAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambientFilter: BiquadFilterNode | null = null;
  private ambientSource: AudioBufferSourceNode | null = null;
  private initialized = false;
  private currentSettings: UserSettings | null = null;
  private lastBubbleTime = 0;

  initOnUserGesture(settings: UserSettings): void {
    this.currentSettings = settings;
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      if (!this.ctx) {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.ambientGain = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();
        this.ambientFilter = this.ctx.createBiquadFilter();
        this.ambientFilter.type = 'lowpass';
        this.ambientFilter.frequency.value = 340;
        this.ambientFilter.Q.value = 0.7;

        this.ambientFilter.connect(this.ambientGain);
        this.ambientGain.connect(this.masterGain);
        this.sfxGain.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);

        this.startAmbientStream();
        this.initialized = true;
      }

      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      this.applySettings(settings);
    } catch {
      // Gracefully ignore audio errors in restricted headless or sandboxed browsers
    }
  }

  private startAmbientStream(): void {
    if (!this.ctx || !this.ambientFilter || this.ambientSource) return;
    const sampleRate = this.ctx.sampleRate;
    const bufferSize = sampleRate * 4;
    const buffer = this.ctx.createBuffer(1, bufferSize, sampleRate);
    const data = buffer.getChannelData(0);

    // Brownian / filtered underwater rumble noise
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.02 * white) / 1.02;
      data[i] = lastOut * 2.8;
    }

    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.connect(this.ambientFilter);
    source.start();
    this.ambientSource = source;
  }

  applySettings(settings: UserSettings): void {
    this.currentSettings = settings;
    if (!this.ctx || !this.masterGain || !this.ambientGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const master = settings.muted ? 0 : settings.masterVolume;
    this.masterGain.gain.setTargetAtTime(master, now, 0.08);
    this.ambientGain.gain.setTargetAtTime(settings.ambientVolume * 0.45, now, 0.08);
    this.sfxGain.gain.setTargetAtTime(settings.sfxVolume * 0.55, now, 0.08);
  }

  updateZoneDepth(zoneId: ZoneId, depthMeters: number): void {
    if (!this.ctx || !this.ambientFilter || !this.initialized) return;
    const normalized = Math.min(1, Math.max(0, depthMeters / 2000));
    // Deeper water sounds darker and lower frequency
    const baseFreq = zoneId === 'deep-sea' || zoneId === 'ocean-trench' ? 140 : 380;
    const targetFreq = Math.max(110, baseFreq - normalized * 180);
    this.ambientFilter.frequency.setTargetAtTime(targetFreq, this.ctx.currentTime, 0.4);
  }

  playBubbleBurst(): void {
    if (!this.ctx || !this.sfxGain || !this.initialized || this.currentSettings?.muted) return;
    const nowMs = performance.now();
    if (nowMs - this.lastBubbleTime < 450) return;
    this.lastBubbleTime = nowMs;

    try {
      const now = this.ctx.currentTime;
      for (let i = 0; i < 3; i++) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const start = now + i * 0.06;
        const baseFreq = 320 + Math.random() * 260;

        osc.type = 'sine';
        osc.frequency.setValueAtTime(baseFreq, start);
        osc.frequency.exponentialRampToValueAtTime(baseFreq * 2.1, start + 0.08);

        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(0.055, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.1);

        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(start);
        osc.stop(start + 0.11);
      }
    } catch {
      // ignore
    }
  }

  playDiscoveryChime(): void {
    if (!this.ctx || !this.sfxGain || !this.initialized || this.currentSettings?.muted) return;
    try {
      const now = this.ctx.currentTime;
      const notes = [523.25, 659.25, 783.99];
      notes.forEach((freq, idx) => {
        if (!this.ctx || !this.sfxGain) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const t = now + idx * 0.075;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.08, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.45);
      });
    } catch {
      // ignore
    }
  }

  /**
   * Scientifically grounded vocalization: only triggered for cetaceans (whales / dolphins)
   * which genuinely produce underwater acoustic signals.
   */
  playCetaceanCall(speciesId: string): void {
    if (!this.ctx || !this.sfxGain || !this.initialized || this.currentSettings?.muted) return;
    try {
      const now = this.ctx.currentTime;
      if (speciesId === 'sp-humpback-whale') {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(145, now);
        osc.frequency.exponentialRampToValueAtTime(92, now + 1.4);
        osc.frequency.exponentialRampToValueAtTime(165, now + 2.2);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.08, now + 0.35);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);

        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 2.45);
      } else if (speciesId === 'sp-spinner-dolphin') {
        // Brief harmonic whistle + click pulse
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1650, now);
        osc.frequency.exponentialRampToValueAtTime(2800, now + 0.25);
        osc.frequency.exponentialRampToValueAtTime(2100, now + 0.45);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.045, now + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);

        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.5);
      }
    } catch {
      // ignore
    }
  }

  dispose(): void {
    try {
      this.ambientSource?.stop();
      void this.ctx?.close();
    } catch {
      // ignore
    }
    this.ctx = null;
    this.initialized = false;
  }
}

export const oceanAudioEngine = new OceanAudioEngine();
