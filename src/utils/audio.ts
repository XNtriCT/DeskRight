/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

class AudioSynthesizer {
  private ctx: AudioContext | null = null;
  private lastAlertTime = 0;
  private activeOscillators: { osc: OscillatorNode; gain: GainNode }[] = [];

  private initContext() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  playChime(type: 'amber' | 'firm' | 'red', volumePercent: number) {
    try {
      this.initContext();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      // Rate-limit alerts so they don't overlap too intensely
      if (now - this.lastAlertTime < 2.5) return;
      this.lastAlertTime = now;

      const masterVolume = volumePercent / 100;

      if (type === 'amber') {
        // Soft friendly double-note chime (Major chord third)
        this.triggerTone(440, 0.15, 0.1 * masterVolume, now);
        this.triggerTone(554.37, 0.25, 0.08 * masterVolume, now + 0.12);
      } else if (type === 'firm') {
        // Deeper warning tone
        this.triggerTone(329.63, 0.3, 0.15 * masterVolume, now);
        this.triggerTone(329.63, 0.3, 0.12 * masterVolume, now + 0.2);
      } else {
        // Red: Commanding triple pulsing sweep
        this.triggerTone(220, 0.2, 0.2 * masterVolume, now);
        this.triggerTone(207.65, 0.2, 0.2 * masterVolume, now + 0.15);
        this.triggerTone(196.00, 0.4, 0.25 * masterVolume, now + 0.3);
      }
    } catch (e) {
      console.warn('Audio feedback blocked or failed to initialize:', e);
    }
  }

  private triggerTone(freq: number, duration: number, volume: number, startTime: number) {
    if (!this.ctx) return;

    const osc = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);
    
    // Smooth fade-in and fade-out to avoid clicks
    gainNode.gain.setValueAtTime(0, startTime);
    gainNode.gain.linearRampToValueAtTime(volume, startTime + 0.02);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gainNode);
    gainNode.connect(this.ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.1);

    this.activeOscillators.push({ osc, gain: gainNode });
    
    // Keep list clean
    setTimeout(() => {
      this.activeOscillators = this.activeOscillators.filter(item => item.osc !== osc);
    }, (duration + 1) * 1000);
  }

  stopAll() {
    this.activeOscillators.forEach(({ osc }) => {
      try {
        osc.stop();
      } catch (e) {}
    });
    this.activeOscillators = [];
  }
}

export const soundManager = new AudioSynthesizer();
