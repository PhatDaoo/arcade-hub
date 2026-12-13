// Tabletop Arcade Particle & Floating Text System (Zero Neon Glow, Crisp Ink Outlines)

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

    spawnCrownSparkle(x, y, overtime = false) {
        const count = overtime ? 3 : 2;
        for (let i = 0; i < count; i++) {
            const ang = Math.random() * Math.PI * 2;
            const speed = 28 + Math.random() * 52;
            this.particles.push({
                x: x + (Math.random() - 0.5) * 14,
                y: y - 14 + (Math.random() - 0.5) * 10,
                vx: Math.cos(ang) * speed,
                vy: Math.sin(ang) * speed - 22,
                size: 4 + Math.random() * 4,
                color: overtime ? '#f97316' : '#f59e0b',
                shape: 'diamond',
                life: 0.45 + Math.random() * 0.22,
                maxLife: 0.67
            });
        }
    }

    spawnStealBurst(x, y, color = '#f59e0b') {
        this.rings.push({
            x,
            y,
            radius: 16,
            maxRadius: 74,
            color: '#f59e0b',
            lineWidth: 5,
            life: 0.32,
            maxLife: 0.32
        });

        for (let i = 0; i < 16; i++) {
            const ang = (Math.PI * 2 * i) / 16 + (Math.random() - 0.5) * 0.2;
            const speed = 95 + Math.random() * 140;
            this.particles.push({
                x,
                y,
                vx: Math.cos(ang) * speed,
                vy: Math.sin(ang) * speed,
                size: 5 + Math.random() * 4,
                color: i % 2 === 0 ? '#f59e0b' : color,
                shape: i % 3 === 0 ? 'diamond' : 'circle',
                life: 0.36 + Math.random() * 0.2,
                maxLife: 0.56
            });
        }
    }

    spawnDashTrail(x, y, vx, vy, color) {
        for (let i = 0; i < 2; i++) {
            this.particles.push({
                x: x - vx * 0.02 + (Math.random() - 0.5) * 12,
                y: y - vy * 0.02 + (Math.random() - 0.5) * 12,
                vx: -vx * 0.14 + (Math.random() - 0.5) * 35,
                vy: -vy * 0.14 + (Math.random() - 0.5) * 35,
                size: 5 + Math.random() * 3.5,
                color,
                shape: 'circle',
                life: 0.24 + Math.random() * 0.1,
                maxLife: 0.34
            });
        }
    }

    spawnBoostStreak(x, y, dirX, dirY) {
        for (let i = 0; i < 4; i++) {
            this.particles.push({
                x: x + (Math.random() - 0.5) * 16,
                y: y + (Math.random() - 0.5) * 16,
                vx: -dirX * (90 + Math.random() * 80) + (Math.random() - 0.5) * 30,
                vy: -dirY * (90 + Math.random() * 80) + (Math.random() - 0.5) * 30,
                size: 4.5 + Math.random() * 3,
                color: i % 2 === 0 ? '#22c55e' : '#facc15',
                shape: 'diamond',
                life: 0.3 + Math.random() * 0.14,
                maxLife: 0.44
            });
        }
    }

    spawnBumperBurst(x, y, radius = 36) {
        this.rings.push({
            x,
            y,
            radius,
            maxRadius: radius + 36,
            color: '#ef4444',
            lineWidth: 4.5,
            life: 0.26,
            maxLife: 0.26
        });

        for (let i = 0; i < 10; i++) {
            const ang = (Math.PI * 2 * i) / 10 + Math.random() * 0.2;
            const speed = 75 + Math.random() * 90;
            this.particles.push({
                x: x + Math.cos(ang) * (radius * 0.8),
                y: y + Math.sin(ang) * (radius * 0.8),
                vx: Math.cos(ang) * speed,
                vy: Math.sin(ang) * speed,
                size: 4.5 + Math.random() * 3,
                color: i % 2 === 0 ? '#ef4444' : '#fbbf24',
                shape: 'circle',
                life: 0.28 + Math.random() * 0.14,
                maxLife: 0.42
            });
        }
    }

    spawnFloatingText(x, y, text, color = '#11141b', fillBg = '#f59e0b') {
        this.texts.push({
            x,
            y,
            text,
            color,
            fillBg,
            vy: -42,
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
            p.vx *= Math.pow(0.08, dt);
            p.vy *= Math.pow(0.08, dt);
        }

        for (let i = this.rings.length - 1; i >= 0; i--) {
            const r = this.rings[i];
            r.life -= dt;
            if (r.life <= 0) {
                this.rings.splice(i, 1);
            }
        }

        for (let i = this.texts.length - 1; i >= 0; i--) {
            const ft = this.texts[i];
            ft.life -= dt;
            if (ft.life <= 0) {
                this.texts.splice(i, 1);
                continue;
            }
            ft.y += ft.vy * dt;
            ft.vy *= Math.pow(0.35, dt);
        }
    }

    draw(ctx) {
        ctx.save();

        // Expanding rings
        for (const r of this.rings) {
            const prog = 1 - r.life / r.maxLife;
            const curR = r.radius + (r.maxRadius - r.radius) * prog;
            ctx.globalAlpha = Math.max(0, 1 - prog);
            ctx.beginPath();
            ctx.arc(r.x, r.y, curR, 0, Math.PI * 2);
            ctx.strokeStyle = '#11141b';
            ctx.lineWidth = r.lineWidth + 2.5;
            ctx.stroke();
            ctx.strokeStyle = r.color;
            ctx.lineWidth = r.lineWidth;
            ctx.stroke();
        }

        // Particles
        for (const p of this.particles) {
            const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
            const s = p.size * (0.45 + 0.55 * alpha);
            ctx.globalAlpha = alpha;
            ctx.fillStyle = p.color;
            ctx.strokeStyle = '#11141b';
            ctx.lineWidth = 1.6;

            ctx.beginPath();
            if (p.shape === 'diamond') {
                ctx.moveTo(p.x, p.y - s);
                ctx.lineTo(p.x + s * 0.8, p.y);
                ctx.lineTo(p.x, p.y + s);
                ctx.lineTo(p.x - s * 0.8, p.y);
                ctx.closePath();
            } else {
                ctx.arc(p.x, p.y, s, 0, Math.PI * 2);
            }
            ctx.fill();
            ctx.stroke();
        }

        // Floating text pills
        ctx.font = '700 13px Arial, Helvetica, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (const ft of this.texts) {
            const alpha = Math.max(0, Math.min(1, (ft.life / ft.maxLife) * 1.4));
            ctx.globalAlpha = alpha;
            const metrics = ctx.measureText(ft.text);
            const padX = 8;
            const w = metrics.width + padX * 2;
            const h = 22;

            ctx.fillStyle = ft.fillBg;
            ctx.strokeStyle = '#11141b';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(ft.x - w / 2, ft.y - h / 2, w, h, 6);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = ft.color;
            ctx.fillText(ft.text, ft.x, ft.y + 0.5);
        }

        ctx.restore();
    }
}
