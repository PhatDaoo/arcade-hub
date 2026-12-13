// Ice Sumo — 3 Power-ups (Heavy Armor, Shockwave, Anchor) with Crisp Canvas 2D Vector Icons

import { triggerRadialShockwave } from './physics.js';

export const POWERUP_DEFS = {
    heavy: {
        type: 'heavy',
        color: '#f59e0b',
        rim: '#b45309',
        duration: 5.0
    },
    shockwave: {
        type: 'shockwave',
        color: '#ef4444',
        rim: '#b91c1c',
        duration: 5.0
    },
    anchor: {
        type: 'anchor',
        color: '#0ea5e9',
        rim: '#0369a1',
        duration: 5.0
    }
};

const TYPES = ['heavy', 'shockwave', 'anchor'];

export class PowerupManager {
    constructor() {
        this.items = [];
        this.enabled = true;
        this.spawnTimer = 3.2;
        this.maxItems = 2;
        this.time = 0;
    }

    reset(enabled = true) {
        this.items = [];
        this.enabled = enabled;
        this.spawnTimer = 3.0;
        this.time = 0;
    }

    update(dt, island, players, callbacks = {}) {
        this.time += dt;
        if (!this.enabled) return;

        // Remove items whose ice tile has sunk
        for (let i = this.items.length - 1; i >= 0; i--) {
            const item = this.items[i];
            item.life -= dt;
            if (item.life <= 0 || !island.isPointOnIce(item.x, item.y)) {
                this.items.splice(i, 1);
            }
        }

        // Spawn timer
        if (this.items.length < this.maxItems) {
            this.spawnTimer -= dt;
            if (this.spawnTimer <= 0) {
                this.spawnOne(island, players);
                this.spawnTimer = 5.0 + Math.random() * 2.5;
            }
        }

        // Check player pickups
        for (let i = this.items.length - 1; i >= 0; i--) {
            const item = this.items[i];
            for (const p of players) {
                if (!p.alive) continue;
                const d = Math.hypot(p.x - item.x, p.y - item.y);
                if (d < p.getRadius() + item.radius) {
                    this.applyPowerup(p, item.type, players, callbacks);
                    this.items.splice(i, 1);
                    break;
                }
            }
        }
    }

    spawnOne(island, players) {
        const type = TYPES[Math.floor(Math.random() * TYPES.length)];
        // Try a few times to avoid spawning directly on top of a player
        let pos = island.getRandomIntactPoint(true);
        for (let tries = 0; tries < 6; tries++) {
            const candidate = island.getRandomIntactPoint(true);
            const tooClose = players.some((p) => p.alive && Math.hypot(p.x - candidate.x, p.y - candidate.y) < 62);
            if (!tooClose) {
                pos = candidate;
                break;
            }
        }
        this.items.push({
            type,
            x: pos.x,
            y: pos.y,
            radius: 17,
            life: 14.0,
            born: this.time
        });
    }

    applyPowerup(player, type, allPlayers, callbacks = {}) {
        const def = POWERUP_DEFS[type];
        if (!def) return;

        player.applyBuff(type, def.duration);

        if (type === 'shockwave') {
            triggerRadialShockwave(player, allPlayers, 230, 560, callbacks);
            if (callbacks.onShockwavePulse) {
                callbacks.onShockwavePulse(player);
            }
        }

        if (callbacks.onPickup) {
            callbacks.onPickup(player, type);
        }
    }

    draw(ctx) {
        for (const item of this.items) {
            const def = POWERUP_DEFS[item.type];
            const bob = Math.sin(this.time * 4.2 + item.born) * 3;
            const r = item.radius;

            ctx.save();
            ctx.translate(item.x, item.y + bob);

            // Ground shadow
            ctx.fillStyle = 'rgba(17, 20, 27, 0.25)';
            ctx.beginPath();
            ctx.ellipse(0, r + 4 - bob * 0.6, r * 0.8, r * 0.35, 0, 0, Math.PI * 2);
            ctx.fill();

            // 3D token rim
            ctx.fillStyle = def.rim;
            ctx.strokeStyle = '#11141b';
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.arc(0, 3, r, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            // Token top face
            ctx.fillStyle = def.color;
            ctx.beginPath();
            ctx.arc(0, 0, r, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            // Crisp vector icon inside (zero emojis)
            ctx.strokeStyle = item.type === 'heavy' ? '#11141b' : '#ffffff';
            ctx.fillStyle = item.type === 'heavy' ? '#11141b' : '#ffffff';
            ctx.lineWidth = 2.3;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';

            if (item.type === 'heavy') {
                // Shield / Armor icon
                ctx.beginPath();
                ctx.moveTo(0, -8);
                ctx.lineTo(7, -5);
                ctx.lineTo(6, 2);
                ctx.lineTo(0, 8);
                ctx.lineTo(-6, 2);
                ctx.lineTo(-7, -5);
                ctx.closePath();
                ctx.stroke();
            } else if (item.type === 'shockwave') {
                // Radial burst icon
                ctx.beginPath();
                ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
                ctx.fill();
                ctx.beginPath();
                ctx.arc(0, 0, 8.2, 0, Math.PI * 2);
                ctx.stroke();
            } else if (item.type === 'anchor') {
                // Anchor icon
                ctx.beginPath();
                ctx.moveTo(0, -7);
                ctx.lineTo(0, 7);
                ctx.moveTo(-4, -3);
                ctx.lineTo(4, -3);
                ctx.stroke();
                ctx.beginPath();
                ctx.arc(0, 2, 6, 0.25, Math.PI - 0.25);
                ctx.stroke();
            }

            ctx.restore();
        }
    }
}
