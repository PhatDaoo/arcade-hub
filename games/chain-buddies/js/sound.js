// Pure Web Audio API Synth Engine for Chain Buddies (Zero External Audio Files)

class SoundManager {
    constructor() {
        this.ctx = null;
        this.muted = false;
    }

    init() {
        if (!this.ctx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (AudioCtx) {
                this.ctx = new AudioCtx();
            }
        }
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {});
        }
    }

    toggleMute() {
        this.muted = !this.muted;
        return this.muted;
    }

    isMuted() {
        return this.muted;
    }

    _playTone(freq, duration, type = 'triangle', volume = 0.12, freqEnd = null, delay = 0) {
        if (this.muted) return;
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime + delay;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        if (freqEnd !== null) {
            osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
        }

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(volume, now + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(now);
        osc.stop(now + duration + 0.02);
    }

    playClick() {
        this._playTone(540, 0.045, 'triangle', 0.08, 720);
    }

    playJump(pitchOffset = 0) {
        const base = 290 + pitchOffset * 28;
        this._playTone(base, 0.11, 'triangle', 0.11, base * 1.85);
    }

    playSpring() {
        this._playTone(240, 0.18, 'sine', 0.15, 760);
        this._playTone(420, 0.16, 'triangle', 0.10, 980, 0.04);
    }

    playButton(pressed = true) {
        if (pressed) {
            this._playTone(440, 0.06, 'square', 0.07, 620);
        } else {
            this._playTone(360, 0.05, 'square', 0.05, 260);
        }
    }

    playKeyPickup() {
        this._playTone(659.25, 0.09, 'triangle', 0.13, null, 0);
        this._playTone(880, 0.10, 'triangle', 0.13, null, 0.06);
        this._playTone(1318.5, 0.18, 'sine', 0.14, null, 0.12);
    }

    playDoorUnlock() {
        this._playTone(523.25, 0.09, 'triangle', 0.12, null, 0);
        this._playTone(783.99, 0.16, 'triangle', 0.13, null, 0.07);
    }

    playDoorEnter() {
        this._playTone(587.33, 0.08, 'sine', 0.11, 880);
    }

    playPing() {
        this._playTone(740, 0.07, 'sine', 0.09, 980);
    }

    playHurt() {
        this._playTone(220, 0.18, 'sawtooth', 0.14, 70);
        this._playTone(140, 0.22, 'square', 0.10, 45, 0.04);
    }

    playLevelClear() {
        const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
        notes.forEach((n, idx) => {
            this._playTone(n, 0.22, 'triangle', 0.13, null, idx * 0.075);
        });
    }
}

export const soundManager = new SoundManager();
