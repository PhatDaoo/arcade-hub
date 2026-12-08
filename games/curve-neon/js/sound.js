// Pure Web Audio API Neon Synth Sound Engine for Curve Neon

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

    _playTone(freq, duration, type = 'sine', volume = 0.14, freqEnd = null, delay = 0) {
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
        gain.gain.linearRampToValueAtTime(volume, now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(now);
        osc.stop(now + duration + 0.02);
    }

    playClick() {
        this._playTone(540, 0.05, 'triangle', 0.08, 720);
    }

    playCountdownBeep(isGo = false) {
        if (isGo) {
            this._playTone(587.33, 0.18, 'triangle', 0.16, 880, 0);
            this._playTone(880, 0.28, 'sine', 0.14, 1174.66, 0.05);
        } else {
            this._playTone(440, 0.12, 'sine', 0.12, 420);
        }
    }

    playCrash() {
        if (this.muted) return;
        this.init();
        if (!this.ctx) return;

        // Sub-bass impact drop
        this._playTone(190, 0.28, 'sawtooth', 0.18, 38);
        this._playTone(110, 0.34, 'square', 0.12, 28);

        // Short filtered noise burst for neon spark shatter
        const duration = 0.22;
        const bufferSize = Math.floor(this.ctx.sampleRate * duration);
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
        }

        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(1400, this.ctx.currentTime);
        filter.Q.setValueAtTime(1.2, this.ctx.currentTime);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.16, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);

        noise.start();
    }

    playPowerup(category = 'self') {
        if (category === 'self') {
            // Bright ascending synth arpeggio
            this._playTone(523.25, 0.1, 'triangle', 0.13, null, 0);
            this._playTone(659.25, 0.1, 'triangle', 0.13, null, 0.06);
            this._playTone(1046.5, 0.18, 'sine', 0.15, null, 0.12);
        } else if (category === 'debuff') {
            // Menacing downward zap for enemy debuff
            this._playTone(620, 0.14, 'sawtooth', 0.12, 260, 0);
            this._playTone(360, 0.22, 'square', 0.11, 140, 0.08);
        } else {
            // Global board clear resonant sweep
            this._playTone(220, 0.35, 'sine', 0.16, 1100, 0);
            this._playTone(440, 0.3, 'triangle', 0.11, 880, 0.05);
        }
    }

    playRoundWin() {
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((n, idx) => {
            this._playTone(n, 0.18, 'triangle', 0.13, null, idx * 0.08);
        });
    }

    playMatchWin() {
        const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1318.5];
        const delays = [0, 0.09, 0.18, 0.27, 0.4, 0.5];
        notes.forEach((n, idx) => {
            this._playTone(n, 0.26, 'triangle', 0.15, null, delays[idx]);
        });
    }
}

export const soundManager = new SoundManager();
