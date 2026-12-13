// Player Entity for Crown Keep (2-6P)
// Smooth wall sliding, DASH burst, -8% Crown speed penalty, +45% Boost Pad buff, 100% Canvas 2D

import { BOOST_MULTIPLIER, resolveCircleWalls } from './maps.js';
import { CROWN_IMMUNITY_SEC, drawCrownGraphic } from './crown.js';

export const PLAYER_COLORS = [
    '#0ea5e9', // P1 Sky Blue
    '#f59e0b', // P2 Amber
    '#22c55e', // P3 Emerald
    '#ef4444', // P4 Crimson
    '#a855f7', // P5 Violet
    '#ec4899'  // P6 Rose
];

export const BASE_SPEED = 248;
export const CROWN_SPEED_MULT = 0.92; // -8% speed while wearing Crown
export const DASH_SPEED = 640;
export const DASH_DURATION = 0.17;
export const DASH_COOLDOWN = 1.55;

export class Player {
    constructor({ slot, name, color, isBot = false, x = 640, y = 360 }) {
        this.slot = slot;
        this.name = name;
        this.color = color || PLAYER_COLORS[(slot - 1) % PLAYER_COLORS.length];
        this.isBot = isBot;

        this.x = x;
        this.y = y;
        this.radius = 20;

        this.vx = 0;
        this.vy = 0;
        this.facingX = 1;
        this.facingY = 0;

        // Input state
        this.inputX = 0;
        this.inputY = 0;
        this.dashRequested = false;

        // Dash & Buffs
        this.dashTimer = 0;
        this.dashCooldown = 0;
        this.dashDirX = 1;
        this.dashDirY = 0;

        this.boostTimer = 0;
        this.boostDirX = 0;
        this.boostDirY = 0;

        // External impulse (bumper bounce / dash knockback)
        this.knockVx = 0;
        this.knockVy = 0;

        // Match stats
        this.score = 0;
        this.scoreAccum = 0;
        this.crownTime = 0;
        this.steals = 0;
        this.hasCrown = false;

        // Visual feedback
        this.hitFlash = 0;
        this.trailTimer = 0;
    }

    isDashing() {
        return this.dashTimer > 0;
    }

    getDashCdPct() {
        if (this.dashCooldown <= 0) return 0;
        return Math.max(0, Math.min(1, this.dashCooldown / DASH_COOLDOWN));
    }

    triggerDash() {
        if (this.dashCooldown > 0 || this.dashTimer > 0) return false;
        const mag = Math.hypot(this.inputX, this.inputY);
        if (mag > 0.12) {
            this.dashDirX = this.inputX / mag;
            this.dashDirY = this.inputY / mag;
        } else {
            this.dashDirX = this.facingX;
            this.dashDirY = this.facingY;
        }
        this.dashTimer = DASH_DURATION;
        this.dashCooldown = DASH_COOLDOWN;
        return true;
    }

    update(dt, map, particles, onDashCallback) {
        if (this.dashCooldown > 0) {
            this.dashCooldown = Math.max(0, this.dashCooldown - dt);
        }
        if (this.boostTimer > 0) {
            this.boostTimer = Math.max(0, this.boostTimer - dt);
        }
        if (this.hitFlash > 0) {
            this.hitFlash = Math.max(0, this.hitFlash - dt);
        }

        // Consume dash request
        if (this.dashRequested) {
            this.dashRequested = false;
            if (this.triggerDash() && onDashCallback) {
                onDashCallback(this);
            }
        }

        // Compute target movement speed
        let speed = BASE_SPEED;
        if (this.hasCrown) {
            speed *= CROWN_SPEED_MULT; // -8% speed
        }
        if (this.boostTimer > 0) {
            speed *= BOOST_MULTIPLIER; // +45% speed
        }

        let moveVx = 0;
        let moveVy = 0;

        if (this.dashTimer > 0) {
            this.dashTimer = Math.max(0, this.dashTimer - dt);
            const dashSpd = this.hasCrown ? DASH_SPEED * CROWN_SPEED_MULT : DASH_SPEED;
            moveVx = this.dashDirX * dashSpd;
            moveVy = this.dashDirY * dashSpd;
            this.facingX = this.dashDirX;
            this.facingY = this.dashDirY;

            this.trailTimer -= dt;
            if (this.trailTimer <= 0 && particles) {
                this.trailTimer = 0.025;
                particles.spawnDashTrail(this.x, this.y, moveVx, moveVy, this.color);
            }
        } else {
            const mag = Math.hypot(this.inputX, this.inputY);
            if (mag > 0.06) {
                const clampedMag = Math.min(1, mag);
                const nx = this.inputX / mag;
                const ny = this.inputY / mag;
                moveVx = nx * speed * clampedMag;
                moveVy = ny * speed * clampedMag;
                this.facingX = nx;
                this.facingY = ny;
            }
            if (this.boostTimer > 0 && particles) {
                this.trailTimer -= dt;
                if (this.trailTimer <= 0) {
                    this.trailTimer = 0.05;
                    particles.spawnBoostStreak(this.x, this.y, this.facingX, this.facingY);
                }
            }
        }

        // Smoothly blend velocity + decay knockback impulse
        this.vx = moveVx + this.knockVx;
        this.vy = moveVy + this.knockVy;

        this.x += this.vx * dt;
        this.y += this.vy * dt;

        // Exponential damping for external impulses (bumper / knockback)
        const decay = Math.pow(0.008, dt);
        this.knockVx *= decay;
        this.knockVy *= decay;
        if (Math.hypot(this.knockVx, this.knockVy) < 8) {
            this.knockVx = 0;
            this.knockVy = 0;
        }

        // Smooth wall sliding collision
        const col = resolveCircleWalls(this, map);
        if (col.hitWall && Math.hypot(this.knockVx, this.knockVy) > 40) {
            // Deflect residual bumper knockback slightly off wall
            const dot = this.knockVx * col.normalX + this.knockVy * col.normalY;
            if (dot < 0) {
                this.knockVx -= 1.4 * dot * col.normalX;
                this.knockVy -= 1.4 * dot * col.normalY;
            }
        }
    }

    draw(ctx, crown, overtime = false, timeSec = 0) {
        ctx.save();

        // Ground shadow
        ctx.fillStyle = 'rgba(17, 20, 27, 0.22)';
        ctx.beginPath();
        ctx.ellipse(this.x, this.y + this.radius - 2, this.radius * 0.92, this.radius * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();

        // Golden King floor aura ring
        if (this.hasCrown) {
            const pulseR = this.radius + 7 + Math.sin(timeSec * 8) * 2.5;
            ctx.beginPath();
            ctx.arc(this.x, this.y, pulseR, 0, Math.PI * 2);
            ctx.strokeStyle = overtime ? '#ef4444' : '#f59e0b';
            ctx.lineWidth = 3.5;
            ctx.stroke();

            // 0.6s Immunity shield arc
            if (crown && crown.immunityTimer > 0) {
                const frac = crown.immunityTimer / CROWN_IMMUNITY_SEC;
                ctx.beginPath();
                ctx.arc(this.x, this.y, this.radius + 13, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 5;
                ctx.stroke();
                ctx.strokeStyle = '#0ea5e9';
                ctx.lineWidth = 3;
                ctx.stroke();
            }
        }

        // Boost speed ring
        if (this.boostTimer > 0) {
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.radius + 4, 0, Math.PI * 2);
            ctx.strokeStyle = '#22c55e';
            ctx.lineWidth = 2.5;
            ctx.setLineDash([4, 3]);
            ctx.stroke();
            ctx.setLineDash([]);
        }

        // Dash stretch / squash feel
        ctx.translate(this.x, this.y);
        if (this.isDashing()) {
            const ang = Math.atan2(this.dashDirY, this.dashDirX);
            ctx.rotate(ang);
            ctx.scale(1.16, 0.88);
            ctx.rotate(-ang);
        }

        // Body disc (matte tabletop token + #11141b ink outline)
        ctx.fillStyle = this.hitFlash > 0 ? '#ffffff' : this.color;
        ctx.strokeStyle = '#11141b';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Top specular crescent (matte highlight)
        ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
        ctx.beginPath();
        ctx.arc(-4, -5, this.radius * 0.45, 0, Math.PI * 2);
        ctx.fill();

        // Directional arcade eyes
        const eyeOffsetDist = 7;
        const ex = this.facingX * eyeOffsetDist;
        const ey = this.facingY * eyeOffsetDist;
        const perpX = -this.facingY * 5.2;
        const perpY = this.facingX * 5.2;

        for (const side of [-1, 1]) {
            const cx = ex + perpX * side;
            const cy = ey + perpY * side;
            ctx.fillStyle = '#ffffff';
            ctx.strokeStyle = '#11141b';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.arc(cx, cy, 4.1, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = '#11141b';
            ctx.beginPath();
            ctx.arc(cx + this.facingX * 1.4, cy + this.facingY * 1.4, 2, 0, Math.PI * 2);
            ctx.fill();
        }

        // Dash cooldown mini arc under player if cooling down
        if (this.dashCooldown > 0) {
            const readyFrac = 1 - this.getDashCdPct();
            ctx.beginPath();
            ctx.arc(0, 0, this.radius - 4, Math.PI * 0.7, Math.PI * 0.7 + Math.PI * 1.6 * readyFrac);
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
            ctx.lineWidth = 2.4;
            ctx.stroke();
        }

        ctx.restore();

        // Crown perched on top of the King
        if (this.hasCrown) {
            const bob = Math.sin(timeSec * 9) * 2;
            drawCrownGraphic(ctx, this.x, this.y - this.radius - 11 + bob, 1.0, overtime);
        }

        // Crisp Player Label Pill below token
        ctx.save();
        ctx.font = '700 11px Arial, Helvetica, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const label = `P${this.slot}`;
        const pillW = 26;
        const pillH = 15;
        const py = this.y + this.radius + 11;

        ctx.fillStyle = this.hasCrown ? '#f59e0b' : '#1e222b';
        ctx.strokeStyle = '#11141b';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(this.x - pillW / 2, py - pillH / 2, pillW, pillH, 4);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = this.hasCrown ? '#11141b' : '#f4f6fa';
        ctx.fillText(label, this.x, py + 0.5);
        ctx.restore();
    }
}
