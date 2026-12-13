// Bomb Tag — Matte Ink-Outlined Canvas 2D Particles (Fuse Sparks, Pass Shockwave, Explosion, Dash Trail)

const INK = '#11141b';

export class ParticleSystem {
    constructor() {
        this.particles = [];
        this.rings = [];
        this.trails = [];
    }

    clear() {
        this.particles = [];
        this.rings = [];
        this.trails = [];
    }

    spawnFuseSpark(x, y, urgent = false) {
        const angle = Math.random() * Math.PI * 2;
        const speed = (urgent ? 95 : 55) + Math.random() * 85;
        const colors = urgent ? ['#ef4444', '#f59e0b', '#fef08a'] : ['#f59e0b', '#fbbf24', '#fef08a'];
        this.particles.push({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 20,
            radius: (urgent ? 3.8 : 2.6) + Math.random() * 2.2,
            color: colors[Math.floor(Math.random() * colors.length)],
            life: 0.22 + Math.random() * 0.18,
            maxLife: 0.4,
            gravity: 140,
            outline: true
        });
    }

    spawnDashTrail(x, y, radius, color) {
        this.trails.push({
            x,
            y,
            radius,
            color,
            life: 0.2,
            maxLife: 0.2
        });
        for (let i = 0; i < 3; i++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 30 + Math.random() * 55;
            this.particles.push({
                x: x + (Math.random() - 0.5) * 10,
                y: y + (Math.random() - 0.5) * 10,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                radius: 3.5 + Math.random() * 2.5,
                color: '#d6d1c4',
                life: 0.24 + Math.random() * 0.12,
                maxLife: 0.36,
                gravity: 0,
                outline: true
            });
        }
    }

    spawnPassShockwave(x, y, color = '#f59e0b') {
        this.rings.push({
            x,
            y,
            radius: 18,
            maxRadius: 92,
            lineWidth: 6,
            color,
            life: 0.34,
            maxLife: 0.34
        });
        for (let i = 0; i < 14; i++) {
            const ang = (Math.PI * 2 * i) / 14 + Math.random() * 0.2;
            const spd = 110 + Math.random() * 140;
            this.particles.push({
                x,
                y,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                radius: 4 + Math.random() * 2.5,
                color: i % 2 === 0 ? '#f59e0b' : '#ef4444',
                life: 0.3 + Math.random() * 0.16,
                maxLife: 0.46,
                gravity: 0,
                outline: true
            });
        }
    }

    spawnPortalWarp(x, y, color = '#0ea5e9') {
        this.rings.push({
            x,
            y,
            radius: 10,
            maxRadius: 68,
            lineWidth: 5,
            color,
            life: 0.3,
            maxLife: 0.3
        });
        for (let i = 0; i < 10; i++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 70 + Math.random() * 100;
            this.particles.push({
                x,
                y,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                radius: 3.5 + Math.random() * 2,
                color,
                life: 0.28 + Math.random() * 0.12,
                maxLife: 0.4,
                gravity: 0,
                outline: true
            });
        }
    }

    spawnExplosion(x, y, playerColor = '#ef4444') {
        this.rings.push({
            x,
            y,
            radius: 20,
            maxRadius: 170,
            lineWidth: 10,
            color: '#ef4444',
            life: 0.48,
            maxLife: 0.48
        });
        this.rings.push({
            x,
            y,
            radius: 10,
            maxRadius: 115,
            lineWidth: 7,
            color: '#f59e0b',
            life: 0.36,
            maxLife: 0.36
        });

        const palette = ['#ef4444', '#f59e0b', '#fbbf24', '#303746', playerColor];
        for (let i = 0; i < 36; i++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 90 + Math.random() * 340;
            this.particles.push({
                x,
                y,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                radius: 5 + Math.random() * 8,
                color: palette[Math.floor(Math.random() * palette.length)],
                life: 0.45 + Math.random() * 0.4,
                maxLife: 0.85,
                gravity: 120,
                outline: true
            });
        }
    }

    update(dt) {
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            p.life -= dt;
            if (p.life <= 0) {
                this.particles.splice(i, 1);
                continue;
            }
            p.vy += p.gravity * dt;
            p.vx *= Math.pow(0.2, dt);
            p.vy *= Math.pow(0.2, dt);
            p.x += p.vx * dt;
            p.y += p.vy * dt;
        }

        for (let i = this.rings.length - 1; i >= 0; i--) {
            const r = this.rings[i];
            r.life -= dt;
            if (r.life <= 0) {
                this.rings.splice(i, 1);
                continue;
            }
            const progress = 1 - r.life / r.maxLife;
            r.radius = 12 + (r.maxRadius - 12) * (1 - Math.pow(1 - progress, 2));
        }

        for (let i = this.trails.length - 1; i >= 0; i--) {
            const tr = this.trails[i];
            tr.life -= dt;
            if (tr.life <= 0) {
                this.trails.splice(i, 1);
            }
        }
    }

    drawTrails(ctx) {
        for (const tr of this.trails) {
            const alpha = Math.max(0, tr.life / tr.maxLife) * 0.35;
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.fillStyle = tr.color;
            ctx.beginPath();
            ctx.arc(tr.x, tr.y, tr.radius * (0.75 + 0.25 * (tr.life / tr.maxLife)), 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }
    }

    drawForeground(ctx) {
        for (const r of this.rings) {
            const alpha = Math.max(0, r.life / r.maxLife);
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.beginPath();
            ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
            ctx.strokeStyle = INK;
            ctx.lineWidth = r.lineWidth * alpha + 3;
            ctx.stroke();
            ctx.strokeStyle = r.color;
            ctx.lineWidth = Math.max(1.5, r.lineWidth * alpha);
            ctx.stroke();
            ctx.restore();
        }

        for (const p of this.particles) {
            const alpha = Math.min(1, Math.max(0, p.life / p.maxLife));
            const rad = Math.max(1.2, p.radius * (0.4 + 0.6 * alpha));
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
            ctx.fill();
            if (p.outline) {
                ctx.strokeStyle = INK;
                ctx.lineWidth = 1.6;
                ctx.stroke();
            }
            ctx.restore();
        }
    }
}
