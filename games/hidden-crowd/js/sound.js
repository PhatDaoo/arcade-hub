// Web Audio API Synthesizer for Hidden Crowd (Zero external audio files)

class SoundEngine {
    constructor() {
        this.ctx = null;
        this.muted = false;
    }

    ensureContext() {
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

    setMuted(muted) {
        this.muted = !!muted;
    }

    playTone(freq, duration, type = 'triangle', volume = 0.14, endFreq = null) {
        const ctx = this.ensureContext();
        if (!ctx) return;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        if (endFreq != null) {
            osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
        }
        gain.gain.setValueAtTime(volume, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + duration);
    }

    playNoise(duration, volume = 0.16, filterFreq = 900) {
        const ctx = this.ensureContext();
        if (!ctx) return;
        const bufferSize = Math.floor(ctx.sampleRate * duration);
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        const source = ctx.createBufferSource();
        source.buffer = buffer;

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = filterFreq;

        const gain = ctx.createGain();
        const now = ctx.currentTime;
        gain.gain.setValueAtTime(volume, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

        source.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        source.start(now);
    }

    playMatchStart() {
        this.playTone(392, 0.14, 'triangle', 0.14);
        setTimeout(() => this.playTone(523.25, 0.22, 'triangle', 0.16), 110);
    }

    playTaskComplete() {
        this.playTone(587.33, 0.1, 'sine', 0.14);
        setTimeout(() => this.playTone(880, 0.18, 'sine', 0.16), 85);
    }

    playSmoke() {
        this.playNoise(0.55, 0.18, 650);
    }

    playStrikeHit() {
        this.playTone(220, 0.18, 'sawtooth', 0.18, 75);
        this.playNoise(0.14, 0.14, 1200);
    }

    playStrikePenalty() {
        this.playTone(190, 0.16, 'square', 0.13, 130);
        setTimeout(() => this.playTone(130, 0.22, 'square', 0.13, 95), 140);
    }

    playSniperShot() {
        this.playNoise(0.28, 0.28, 1800);
        this.playTone(160, 0.22, 'sawtooth', 0.16, 48);
    }

    playMark() {
        this.playTone(740, 0.08, 'triangle', 0.1, 920);
    }

    playZoom() {
        this.playTone(460, 0.07, 'sine', 0.09, 620);
    }

    playVictory() {
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((n, idx) => {
            setTimeout(() => this.playTone(n, 0.22, 'triangle', 0.15), idx * 105);
        });
    }
}

export const sound = new SoundEngine();
