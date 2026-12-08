// Turbo Monopoly — Procedural Web Audio API Sound Engine

export class SoundEngine {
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

    setMuted(flag) {
        this.muted = Boolean(flag);
    }

    tone(freq, duration = 0.1, type = 'triangle', gainVal = 0.14, delay = 0) {
        const ctx = this.ensureContext();
        if (!ctx) return;
        const now = ctx.currentTime + delay;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + duration + 0.02);
    }

    play(name) {
        if (this.muted) return;
        switch (name) {
            case 'dice':
                for (let i = 0; i < 5; i++) {
                    this.tone(240 + Math.random() * 280, 0.05, 'square', 0.07, i * 0.09);
                }
                break;
            case 'step':
                this.tone(420 + Math.random() * 60, 0.055, 'triangle', 0.09);
                break;
            case 'buy':
                this.tone(523.25, 0.1, 'triangle', 0.14, 0);
                this.tone(659.25, 0.12, 'triangle', 0.14, 0.08);
                this.tone(783.99, 0.18, 'triangle', 0.15, 0.16);
                break;
            case 'build':
                this.tone(330, 0.08, 'square', 0.1, 0);
                this.tone(440, 0.09, 'square', 0.1, 0.08);
                this.tone(660, 0.14, 'triangle', 0.14, 0.16);
                break;
            case 'cashIn':
                this.tone(880, 0.09, 'sine', 0.12, 0);
                this.tone(1174.6, 0.16, 'sine', 0.13, 0.07);
                break;
            case 'cashOut':
                this.tone(320, 0.1, 'sawtooth', 0.08, 0);
                this.tone(230, 0.16, 'sawtooth', 0.08, 0.09);
                break;
            case 'card':
                this.tone(480, 0.08, 'triangle', 0.11, 0);
                this.tone(640, 0.12, 'triangle', 0.12, 0.07);
                break;
            case 'auctionStart':
                this.tone(440, 0.12, 'square', 0.11, 0);
                this.tone(554.37, 0.12, 'square', 0.11, 0.11);
                this.tone(659.25, 0.22, 'square', 0.12, 0.22);
                break;
            case 'bidLock':
                this.tone(720, 0.06, 'triangle', 0.1, 0);
                break;
            case 'reveal':
                this.tone(392, 0.1, 'triangle', 0.13, 0);
                this.tone(523.25, 0.1, 'triangle', 0.13, 0.09);
                this.tone(783.99, 0.26, 'triangle', 0.15, 0.18);
                break;
            case 'power':
                this.tone(587.3, 0.08, 'sine', 0.13, 0);
                this.tone(880, 0.1, 'sine', 0.14, 0.07);
                this.tone(1046.5, 0.2, 'sine', 0.15, 0.15);
                break;
            case 'jail':
                this.tone(220, 0.16, 'sawtooth', 0.1, 0);
                this.tone(165, 0.28, 'sawtooth', 0.11, 0.15);
                break;
            case 'bankrupt':
                this.tone(280, 0.16, 'sawtooth', 0.11, 0);
                this.tone(210, 0.18, 'sawtooth', 0.11, 0.15);
                this.tone(140, 0.35, 'sawtooth', 0.12, 0.32);
                break;
            case 'victory':
                [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
                    this.tone(f, 0.22, 'triangle', 0.15, idx * 0.11);
                });
                break;
            default:
                break;
        }
    }
}
