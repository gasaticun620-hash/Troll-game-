class SoundEngine {
  private ctx: AudioContext | null = null;
  private soundEnabled = true;
  private musicEnabled = true;
  private musicTimer: number | null = null;
  private stepIndex = 0;
  private isPlayingMusic = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock() {
    this.ensureContext();
  }

  public setSoundEnabled(enabled: boolean) {
    this.soundEnabled = enabled;
  }

  public setMusicEnabled(enabled: boolean) {
    this.musicEnabled = enabled;
    if (!enabled) {
      this.stopMusic();
    } else if (this.isPlayingMusic) {
      this.startMusicLoop();
    }
  }

  private playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0
  ) {
    if (!this.soundEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, endFreq),
        now + duration
      );
    }

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playJump() {
    this.playTone(220, 560, 0.11, 'square', 0.09);
  }

  public playSpring() {
    this.playTone(260, 880, 0.18, 'triangle', 0.13);
  }

  public playDeath() {
    this.playTone(300, 65, 0.24, 'sawtooth', 0.14);
    this.playTone(180, 48, 0.28, 'square', 0.1, 0.04);
  }

  public playTrap() {
    this.playTone(540, 210, 0.09, 'sawtooth', 0.1);
  }

  public playCrumble() {
    this.playTone(150, 70, 0.12, 'triangle', 0.1);
  }

  public playGravityFlip() {
    this.playTone(240, 640, 0.14, 'sine', 0.12);
    this.playTone(480, 320, 0.12, 'square', 0.06, 0.05);
  }

  public playCheckpoint() {
    this.playTone(523.25, 523.25, 0.08, 'square', 0.09, 0);
    this.playTone(659.25, 659.25, 0.08, 'square', 0.09, 0.07);
    this.playTone(783.99, 783.99, 0.14, 'square', 0.1, 0.14);
  }

  public playKey() {
    this.playTone(880, 880, 0.07, 'square', 0.09, 0);
    this.playTone(1174.66, 1174.66, 0.15, 'square', 0.1, 0.07);
  }

  public playFakeDoor() {
    this.playTone(220, 140, 0.14, 'sawtooth', 0.12, 0);
    this.playTone(165, 95, 0.2, 'sawtooth', 0.12, 0.11);
  }

  public playWin() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, n, 0.14, 'square', 0.1, idx * 0.09);
    });
  }

  public playClick() {
    this.playTone(620, 740, 0.045, 'square', 0.06);
  }

  public startMusic() {
    this.isPlayingMusic = true;
    if (!this.musicEnabled) return;
    this.startMusicLoop();
  }

  public stopMusic() {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  public pauseMusic() {
    this.isPlayingMusic = false;
    this.stopMusic();
  }

  private startMusicLoop() {
    if (this.musicTimer !== null) return;
    // Quirky mischievous minor-key 8-bit chiptune loop (16-step)
    const melody = [
      329.63, 0, 392.0, 440.0, 493.88, 0, 440.0, 392.0,
      349.23, 0, 440.0, 392.0, 329.63, 293.66, 261.63, 293.66,
      329.63, 0, 392.0, 523.25, 493.88, 0, 440.0, 392.0,
      349.23, 329.63, 293.66, 261.63, 246.94, 0, 293.66, 0,
    ];
    const bass = [
      164.81, 164.81, 0, 164.81, 196.0, 196.0, 0, 196.0,
      174.61, 174.61, 0, 174.61, 146.83, 146.83, 130.81, 146.83,
      164.81, 164.81, 0, 164.81, 220.0, 220.0, 0, 196.0,
      174.61, 174.61, 146.83, 146.83, 123.47, 0, 146.83, 164.81,
    ];

    this.musicTimer = window.setInterval(() => {
      if (!this.musicEnabled || !this.isPlayingMusic) return;
      const ctx = this.ensureContext();
      if (!ctx || ctx.state !== 'running') return;

      const idx = this.stepIndex % melody.length;
      this.stepIndex++;

      const mFreq = melody[idx];
      const bFreq = bass[idx];

      if (mFreq > 0) {
        this.playMusicNote(mFreq, 0.13, 'square', 0.022);
      }
      if (bFreq > 0) {
        this.playMusicNote(bFreq, 0.15, 'triangle', 0.032);
      }
    }, 175);
  }

  private playMusicNote(
    freq: number,
    duration: number,
    type: OscillatorType,
    volume: number
  ) {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }
}

export const soundEngine = new SoundEngine();
