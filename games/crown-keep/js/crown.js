// Crown State Machine & Canvas 2D Renderer
// States: 'ground' | 'carried' | 'flying'
// Includes 0.6s post-steal immunity & ~70px knock-loose arc physics

import { resolveCircleWalls } from './maps.js';

export const CROWN_IMMUNITY_SEC = 0.6;
export const CROWN_KNOCK_DIST = 74;

export class Crown {
    constructor(x = 640, y = 360) {
        this.x = x;
        this.y = y;
        this.radius = 15;
        this.state = 'ground'; // 'ground' | 'carried' | 'flying'
        this.holderSlot = null;

        // Post-steal immunity (0.6s)
        this.immunityTimer = 0;

        // Flying arc state (when knocked loose ~70px)
        this.vx = 0;
        this.vy = 0;
        this.flightTime = 0;
        this.flightDuration = 0.34;
        this.zHeight = 0;

        // Brief lock so the knocked victim can't instantly re-grab on frame 1
        this.lockSlot = null;
        this.lockTimer = 0;

        this.bobPhase = 0;
    }

    reset(x, y) {
        this.x = x;
        this.y = y;
        this.state = 'ground';
        this.holderSlot = null;
        this.immunityTimer = 0;
        this.vx = 0;
        this.vy = 0;
        this.flightTime = 0;
        this.zHeight = 0;
        this.lockSlot = null;
        this.lockTimer = 0;
        this.bobPhase = 0;
    }

    assignTo(player) {
        this.state = 'carried';
        this.holderSlot = player.slot;
        this.x = player.x;
        this.y = player.y;
        this.vx = 0;
        this.vy = 0;
        this.zHeight = 0;
        this.immunityTimer = CROWN_IMMUNITY_SEC;
        this.lockSlot = null;
        this.lockTimer = 0;
    }

    knockLoose(fromX, fromY, dirX, dirY, victimSlot) {
        const len = Math.hypot(dirX, dirY) || 1;
        const nx = dirX / len;
        const ny = dirY / len;

        this.state = 'flying';
        this.holderSlot = null;
        this.x = fromX + nx * 12;
        this.y = fromY + ny * 12;
        this.flightDuration = 0.34;
        this.flightTime = this.flightDuration;
        // Total travel ~74px over 0.34s with light damping
        const speed = (CROWN_KNOCK_DIST / this.flightDuration) * 1.15;
        this.vx = nx * speed;
        this.vy = ny * speed;
        this.zHeight = 14;
        this.immunityTimer = 0;
        this.lockSlot = victimSlot;
        this.lockTimer = 0.45;
    }

    canBeStolen() {
        return this.state === 'carried' && this.immunityTimer <= 0;
    }

    canPlayerPickUp(playerSlot) {
        if (this.state === 'carried') return false;
        if (this.state === 'flying' && this.flightTime > 0.12) return false;
        if (this.lockTimer > 0 && this.lockSlot === playerSlot) return false;
        return true;
    }

    update(dt, players, map) {
        this.bobPhase += dt * 4.5;

        if (this.immunityTimer > 0) {
            this.immunityTimer = Math.max(0, this.immunityTimer - dt);
        }
        if (this.lockTimer > 0) {
            this.lockTimer = Math.max(0, this.lockTimer - dt);
            if (this.lockTimer === 0) this.lockSlot = null;
        }

        if (this.state === 'carried') {
            const holder = players.find((p) => p.slot === this.holderSlot);
            if (holder) {
                this.x = holder.x;
                this.y = holder.y;
            } else {
                this.state = 'ground';
                this.holderSlot = null;
            }
            return;
        }

        if (this.state === 'flying') {
            this.flightTime = Math.max(0, this.flightTime - dt);
            this.x += this.vx * dt;
            this.y += this.vy * dt;
            this.vx *= Math.pow(0.28, dt);
            this.vy *= Math.pow(0.28, dt);

            const col = resolveCircleWalls(this, map);
            if (col.hitWall) {
                // Bounce cleanly off wall
                const dot = this.vx * col.normalX + this.vy * col.normalY;
                if (dot < 0) {
                    this.vx -= 1.7 * dot * col.normalX;
                    this.vy -= 1.7 * dot * col.normalY;
                }
            }

            const progress = 1 - this.flightTime / this.flightDuration;
            this.zHeight = Math.sin(progress * Math.PI) * 32;

            if (this.flightTime <= 0) {
                this.state = 'ground';
                this.vx = 0;
                this.vy = 0;
                this.zHeight = 0;
            }
        }
    }

    draw(ctx, overtime = false) {
        if (this.state === 'carried') {
            // Drawn perched on top of the King inside player.draw()
            return;
        }

        const bob = this.state === 'ground' ? Math.sin(this.bobPhase) * 4 : 0;
        const drawY = this.y - this.zHeight + bob;

        ctx.save();
        // Ground shadow
        const shadowScale = Math.max(0.55, 1 - this.zHeight / 70);
        ctx.fillStyle = 'rgba(17, 20, 27, 0.22)';
        ctx.beginPath();
        ctx.ellipse(this.x, this.y + 10, 18 * shadowScale, 8 * shadowScale, 0, 0, Math.PI * 2);
        ctx.fill();

        // Beacon ring on ground so players spot it instantly
        const ringR = 24 + Math.sin(this.bobPhase * 1.4) * 4;
        ctx.beginPath();
        ctx.arc(this.x, this.y, ringR, 0, Math.PI * 2);
        ctx.strokeStyle = overtime ? '#ef4444' : '#f59e0b';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([5, 4]);
        ctx.stroke();
        ctx.setLineDash([]);

        drawCrownGraphic(ctx, this.x, drawY - 4, 1.15, overtime);
        ctx.restore();
    }
}

export function drawCrownGraphic(ctx, cx, cy, scale = 1, overtime = false) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);

    // Classic 3-point arcade crown with crisp #11141b ink outline
    ctx.beginPath();
    ctx.moveTo(-14, 8);
    ctx.lineTo(-16, -7);
    ctx.lineTo(-7, 0);
    ctx.lineTo(0, -13);
    ctx.lineTo(7, 0);
    ctx.lineTo(16, -7);
    ctx.lineTo(14, 8);
    ctx.closePath();

    ctx.fillStyle = overtime ? '#fb923c' : '#fbbf24';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#11141b';
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Base band
    ctx.fillStyle = '#d97706';
    ctx.fillRect(-13, 3.5, 26, 4.5);
    ctx.strokeRect(-13, 3.5, 26, 4.5);

    // Center ruby jewel
    ctx.fillStyle = overtime ? '#dc2626' : '#ef4444';
    ctx.beginPath();
    ctx.arc(0, 1, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Tip pearls
    const tips = [
        [-16, -8],
        [0, -14],
        [16, -8]
    ];
    ctx.fillStyle = '#fef3c7';
    for (const [tx, ty] of tips) {
        ctx.beginPath();
        ctx.arc(tx, ty, 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    }

    ctx.restore();
}
