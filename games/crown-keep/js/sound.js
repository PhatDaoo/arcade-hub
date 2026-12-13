// Web Audio API Synthesizer for Crown Keep (Zero external audio files)

class SoundEngine {
    constructor() {
        this.ctx = null;
        this.muted = false;
    }

    ensureContext() {
        if (this.muted) return null;
        if (!this.ctx && typeof window !== 'undefined') {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (AudioCtx) {
                this.ctx = new AudioCtx();
            }
        }
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {});
        }
        return this.ctx;
    }

    setMuted(muted) {
        this.muted = Boolean(muted);
    }

    toggleMute() {
        this.muted = !this.muted;
        return this.muted;
    }

    playTone({ freq = 440, endFreq = null, duration = 0.12, type = 'triangle', gain = 0.14, delay = 0 }) {
        const ctx = this.ensureContext();
        if (!ctx) return;

        const now = ctx.currentTime + delay;
        const osc = ctx.createOscillator();
        const amp = ctx.createGain();

        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        if (endFreq !== null) {
            osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + duration);
        }

        amp.gain.setValueAtTime(0.0001, now);
        amp.gain.linearRampToValueAtTime(gain, now + 0.012);
        amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

        osc.connect(amp);
        amp.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + duration + 0.02);
    }

    playCountdown(isGo = false) {
        if (isGo) {
            this.playTone({ freq: 587, endFreq: 880, duration: 0.22, type: 'square', gain: 0.12 });
            this.playTone({ freq: 880, endFreq: 1174, duration: 0.24, type: 'triangle', gain: 0.14, delay: 0.06 });
        } else {
            this.playTone({ freq: 440, endFreq: 420, duration: 0.12, type: 'triangle', gain: 0.13 });
        }
    }

    playCrownPickup() {
        // Bright royal triad arpeggio
        this.playTone({ freq: 523.25, duration: 0.11, type: 'triangle', gain: 0.15, delay: 0 });
        this.playTone({ freq: 659.25, duration: 0.12, type: 'triangle', gain: 0.15, delay: 0.055 });
        this.playTone({ freq: 783.99, duration: 0.15, type: 'triangle', gain: 0.16, delay: 0.11 });
        this.playTone({ freq: 1046.5, duration: 0.22, type: 'sine', gain: 0.14, delay: 0.16 });
    }

    playCrownSteal() {
        // Punchy impact + rising chime
        this.playTone({ freq: 190, endFreq: 68, duration: 0.14, type: 'sawtooth', gain: 0.16, delay: 0 });
        this.playTone({ freq: 587.33, duration: 0.1, type: 'triangle', gain: 0.14, delay: 0.04 });
        this.playTone({ freq: 880, duration: 0.16, type: 'triangle', gain: 0.15, delay: 0.09 });
    }

    playCrownKnock() {
        this.playTone({ freq: 240, endFreq: 80, duration: 0.16, type: 'sawtooth', gain: 0.18, delay: 0 });
        this.playTone({ freq: 640, endFreq: 320, duration: 0.14, type: 'square', gain: 0.09, delay: 0.03 });
    }

    playScoreTick(overtime = false) {
        if (overtime) {
            this.playTone({ freq: 987.77, endFreq: 1174.66, duration: 0.075, type: 'triangle', gain: 0.09 });
        } else {
            this.playTone({ freq: 783.99, endFreq: 880, duration: 0.065, type: 'sine', gain: 0.075 });
        }
    }

    playDash() {
        this.playTone({ freq: 340, endFreq: 130, duration: 0.13, type: 'sawtooth', gain: 0.11 });
        this.playTone({ freq: 520, endFreq: 260, duration: 0.09, type: 'triangle', gain: 0.08, delay: 0.01 });
    }

    playBumper() {
        // Pinball boing
        this.playTone({ freq: 220, endFreq: 640, duration: 0.15, type: 'sine', gain: 0.16 });
        this.playTone({ freq: 440, endFreq: 880, duration: 0.11, type: 'triangle', gain: 0.1, delay: 0.02 });
    }

    playBoost() {
        // Zippy upward swoosh
        this.playTone({ freq: 320, endFreq: 960, duration: 0.18, type: 'sawtooth', gain: 0.08 });
        this.playTone({ freq: 520, endFreq: 1240, duration: 0.16, type: 'triangle', gain: 0.09, delay: 0.02 });
    }

    playOvertimeAlert() {
        this.playTone({ freq: 660, duration: 0.14, type: 'square', gain: 0.11, delay: 0 });
        this.playTone({ freq: 880, duration: 0.14, type: 'square', gain: 0.11, delay: 0.15 });
        this.playTone({ freq: 1174.66, duration: 0.26, type: 'triangle', gain: 0.14, delay: 0.3 });
    }

    playVictory() {
        const notes = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5];
        const delays = [0, 0.09, 0.18, 0.28, 0.42, 0.54];
        const durs = [0.12, 0.12, 0.14, 0.18, 0.12, 0.34];
        for (let i = 0; i < notes.length; i++) {
            this.playTone({ freq: notes[i], duration: durs[i], type: 'triangle', gain: 0.15, delay: delays[i] });
        }
    }
}

export const sound = new SoundEngine();
