// Color Panic — Web Audio API Synthesizer (Zero external audio files)

class SoundEngine {
    constructor() {
        this.ctx = null;
        this.muted = false;
    }

    ensureContext() {
        if (this.muted) return null;
        if (!this.ctx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return null;
            this.ctx = new AudioCtx();
        }
        if (this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {});
        }
        return this.ctx;
    }

    setMuted(muted) {
        this.muted = Boolean(muted);
    }

    playTone(freq, duration, type = 'triangle', volume = 0.14, freqEnd = null, delay = 0) {
        const ctx = this.ensureContext();
        if (!ctx) return;

        const now = ctx.currentTime + delay;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        if (freqEnd !== null) {
            osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
        }

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(volume, now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + duration + 0.02);
    }

    playNoise(duration, volume = 0.12, filterFreq = 900, delay = 0) {
        const ctx = this.ensureContext();
        if (!ctx) return;

        const now = ctx.currentTime + delay;
        const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }

        const src = ctx.createBufferSource();
        src.buffer = buffer;

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(filterFreq, now);
        filter.frequency.exponentialRampToValueAtTime(140, now + duration);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(volume, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

        src.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        src.start(now);
        src.stop(now + duration + 0.02);
    }

    countdownTick(isGo = false) {
        if (isGo) {
            this.playTone(660, 0.16, 'square', 0.13, 880);
            this.playTone(880, 0.22, 'triangle', 0.14, 990, 0.06);
        } else {
            this.playTone(420, 0.11, 'triangle', 0.12, 380);
        }
    }

    announceColor(isTrap = false) {
        this.playTone(523.25, 0.11, 'triangle', 0.14);
        this.playTone(659.25, 0.13, 'triangle', 0.14, null, 0.07);
        if (isTrap) {
            this.playTone(466.16, 0.16, 'sawtooth', 0.09, 392, 0.14);
        } else {
            this.playTone(783.99, 0.18, 'triangle', 0.15, null, 0.14);
        }
    }

    warningTick() {
        this.playTone(740, 0.06, 'square', 0.07, 620);
    }

    floorDrop() {
        this.playTone(170, 0.36, 'sawtooth', 0.16, 48);
        this.playNoise(0.32, 0.16, 650);
    }

    floorRestore() {
        this.playTone(260, 0.16, 'triangle', 0.11, 440);
        this.playTone(390, 0.18, 'triangle', 0.11, 587, 0.08);
    }

    shoveHit(connected = true) {
        if (connected) {
            this.playTone(230, 0.14, 'square', 0.15, 95);
            this.playNoise(0.11, 0.14, 1200);
        } else {
            this.playTone(310, 0.09, 'triangle', 0.08, 190);
        }
    }

    playerFall() {
        this.playTone(460, 0.42, 'sawtooth', 0.12, 105);
        this.playNoise(0.2, 0.08, 450, 0.22);
    }

    roundWin() {
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((n, idx) => {
            this.playTone(n, 0.22, 'triangle', 0.14, null, idx * 0.085);
        });
    }

    matchWin() {
        const notes = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5];
        notes.forEach((n, idx) => {
            this.playTone(n, 0.26, 'square', 0.11, null, idx * 0.1);
        });
    }
}

export const sound = new SoundEngine();
