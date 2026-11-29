// Web Audio synthesizer (tactile SFX + offline ambient focus noise) + Web Speech TTS narrator
// 100% offline, zero external asset dependencies, strict 7-bit ASCII

function safeGetStorage(key: string): string | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(key);
    }
  } catch {
    // Ignore restricted storage contexts
  }
  return null;
}

function safeSetStorage(key: string, val: string): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, val);
    }
  } catch {
    // Ignore restricted storage contexts
  }
}

function getAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
  return win.AudioContext || win.webkitAudioContext || null;
}

class SoundFX {
  private ctx: AudioContext | null = null;
  private enabled: boolean;

  constructor() {
    this.enabled = safeGetStorage('apexmds_sound_enabled') !== 'false';
  }

  public setEnabled(val: boolean) {
    this.enabled = val;
    safeSetStorage('apexmds_sound_enabled', val ? 'true' : 'false');
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  private initCtx() {
    if (!this.ctx) {
      const AudioCtx = getAudioContextConstructor();
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public playCardFlip() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(140, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(80, this.ctx.currentTime + 0.04);
      gain.gain.setValueAtTime(0.12, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.04);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + 0.04);
    } catch {
      // Ignore audio errors
    }
  }

  public playChime() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      [523.25, 659.25, 783.99].forEach((freq, idx) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.08);
        gain.gain.setValueAtTime(0.1, now + idx * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.25);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now + idx * 0.08);
        osc.stop(now + idx * 0.08 + 0.25);
      });
    } catch {
      // Ignore
    }
  }

  public playTap() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(400, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(120, this.ctx.currentTime + 0.02);
      gain.gain.setValueAtTime(0.08, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.02);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + 0.02);
    } catch {
      // Ignore
    }
  }

  public playTimerBell() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      [440, 880].forEach((freq, idx) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.15);
        gain.gain.setValueAtTime(0.12, now + idx * 0.15);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.15 + 0.4);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now + idx * 0.15);
        osc.stop(now + idx * 0.15 + 0.4);
      });
    } catch {
      // Ignore
    }
  }
}

export type AmbientSoundscape = 'off' | 'brown' | 'rain' | 'focus40';

class AmbientFocusAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private activeNodes: AudioNode[] = [];
  private mode: AmbientSoundscape = 'off';
  private volume: number;
  private listeners = new Set<() => void>();

  constructor() {
    const raw = Number(safeGetStorage('apexmds_ambient_vol'));
    this.volume = Number.isFinite(raw) && raw >= 0.05 && raw <= 1 ? raw : 0.35;
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit() {
    for (const cb of this.listeners) cb();
  }

  public getMode(): AmbientSoundscape {
    return this.mode;
  }

  public getVolume(): number {
    return this.volume;
  }

  public setVolume(vol: number): void {
    const clamped = Math.min(1, Math.max(0.05, Math.round(vol * 100) / 100));
    this.volume = clamped;
    safeSetStorage('apexmds_ambient_vol', String(clamped));
    if (this.ctx && this.masterGain && this.mode !== 'off') {
      this.masterGain.gain.setTargetAtTime(clamped * 0.25, this.ctx.currentTime, 0.08);
    }
    this.emit();
  }

  public stop(): void {
    for (const node of this.activeNodes) {
      try {
        if ('stop' in node && typeof (node as AudioScheduledSourceNode).stop === 'function') {
          (node as AudioScheduledSourceNode).stop();
        }
        node.disconnect();
      } catch {
        // Ignore stopped nodes
      }
    }
    this.activeNodes = [];
    this.mode = 'off';
    this.emit();
  }

  public start(nextMode: AmbientSoundscape): void {
    if (nextMode === 'off' || nextMode === this.mode) {
      this.stop();
      return;
    }
    this.stop();
    const AudioCtx = getAudioContextConstructor();
    if (!AudioCtx) {
      this.mode = nextMode;
      this.emit();
      return;
    }

    try {
      if (!this.ctx) this.ctx = new AudioCtx();
      if (this.ctx.state === 'suspended') void this.ctx.resume();

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, this.ctx.currentTime);
      gain.gain.linearRampToValueAtTime(this.volume * 0.25, this.ctx.currentTime + 0.35);
      gain.connect(this.ctx.destination);
      this.masterGain = gain;

      if (nextMode === 'brown' || nextMode === 'rain') {
        const bufferSize = this.ctx.sampleRate * 3;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        let lastOut = 0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          lastOut = (lastOut + 0.02 * white) / 1.02;
          data[i] = nextMode === 'brown' ? lastOut * 2.8 : (lastOut * 1.4 + white * 0.16);
        }

        const src = this.ctx.createBufferSource();
        src.buffer = buffer;
        src.loop = true;

        const filter = this.ctx.createBiquadFilter();
        filter.type = nextMode === 'brown' ? 'lowpass' : 'bandpass';
        filter.frequency.value = nextMode === 'brown' ? 320 : 950;
        if (nextMode === 'rain') filter.Q.value = 0.65;

        src.connect(filter);
        filter.connect(gain);
        src.start();
        this.activeNodes.push(src, filter, gain);
      } else if (nextMode === 'focus40') {
        const oscL = this.ctx.createOscillator();
        const oscR = this.ctx.createOscillator();
        const panL = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
        const panR = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
        oscL.type = 'sine';
        oscR.type = 'sine';
        oscL.frequency.value = 180;
        oscR.frequency.value = 220;
        const toneGain = this.ctx.createGain();
        toneGain.gain.value = 0.25;
        toneGain.connect(gain);

        if (panL && panR) {
          panL.pan.value = -0.7;
          panR.pan.value = 0.7;
          oscL.connect(panL);
          panL.connect(toneGain);
          oscR.connect(panR);
          panR.connect(toneGain);
          this.activeNodes.push(oscL, oscR, panL, panR, toneGain, gain);
        } else {
          oscL.connect(toneGain);
          oscR.connect(toneGain);
          this.activeNodes.push(oscL, oscR, toneGain, gain);
        }
        oscL.start();
        oscR.start();
      }

      this.mode = nextMode;
      this.emit();
    } catch {
      this.stop();
    }
  }
}

export function normalizeSpeechText(raw: string, revealCloze: boolean = true): string {
  if (!raw) return '';
  let text = raw
    .replace(/\{\{c\d+::(.*?)(?:::.*?)?\}\}/g, (_m, ans: string) => (revealCloze ? ans : 'blank'))
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/mg\/kg/gi, 'milligrams per kilogram')
    .replace(/ml\/100g/gi, 'milliliters per 100 grams')
    .replace(/\bdeg\b/gi, 'degrees')
    .replace(/\+\/-/g, 'plus or minus')
    .replace(/>=/g, 'greater than or equal to')
    .replace(/<=/g, 'less than or equal to')
    .replace(/\s+/g, ' ')
    .trim();
  if (text.length > 900) text = `${text.slice(0, 900)}.`;
  return text;
}

class SpeechNarrator {
  private rate: number;
  private autoRead: boolean;
  private activeId: string | null = null;
  private listeners = new Set<() => void>();

  constructor() {
    const rawRate = Number(safeGetStorage('apexmds_speech_rate'));
    this.rate = Number.isFinite(rawRate) && rawRate >= 0.75 && rawRate <= 1.6 ? rawRate : 1.05;
    this.autoRead = safeGetStorage('apexmds_speech_autoread') === 'true';
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit() {
    for (const cb of this.listeners) cb();
  }

  public getRate(): number {
    return this.rate;
  }

  public setRate(nextRate: number): void {
    const clamped = Math.min(1.6, Math.max(0.75, Math.round(nextRate * 100) / 100));
    this.rate = clamped;
    safeSetStorage('apexmds_speech_rate', String(clamped));
    this.emit();
  }

  public getAutoRead(): boolean {
    return this.autoRead;
  }

  public setAutoRead(enabled: boolean): void {
    this.autoRead = enabled;
    safeSetStorage('apexmds_speech_autoread', enabled ? 'true' : 'false');
    this.emit();
  }

  public getActiveId(): string | null {
    return this.activeId;
  }

  public isSupported(): boolean {
    return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
  }

  public stop(): void {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
    if (this.activeId !== null) {
      this.activeId = null;
      this.emit();
    }
  }

  public toggle(id: string, rawText: string, revealCloze: boolean = true): void {
    if (this.activeId === id) {
      this.stop();
      return;
    }
    this.speak(id, rawText, revealCloze);
  }

  public speak(id: string, rawText: string, revealCloze: boolean = true): void {
    this.stop();
    if (!this.isSupported()) return;
    const clean = normalizeSpeechText(rawText, revealCloze);
    if (!clean) return;
    try {
      const utt = new SpeechSynthesisUtterance(clean);
      utt.rate = this.rate;
      utt.lang = 'en-IN';
      utt.onend = () => {
        if (this.activeId === id) {
          this.activeId = null;
          this.emit();
        }
      };
      utt.onerror = () => {
        if (this.activeId === id) {
          this.activeId = null;
          this.emit();
        }
      };
      this.activeId = id;
      this.emit();
      window.speechSynthesis.speak(utt);
    } catch {
      this.activeId = null;
      this.emit();
    }
  }
}

export const soundFX = new SoundFX();
export const ambientAudio = new AmbientFocusAudio();
export const speechFX = new SpeechNarrator();
