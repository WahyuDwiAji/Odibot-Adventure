import { BgmStyle, loadAppSettings } from './settings';

export type BgmScene = 'TITLE' | 'MISSION' | 'DEBUG';

// Procedural Web Audio API sound & adaptive cheerful BGM synthesizer for Odibot
// Zero external sound asset dependency - instant, reliable, offline-ready!

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// MIDI note constants for readable, tuneful 64-step patterns
const N = {
  E2: 40, F2: 41, G2: 43, A2: 45, Bb2: 46, B2: 47,
  C3: 48, D3: 50, E3: 52, F3: 53, G3: 55, A3: 57, Bb3: 58, B3: 59,
  C4: 60, D4: 62, E4: 64, F4: 65, Fs4: 66, G4: 67, A4: 69, Bb4: 70, B4: 71,
  C5: 72, D5: 74, E5: 76, F5: 77, Fs5: 78, G5: 79, A5: 81, Bb5: 82, B5: 83,
  C6: 84, D6: 86,
} as const;

interface SceneTrack {
  stepSec: number;
  // 64 steps (4 bars x 16 sixteenth-notes), 0 = rest
  melody: number[];
  bass: number[];
  // 4 chords (1 per bar), each an array of 4 arp notes
  arps: [number[], number[], number[], number[]];
}

// Upbeat, joyful 64-step melodies tailored to each screen
const SCENE_TRACKS: Record<BgmScene, SceneTrack> = {
  // Sunny Space Adventure (C - G - Am/F - F/G, ~123 BPM)
  TITLE: {
    stepSec: 0.122,
    melody: [
      // Bar 1 (C)
      N.E5, 0, N.G5, 0, N.C6, 0, N.G5, 0, N.A5, N.G5, N.E5, 0, N.G5, 0, N.E5, 0,
      // Bar 2 (G)
      N.D5, 0, N.G5, 0, N.B5, 0, N.A5, 0, N.G5, 0, N.E5, 0, N.D5, 0, N.E5, N.G5,
      // Bar 3 (Am -> F)
      N.E5, 0, N.A5, 0, N.C6, 0, N.B5, 0, N.A5, 0, N.F5, 0, N.C6, 0, N.A5, 0,
      // Bar 4 (F -> G7 -> C turnaround)
      N.G5, 0, N.A5, 0, N.B5, 0, N.D6, 0, N.C6, 0, N.G5, 0, N.E5, 0, N.D5, 0,
    ],
    bass: [
      N.C3, 0, N.C4, 0, N.G3, 0, N.C4, 0, N.C3, 0, N.G3, 0, N.C4, 0, N.G3, 0,
      N.G2, 0, N.G3, 0, N.D3, 0, N.G3, 0, N.G2, 0, N.D3, 0, N.G3, 0, N.D3, 0,
      N.A2, 0, N.A3, 0, N.E3, 0, N.A3, 0, N.F2, 0, N.F3, 0, N.C3, 0, N.F3, 0,
      N.F2, 0, N.C3, 0, N.G2, 0, N.D3, 0, N.G2, 0, N.G3, 0, N.D3, 0, N.B2, 0,
    ],
    arps: [
      [N.E4, N.G4, N.C5, N.E5],
      [N.D4, N.G4, N.B4, N.D5],
      [N.C4, N.E4, N.A4, N.C5],
      [N.F4, N.A4, N.G4, N.B4],
    ],
  },

  // Energetic Exploratory Hop (G - Em - C - D7, ~118 BPM)
  MISSION: {
    stepSec: 0.127,
    melody: [
      // Bar 1 (G)
      N.B4, 0, N.D5, 0, N.G5, 0, N.Fs5, 0, N.G5, 0, N.D5, 0, N.B4, 0, N.D5, 0,
      // Bar 2 (Em)
      N.E5, 0, N.G5, 0, N.B5, 0, N.A5, 0, N.G5, 0, N.E5, 0, N.D5, 0, N.B4, 0,
      // Bar 3 (C)
      N.C5, 0, N.E5, 0, N.G5, 0, N.E5, 0, N.A5, 0, N.G5, 0, N.E5, 0, N.C5, 0,
      // Bar 4 (D7)
      N.D5, 0, N.Fs5, 0, N.A5, 0, N.B5, 0, N.A5, 0, N.Fs5, 0, N.D5, 0, N.Fs5, 0,
    ],
    bass: [
      N.G2, 0, N.G3, 0, N.D3, 0, N.G3, 0, N.G2, 0, N.D3, 0, N.G3, 0, N.D3, 0,
      N.E2, 0, N.E3, 0, N.B2, 0, N.E3, 0, N.E2, 0, N.B2, 0, N.E3, 0, N.B2, 0,
      N.C3, 0, N.C4, 0, N.G3, 0, N.C4, 0, N.C3, 0, N.G3, 0, N.C4, 0, N.G3, 0,
      N.D3, 0, N.D4, 0, N.A3, 0, N.D4, 0, N.D3, 0, N.A3, 0, N.Fs4 - 24, 0, N.A3, 0,
    ],
    arps: [
      [N.G4, N.B4, N.D5, N.G5],
      [N.E4, N.G4, N.B4, N.E5],
      [N.C4, N.E4, N.G4, N.C5],
      [N.D4, N.Fs4, N.A4, N.C5],
    ],
  },

  // Playful Puzzle Detective Groove (F - Bb - Gm7 - C7, ~125 BPM)
  DEBUG: {
    stepSec: 0.12,
    melody: [
      // Bar 1 (F)
      N.A4, 0, N.C5, 0, N.F5, 0, N.E5, 0, N.D5, 0, N.C5, 0, N.A4, 0, N.C5, 0,
      // Bar 2 (Bb)
      N.D5, 0, N.F5, 0, N.Bb5, 0, N.A5, 0, N.G5, 0, N.F5, 0, N.D5, 0, N.F5, 0,
      // Bar 3 (Gm7)
      N.G5, 0, N.Bb5, 0, N.D6, 0, N.C6, 0, N.Bb5, 0, N.G5, 0, N.F5, 0, N.D5, 0,
      // Bar 4 (C7)
      N.E5, 0, N.G5, 0, N.Bb5, 0, N.A5, 0, N.G5, 0, N.E5, 0, N.C5, 0, N.E5, 0,
    ],
    bass: [
      N.F2, 0, N.F3, 0, N.C3, 0, N.F3, 0, N.F2, 0, N.C3, 0, N.F3, 0, N.C3, 0,
      N.Bb2, 0, N.Bb3, 0, N.F3, 0, N.Bb3, 0, N.Bb2, 0, N.F3, 0, N.Bb3, 0, N.F3, 0,
      N.G2, 0, N.G3, 0, N.D3, 0, N.G3, 0, N.G2, 0, N.D3, 0, N.G3, 0, N.D3, 0,
      N.C3, 0, N.C4, 0, N.G3, 0, N.Bb3, 0, N.C3, 0, N.G3, 0, N.C4, 0, N.G3, 0,
    ],
    arps: [
      [N.F4, N.A4, N.C5, N.F5],
      [N.Bb4, N.D5, N.F5, N.Bb5],
      [N.G4, N.Bb4, N.D5, N.F5],
      [N.E4, N.G4, N.Bb4, N.C5],
    ],
  },
};

class SoundSystem {
  private ctx: AudioContext | null = null;
  private sfxMasterGain: GainNode | null = null;
  private bgmMasterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private isMuted: boolean = false;
  private sfxVolume: number = 0.85;
  private bgmVolume: number = 0.45;
  private bgmEnabled: boolean = true;
  private bgmStyle: BgmStyle = 'CERIA';
  private bgmScene: BgmScene = 'TITLE';
  private bgmTimer: ReturnType<typeof setInterval> | null = null;
  private bgmStep: number = 0;
  private bgmNextNoteTime: number = 0;

  constructor() {
    try {
      const saved = localStorage.getItem('kodibot_muted');
      if (saved !== null) {
        this.isMuted = saved === 'true';
      }
      const settings = loadAppSettings();
      this.sfxVolume = settings.sfxVolume;
      this.bgmVolume = settings.bgmVolume;
      this.bgmEnabled = settings.bgmEnabled;
      this.bgmStyle = settings.bgmStyle || 'CERIA';
    } catch {
      this.isMuted = false;
    }

    if (typeof window !== 'undefined') {
      const unlock = () => {
        if (!this.isMuted) {
          this.initCtx();
          this.ensureBgmRunning();
        }
      };
      window.addEventListener('pointerdown', unlock, { once: true, passive: true });
      window.addEventListener('keydown', unlock, { once: true, passive: true });
    }
  }

  private initCtx() {
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
          this.sfxMasterGain = this.ctx.createGain();
          this.sfxMasterGain.gain.value = this.isMuted ? 0 : this.sfxVolume;
          this.sfxMasterGain.connect(this.ctx.destination);

          this.bgmMasterGain = this.ctx.createGain();
          this.bgmMasterGain.gain.value =
            this.isMuted || !this.bgmEnabled ? 0 : this.bgmVolume * 0.36;
          this.bgmMasterGain.connect(this.ctx.destination);

          // Pre-build short white-noise buffer once for crisp light percussion
          const bufLen = Math.floor(this.ctx.sampleRate * 0.1);
          const buf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
          const data = buf.getChannelData(0);
          for (let i = 0; i < bufLen; i++) {
            data[i] = Math.random() * 2 - 1;
          }
          this.noiseBuffer = buf;
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    } catch {
      this.ctx = null;
    }
  }

  private getSfxOut(ctx: AudioContext): AudioNode {
    if (!this.sfxMasterGain) {
      this.sfxMasterGain = ctx.createGain();
      this.sfxMasterGain.gain.value = this.isMuted ? 0 : this.sfxVolume;
      this.sfxMasterGain.connect(ctx.destination);
    }
    return this.sfxMasterGain;
  }

  private withCtx(fn: (ctx: AudioContext) => void) {
    if (this.isMuted || this.sfxVolume <= 0.01) return;
    if (this.ctx && this.ctx.state === 'running') {
      fn(this.ctx);
      return;
    }
    setTimeout(() => {
      if (this.isMuted || this.sfxVolume <= 0.01) return;
      this.initCtx();
      if (this.ctx) {
        fn(this.ctx);
      }
    }, 0);
  }

  public getMuted(): boolean {
    return this.isMuted;
  }

  public toggleMute(): boolean {
    this.isMuted = !this.isMuted;
    try {
      localStorage.setItem('kodibot_muted', String(this.isMuted));
    } catch {}

    this.syncGains();
    if (this.isMuted) {
      this.stopBgmTimer();
    } else {
      this.initCtx();
      this.ensureBgmRunning();
    }
    return this.isMuted;
  }

  public setSfxVolume(vol: number) {
    this.sfxVolume = Math.max(0, Math.min(1, vol));
    this.syncGains();
  }

  public setBgmVolume(vol: number) {
    this.bgmVolume = Math.max(0, Math.min(1, vol));
    this.syncGains();
    if (this.bgmVolume > 0.01 && this.bgmEnabled && !this.isMuted) {
      this.initCtx();
      this.ensureBgmRunning();
    }
  }

  public setBgmEnabled(enabled: boolean) {
    this.bgmEnabled = enabled;
    this.syncGains();
    if (enabled && !this.isMuted) {
      this.initCtx();
      this.ensureBgmRunning();
    } else {
      this.stopBgmTimer();
    }
  }

  public setBgmStyle(style: BgmStyle) {
    if (this.bgmStyle === style) return;
    this.bgmStyle = style;
    this.bgmStep = 0;
    if (this.ctx) {
      this.bgmNextNoteTime = this.ctx.currentTime + 0.02;
    }
  }

  public setBgmScene(scene: BgmScene) {
    if (this.bgmScene === scene) return;
    this.bgmScene = scene;
    this.bgmStep = 0;
    if (this.ctx) {
      this.bgmNextNoteTime = this.ctx.currentTime + 0.02;
    }
  }

  private syncGains() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.sfxMasterGain) {
      this.sfxMasterGain.gain.setTargetAtTime(
        this.isMuted ? 0 : this.sfxVolume,
        now,
        0.04
      );
    }
    if (this.bgmMasterGain) {
      this.bgmMasterGain.gain.setTargetAtTime(
        this.isMuted || !this.bgmEnabled ? 0 : this.bgmVolume * 0.36,
        now,
        0.06
      );
    }
  }

  private stopBgmTimer() {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  private ensureBgmRunning() {
    if (this.isMuted || !this.bgmEnabled || this.bgmVolume <= 0.01) return;
    if (this.bgmTimer) return;
    if (this.ctx) {
      this.bgmNextNoteTime = this.ctx.currentTime + 0.03;
    }

    // Tight 40ms lookahead scheduler for rock-solid Web Audio timing
    this.bgmTimer = setInterval(() => {
      if (this.isMuted || !this.bgmEnabled || this.bgmVolume <= 0.01) return;
      if (!this.ctx || this.ctx.state !== 'running' || !this.bgmMasterGain) return;
      if (typeof document !== 'undefined' && document.hidden) return;

      const lookaheadEnd = this.ctx.currentTime + 0.14;
      if (this.bgmNextNoteTime < this.ctx.currentTime - 0.2) {
        this.bgmNextNoteTime = this.ctx.currentTime + 0.02;
      }

      const track = SCENE_TRACKS[this.bgmScene];
      const tempoScale =
        this.bgmStyle === 'SANTAI' ? 1.18 : this.bgmStyle === 'ARCADE' ? 0.94 : 1.0;
      const stepDur = track.stepSec * tempoScale;

      let safety = 0;
      while (this.bgmNextNoteTime < lookaheadEnd && safety < 4) {
        this.scheduleBgmStep(this.bgmStep, this.bgmNextNoteTime, stepDur, track);
        this.bgmStep = (this.bgmStep + 1) % 64;
        this.bgmNextNoteTime += stepDur;
        safety++;
      }
    }, 40);
  }

  private scheduleBgmStep(
    step: number,
    time: number,
    stepDur: number,
    track: SceneTrack
  ) {
    const ctx = this.ctx;
    const out = this.bgmMasterGain;
    if (!ctx || !out) return;

    const style = this.bgmStyle;
    const barIdx = Math.floor(step / 16) % 4;
    const stepInBar = step % 16;

    try {
      // 1. Cheerful Lead Melody
      const melMidi = track.melody[step % track.melody.length];
      if (melMidi > 0) {
        const freq = midiToFreq(melMidi);
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();

        osc.type = style === 'ARCADE' ? 'square' : style === 'SANTAI' ? 'sine' : 'triangle';
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(
          style === 'ARCADE' ? 1950 : style === 'SANTAI' ? 1600 : 3200,
          time
        );

        const dur = stepDur * (style === 'SANTAI' ? 1.9 : 1.55);
        const peak = style === 'ARCADE' ? 0.16 : style === 'SANTAI' ? 0.22 : 0.24;

        osc.frequency.setValueAtTime(freq, time);
        gain.gain.setValueAtTime(0.001, time);
        gain.gain.linearRampToValueAtTime(peak, time + 0.014);
        gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(out);
        osc.start(time);
        osc.stop(time + dur + 0.02);

        // Bright octave bell shimmer on CERIA & ARCADE
        if (style !== 'SANTAI') {
          const chime = ctx.createOscillator();
          const chimeGain = ctx.createGain();
          chime.type = 'sine';
          chime.frequency.setValueAtTime(freq * 2, time);
          chimeGain.gain.setValueAtTime(0.001, time);
          chimeGain.gain.linearRampToValueAtTime(0.055, time + 0.01);
          chimeGain.gain.exponentialRampToValueAtTime(0.001, time + stepDur * 1.15);
          chime.connect(chimeGain);
          chimeGain.connect(out);
          chime.start(time);
          chime.stop(time + stepDur * 1.2);
        }
      }

      // 2. Sparkling Broken-Chord Arpeggio
      const shouldArp = style === 'SANTAI' ? stepInBar % 4 === 0 : stepInBar % 2 === 0;
      if (shouldArp) {
        const chord = track.arps[barIdx];
        const arpMidi = chord[Math.floor(stepInBar / 2) % chord.length];
        const arpOsc = ctx.createOscillator();
        const arpGain = ctx.createGain();

        arpOsc.type = style === 'ARCADE' ? 'triangle' : 'sine';
        arpOsc.frequency.setValueAtTime(midiToFreq(arpMidi), time);
        const arpDur = stepDur * (style === 'SANTAI' ? 2.4 : 1.25);
        const arpPeak = style === 'SANTAI' ? 0.08 : 0.095;

        arpGain.gain.setValueAtTime(0.001, time);
        arpGain.gain.linearRampToValueAtTime(arpPeak, time + 0.01);
        arpGain.gain.exponentialRampToValueAtTime(0.001, time + arpDur);

        arpOsc.connect(arpGain);
        arpGain.connect(out);
        arpOsc.start(time);
        arpOsc.stop(time + arpDur + 0.02);
      }

      // 3. Bouncy Octave Bassline
      const bassMidi = track.bass[step % track.bass.length];
      if (bassMidi > 0) {
        const bassOsc = ctx.createOscillator();
        const bassFilter = ctx.createBiquadFilter();
        const bassGain = ctx.createGain();

        bassOsc.type = style === 'SANTAI' ? 'sine' : 'triangle';
        bassOsc.frequency.setValueAtTime(midiToFreq(bassMidi), time);

        bassFilter.type = 'lowpass';
        bassFilter.frequency.setValueAtTime(520, time);

        const bassDur = stepDur * 1.45;
        bassGain.gain.setValueAtTime(0.001, time);
        bassGain.gain.linearRampToValueAtTime(0.26, time + 0.012);
        bassGain.gain.exponentialRampToValueAtTime(0.001, time + bassDur);

        bassOsc.connect(bassFilter);
        bassFilter.connect(bassGain);
        bassGain.connect(out);
        bassOsc.start(time);
        bassOsc.stop(time + bassDur + 0.02);
      }

      // 4. Light Crisp Adventure Percussion
      if (style !== 'SANTAI' || stepInBar % 4 === 0) {
        // Warm punchy kick on beats 1 & 3 (and syncopated bounce on 10)
        if (stepInBar === 0 || stepInBar === 8 || (style === 'CERIA' && stepInBar === 10)) {
          const kickOsc = ctx.createOscillator();
          const kickGain = ctx.createGain();
          kickOsc.type = 'sine';
          kickOsc.frequency.setValueAtTime(125, time);
          kickOsc.frequency.exponentialRampToValueAtTime(46, time + 0.085);
          kickGain.gain.setValueAtTime(0.24, time);
          kickGain.gain.exponentialRampToValueAtTime(0.001, time + 0.095);
          kickOsc.connect(kickGain);
          kickGain.connect(out);
          kickOsc.start(time);
          kickOsc.stop(time + 0.1);
        }

        // Crisp clap/snare brush on beats 2 & 4
        if ((stepInBar === 4 || stepInBar === 12) && this.noiseBuffer && style !== 'SANTAI') {
          const snare = ctx.createBufferSource();
          const hp = ctx.createBiquadFilter();
          const snareGain = ctx.createGain();
          snare.buffer = this.noiseBuffer;
          hp.type = 'bandpass';
          hp.frequency.setValueAtTime(2100, time);
          hp.Q.setValueAtTime(1.1, time);
          snareGain.gain.setValueAtTime(0.09, time);
          snareGain.gain.exponentialRampToValueAtTime(0.001, time + 0.07);
          snare.connect(hp);
          hp.connect(snareGain);
          snareGain.connect(out);
          snare.start(time);
          snare.stop(time + 0.075);
        }

        // Light off-beat hi-hat shaker
        if (stepInBar % 2 === 1 && this.noiseBuffer && style !== 'SANTAI') {
          const hat = ctx.createBufferSource();
          const hp = ctx.createBiquadFilter();
          const hatGain = ctx.createGain();
          hat.buffer = this.noiseBuffer;
          hp.type = 'highpass';
          hp.frequency.setValueAtTime(6200, time);
          const isAccentHat = stepInBar % 4 === 2;
          hatGain.gain.setValueAtTime(isAccentHat ? 0.045 : 0.025, time);
          hatGain.gain.exponentialRampToValueAtTime(0.001, time + 0.032);
          hat.connect(hp);
          hp.connect(hatGain);
          hatGain.connect(out);
          hat.start(time);
          hat.stop(time + 0.035);
        }
      }
    } catch {
      // Ignore silent audio errors
    }
  }

  private lastRobotVoiceAt: number = 0;
  private lastHoverAt: number = 0;
  private lastClickAt: number = 0;
  private clickSuppressedUntil: number = 0;

  private synthesizeRobotSyllable(
    ctx: AudioContext,
    startTime: number,
    freqStart: number,
    freqEnd: number,
    duration: number,
    f1Freq: number,
    f2Freq: number,
    volume: number = 0.14,
    waveType: OscillatorType = 'sawtooth'
  ) {
    const carrier = ctx.createOscillator();
    const fmMod = ctx.createOscillator();
    const fmGain = ctx.createGain();
    const formant1 = ctx.createBiquadFilter();
    const formant2 = ctx.createBiquadFilter();
    const masterGain = ctx.createGain();

    carrier.type = waveType;
    carrier.frequency.setValueAtTime(freqStart, startTime);
    carrier.frequency.exponentialRampToValueAtTime(Math.max(60, freqEnd), startTime + duration);

    fmMod.type = 'sine';
    fmMod.frequency.setValueAtTime(38, startTime);
    fmGain.gain.setValueAtTime(16, startTime);
    fmMod.connect(fmGain);
    fmGain.connect(carrier.frequency);

    formant1.type = 'bandpass';
    formant1.frequency.setValueAtTime(f1Freq, startTime);
    formant1.Q.setValueAtTime(3.2, startTime);

    formant2.type = 'bandpass';
    formant2.frequency.setValueAtTime(f2Freq, startTime);
    formant2.Q.setValueAtTime(4.0, startTime);

    masterGain.gain.setValueAtTime(0.001, startTime);
    masterGain.gain.linearRampToValueAtTime(volume, startTime + Math.min(0.018, duration * 0.22));
    masterGain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    carrier.connect(formant1);
    carrier.connect(formant2);
    formant1.connect(masterGain);
    formant2.connect(masterGain);
    masterGain.connect(this.getSfxOut(ctx));

    carrier.start(startTime);
    fmMod.start(startTime);
    carrier.stop(startTime + duration + 0.02);
    fmMod.stop(startTime + duration + 0.02);
  }

  public playRobotGreet() {
    this.clickSuppressedUntil = performance.now() + 80;
    this.withCtx((ctx) => {
      const nowMs = performance.now();
      if (nowMs - this.lastRobotVoiceAt < 260) return;
      this.lastRobotVoiceAt = nowMs;

      const now = ctx.currentTime;
      this.synthesizeRobotSyllable(ctx, now, 340, 460, 0.075, 580, 1750, 0.16, 'sawtooth');
      this.synthesizeRobotSyllable(ctx, now + 0.085, 290, 360, 0.07, 440, 1180, 0.14, 'sawtooth');
      this.synthesizeRobotSyllable(ctx, now + 0.165, 440, 680, 0.13, 660, 2150, 0.17, 'sawtooth');
    });
  }

  public playRobotProcess(kind: 'logic' | 'var' | 'func' = 'logic') {
    this.withCtx((ctx) => {
      const nowMs = performance.now();
      if (nowMs - this.lastRobotVoiceAt < 170) return;
      this.lastRobotVoiceAt = nowMs;

      const now = ctx.currentTime;
      if (kind === 'func') {
        this.synthesizeRobotSyllable(ctx, now, 420, 600, 0.055, 620, 1980, 0.11, 'square');
        this.synthesizeRobotSyllable(ctx, now + 0.06, 520, 680, 0.065, 720, 2200, 0.11, 'sawtooth');
      } else if (kind === 'var') {
        this.synthesizeRobotSyllable(ctx, now, 360, 480, 0.05, 520, 1600, 0.1, 'triangle');
        this.synthesizeRobotSyllable(ctx, now + 0.055, 480, 420, 0.055, 680, 1900, 0.1, 'sawtooth');
      } else {
        this.synthesizeRobotSyllable(ctx, now, 380, 520, 0.05, 560, 1850, 0.1, 'sawtooth');
        this.synthesizeRobotSyllable(ctx, now + 0.055, 500, 640, 0.06, 700, 2100, 0.1, 'sawtooth');
      }
    });
  }

  public playRobotCheer() {
    this.clickSuppressedUntil = performance.now() + 80;
    this.withCtx((ctx) => {
      this.lastRobotVoiceAt = performance.now();
      const now = ctx.currentTime;
      this.synthesizeRobotSyllable(ctx, now, 380, 540, 0.07, 560, 1750, 0.16, 'sawtooth');
      this.synthesizeRobotSyllable(ctx, now + 0.08, 480, 720, 0.09, 720, 2150, 0.17, 'sawtooth');
      this.synthesizeRobotSyllable(ctx, now + 0.18, 560, 780, 0.08, 660, 2000, 0.16, 'sawtooth');
      this.synthesizeRobotSyllable(ctx, now + 0.27, 640, 920, 0.15, 780, 2350, 0.18, 'sawtooth');
    });
  }

  public playRobotOops() {
    this.withCtx((ctx) => {
      const nowMs = performance.now();
      if (nowMs - this.lastRobotVoiceAt < 220) return;
      this.lastRobotVoiceAt = nowMs;

      const now = ctx.currentTime;
      this.synthesizeRobotSyllable(ctx, now, 340, 180, 0.14, 480, 1150, 0.16, 'sawtooth');
      this.synthesizeRobotSyllable(ctx, now + 0.15, 210, 130, 0.16, 400, 920, 0.15, 'sawtooth');
    });
  }

  public playHover() {
    if (this.isMuted || this.sfxVolume <= 0.01 || !this.ctx || this.ctx.state !== 'running') return;
    const nowMs = performance.now();
    if (nowMs - this.lastHoverAt < 55) return;
    this.lastHoverAt = nowMs;

    try {
      const ctx = this.ctx;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const now = ctx.currentTime;

      osc.type = 'sine';
      osc.frequency.setValueAtTime(640, now);
      osc.frequency.exponentialRampToValueAtTime(860, now + 0.022);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.036, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.026);

      osc.connect(gain);
      gain.connect(this.getSfxOut(ctx));

      osc.start(now);
      osc.stop(now + 0.03);
    } catch {
      // Ignore silent WebAudio errors
    }
  }

  public playClick() {
    const nowMs = performance.now();
    if (nowMs < this.clickSuppressedUntil || nowMs - this.lastClickAt < 45) return;
    this.lastClickAt = nowMs;

    this.withCtx((ctx) => {
      this.ensureBgmRunning();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const now = ctx.currentTime;

      osc.type = 'sine';
      osc.frequency.setValueAtTime(760, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.038);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.095, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.042);

      osc.connect(gain);
      gain.connect(this.getSfxOut(ctx));

      osc.start(now);
      osc.stop(now + 0.048);
    });
  }

  public playStep() {
    this.withCtx((ctx) => {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(260, now);
      osc.frequency.exponentialRampToValueAtTime(145, now + 0.075);

      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

      osc.connect(gain);
      gain.connect(this.getSfxOut(ctx));
      osc.start(now);
      osc.stop(now + 0.085);

      this.synthesizeRobotSyllable(ctx, now + 0.01, 310, 390, 0.045, 550, 1650, 0.055, 'sawtooth');
    });
  }

  public playTurn() {
    this.withCtx((ctx) => {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(540, now + 0.08);

      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

      osc.connect(gain);
      gain.connect(this.getSfxOut(ctx));
      osc.start(now);
      osc.stop(now + 0.09);

      this.synthesizeRobotSyllable(ctx, now + 0.01, 410, 520, 0.05, 620, 1900, 0.06, 'triangle');
    });
  }

  public playThink() {
    this.playRobotProcess('logic');
  }

  public playJump() {
    this.withCtx((ctx) => {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(260, now);
      osc.frequency.exponentialRampToValueAtTime(660, now + 0.14);

      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

      osc.connect(gain);
      gain.connect(this.getSfxOut(ctx));
      osc.start(now);
      osc.stop(now + 0.16);

      this.synthesizeRobotSyllable(ctx, now + 0.015, 360, 680, 0.11, 640, 2100, 0.11, 'sawtooth');
    });
  }

  public playCollect() {
    this.withCtx((ctx) => {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      const now = ctx.currentTime;

      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const startTime = now + idx * 0.06;

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, startTime);

        gain.gain.setValueAtTime(0.18, startTime);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.22);

        osc.connect(gain);
        gain.connect(this.getSfxOut(ctx));

        osc.start(startTime);
        osc.stop(startTime + 0.23);
      });

      this.synthesizeRobotSyllable(ctx, now + 0.02, 520, 780, 0.09, 720, 2250, 0.11, 'sawtooth');
    });
  }

  public playSwitch() {
    this.withCtx((ctx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const now = ctx.currentTime;

      osc.type = 'square';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.setValueAtTime(480, now + 0.08);

      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

      osc.connect(gain);
      gain.connect(this.getSfxOut(ctx));

      osc.start(now);
      osc.stop(now + 0.2);

      this.synthesizeRobotSyllable(ctx, now + 0.02, 400, 560, 0.08, 600, 1850, 0.09, 'sawtooth');
    });
  }

  public playSurprise() {
    this.withCtx((ctx) => {
      const notes = [523.25, 659.25, 783.99, 987.77, 1318.51];
      const now = ctx.currentTime;

      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const start = now + idx * 0.055;

        osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, start);

        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(0.18, start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);

        osc.connect(gain);
        gain.connect(this.getSfxOut(ctx));

        osc.start(start);
        osc.stop(start + 0.3);
      });

      this.synthesizeRobotSyllable(ctx, now + 0.04, 520, 880, 0.14, 720, 2300, 0.13, 'sawtooth');
    });
  }

  public playBump() {
    this.withCtx((ctx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const now = ctx.currentTime;

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(150, now);
      osc.frequency.exponentialRampToValueAtTime(70, now + 0.12);

      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

      osc.connect(gain);
      gain.connect(this.getSfxOut(ctx));

      osc.start(now);
      osc.stop(now + 0.13);
    });
    this.playRobotOops();
  }

  public playVictory() {
    this.withCtx((ctx) => {
      const melody = [
        { f: 523.25, d: 0.12 },
        { f: 523.25, d: 0.12 },
        { f: 523.25, d: 0.12 },
        { f: 659.25, d: 0.35 },
        { f: 587.33, d: 0.18 },
        { f: 659.25, d: 0.18 },
        { f: 783.99, d: 0.6 },
      ];

      let t = ctx.currentTime;
      melody.forEach((note) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(note.f, t);

        gain.gain.setValueAtTime(0.22, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + note.d);

        osc.connect(gain);
        gain.connect(this.getSfxOut(ctx));

        osc.start(t);
        osc.stop(t + note.d);

        t += note.d + 0.03;
      });
    });
  }

  public playLevelClear() {
    this.withCtx((ctx) => {
      const notes = [
        { f: 523.25, t: 0, d: 0.14, v: 0.18 },
        { f: 659.25, t: 0.09, d: 0.14, v: 0.18 },
        { f: 783.99, t: 0.18, d: 0.16, v: 0.2 },
        { f: 1046.5, t: 0.27, d: 0.38, v: 0.22 },
      ];
      const now = ctx.currentTime;

      notes.forEach((n) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const start = now + n.t;

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(n.f, start);

        gain.gain.setValueAtTime(n.v, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + n.d);

        osc.connect(gain);
        gain.connect(this.getSfxOut(ctx));

        osc.start(start);
        osc.stop(start + n.d + 0.02);
      });
    });
    this.playRobotCheer();
  }

  public playStarEarned(starIndex: 1 | 2 | 3) {
    this.withCtx((ctx) => {
      const now = ctx.currentTime;
      const baseFreqs: Record<1 | 2 | 3, [number, number]> = {
        1: [659.25, 987.77],
        2: [783.99, 1174.66],
        3: [1046.5, 1567.98],
      };
      const [mainFreq, overtoneFreq] = baseFreqs[starIndex];

      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(mainFreq, now);
      osc1.frequency.exponentialRampToValueAtTime(mainFreq * 1.015, now + 0.08);
      gain1.gain.setValueAtTime(0.24, now);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + (starIndex === 3 ? 0.45 : 0.32));
      osc1.connect(gain1);
      gain1.connect(this.getSfxOut(ctx));
      osc1.start(now);
      osc1.stop(now + 0.48);

      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(overtoneFreq, now + 0.035);
      gain2.gain.setValueAtTime(0.13, now + 0.035);
      gain2.gain.exponentialRampToValueAtTime(0.001, now + (starIndex === 3 ? 0.5 : 0.34));
      osc2.connect(gain2);
      gain2.connect(this.getSfxOut(ctx));
      osc2.start(now + 0.035);
      osc2.stop(now + 0.52);
    });
  }

  public playAllStarsComplete() {
    this.withCtx((ctx) => {
      const now = ctx.currentTime;
      const chord = [1046.5, 1318.51, 1567.98, 2093.0];
      chord.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const start = now + idx * 0.045;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.11, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.55);
        osc.connect(gain);
        gain.connect(this.getSfxOut(ctx));
        osc.start(start);
        osc.stop(start + 0.58);
      });
    });
  }

  public playCountdownBeep(urgent: boolean = false) {
    this.withCtx((ctx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const now = ctx.currentTime;

      osc.type = urgent ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(urgent ? 980 : 680, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(urgent ? 0.14 : 0.08, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

      osc.connect(gain);
      gain.connect(this.getSfxOut(ctx));

      osc.start(now);
      osc.stop(now + 0.1);
    });
  }

  public playError() {
    this.withCtx((ctx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const now = ctx.currentTime;

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.setValueAtTime(140, now + 0.1);

      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

      osc.connect(gain);
      gain.connect(this.getSfxOut(ctx));

      osc.start(now);
      osc.stop(now + 0.26);
    });
    this.playRobotOops();
  }
}

export const sounds = new SoundSystem();
