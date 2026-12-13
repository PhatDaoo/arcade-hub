// Bomb Tag — Player Physics (Smooth Circle-vs-AABB Corner Slide, DASH, +12% Bomb Speed, Canvas 2D Render)

import { ARENA_WIDTH, ARENA_HEIGHT, WALL_THICKNESS } from './maps.js';

const INK = '#11141b';

export const ARCADE_COLORS = [
    { name: 'Cobalt', hex: '#0ea5e9' },
    { name: 'Crimson', hex: '#ef4444' },
    { name: 'Emerald', hex: '#22c55e' },
    { name: 'Amber', hex: '#f59e0b' },
    { name: 'Violet', hex: '#8b5cf6' },
    { name: 'Pink', hex: '#ec4899' }
];

export const KEYBOARD_PRESETS = {
    1: { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', dash: 'Space', label: 'WASD + Space' },
    2: { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', dash: 'Enter', label: 'Arrows + Enter' },
    3: { up: 'KeyI', down: 'KeyK', left: 'KeyJ', right: 'KeyL', dash: 'KeyU', label: 'IJKL + U' },
    4: { label: 'Phone / Bot' },
    5: { label: 'Phone / Bot' },
    6: { label: 'Phone / Bot' }
};

export const PLAYER_RADIUS = 22;
export const BASE_SPEED = 290;
export const BOMB_SPEED_MULTIPLIER = 1.12; // +12% speed when holding bomb
export const DASH_DURATION = 0.18;
export const DASH_COOLDOWN = 2.2;
export const DASH_SPEED = 690;
export const PASS_LOCK_DURATION = 0.45; // 0.45s anti-bounce pass lock per pair
export const PORTAL_COOLDOWN = 1.0;

export class Player {
    constructor(config, spawn) {
        this.slot = config.slot;
        this.name = config.name;
        this.type = config.type; // 'human' | 'ai'
        this.colorIndex = config.colorIndex;
        this.color = ARCADE_COLORS[config.colorIndex]?.hex || '#0ea5e9';

        this.x = spawn.x;
        this.y = spawn.y;
        this.vx = 0;
        this.vy = 0;
        this.facingX = 1;
        this.facingY = 0;
        this.radius = PLAYER_RADIUS;

        this.alive = true;
        this.score = config.score || 0;

        // Bomb state (managed by main.js bomb objects, mirrored on player for quick access)
        this.hasBomb = false;
        this.bombUrgent = false;

        // Dash state
        this.dashTimer = 0;
        this.dashCooldown = 0;
        this.dashDirX = 1;
        this.dashDirY = 0;
        this.dashTrailAccum = 0;

        // Portal cooldown
        this.portalCooldown = 0;

        // Visual squash/bounce timer on pass
        this.hitFlash = 0;
    }

    resetForRound(spawn) {
        this.x = spawn.x;
        this.y = spawn.y;
        this.vx = 0;
        this.vy = 0;
        this.facingX = spawn.x > ARENA_WIDTH / 2 ? -1 : 1;
        this.facingY = 0;
        this.alive = true;
        this.hasBomb = false;
        this.bombUrgent = false;
        this.dashTimer = 0;
        this.dashCooldown = 0;
        this.portalCooldown = 0;
        this.hitFlash = 0;
    }

    tryDash(inputX, inputY) {
        if (!this.alive || this.dashCooldown > 0 || this.dashTimer > 0) return false;

        let dx = inputX;
        let dy = inputY;
        const len = Math.hypot(dx, dy);
        if (len > 0.15) {
            dx /= len;
            dy /= len;
        } else {
            dx = this.facingX;
            dy = this.facingY;
            const flen = Math.hypot(dx, dy) || 1;
            dx /= flen;
            dy /= flen;
        }

        this.dashDirX = dx;
        this.dashDirY = dy;
        this.facingX = dx;
        this.facingY = dy;
        this.dashTimer = DASH_DURATION;
        this.dashCooldown = DASH_COOLDOWN;
        this.dashTrailAccum = 0;
        return true;
    }

    getDashCooldownPct() {
        if (this.dashCooldown <= 0) return 0;
        return Math.min(1, this.dashCooldown / DASH_COOLDOWN);
    }

    update(dt, inputVec, wantsDash, map, particles, sound) {
        if (!this.alive) return;

        if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);
        if (this.portalCooldown > 0) this.portalCooldown = Math.max(0, this.portalCooldown - dt);
        if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);

        let ix = inputVec.x || 0;
        let iy = inputVec.y || 0;
        const mag = Math.hypot(ix, iy);
        if (mag > 1) {
            ix /= mag;
            iy /= mag;
        }
        if (mag > 0.15) {
            this.facingX = ix / Math.max(mag, 0.001);
            this.facingY = iy / Math.max(mag, 0.001);
        }

        if (wantsDash && this.tryDash(ix, iy)) {
            if (sound) sound.playDash();
            if (particles) particles.spawnDashTrail(this.x, this.y, this.radius, this.color);
        }

        const speedMult = this.hasBomb ? BOMB_SPEED_MULTIPLIER : 1.0;
        const maxSpeed = BASE_SPEED * speedMult;

        if (this.dashTimer > 0) {
            this.dashTimer = Math.max(0, this.dashTimer - dt);
            const dashSpd = DASH_SPEED * speedMult;
            this.vx = this.dashDirX * dashSpd;
            this.vy = this.dashDirY * dashSpd;

            this.dashTrailAccum += dt;
            if (this.dashTrailAccum >= 0.032) {
                this.dashTrailAccum = 0;
                if (particles) particles.spawnDashTrail(this.x, this.y, this.radius * 0.9, this.color);
            }
        } else {
            const targetVx = ix * maxSpeed;
            const targetVy = iy * maxSpeed;

            if (map.isIce) {
                // Smooth low-friction gliding on Ice Rink
                const rate = mag > 0.12 ? map.accel : map.friction;
                const blend = 1 - Math.exp(-rate * dt);
                this.vx += (targetVx - this.vx) * blend;
                this.vy += (targetVy - this.vy) * blend;
            } else {
                const rate = mag > 0.12 ? map.accel : map.friction;
                const blend = 1 - Math.exp(-rate * dt);
                this.vx += (targetVx - this.vx) * blend;
                this.vy += (targetVy - this.vy) * blend;
            }
        }

        // Conveyor belt external push
        let beltVx = 0;
        let beltVy = 0;
        for (const belt of map.conveyors) {
            if (
                this.x >= belt.x &&
                this.x <= belt.x + belt.w &&
                this.y >= belt.y &&
                this.y <= belt.y + belt.h
            ) {
                beltVx += belt.vx;
                beltVy += belt.vy;
            }
        }

        // Integrate position in two sub-steps for rock-solid corner sliding at Dash speed
        const steps = this.dashTimer > 0 ? 2 : 1;
        const subDt = dt / steps;
        for (let s = 0; s < steps; s++) {
            this.x += (this.vx + beltVx) * subDt;
            this.y += (this.vy + beltVy) * subDt;
            this.resolveCollisions(map);
        }

        // Portal check
        if (this.portalCooldown <= 0 && map.portals.length > 0) {
            for (const portal of map.portals) {
                const dist = Math.hypot(this.x - portal.x, this.y - portal.y);
                if (dist < portal.r * 0.72) {
                    const dest = map.portals.find((p) => p.id === portal.pairId);
                    if (dest) {
                        if (particles) particles.spawnPortalWarp(portal.x, portal.y, portal.color);
                        this.x = dest.x;
                        this.y = dest.y;
                        this.portalCooldown = PORTAL_COOLDOWN;
                        if (particles) particles.spawnPortalWarp(dest.x, dest.y, dest.color);
                        if (sound) sound.playPortal();
                        break;
                    }
                }
            }
        }
    }

    resolveCollisions(map) {
        const minX = WALL_THICKNESS + this.radius;
        const maxX = ARENA_WIDTH - WALL_THICKNESS - this.radius;
        const minY = WALL_THICKNESS + this.radius;
        const maxY = ARENA_HEIGHT - WALL_THICKNESS - this.radius;

        if (this.x < minX) {
            this.x = minX;
            if (this.vx < 0) this.vx = map.isIce ? -this.vx * 0.35 : 0;
        } else if (this.x > maxX) {
            this.x = maxX;
            if (this.vx > 0) this.vx = map.isIce ? -this.vx * 0.35 : 0;
        }

        if (this.y < minY) {
            this.y = minY;
            if (this.vy < 0) this.vy = map.isIce ? -this.vy * 0.35 : 0;
        } else if (this.y > maxY) {
            this.y = maxY;
            if (this.vy > 0) this.vy = map.isIce ? -this.vy * 0.35 : 0;
        }

        // Smooth Circle-vs-AABB resolution (2 iterations to resolve corner slides cleanly)
        for (let iter = 0; iter < 2; iter++) {
            for (const obs of map.obstacles) {
                const closestX = Math.max(obs.x, Math.min(this.x, obs.x + obs.w));
                const closestY = Math.max(obs.y, Math.min(this.y, obs.y + obs.h));
                const dx = this.x - closestX;
                const dy = this.y - closestY;
                const distSq = dx * dx + dy * dy;

                if (distSq < this.radius * this.radius) {
                    if (distSq > 0.0001) {
                        const dist = Math.sqrt(distSq);
                        const overlap = this.radius - dist;
                        const nx = dx / dist;
                        const ny = dy / dist;
                        this.x += nx * overlap;
                        this.y += ny * overlap;

                        // Cancel inward velocity component while preserving tangent slide
                        const dot = this.vx * nx + this.vy * ny;
                        if (dot < 0) {
                            const bounce = map.isIce ? 1.25 : 1.0;
                            this.vx -= dot * nx * bounce;
                            this.vy -= dot * ny * bounce;
                        }
                    } else {
                        // Circle center is inside AABB (rare): push out along shallowest axis
                        const leftPen = this.x - obs.x;
                        const rightPen = obs.x + obs.w - this.x;
                        const topPen = this.y - obs.y;
                        const botPen = obs.y + obs.h - this.y;
                        const minPen = Math.min(leftPen, rightPen, topPen, botPen);
                        if (minPen === leftPen) this.x = obs.x - this.radius;
                        else if (minPen === rightPen) this.x = obs.x + obs.w + this.radius;
                        else if (minPen === topPen) this.y = obs.y - this.radius;
                        else this.y = obs.y + obs.h + this.radius;
                    }
                }
            }
        }
    }

    draw(ctx, timeSec, bombInfo = null) {
        if (!this.alive) return;

        ctx.save();
        ctx.translate(this.x, this.y);

        // Ground shadow
        ctx.fillStyle = 'rgba(17, 20, 27, 0.22)';
        ctx.beginPath();
        ctx.ellipse(0, this.radius * 0.72, this.radius * 0.92, this.radius * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();

        // Danger ring under bomb holder
        if (this.hasBomb && bombInfo) {
            const urgent = bombInfo.urgent;
            const pulse = urgent
                ? 1 + Math.sin(timeSec * 22) * 0.14
                : 1 + Math.sin(timeSec * 8) * 0.06;
            ctx.save();
            ctx.strokeStyle = urgent ? '#ef4444' : '#f59e0b';
            ctx.lineWidth = urgent ? 4.5 : 3;
            ctx.setLineDash([8, 6]);
            ctx.beginPath();
            ctx.arc(0, 0, (this.radius + 9) * pulse, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }

        // Dash cooldown ring (subtle matte arc when recharging)
        if (this.dashCooldown > 0) {
            const readyRatio = 1 - this.getDashCooldownPct();
            ctx.beginPath();
            ctx.arc(0, 0, this.radius + 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * readyRatio);
            ctx.strokeStyle = '#64748b';
            ctx.lineWidth = 3;
            ctx.stroke();
        }

        // Body circle
        const scale = this.dashTimer > 0 ? 1.1 : 1.0;
        ctx.scale(scale, scale);

        ctx.fillStyle = this.hitFlash > 0 ? '#ffffff' : this.color;
        ctx.beginPath();
        ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = INK;
        ctx.stroke();

        // Highlight crescent (matte tabletop finish)
        ctx.fillStyle = 'rgba(255, 255, 255, 0.26)';
        ctx.beginPath();
        ctx.arc(-5, -6, this.radius * 0.45, 0, Math.PI * 2);
        ctx.fill();

        // Directional eyes
        const angle = Math.atan2(this.facingY, this.facingX);
        const ex = Math.cos(angle) * 7;
        const ey = Math.sin(angle) * 7;
        const px = -Math.sin(angle) * 6;
        const py = Math.cos(angle) * 6;

        for (const sign of [-1, 1]) {
            const cx = ex + px * sign;
            const cy = ey + py * sign;
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(cx, cy, 4.6, 0, Math.PI * 2);
            ctx.fill();
            ctx.lineWidth = 1.6;
            ctx.strokeStyle = INK;
            ctx.stroke();

            ctx.fillStyle = INK;
            ctx.beginPath();
            ctx.arc(cx + Math.cos(angle) * 1.6, cy + Math.sin(angle) * 1.6, 2.1, 0, Math.PI * 2);
            ctx.fill();
        }

        ctx.restore();

        // Slot label below player
        ctx.save();
        ctx.font = '700 12px Arial, Helvetica, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        const tag = `P${this.slot}`;
        const tw = ctx.measureText(tag).width + 10;
        ctx.fillStyle = '#1e222b';
        ctx.fillRect(this.x - tw / 2, this.y + this.radius + 5, tw, 17);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(this.x - tw / 2, this.y + this.radius + 5, tw, 17);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(tag, this.x, this.y + this.radius + 7);
        ctx.restore();

        // Draw overhead bomb if holding one
        if (this.hasBomb && bombInfo) {
            drawOverheadBomb(ctx, this.x, this.y - this.radius - 16, bombInfo, timeSec);
        }
    }
}

export function drawOverheadBomb(ctx, x, y, bombInfo, timeSec) {
    const urgent = bombInfo.urgent;
    const swell = urgent
        ? 1.24 + Math.sin(timeSec * 24) * 0.16
        : 1.0 + Math.sin(timeSec * 8) * 0.04;
    const flashRed = urgent && Math.sin(timeSec * 26) > 0;

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(swell, swell);

    // Bomb cap
    ctx.fillStyle = '#475569';
    ctx.fillRect(-5, -18, 10, 6);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.strokeRect(-5, -18, 10, 6);

    // Burning fuse cord
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.quadraticCurveTo(8, -28, 15, -24);
    ctx.stroke();

    // Fuse spark tip
    ctx.fillStyle = flashRed ? '#ef4444' : '#fef08a';
    ctx.beginPath();
    ctx.arc(15, -24, urgent ? 5.5 : 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Bomb sphere
    ctx.fillStyle = flashRed ? '#ef4444' : '#1e222b';
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.stroke();

    // Matte shine spot
    ctx.fillStyle = flashRed ? '#fca5a5' : '#64748b';
    ctx.beginPath();
    ctx.arc(-4.5, -4.5, 3.8, 0, Math.PI * 2);
    ctx.fill();

    // Timer pill above bomb (hides to ??? in final 3 seconds!)
    ctx.restore();

    ctx.save();
    const label = urgent ? '???' : `${Math.ceil(bombInfo.timer)}s`;
    ctx.font = '700 14px Arial, Helvetica, sans-serif';
    const w = Math.max(40, ctx.measureText(label).width + 14);
    const py = y - (urgent ? 38 : 34);

    ctx.fillStyle = urgent ? '#ef4444' : '#1e222b';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, py - 11, w, 22, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x, py);
    ctx.restore();
}

export function getFuseTipWorldPos(player) {
    return {
        x: player.x + 15,
        y: player.y - player.radius - 40
    };
}
