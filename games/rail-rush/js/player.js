// Rail Rush — Player Physics, 1-Person Alcove Collision, SHOVE Lunge & Knockback Stun

import {
    WALL_LEFT,
    WALL_RIGHT,
    TRACK_TOP,
    TRACK_BOTTOM,
    TRACK_CENTER_Y
} from './tunnel.js';

export const PLAYER_RADIUS = 24;
export const MOVE_SPEED = 315;
export const SHOVE_COOLDOWN = 1.4;
export const SHOVE_DURATION = 0.14;
export const SHOVE_SPEED = 760;
export const STUN_DURATION = 0.35;

export const ARCADE_COLORS = [
    { name: 'Red', hex: '#ef4444' },
    { name: 'Blue', hex: '#0ea5e9' },
    { name: 'Green', hex: '#22c55e' },
    { name: 'Amber', hex: '#f59e0b' },
    { name: 'Purple', hex: '#8b5cf6' },
    { name: 'Pink', hex: '#ec4899' }
];

export class Player {
    constructor(config) {
        this.slot = config.slot; // 1..6
        this.name = config.name || `P${config.slot}`;
        this.type = config.type || 'human'; // 'human' | 'ai'
        this.colorIndex = config.colorIndex ?? (config.slot - 1);
        this.color = ARCADE_COLORS[this.colorIndex % ARCADE_COLORS.length].hex;

        this.score = 0;
        this.resetForRound(0, 0);
    }

    resetForRound(x, y) {
        this.x = x;
        this.y = y;
        this.vx = 0;
        this.vy = 0;
        this.radius = PLAYER_RADIUS;

        this.facingX = 1;
        this.facingY = 0;

        this.alive = true;
        this.eliminatedAnim = 0;
        this.inAlcoveId = null;

        this.shoveCooldown = 0;
        this.shoveTimer = 0;
        this.shoveDirX = 1;
        this.shoveDirY = 0;
        this.shoveHitSet = new Set();

        this.stunTimer = 0;
        this.dustTimer = 0;
        this.invulnShove = 0;
    }

    getShoveCdPct() {
        if (this.shoveCooldown <= 0) return 0;
        return Math.min(1, this.shoveCooldown / SHOVE_COOLDOWN);
    }

    tryShove(inputX, inputY, sound, particles) {
        if (!this.alive || this.shoveCooldown > 0 || this.stunTimer > 0) return false;

        let dx = inputX;
        let dy = inputY;
        const mag = Math.hypot(dx, dy);
        if (mag > 0.15) {
            dx /= mag;
            dy /= mag;
        } else {
            dx = this.facingX;
            dy = this.facingY;
        }

        this.shoveDirX = dx;
        this.shoveDirY = dy;
        this.facingX = dx;
        this.facingY = dy;
        this.shoveTimer = SHOVE_DURATION;
        this.shoveCooldown = SHOVE_COOLDOWN;
        this.shoveHitSet.clear();

        if (sound) sound.playShoveWhoosh();
        if (particles) {
            particles.spawnDust(this.x - dx * 12, this.y - dy * 12, -dx * 90, -dy * 90, '#cbd5e1');
        }
        return true;
    }

    applyKnockback(kx, ky, stunSec = STUN_DURATION) {
        this.vx = kx;
        this.vy = ky;
        this.stunTimer = Math.max(this.stunTimer, stunSec);
        this.shoveTimer = 0;
    }

    update(dt, inputX, inputY, tunnel, particles) {
        if (!this.alive) {
            // Fly off screen briefly if eliminated by train
            if (this.eliminatedAnim > 0) {
                this.eliminatedAnim = Math.max(0, this.eliminatedAnim - dt);
                this.x += this.vx * dt;
                this.y += this.vy * dt;
            }
            return;
        }

        if (this.shoveCooldown > 0) this.shoveCooldown = Math.max(0, this.shoveCooldown - dt);
        if (this.invulnShove > 0) this.invulnShove = Math.max(0, this.invulnShove - dt);

        const inOil = tunnel.isPointInOil(this.x, this.y);

        if (this.shoveTimer > 0) {
            this.shoveTimer = Math.max(0, this.shoveTimer - dt);
            this.vx = this.shoveDirX * SHOVE_SPEED;
            this.vy = this.shoveDirY * SHOVE_SPEED;
        } else if (this.stunTimer > 0) {
            this.stunTimer = Math.max(0, this.stunTimer - dt);
            // Slippery deceleration while stunned
            const drag = Math.pow(inOil ? 0.96 : 0.91, dt * 60);
            this.vx *= drag;
            this.vy *= drag;
            this.dustTimer -= dt;
            if (this.dustTimer <= 0 && particles) {
                this.dustTimer = 0.06;
                particles.spawnDust(this.x, this.y + 12, -this.vx * 0.15, -this.vy * 0.15, '#e2e8f0');
            }
        } else {
            const mag = Math.hypot(inputX, inputY);
            let tx = 0;
            let ty = 0;
            if (mag > 0.08) {
                const clamped = Math.min(1, mag);
                tx = (inputX / mag) * MOVE_SPEED * clamped;
                ty = (inputY / mag) * MOVE_SPEED * clamped;
                this.facingX = inputX / mag;
                this.facingY = inputY / mag;
            }

            // Smooth traction (lower in oil spill)
            const accel = inOil ? 3.2 : 16.5;
            const blend = 1 - Math.exp(-accel * dt);
            this.vx += (tx - this.vx) * blend;
            this.vy += (ty - this.vy) * blend;

            if (mag > 0.3) {
                this.dustTimer -= dt;
                if (this.dustTimer <= 0 && particles) {
                    this.dustTimer = inOil ? 0.07 : 0.13;
                    particles.spawnDust(
                        this.x - this.facingX * 14,
                        this.y - this.facingY * 14,
                        0,
                        0,
                        inOil ? '#475569' : '#d6cfc0'
                    );
                }
            }
        }

        this.x += this.vx * dt;
        this.y += this.vy * dt;

        // Resolve collisions with tunnel walls, alcoves & crates
        this._resolveEnvironment(tunnel);
    }

    _resolveEnvironment(tunnel) {
        const r = this.radius;

        // Horizontal tunnel portals
        if (this.x < WALL_LEFT + r) {
            this.x = WALL_LEFT + r;
            if (this.vx < 0) this.vx *= -0.25;
        }
        if (this.x > WALL_RIGHT - r) {
            this.x = WALL_RIGHT - r;
            if (this.vx > 0) this.vx *= -0.25;
        }

        // Check if aligned horizontally with an open/fake alcove
        let activeTopAlcove = null;
        let activeBotAlcove = null;

        for (const a of tunnel.alcoves) {
            const isOpenEnough = (a.state === 'open' || a.state === 'fake') && a.shutter > 0.55;
            if (!isOpenEnough) continue;
            // Allow entering if player center is within alcove mouth width (with generous bevel)
            if (this.x >= a.x + r * 0.45 && this.x <= a.x + a.w - r * 0.45) {
                if (a.side === 'top') activeTopAlcove = a;
                else activeBotAlcove = a;
            }
        }

        // Top wall / top alcove bounds
        if (activeTopAlcove && this.y < TRACK_TOP + r) {
            const minX = activeTopAlcove.x + r;
            const maxX = activeTopAlcove.x + activeTopAlcove.w - r;
            const minY = activeTopAlcove.y + r;
            if (this.y < TRACK_TOP) {
                if (this.x < minX) this.x = minX;
                if (this.x > maxX) this.x = maxX;
            }
            if (this.y < minY) {
                this.y = minY;
                if (this.vy < 0) this.vy = 0;
            }
        } else if (this.y < TRACK_TOP + r) {
            this.y = TRACK_TOP + r;
            if (this.vy < 0) this.vy *= -0.2;
        }

        // Bottom wall / bottom alcove bounds
        if (activeBotAlcove && this.y > TRACK_BOTTOM - r) {
            const minX = activeBotAlcove.x + r;
            const maxX = activeBotAlcove.x + activeBotAlcove.w - r;
            const maxY = activeBotAlcove.y + activeBotAlcove.h - r;
            if (this.y > TRACK_BOTTOM) {
                if (this.x < minX) this.x = minX;
                if (this.x > maxX) this.x = maxX;
            }
            if (this.y > maxY) {
                this.y = maxY;
                if (this.vy > 0) this.vy = 0;
            }
        } else if (this.y > TRACK_BOTTOM - r) {
            this.y = TRACK_BOTTOM - r;
            if (this.vy > 0) this.vy *= -0.2;
        }

        // Collide with intact Track Crates (circle vs AABB)
        for (const c of tunnel.crates) {
            if (!c.intact) continue;
            const closestX = Math.max(c.x, Math.min(this.x, c.x + c.w));
            const closestY = Math.max(c.y, Math.min(this.y, c.y + c.h));
            const dx = this.x - closestX;
            const dy = this.y - closestY;
            const distSq = dx * dx + dy * dy;
            if (distSq < r * r) {
                const dist = Math.sqrt(distSq) || 0.001;
                const push = r - dist;
                this.x += (dx / dist) * push;
                this.y += (dy / dist) * push;
            }
        }

        // Update current alcove ID
        const inside = tunnel.getAlcoveContaining(this.x, this.y, r);
        this.inAlcoveId = inside ? inside.id : null;
    }

    draw(ctx, labelTags = {}) {
        if (!this.alive && this.eliminatedAnim <= 0) return;

        ctx.save();
        if (!this.alive) {
            ctx.globalAlpha = Math.max(0, this.eliminatedAnim / 0.55);
        }

        // Hard offset shadow (no blur)
        ctx.fillStyle = 'rgba(17, 20, 27, 0.35)';
        ctx.beginPath();
        ctx.ellipse(this.x + 3, this.y + 7, this.radius * 0.96, this.radius * 0.78, 0, 0, Math.PI * 2);
        ctx.fill();

        // Shove lunge ring indicator
        if (this.shoveTimer > 0) {
            ctx.strokeStyle = '#f59e0b';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.radius + 7, 0, Math.PI * 2);
            ctx.stroke();
        }

        // Facing directional bumper/hands
        const handX = this.x + this.facingX * (this.radius - 2);
        const handY = this.y + this.facingY * (this.radius - 2);
        const perpX = -this.facingY;
        const perpY = this.facingX;
        const handOffset = this.shoveTimer > 0 ? 11 : 9;

        for (const side of [-1, 1]) {
            ctx.fillStyle = '#f8fafc';
            ctx.strokeStyle = '#11141b';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(
                handX + perpX * handOffset * side,
                handY + perpY * handOffset * side,
                this.shoveTimer > 0 ? 8 : 6.5,
                0,
                Math.PI * 2
            );
            ctx.fill();
            ctx.stroke();
        }

        // Main circular character body
        ctx.fillStyle = this.color;
        ctx.strokeStyle = '#11141b';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Crisp inner helmet highlight arc
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius - 6, -Math.PI * 0.85, -Math.PI * 0.2);
        ctx.stroke();

        // Slot number badge (P1..P6)
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 14px Arial, Helvetica, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = '#11141b';
        ctx.strokeText(`P${this.slot}`, this.x, this.y + 1);
        ctx.fillText(`P${this.slot}`, this.x, this.y + 1);

        // Shove cooldown mini arc around player when cooling down
        if (this.shoveCooldown > 0 && this.alive) {
            const pct = 1 - this.getShoveCdPct();
            ctx.strokeStyle = '#11141b';
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.radius + 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
            ctx.stroke();
            ctx.strokeStyle = '#f59e0b';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.radius + 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
            ctx.stroke();
        }

        // Stunned orbiting stars (drawn as crisp 4-point diamonds, no emoji)
        if (this.stunTimer > 0 && this.alive) {
            const t = performance.now() * 0.012;
            for (let i = 0; i < 3; i++) {
                const ang = t + (i * Math.PI * 2) / 3;
                const sx = this.x + Math.cos(ang) * (this.radius + 7);
                const sy = this.y - 18 + Math.sin(ang) * 7;
                ctx.fillStyle = '#facc15';
                ctx.strokeStyle = '#11141b';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(sx, sy - 5);
                ctx.lineTo(sx + 4, sy);
                ctx.lineTo(sx, sy + 5);
                ctx.lineTo(sx - 4, sy);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
            }
        }

        // Small status tag above head if safe in alcove
        if (this.alive && this.inAlcoveId !== null && labelTags.safeWord) {
            const tagY = this.y - this.radius - 13;
            ctx.font = '700 11px Arial, Helvetica, sans-serif';
            ctx.lineWidth = 3.5;
            ctx.strokeStyle = '#11141b';
            ctx.strokeText(labelTags.safeWord, this.x, tagY);
            ctx.fillStyle = '#22c55e';
            ctx.fillText(labelTags.safeWord, this.x, tagY);
        }

        ctx.restore();
    }
}

// Resolve player-vs-player collisions, SHOVE hits, and strict 1-person alcove occupancy
export function resolvePlayerInteractions(players, tunnel, callbacks = {}) {
    const alive = players.filter((p) => p.alive);

    // 1. Update alcove occupant claims
    for (const a of tunnel.alcoves) {
        a.occupantSlot = null;
        if (a.state !== 'open' && a.state !== 'fake') continue;

        let best = null;
        let bestDist = Infinity;
        for (const p of alive) {
            if (p.inAlcoveId === a.id && p.stunTimer <= 0) {
                const d = Math.hypot(p.x - a.cx, p.y - a.cy);
                if (d < bestDist) {
                    bestDist = d;
                    best = p;
                }
            }
        }
        if (best) a.occupantSlot = best.slot;
    }

    // 2. Pairwise SHOVE hit detection & solid circle separation
    for (let i = 0; i < alive.length; i++) {
        for (let j = i + 1; j < alive.length; j++) {
            const a = alive[i];
            const b = alive[j];
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const dist = Math.hypot(dx, dy) || 0.001;
            const minDist = a.radius + b.radius;

            // Check SHOVE hits (slightly generous reach +10px so shoving someone in an alcove connects cleanly!)
            const shoveReach = minDist + 12;
            if (dist < shoveReach) {
                if (a.shoveTimer > 0 && !a.shoveHitSet.has(b.slot) && b.invulnShove <= 0) {
                    a.shoveHitSet.add(b.slot);
                    _applyShoveHit(a, b, tunnel, callbacks);
                }
                if (b.shoveTimer > 0 && !b.shoveHitSet.has(a.slot) && a.invulnShove <= 0) {
                    b.shoveHitSet.add(a.slot);
                    _applyShoveHit(b, a, tunnel, callbacks);
                }
            }

            // Physical separation (solid circles)
            if (dist < minDist) {
                const nx = dx / dist;
                const ny = dy / dist;
                const overlap = minDist - dist;

                // Protect alcove occupant from being passively pushed out without SHOVE
                const aInAlcove = a.inAlcoveId !== null && a.stunTimer <= 0;
                const bInAlcove = b.inAlcoveId !== null && b.stunTimer <= 0;

                if (aInAlcove && !bInAlcove && b.shoveTimer <= 0) {
                    b.x += nx * overlap;
                    b.y += ny * overlap;
                } else if (bInAlcove && !aInAlcove && a.shoveTimer <= 0) {
                    a.x -= nx * overlap;
                    a.y -= ny * overlap;
                } else {
                    a.x -= nx * (overlap * 0.5);
                    a.y -= ny * (overlap * 0.5);
                    b.x += nx * (overlap * 0.5);
                    b.y += ny * (overlap * 0.5);
                }
            }
        }
    }

    // 3. Enforce strict 1-person-per-alcove rule: if a 2nd player somehow enters an occupied alcove,
    // push the intruder back outside the alcove mouth onto the track.
    for (const a of tunnel.alcoves) {
        if (a.occupantSlot === null) continue;
        for (const p of alive) {
            if (p.slot === a.occupantSlot) continue;
            if (p.x >= a.x && p.x <= a.x + a.w) {
                if (a.side === 'top' && p.y < TRACK_TOP + p.radius) {
                    p.y = TRACK_TOP + p.radius + 2;
                    if (p.vy < 0) p.vy = 0;
                    p.inAlcoveId = null;
                } else if (a.side === 'bottom' && p.y > TRACK_BOTTOM - p.radius) {
                    p.y = TRACK_BOTTOM - p.radius - 2;
                    if (p.vy > 0) p.vy = 0;
                    p.inAlcoveId = null;
                }
            }
        }
    }
}

function _applyShoveHit(attacker, victim, tunnel, callbacks) {
    let kx;
    let ky;

    // Smart alcove-ejection physics: if the victim is standing inside an alcove,
    // eject them OUT onto the central tracks (toward TRACK_CENTER_Y + lateral kick)
    // so SHOVE reliably steals alcoves instead of pinning them against the back wall!
    const victimAlcove = victim.inAlcoveId !== null
        ? tunnel.alcoves.find((al) => al.id === victim.inAlcoveId)
        : null;

    if (victimAlcove) {
        const outY = victimAlcove.side === 'top' ? 1 : -1;
        const sideSign = (victim.x >= attacker.x ? 1 : -1);
        kx = sideSign * 260;
        ky = outY * 620;
        // Immediately nudge victim toward the mouth so they clear the alcove cleanly
        victim.y = victimAlcove.side === 'top'
            ? Math.max(victim.y, TRACK_TOP + 6)
            : Math.min(victim.y, TRACK_BOTTOM - 6);
        victim.inAlcoveId = null;
        victimAlcove.occupantSlot = null;
    } else {
        const dx = victim.x - attacker.x;
        const dy = victim.y - attacker.y;
        const d = Math.hypot(dx, dy) || 1;
        kx = (attacker.shoveDirX * 0.65 + (dx / d) * 0.35) * 640;
        ky = (attacker.shoveDirY * 0.65 + (dy / d) * 0.35) * 640;
    }

    victim.applyKnockback(kx, ky, STUN_DURATION);
    victim.invulnShove = 0.25;

    // Slight recoil stop for attacker so they can claim the alcove cleanly
    attacker.shoveTimer = Math.min(attacker.shoveTimer, 0.04);

    if (callbacks.onShoveHit) {
        callbacks.onShoveHit(attacker, victim, kx, ky);
    }
}
