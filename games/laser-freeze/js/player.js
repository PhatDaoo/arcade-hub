// Laser Freeze — Player Entity (Movement, Fast Braking, PUSH Skill, Push Immunity, Canvas 2D Render)

import { ARENA, getSurfaceAt, isPointInCover } from './track.js';
import { t } from './i18n.js';

export const ARCADE_COLORS = [
    { name: 'Red',    hex: '#ef4444' },
    { name: 'Blue',   hex: '#0ea5e9' },
    { name: 'Green',  hex: '#22c55e' },
    { name: 'Amber',  hex: '#f59e0b' },
    { name: 'Purple', hex: '#a855f7' },
    { name: 'Pink',   hex: '#ec4899' }
];

export const PLAYER_CONST = {
    radius: 17,
    maxSpeed: 215,
    mudSpeedFactor: 0.56,
    accel: 1380,
    brakeNormal: 1950,
    brakeMud: 2250,
    brakeIce: 430,
    pushCooldown: 2.5,
    pushRange: 76,
    pushImpulse: 255,
    pushSlideDuration: 0.35,
    pushImmunityDuration: 0.75
};

export class Player {
    constructor(config) {
        this.slot = config.slot;
        this.name = config.name;
        this.type = config.type; // 'human' | 'ai'
        this.colorIndex = config.colorIndex;
        this.color = ARCADE_COLORS[config.colorIndex]?.hex || '#0ea5e9';
        this.score = 0;

        this.x = ARENA.startX - 36;
        this.y = ARENA.height / 2;
        this.vx = 0;
        this.vy = 0;
        this.facingAngle = 0;

        this.alive = true;
        this.finished = false;
        this.finishRank = 0;
        this.inCover = false;
        this.surface = 'normal';

        this.pushCooldown = 0;
        this.pushedTimer = 0;
        this.pushImmunityTimer = 0;
        this.pushAnimTimer = 0;
        this.lastPushedBy = null;
        this.stepPhase = 0;

        // Per-frame input
        this.inputX = 0;
        this.inputY = 0;
        this.pushQueued = false;
    }

    resetForRound(spawnIndex, totalPlayers) {
        const usableH = ARENA.bottom - ARENA.top - 72;
        const step = totalPlayers > 1 ? usableH / (totalPlayers - 1) : 0;
        this.x = ARENA.startX - 34;
        this.y = totalPlayers > 1
            ? ARENA.top + 36 + spawnIndex * step
            : ARENA.height / 2;
        this.vx = 0;
        this.vy = 0;
        this.facingAngle = 0;

        this.alive = true;
        this.finished = false;
        this.finishRank = 0;
        this.inCover = false;
        this.surface = 'normal';

        this.pushCooldown = 0;
        this.pushedTimer = 0;
        this.pushImmunityTimer = 0;
        this.pushAnimTimer = 0;
        this.lastPushedBy = null;
        this.inputX = 0;
        this.inputY = 0;
        this.pushQueued = false;
    }

    getProgressPct() {
        const span = ARENA.finishX - ARENA.startX;
        const p = (this.x - ARENA.startX) / span;
        return Math.max(0, Math.min(100, Math.round(p * 100)));
    }

    getPushCdPct() {
        if (this.pushCooldown <= 0) return 100;
        return Math.max(0, Math.min(100, Math.round((1 - this.pushCooldown / PLAYER_CONST.pushCooldown) * 100)));
    }

    applyPushImpulse(dirX, dirY, pusherName) {
        this.vx = dirX * PLAYER_CONST.pushImpulse;
        this.vy = dirY * PLAYER_CONST.pushImpulse;
        this.pushedTimer = PLAYER_CONST.pushSlideDuration;
        this.pushImmunityTimer = PLAYER_CONST.pushImmunityDuration;
        this.lastPushedBy = pusherName;
    }

    update(dt, track, particles) {
        if (this.pushCooldown > 0) this.pushCooldown = Math.max(0, this.pushCooldown - dt);
        if (this.pushedTimer > 0) this.pushedTimer = Math.max(0, this.pushedTimer - dt);
        if (this.pushImmunityTimer > 0) this.pushImmunityTimer = Math.max(0, this.pushImmunityTimer - dt);
        if (this.pushAnimTimer > 0) this.pushAnimTimer = Math.max(0, this.pushAnimTimer - dt);

        if (!this.alive) return;

        // Finished players gently come to a halt in the finish zone
        if (this.finished) {
            const drag = Math.pow(0.82, dt * 60);
            this.vx *= drag;
            this.vy *= drag;
            if (Math.hypot(this.vx, this.vy) < 4) {
                this.vx = 0;
                this.vy = 0;
            }
            this.x = Math.min(ARENA.right - PLAYER_CONST.radius - 4, this.x + this.vx * dt);
            this.y = Math.max(ARENA.top + PLAYER_CONST.radius, Math.min(ARENA.bottom - PLAYER_CONST.radius, this.y + this.vy * dt));
            return;
        }

        this.surface = getSurfaceAt(this.x, this.y, track);

        const mag = Math.hypot(this.inputX, this.inputY);
        const nx = mag > 0.12 ? this.inputX / Math.max(1, mag) : 0;
        const ny = mag > 0.12 ? this.inputY / Math.max(1, mag) : 0;
        const hasInput = mag > 0.12;

        if (this.pushedTimer > 0) {
            // Sliding from a PUSH shove: low friction so victim slides 0.35s
            const slideDrag = Math.pow(0.955, dt * 60);
            this.vx *= slideDrag;
            this.vy *= slideDrag;
            if (particles) particles.spawnBrakeDust(this.x, this.y, this.vx, this.vy);
        } else if (hasInput) {
            const topSpeed = this.surface === 'mud'
                ? PLAYER_CONST.maxSpeed * PLAYER_CONST.mudSpeedFactor
                : PLAYER_CONST.maxSpeed;
            const targetVx = nx * topSpeed;
            const targetVy = ny * topSpeed;

            const accelRate = this.surface === 'ice' ? PLAYER_CONST.accel * 0.45 : PLAYER_CONST.accel;
            const dvx = targetVx - this.vx;
            const dvy = targetVy - this.vy;
            const dLen = Math.hypot(dvx, dvy);
            const maxStep = accelRate * dt;
            if (dLen <= maxStep) {
                this.vx = targetVx;
                this.vy = targetVy;
            } else {
                this.vx += (dvx / dLen) * maxStep;
                this.vy += (dvy / dLen) * maxStep;
            }
            this.facingAngle = Math.atan2(ny, nx);
        } else {
            // Fast braking on normal/mud, slippery braking on ice
            const speed = Math.hypot(this.vx, this.vy);
            if (speed > 0) {
                const brake = this.surface === 'ice'
                    ? PLAYER_CONST.brakeIce
                    : (this.surface === 'mud' ? PLAYER_CONST.brakeMud : PLAYER_CONST.brakeNormal);
                const drop = brake * dt;
                if (speed <= drop) {
                    this.vx = 0;
                    this.vy = 0;
                } else {
                    const scale = (speed - drop) / speed;
                    this.vx *= scale;
                    this.vy *= scale;
                    if (speed > 55 && particles) {
                        particles.spawnBrakeDust(this.x, this.y, this.vx, this.vy);
                    }
                }
            }
        }

        // Integrate position
        this.x += this.vx * dt;
        this.y += this.vy * dt;

        // Clamp to arena walls
        const r = PLAYER_CONST.radius;
        if (this.x < ARENA.left + r) {
            this.x = ARENA.left + r;
            if (this.vx < 0) this.vx = 0;
        }
        if (this.x > ARENA.right - r) {
            this.x = ARENA.right - r;
            if (this.vx > 0) this.vx = 0;
        }
        if (this.y < ARENA.top + r) {
            this.y = ARENA.top + r;
            if (this.vy < 0) this.vy = 0;
        }
        if (this.y > ARENA.bottom - r) {
            this.y = ARENA.bottom - r;
            if (this.vy > 0) this.vy = 0;
        }

        // Collide with cover pillars
        for (const pillar of track.pillars) {
            const dx = this.x - pillar.x;
            const dy = this.y - pillar.y;
            const dist = Math.hypot(dx, dy);
            const minDist = r + pillar.r;
            if (dist < minDist) {
                const ux = dist > 0.001 ? dx / dist : -1;
                const uy = dist > 0.001 ? dy / dist : 0;
                this.x = pillar.x + ux * minDist;
                this.y = pillar.y + uy * minDist;
                // Remove inward velocity component
                const dot = this.vx * ux + this.vy * uy;
                if (dot < 0) {
                    this.vx -= dot * ux;
                    this.vy -= dot * uy;
                }
            }
        }

        // Update cover flag and stride animation
        this.inCover = isPointInCover(this.x, this.y, track);
        const speedNow = Math.hypot(this.vx, this.vy);
        if (speedNow > 15) {
            this.stepPhase += dt * (speedNow * 0.065);
        }
    }

    draw(ctx, turretState) {
        ctx.save();
        const r = PLAYER_CONST.radius;

        if (!this.alive) {
            // Eliminated charred marker
            ctx.translate(this.x, this.y);
            ctx.fillStyle = '#475569';
            ctx.strokeStyle = '#11141b';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            ctx.strokeStyle = '#ef4444';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(-6, -6);
            ctx.lineTo(6, 6);
            ctx.moveTo(6, -6);
            ctx.lineTo(-6, 6);
            ctx.stroke();
            ctx.restore();
            return;
        }

        // Subtle bob when running
        const speed = Math.hypot(this.vx, this.vy);
        const bobY = speed > 15 ? Math.sin(this.stepPhase) * 2.2 : 0;

        // Floor shadow
        ctx.fillStyle = 'rgba(17, 20, 27, 0.25)';
        ctx.beginPath();
        ctx.ellipse(this.x + 2, this.y + r - 2, r * 0.9, r * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();

        // Push cooldown ring around base when ready or animating
        if (this.pushAnimTimer > 0) {
            ctx.strokeStyle = '#f59e0b';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(this.x, this.y, r + 9, 0, Math.PI * 2);
            ctx.stroke();
        }

        // Character body
        ctx.translate(this.x, this.y + bobY);

        // If pushed, show amber alert ring
        if (this.pushedTimer > 0) {
            ctx.strokeStyle = '#f59e0b';
            ctx.lineWidth = 3;
            ctx.setLineDash([4, 3]);
            ctx.beginPath();
            ctx.arc(0, 0, r + 6, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
        }

        ctx.fillStyle = this.color;
        ctx.strokeStyle = '#11141b';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Crisp highlight dot
        ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.beginPath();
        ctx.arc(-5, -5, 4.5, 0, Math.PI * 2);
        ctx.fill();

        // Directional visor / eyes
        const ex = Math.cos(this.facingAngle) * 6;
        const ey = Math.sin(this.facingAngle) * 6;
        const px = -Math.sin(this.facingAngle) * 4.5;
        const py = Math.cos(this.facingAngle) * 4.5;

        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#11141b';
        ctx.lineWidth = 1.6;
        for (const sign of [-1, 1]) {
            ctx.beginPath();
            ctx.arc(ex + px * sign, ey + py * sign, 3.6, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = '#11141b';
            ctx.beginPath();
            ctx.arc(ex + px * sign + Math.cos(this.facingAngle) * 1.1, ey + py * sign + Math.sin(this.facingAngle) * 1.1, 1.6, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#ffffff';
        }

        // Slot pill above head
        ctx.font = '700 11px Arial, Helvetica, sans-serif';
        const tag = `P${this.slot}`;
        const tw = ctx.measureText(tag).width + 10;
        ctx.fillStyle = '#11141b';
        ctx.beginPath();
        ctx.roundRect(-tw / 2, -r - 19, tw, 15, 4);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(tag, 0, -r - 11.5);

        // Status badges (COVER / PUSHED / FINISH RANK)
        if (this.finished && this.finishRank > 0) {
            ctx.fillStyle = '#22c55e';
            ctx.strokeStyle = '#11141b';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(-16, r + 4, 32, 16, 5);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#ffffff';
            ctx.font = '700 10px Arial, Helvetica, sans-serif';
            ctx.fillText(`#${this.finishRank}`, 0, r + 12.5);
        } else if (this.pushedTimer > 0) {
            ctx.fillStyle = '#f59e0b';
            ctx.strokeStyle = '#11141b';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(-24, r + 4, 48, 16, 5);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#11141b';
            ctx.font = '700 9px Arial, Helvetica, sans-serif';
            ctx.fillText(t('canvasPushed'), 0, r + 12.5);
        } else if (this.inCover && turretState !== 'green') {
            ctx.fillStyle = '#334155';
            ctx.strokeStyle = '#11141b';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(-22, r + 4, 44, 16, 5);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#f4f6fa';
            ctx.font = '700 9px Arial, Helvetica, sans-serif';
            ctx.fillText(t('canvasSafe'), 0, r + 12.5);
        }

        ctx.restore();
    }
}

// Resolve soft body-to-body collisions between alive players
export function resolvePlayerCollisions(players) {
    const minDist = PLAYER_CONST.radius * 2;
    for (let i = 0; i < players.length; i++) {
        const a = players[i];
        if (!a.alive || a.finished) continue;
        for (let j = i + 1; j < players.length; j++) {
            const b = players[j];
            if (!b.alive || b.finished) continue;
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const dist = Math.hypot(dx, dy);
            if (dist < minDist && dist > 0.001) {
                const overlap = (minDist - dist) * 0.5;
                const ux = dx / dist;
                const uy = dy / dist;
                a.x -= ux * overlap;
                a.y -= uy * overlap;
                b.x += ux * overlap;
                b.y += uy * overlap;
            }
        }
    }
}
