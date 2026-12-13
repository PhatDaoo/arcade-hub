// Color Panic — Particles, Falling Tile Shards, Lava Sparks, Shove Rings & Floating Text

export class ParticleSystem {
    constructor() {
        this.particles = [];
        this.rings = [];
        this.texts = [];
    }

    clear() {
        this.particles.length = 0;
        this.rings.length = 0;
        this.texts.length = 0;
    }

    spawnTileDrop(x, y, size, colorHex) {
        const count = 4;
        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = 40 + Math.random() * 110;
            this.particles.push({
                kind: 'shard',
                x: x + (Math.random() - 0.5) * size * 0.55,
                y: y + (Math.random() - 0.5) * size * 0.55,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - 35,
                gravity: 340,
                size: 6 + Math.random() * 7,
                rot: Math.random() * Math.PI,
                vrot: (Math.random() - 0.5) * 9,
                color: colorHex,
                life: 0.45 + Math.random() * 0.3,
                maxLife: 0.75
            });
        }
    }

    spawnLavaSplash(x, y) {
        const lavaColors = ['#f97316', '#ef4444', '#facc15', '#dc2626'];
        for (let i = 0; i < 16; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = 70 + Math.random() * 180;
            this.particles.push({
                kind: 'spark',
                x,
                y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - 40,
                gravity: 240,
                size: 4 + Math.random() * 5,
                rot: 0,
                vrot: 0,
                color: lavaColors[i % lavaColors.length],
                life: 0.4 + Math.random() * 0.35,
                maxLife: 0.75
            });
        }
    }

    spawnShoveBurst(x, y, colorHex = '#f59e0b', radius = 64) {
        this.rings.push({
            x,
            y,
            radius: 14,
            maxRadius: radius,
            color: colorHex,
            life: 0.26,
            maxLife: 0.26
        });

        for (let i = 0; i < 10; i++) {
            const angle = (Math.PI * 2 * i) / 10 + (Math.random() - 0.5) * 0.25;
            const speed = 90 + Math.random() * 110;
            this.particles.push({
                kind: 'dust',
                x,
                y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                gravity: 0,
                size: 5 + Math.random() * 4,
                rot: 0,
                vrot: 0,
                color: '#f2efe6',
                life: 0.28 + Math.random() * 0.14,
                maxLife: 0.42
            });
        }
    }

    spawnFloatingText(x, y, text, colorHex = '#ffffff') {
        this.texts.push({
            x,
            y,
            vy: -62,
            text,
            color: colorHex,
            life: 0.85,
            maxLife: 0.85
        });
    }

    update(dt) {
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            p.life -= dt;
            if (p.life <= 0) {
                this.particles.splice(i, 1);
                continue;
            }
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vy += p.gravity * dt;
            p.vx *= 0.96;
            p.rot += p.vrot * dt;
        }

        for (let i = this.rings.length - 1; i >= 0; i--) {
            const r = this.rings[i];
            r.life -= dt;
            if (r.life <= 0) {
                this.rings.splice(i, 1);
                continue;
            }
            const t = 1 - r.life / r.maxLife;
            r.radius = 14 + (r.maxRadius - 14) * t;
        }

        for (let i = this.texts.length - 1; i >= 0; i--) {
            const txt = this.texts[i];
            txt.life -= dt;
            if (txt.life <= 0) {
                this.texts.splice(i, 1);
                continue;
            }
            txt.y += txt.vy * dt;
            txt.vy *= 0.94;
        }
    }

    draw(ctx) {
        // Shockwave rings
        for (const r of this.rings) {
            const alpha = Math.max(0, r.life / r.maxLife);
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.beginPath();
            ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
            ctx.strokeStyle = '#11141b';
            ctx.lineWidth = 6;
            ctx.stroke();
            ctx.strokeStyle = r.color;
            ctx.lineWidth = 3;
            ctx.stroke();
            ctx.restore();
        }

        // Shards, lava sparks, dust
        for (const p of this.particles) {
            const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rot);

            if (p.kind === 'shard') {
                ctx.fillStyle = p.color;
                ctx.strokeStyle = '#11141b';
                ctx.lineWidth = 2;
                ctx.fillRect(-p.size * 0.5, -p.size * 0.5, p.size, p.size);
                ctx.strokeRect(-p.size * 0.5, -p.size * 0.5, p.size, p.size);
            } else {
                ctx.beginPath();
                ctx.arc(0, 0, p.size * 0.5, 0, Math.PI * 2);
                ctx.fillStyle = p.color;
                ctx.fill();
                ctx.strokeStyle = '#11141b';
                ctx.lineWidth = 1.5;
                ctx.stroke();
            }
            ctx.restore();
        }

        // Floating bold text
        for (const txt of this.texts) {
            const alpha = Math.max(0, Math.min(1, txt.life / txt.maxLife));
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.font = '700 20px Arial, Helvetica, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.lineWidth = 5;
            ctx.strokeStyle = '#11141b';
            ctx.strokeText(txt.text, txt.x, txt.y);
            ctx.fillStyle = txt.color;
            ctx.fillText(txt.text, txt.x, txt.y);
            ctx.restore();
        }
    }
}
