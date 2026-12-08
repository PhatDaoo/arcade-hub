// Tabletop Arcade Confetti Chips & Expanding Ring Effects (No Neon Glow)

export class ParticleSystem {
    constructor() {
        this.particles = [];
        this.rings = [];
        this.boardFlashAlpha = 0;
        this.boardFlashColor = '#0ea5e9';
    }

    clear() {
        this.particles = [];
        this.rings = [];
        this.boardFlashAlpha = 0;
    }

    spawnCrash(x, y, color) {
        const count = 28;
        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = 70 + Math.random() * 230;
            this.particles.push({
                x,
                y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                size: 3.5 + Math.random() * 4,
                rot: Math.random() * Math.PI * 2,
                vRot: (Math.random() - 0.5) * 14,
                shape: i % 2 === 0 ? 'square' : 'circle',
                color: i % 5 === 0 ? '#ffffff' : color,
                life: 0.45 + Math.random() * 0.38,
                maxLife: 0.83,
                drag: 0.93
            });
        }
        this.rings.push({
            x,
            y,
            radius: 5,
            maxRadius: 62,
            color,
            life: 0.38,
            maxLife: 0.38
        });
    }

    spawnPickup(x, y, color) {
        const count = 14;
        for (let i = 0; i < count; i++) {
            const angle = (Math.PI * 2 * i) / count + Math.random() * 0.18;
            const speed = 55 + Math.random() * 120;
            this.particles.push({
                x,
                y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                size: 3 + Math.random() * 2.5,
                rot: Math.random() * Math.PI,
                vRot: (Math.random() - 0.5) * 10,
                shape: 'circle',
                color,
                life: 0.32 + Math.random() * 0.22,
                maxLife: 0.54,
                drag: 0.92
            });
        }
        this.rings.push({
            x,
            y,
            radius: 10,
            maxRadius: 48,
            color,
            life: 0.3,
            maxLife: 0.3
        });
    }

    spawnBoardClear(color = '#0ea5e9') {
        this.boardFlashColor = color;
        this.boardFlashAlpha = 0.28;
    }

    update(dt) {
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vx *= p.drag;
            p.vy *= p.drag;
            p.rot += p.vRot * dt;
            p.life -= dt;
            if (p.life <= 0) {
                this.particles.splice(i, 1);
            }
        }

        for (let i = this.rings.length - 1; i >= 0; i--) {
            const r = this.rings[i];
            r.life -= dt;
            const progress = 1 - Math.max(0, r.life) / r.maxLife;
            r.radius = 5 + (r.maxRadius - 5) * (1 - Math.pow(1 - progress, 2));
            if (r.life <= 0) {
                this.rings.splice(i, 1);
            }
        }

        if (this.boardFlashAlpha > 0) {
            this.boardFlashAlpha = Math.max(0, this.boardFlashAlpha - dt * 1.1);
        }
    }

    render(ctx, width, height) {
        ctx.save();

        if (this.boardFlashAlpha > 0) {
            ctx.fillStyle = this.boardFlashColor;
            ctx.globalAlpha = this.boardFlashAlpha;
            ctx.fillRect(0, 0, width, height);
        }

        // Crisp expanding rings
        for (const r of this.rings) {
            const alpha = Math.max(0, r.life / r.maxLife);
            ctx.beginPath();
            ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
            ctx.strokeStyle = r.color;
            ctx.globalAlpha = alpha * 0.85;
            ctx.lineWidth = 3 * alpha + 1.2;
            ctx.stroke();
        }

        // Matte confetti chips with subtle dark border
        for (const p of this.particles) {
            const alpha = Math.max(0, p.life / p.maxLife);
            const sz = p.size * (0.4 + 0.6 * alpha);
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rot);
            ctx.fillStyle = p.color;
            ctx.strokeStyle = '#14171f';
            ctx.lineWidth = 1.2;

            if (p.shape === 'square') {
                ctx.fillRect(-sz / 2, -sz / 2, sz, sz);
                ctx.strokeRect(-sz / 2, -sz / 2, sz, sz);
            } else {
                ctx.beginPath();
                ctx.arc(0, 0, sz * 0.55, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
            }
            ctx.restore();
        }

        ctx.restore();
    }
}
