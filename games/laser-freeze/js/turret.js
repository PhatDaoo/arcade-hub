// Laser Freeze — Rotating Laser Turret (Green / Yellow 0.65s / Red + 0.15s Grace + Cover Check)

import { ARENA, isPointInCover } from './track.js';

export const TURRET_CONFIG = {
    greenMin: 2.0,
    greenMax: 4.2,
    yellowDuration: 0.65,
    redMin: 1.6,
    redMax: 2.8,
    redGraceSec: 0.15,
    moveThresholdPx: 12
};

export class LaserTurret {
    constructor() {
        this.x = ARENA.turretX;
        this.y = ARENA.turretY;
        this.reset();
    }

    reset() {
        this.state = 'green'; // 'green' | 'yellow' | 'red'
        this.timer = this._rand(TURRET_CONFIG.greenMin, TURRET_CONFIG.greenMax);
        this.stateElapsed = 0;
        this.graceActive = false;
        this.headAngle = 0; // 0 = facing away (right), Math.PI = facing players (left)
        this.sweepAngle = Math.PI;
        this.sweepDir = 1;
        this.cycleCount = 0;
    }

    _rand(min, max) {
        return min + Math.random() * (max - min);
    }

    isScanningDanger() {
        return this.state === 'red' && this.stateElapsed >= TURRET_CONFIG.redGraceSec;
    }

    update(dt, callbacks = {}) {
        const { onStateChange } = callbacks;
        this.timer -= dt;
        this.stateElapsed += dt;

        // Smoothly rotate turret head toward target orientation
        let targetAngle = 0;
        if (this.state === 'yellow') {
            const p = Math.min(1, this.stateElapsed / TURRET_CONFIG.yellowDuration);
            targetAngle = p * (Math.PI * 0.68);
        } else if (this.state === 'red') {
            targetAngle = Math.PI;
        }
        const diff = targetAngle - this.headAngle;
        this.headAngle += diff * Math.min(1, dt * 16);

        if (this.state === 'red') {
            this.graceActive = this.stateElapsed < TURRET_CONFIG.redGraceSec;
            // Sweep scanner beam across the race field vertically
            const maxOffset = 0.44;
            this.sweepAngle += this.sweepDir * dt * 1.65;
            if (this.sweepAngle > Math.PI + maxOffset) {
                this.sweepAngle = Math.PI + maxOffset;
                this.sweepDir = -1;
            } else if (this.sweepAngle < Math.PI - maxOffset) {
                this.sweepAngle = Math.PI - maxOffset;
                this.sweepDir = 1;
            }
        } else {
            this.graceActive = false;
            this.sweepAngle = Math.PI;
        }

        if (this.timer <= 0) {
            if (this.state === 'green') {
                this.state = 'yellow';
                this.timer = TURRET_CONFIG.yellowDuration;
                this.stateElapsed = 0;
                if (onStateChange) onStateChange('yellow');
            } else if (this.state === 'yellow') {
                this.state = 'red';
                this.timer = this._rand(TURRET_CONFIG.redMin, TURRET_CONFIG.redMax);
                this.stateElapsed = 0;
                this.graceActive = true;
                this.sweepAngle = Math.PI - 0.36;
                this.sweepDir = 1;
                if (onStateChange) onStateChange('red');
            } else {
                this.state = 'green';
                this.cycleCount++;
                // Slightly brisker cycles later in the round to keep energy high
                const speedUp = Math.min(0.6, this.cycleCount * 0.08);
                this.timer = this._rand(
                    Math.max(1.6, TURRET_CONFIG.greenMin - speedUp * 0.5),
                    Math.max(2.8, TURRET_CONFIG.greenMax - speedUp)
                );
                this.stateElapsed = 0;
                if (onStateChange) onStateChange('green');
            }
        }
    }

    // Check which alive, unfinished players violate Red Light (speed > 12 px/s and NOT in cover)
    detectViolators(players, track) {
        if (!this.isScanningDanger()) return [];
        const caught = [];
        for (const p of players) {
            if (!p.alive || p.finished) continue;
            p.inCover = isPointInCover(p.x, p.y, track, this.x, this.y);
            if (p.inCover) continue;
            const speed = Math.hypot(p.vx, p.vy);
            if (speed > TURRET_CONFIG.moveThresholdPx) {
                caught.push(p);
            }
        }
        return caught;
    }

    drawScanner(ctx, track) {
        if (this.state !== 'red') return;

        ctx.save();
        ctx.beginPath();
        ctx.rect(ARENA.left, ARENA.top, ARENA.right - ARENA.left, ARENA.bottom - ARENA.top);
        ctx.clip();

        // Subtle red tint over exposed track during red scan
        ctx.fillStyle = this.graceActive ? 'rgba(239, 68, 68, 0.06)' : 'rgba(239, 68, 68, 0.13)';
        ctx.fillRect(ARENA.left, ARENA.top, ARENA.right - ARENA.left, ARENA.bottom - ARENA.top);

        // Sweeping crimson laser cone (solid matte fill, zero neon blur)
        const beamLen = 1350;
        const coneHalf = 0.095;
        const a1 = this.sweepAngle - coneHalf;
        const a2 = this.sweepAngle + coneHalf;

        ctx.fillStyle = this.graceActive ? 'rgba(245, 158, 11, 0.22)' : 'rgba(239, 68, 68, 0.25)';
        ctx.beginPath();
        ctx.moveTo(this.x, this.y);
        ctx.lineTo(this.x + Math.cos(a1) * beamLen, this.y + Math.sin(a1) * beamLen);
        ctx.lineTo(this.x + Math.cos(a2) * beamLen, this.y + Math.sin(a2) * beamLen);
        ctx.closePath();
        ctx.fill();

        // Crisp center laser line
        ctx.strokeStyle = this.graceActive ? '#f59e0b' : '#dc2626';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(this.x, this.y);
        ctx.lineTo(this.x + Math.cos(this.sweepAngle) * beamLen, this.y + Math.sin(this.sweepAngle) * beamLen);
        ctx.stroke();

        // Re-emphasize cover shadows over the red tint so safe spots stay unmistakable
        ctx.restore();
    }

    drawTurret(ctx) {
        ctx.save();

        // Traffic light housing mounted above the turret
        const boxX = this.x - 24;
        const boxY = this.y - 122;
        ctx.fillStyle = '#1b1f28';
        ctx.strokeStyle = '#11141b';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(boxX, boxY, 48, 86, 10);
        ctx.fill();
        ctx.stroke();

        const lights = [
            { id: 'red', cy: boxY + 18, on: '#ef4444', off: '#472126' },
            { id: 'yellow', cy: boxY + 43, on: '#f59e0b', off: '#4a3a1d' },
            { id: 'green', cy: boxY + 68, on: '#22c55e', off: '#1c3b29' }
        ];
        for (const l of lights) {
            const active = this.state === l.id;
            ctx.fillStyle = active ? l.on : l.off;
            ctx.strokeStyle = '#11141b';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(this.x, l.cy, 9.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        }

        // Turret pedestal base
        ctx.fillStyle = '#303746';
        ctx.strokeStyle = '#11141b';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(this.x, this.y, 34, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Rotating turret head
        ctx.translate(this.x, this.y);
        ctx.rotate(this.headAngle);

        // Barrel / lens housing
        ctx.fillStyle = '#475569';
        ctx.strokeStyle = '#11141b';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(8, -12, 28, 24, 5);
        ctx.fill();
        ctx.stroke();

        // Turret body cap
        ctx.fillStyle = this.state === 'red' ? '#ef4444' : (this.state === 'yellow' ? '#f59e0b' : '#22c55e');
        ctx.beginPath();
        ctx.arc(0, 0, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Center visor eye pointing in headAngle direction
        ctx.fillStyle = '#11141b';
        ctx.beginPath();
        ctx.roundRect(4, -7, 15, 14, 4);
        ctx.fill();

        ctx.fillStyle = this.state === 'red' ? '#ffffff' : '#f4f6fa';
        ctx.beginPath();
        ctx.arc(13, 0, 4, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }
}
