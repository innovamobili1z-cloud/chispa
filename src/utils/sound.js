class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = typeof window !== 'undefined' && localStorage.getItem('chispa_muted') === '1';
    this.haptics = typeof window === 'undefined' || localStorage.getItem('chispa_haptics') !== '0';
  }

  setMuted(next) {
    this.muted = Boolean(next);
    if (typeof window !== 'undefined') {
      localStorage.setItem('chispa_muted', this.muted ? '1' : '0');
    }
  }

  setHaptics(next) {
    this.haptics = Boolean(next);
    if (typeof window !== 'undefined') {
      localStorage.setItem('chispa_haptics', this.haptics ? '1' : '0');
    }
  }

  _ensureCtx() {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  vibrate(pattern = 20) {
    if (!this.muted && this.haptics && typeof navigator !== 'undefined' && navigator.vibrate) {
      try {
        navigator.vibrate(pattern);
      } catch {
        // ignore unsupported vibration environments
      }
    }
  }

  playTone(freq, duration = 0.12, type = 'sine', volume = 0.14, delay = 0) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  pop() {
    this.playTone(540, 0.08, 'triangle', 0.15);
    this.vibrate(15);
  }

  tick() {
    this.playTone(680, 0.04, 'sine', 0.08);
    this.vibrate(10);
  }

  flip() {
    this.playTone(320, 0.08, 'sine', 0.12, 0);
    this.playTone(520, 0.1, 'sine', 0.12, 0.05);
    this.vibrate(25);
  }

  join() {
    this.playTone(440, 0.1, 'triangle', 0.14, 0);
    this.playTone(660, 0.14, 'triangle', 0.14, 0.08);
  }

  reveal() {
    this.playTone(330, 0.12, 'sawtooth', 0.08, 0);
    this.playTone(440, 0.14, 'sawtooth', 0.09, 0.1);
    this.playTone(660, 0.25, 'triangle', 0.16, 0.2);
    this.vibrate([30, 40, 60]);
  }

  win() {
    this.playTone(523.25, 0.12, 'triangle', 0.16, 0);
    this.playTone(659.25, 0.12, 'triangle', 0.16, 0.1);
    this.playTone(783.99, 0.12, 'triangle', 0.16, 0.2);
    this.playTone(1046.5, 0.28, 'triangle', 0.18, 0.3);
    this.vibrate([40, 30, 80]);
  }

  alert() {
    this.playTone(220, 0.16, 'square', 0.08, 0);
    this.playTone(180, 0.22, 'square', 0.08, 0.14);
    this.vibrate([60, 40, 60]);
  }
}

export const sound = new SoundEngine();
