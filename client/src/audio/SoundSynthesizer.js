/**
 * SoundSynthesizer - Procedural Web Audio API sound generator for Agrou Werewolf
 * Generates all atmospheric sound effects and cues without external audio files.
 */
export class SoundSynthesizer {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.ambientGain = null;
    this.sfxGain = null;
    this.isMuted = false;
    this.isCampfireActive = false;
    this.campfireNodes = null;
    this.volume = 0.7;
    this.initialized = false;
  }

  /**
   * Initializes AudioContext upon first user interaction
   */
  init() {
    if (this.initialized && this.ctx && this.ctx.state !== 'suspended') {
      return;
    }

    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) {
        console.warn('Web Audio API not supported in this browser.');
        return;
      }

      if (!this.ctx) {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.volume;

        this.ambientGain = this.ctx.createGain();
        this.ambientGain.gain.value = 0.5;

        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.value = 0.8;

        this.ambientGain.connect(this.masterGain);
        this.sfxGain.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);
      }

      if (this.ctx.state === 'suspended') {
        this.ctx.resume();
      }

      this.initialized = true;
    } catch (err) {
      console.error('Error initializing AudioContext:', err);
    }
  }

  setMasterVolume(val) {
    this.volume = Math.max(0, Math.min(1, val));
    if (this.masterGain && !this.isMuted) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.05);
    }
  }

  toggleMute() {
    this.isMuted = !this.isMuted;
    if (this.masterGain) {
      const targetGain = this.isMuted ? 0 : this.volume;
      this.masterGain.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.05);
    }
    return this.isMuted;
  }

  // --- PROCEDURAL SOUND GENERATORS ---

  /**
   * 1. Wolf Howl - Eerie nocturnal wolf howling with slow frequency modulation & echo
   */
  wolfHowl() {
    this.init();
    if (!this.ctx || this.isMuted) return;

    const t = this.ctx.currentTime;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    const delay = this.ctx.createDelay();
    const delayFeedback = this.ctx.createGain();

    osc1.type = 'sawtooth';
    osc2.type = 'triangle';

    // Pitch envelope: low growl -> dramatic upward sweep -> haunting mournful hold -> slow taper
    osc1.frequency.setValueAtTime(160, t);
    osc1.frequency.exponentialRampToValueAtTime(380, t + 1.2);
    osc1.frequency.linearRampToValueAtTime(420, t + 2.0);
    osc1.frequency.exponentialRampToValueAtTime(190, t + 4.2);

    osc2.frequency.setValueAtTime(163, t);
    osc2.frequency.exponentialRampToValueAtTime(384, t + 1.2);
    osc2.frequency.linearRampToValueAtTime(423, t + 2.0);
    osc2.frequency.exponentialRampToValueAtTime(192, t + 4.2);

    // Formant filter (vowel throat simulation)
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(500, t);
    filter.frequency.linearRampToValueAtTime(950, t + 1.2);
    filter.frequency.linearRampToValueAtTime(450, t + 3.8);
    filter.Q.value = 4.0;

    // Amplitude envelope
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.exponentialRampToValueAtTime(0.7, t + 0.8);
    gain.gain.linearRampToValueAtTime(0.6, t + 2.2);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 4.5);

    // Eerie cave delay
    delay.delayTime.value = 0.35;
    delayFeedback.gain.value = 0.45;

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);

    gain.connect(this.sfxGain);
    gain.connect(delay);
    delay.connect(delayFeedback);
    delayFeedback.connect(delay);
    delay.connect(this.sfxGain);

    osc1.start(t);
    osc2.start(t);
    osc1.stop(t + 4.6);
    osc2.stop(t + 4.6);
  }

  /**
   * 2. Campfire Crackling - Continuous ambient fire with randomized pops and crackles
   */
  campfireCrackling(enable = true) {
    this.init();
    if (!this.ctx) return;

    if (!enable) {
      if (this.campfireNodes) {
        const { gain, intervalId, noiseSource } = this.campfireNodes;
        const t = this.ctx.currentTime;
        gain.gain.setTargetAtTime(0.001, t, 0.5);
        clearInterval(intervalId);
        setTimeout(() => {
          try {
            noiseSource.stop();
            noiseSource.disconnect();
          } catch (_) {}
        }, 1000);
        this.campfireNodes = null;
      }
      this.isCampfireActive = false;
      return;
    }

    if (this.isCampfireActive && this.campfireNodes) return;
    this.isCampfireActive = true;

    const t = this.ctx.currentTime;
    const bufferSize = this.ctx.sampleRate * 2;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);

    // Generate pink noise for soft wind/rumble of fire
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.04;
      b6 = white * 0.115926;
    }

    const noiseSource = this.ctx.createBufferSource();
    noiseSource.buffer = noiseBuffer;
    noiseSource.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 650;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.exponentialRampToValueAtTime(0.35, t + 1.0);

    noiseSource.connect(filter);
    filter.connect(gain);
    gain.connect(this.ambientGain);
    noiseSource.start(t);

    // Periodic random wood pop & ember snaps
    const intervalId = setInterval(() => {
      if (!this.ctx || this.isMuted || !this.isCampfireActive) return;
      if (Math.random() > 0.4) {
        this._playFirePop();
      }
    }, 160);

    this.campfireNodes = { noiseSource, gain, intervalId };
  }

  _playFirePop() {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const popGain = this.ctx.createGain();

    osc.type = Math.random() > 0.5 ? 'sawtooth' : 'square';
    osc.frequency.setValueAtTime(300 + Math.random() * 1200, now);
    osc.frequency.exponentialRampToValueAtTime(80, now + 0.04);

    filter.type = 'bandpass';
    filter.frequency.value = 1800 + Math.random() * 2000;
    filter.Q.value = 2.5;

    const amp = 0.05 + Math.random() * 0.15;
    popGain.gain.setValueAtTime(amp, now);
    popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);

    osc.connect(filter);
    filter.connect(popGain);
    popGain.connect(this.ambientGain);

    osc.start(now);
    osc.stop(now + 0.04);
  }

  /**
   * 3. Rooster Crow - Harmonic multi-oscillator dawn call
   */
  roosterCrow() {
    this.init();
    if (!this.ctx || this.isMuted) return;

    const notes = [
      { freq: 440, dur: 0.22, delay: 0.0, endFreq: 490 },
      { freq: 520, dur: 0.18, delay: 0.28, endFreq: 560 },
      { freq: 480, dur: 0.20, delay: 0.50, endFreq: 510 },
      { freq: 660, dur: 0.95, delay: 0.72, endFreq: 580 }
    ];

    const t = this.ctx.currentTime;
    notes.forEach(note => {
      const start = t + note.delay;
      const osc = this.ctx.createOscillator();
      const oscHarmonic = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();

      osc.type = 'sawtooth';
      oscHarmonic.type = 'square';

      osc.frequency.setValueAtTime(note.freq, start);
      osc.frequency.exponentialRampToValueAtTime(note.endFreq, start + note.dur * 0.7);

      oscHarmonic.frequency.setValueAtTime(note.freq * 2, start);
      oscHarmonic.frequency.exponentialRampToValueAtTime(note.endFreq * 2, start + note.dur * 0.7);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(note.freq * 1.5, start);
      filter.Q.value = 3.0;

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.45, start + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, start + note.dur);

      osc.connect(filter);
      oscHarmonic.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);

      osc.start(start);
      oscHarmonic.start(start);
      osc.stop(start + note.dur + 0.05);
      oscHarmonic.stop(start + note.dur + 0.05);
    });
  }

  /**
   * 4. Tense Clock Ticking - Dual mechanical woodblock / metal click
   */
  tenseClockTicking(isUrgent = false) {
    this.init();
    if (!this.ctx || this.isMuted) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = 'triangle';
    osc2.type = 'sine';

    const baseFreq = isUrgent ? 1400 : 900;
    osc.frequency.setValueAtTime(baseFreq, t);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.3, t + 0.035);

    osc2.frequency.setValueAtTime(baseFreq * 2.2, t);
    osc2.frequency.exponentialRampToValueAtTime(200, t + 0.025);

    filter.type = 'bandpass';
    filter.frequency.value = isUrgent ? 1800 : 1200;
    filter.Q.value = 5.0;

    const amp = isUrgent ? 0.6 : 0.35;
    gain.gain.setValueAtTime(amp, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.045);

    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(t);
    osc2.start(t);
    osc.stop(t + 0.05);
    osc2.stop(t + 0.05);

    // If urgent, play low heartbeat thud
    if (isUrgent) {
      const subOsc = this.ctx.createOscillator();
      const subGain = this.ctx.createGain();
      subOsc.type = 'sine';
      subOsc.frequency.setValueAtTime(90, t);
      subOsc.frequency.exponentialRampToValueAtTime(45, t + 0.12);
      subGain.gain.setValueAtTime(0.4, t);
      subGain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      subOsc.connect(subGain);
      subGain.connect(this.sfxGain);
      subOsc.start(t);
      subOsc.stop(t + 0.15);
    }
  }

  /**
   * 5. Voting Gong - Deep resonant bronze gong with shimmering harmonics
   */
  votingGong() {
    this.init();
    if (!this.ctx || this.isMuted) return;

    const t = this.ctx.currentTime;
    const partials = [
      { f: 110, g: 0.7, d: 4.5 },
      { f: 224, g: 0.5, d: 4.0 },
      { f: 337, g: 0.35, d: 3.2 },
      { f: 485, g: 0.25, d: 2.6 },
      { f: 672, g: 0.18, d: 2.0 },
      { f: 910, g: 0.12, d: 1.4 }
    ];

    partials.forEach(p => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(p.f, t);
      // Subtle pitch bend on strike
      osc.frequency.exponentialRampToValueAtTime(p.f * 0.98, t + 0.1);

      gain.gain.setValueAtTime(p.g * 0.6, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + p.d);

      osc.connect(gain);
      gain.connect(this.sfxGain);

      osc.start(t);
      osc.stop(t + p.d + 0.1);
    });

    // Metallic burst strike noise
    const burst = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.08, this.ctx.sampleRate);
    const data = burst.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * 0.02));
    }
    const noiseNode = this.ctx.createBufferSource();
    noiseNode.buffer = burst;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1200;
    const burstGain = this.ctx.createGain();
    burstGain.gain.setValueAtTime(0.3, t);
    noiseNode.connect(filter);
    filter.connect(burstGain);
    burstGain.connect(this.sfxGain);
    noiseNode.start(t);
  }

  /**
   * 6. Execution Bell - Somber medieval church death knell
   */
  executionBell() {
    this.init();
    if (!this.ctx || this.isMuted) return;

    const t = this.ctx.currentTime;
    // Classic bell harmonics (hum, strike note, minor third, fifth, octave)
    const bellPartials = [
      { f: 108, g: 0.6, decay: 6.0 },   // Hum tone
      { f: 216, g: 0.9, decay: 5.5 },   // Prime / strike
      { f: 256.8, g: 0.65, decay: 4.8 }, // Tierce (minor 3rd)
      { f: 324, g: 0.5, decay: 4.0 },   // Quint
      { f: 432, g: 0.4, decay: 3.2 },   // Nominal (octave)
      { f: 648, g: 0.25, decay: 2.2 }   // Superquint
    ];

    bellPartials.forEach(p => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(p.f, t);

      gain.gain.setValueAtTime(p.g * 0.5, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + p.decay);

      osc.connect(gain);
      gain.connect(this.sfxGain);

      osc.start(t);
      osc.stop(t + p.decay + 0.1);
    });
  }

  /**
   * 7. Seer Mystic Chime - Ethereal starry celestial reveal
   */
  seerMystic() {
    this.init();
    if (!this.ctx || this.isMuted) return;

    const t = this.ctx.currentTime;
    const arpeggio = [523.25, 659.25, 783.99, 1046.50, 1318.51, 1567.98, 2093.00];

    arpeggio.forEach((freq, idx) => {
      const start = t + idx * 0.08;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.28, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 1.2);

      osc.connect(gain);
      gain.connect(this.sfxGain);

      osc.start(start);
      osc.stop(start + 1.3);
    });
  }

  /**
   * 8. Witch Potion - Bubbling cauldron and magical elixir sparkle
   */
  witchPotion(isHeal = true) {
    this.init();
    if (!this.ctx || this.isMuted) return;

    const t = this.ctx.currentTime;
    // 3 quick bubble pops
    for (let i = 0; i < 4; i++) {
      const popTime = t + i * 0.09;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      const base = isHeal ? 440 : 280;
      osc.frequency.setValueAtTime(base + i * 90, popTime);
      osc.frequency.exponentialRampToValueAtTime(base + 500 + i * 150, popTime + 0.07);

      gain.gain.setValueAtTime(0.3, popTime);
      gain.gain.exponentialRampToValueAtTime(0.001, popTime + 0.07);

      osc.connect(gain);
      gain.connect(this.sfxGain);

      osc.start(popTime);
      osc.stop(popTime + 0.08);
    }

    // Sparkle shimmer
    const shimmerOsc = this.ctx.createOscillator();
    const shimmerGain = this.ctx.createGain();
    shimmerOsc.type = 'triangle';
    shimmerOsc.frequency.setValueAtTime(isHeal ? 880 : 350, t + 0.25);
    shimmerOsc.frequency.exponentialRampToValueAtTime(isHeal ? 1760 : 150, t + 0.9);
    shimmerGain.gain.setValueAtTime(0.25, t + 0.25);
    shimmerGain.gain.exponentialRampToValueAtTime(0.001, t + 1.0);

    shimmerOsc.connect(shimmerGain);
    shimmerGain.connect(this.sfxGain);
    shimmerOsc.start(t + 0.25);
    shimmerOsc.stop(t + 1.0);
  }

  /**
   * 9. Guard Shield - Metallic protective clanging forcefield
   */
  guardShield() {
    this.init();
    if (!this.ctx || this.isMuted) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc2.type = 'square';
    osc.frequency.setValueAtTime(820, t);
    osc.frequency.exponentialRampToValueAtTime(240, t + 0.4);
    osc2.frequency.setValueAtTime(1240, t);
    osc2.frequency.exponentialRampToValueAtTime(320, t + 0.35);

    filter.type = 'bandpass';
    filter.frequency.value = 1400;
    filter.Q.value = 8.0;

    gain.gain.setValueAtTime(0.5, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.8);

    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(t);
    osc2.start(t);
    osc.stop(t + 0.85);
    osc2.stop(t + 0.85);
  }

  /**
   * 10. Hunter Shot - Gunshot / arrow recoil thud
   */
  hunterShot() {
    this.init();
    if (!this.ctx || this.isMuted) return;

    const t = this.ctx.currentTime;
    // White noise explosion burst
    const dur = 0.25;
    const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * dur, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * 0.05));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(3000, t);
    filter.frequency.exponentialRampToValueAtTime(150, t + dur);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.7, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    noise.start(t);
  }

  /**
   * 11. UI Click & Hover
   */
  uiClick() {
    this.init();
    if (!this.ctx || this.isMuted) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(450, t);
    osc.frequency.exponentialRampToValueAtTime(120, t + 0.03);

    gain.gain.setValueAtTime(0.2, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.03);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(t);
    osc.stop(t + 0.035);
  }

  uiHover() {
    this.init();
    if (!this.ctx || this.isMuted) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(600, t);
    osc.frequency.exponentialRampToValueAtTime(750, t + 0.02);

    gain.gain.setValueAtTime(0.05, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.025);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(t);
    osc.stop(t + 0.03);
  }

  votePlink() {
    this.init();
    if (!this.ctx || this.isMuted) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(800, t);
    osc.frequency.exponentialRampToValueAtTime(1200, t + 0.08);

    gain.gain.setValueAtTime(0.25, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(t);
    osc.stop(t + 0.11);
  }
}
