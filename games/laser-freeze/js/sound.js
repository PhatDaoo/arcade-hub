// Laser Freeze — Web Audio API Synthesizer (Countdown, Yellow Warning, Laser Scan, Zap, Push, Finish)

class SoundEngine {
    constructor() {
        this.ctx = null;
        this.muted = false;
    }

    unlock() {
        if (this.muted) return;
        if (!this.ctx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return;
            this.ctx = new AudioCtx();
        }
        if (this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {});
        }
    }

    setMuted(muted) {
        this.muted = Boolean(muted);
    }

    isMuted() {
        return this.muted;
    }

    tone(freq, duration, type = 'square', gainPeak = 0.14, freqEnd = null, delay = 0) {
        if (this.muted) return;
        this.unlock();
        if (!this.ctx) return;

        const now = this.ctx.currentTime + delay;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        if (freqEnd !== null) {
            osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
        }

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + duration + 0.02);
    }

    noiseBurst(duration = 0.16, gainPeak = 0.16, delay = 0) {
        if (this.muted) return;
        this.unlock();
        if (!this.ctx) return;

        const now = this.ctx.currentTime + delay;
        const bufferSize = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
        }

        const src = this.ctx.createBufferSource();
        src.buffer = buffer;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(900, now);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(gainPeak, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        src.start(now);
    }

    playCountdown(isGo = false) {
        if (isGo) {
            this.tone(587.33, 0.1, 'triangle', 0.18, 880, 0);
            this.tone(880, 0.24, 'triangle', 0.2, 1174.66, 0.08);
        } else {
            this.tone(440, 0.11, 'triangle', 0.14, 420, 0);
        }
    }

    playGreenLight() {
        this.tone(523.25, 0.09, 'triangle', 0.14, null, 0);
        this.tone(659.25, 0.14, 'triangle', 0.16, null, 0.08);
    }

    playYellowWarning() {
        // Classic double warning beep-beep during 0.65s yellow phase
        this.tone(880, 0.12, 'square', 0.11, 820, 0);
        this.tone(980, 0.14, 'square', 0.12, 920, 0.24);
    }

    playRedScan() {
        // Mechanical servo turn + deep scanner hum
        this.tone(240, 0.18, 'sawtooth', 0.12, 110, 0);
        this.tone(150, 0.35, 'sawtooth', 0.07, 130, 0.14);
    }

    playLaserZap() {
        this.tone(1280, 0.18, 'sawtooth', 0.22, 160, 0);
        this.tone(420, 0.22, 'square', 0.14, 70, 0.02);
        this.noiseBurst(0.24, 0.2, 0.03);
    }

    playPush(hit = true) {
        if (hit) {
            this.tone(220, 0.11, 'triangle', 0.2, 95, 0);
            this.tone(340, 0.08, 'square', 0.1, 180, 0.02);
        } else {
            this.tone(260, 0.07, 'sine', 0.09, 170, 0);
        }
    }

    playFinish(rank = 1) {
        const base = rank === 1 ? 523.25 : 440;
        this.tone(base, 0.1, 'triangle', 0.16, null, 0);
        this.tone(base * 1.25, 0.1, 'triangle', 0.16, null, 0.09);
        this.tone(base * 1.5, 0.22, 'triangle', 0.18, null, 0.18);
    }

    playVictory() {
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((n, idx) => {
            this.tone(n, 0.18, 'triangle', 0.17, null, idx * 0.1);
        });
    }
}

export const sound = new SoundEngine();
