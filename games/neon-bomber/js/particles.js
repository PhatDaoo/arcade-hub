// Particle Effects & Floating Text for Bomber Clash (Matte Tactile Style)

export class ParticleSystem {
    constructor() {
        this.particles = [];
        this.texts = [];
    }

    clear() {
        this.particles = [];
        this.texts = [];
    }

    spawnBrickDebris(x, y, tileSize) {
        const colors = ['#c96a4b', '#b45337', '#e0896b', '#8d3e28'];
        for (let i = 0; i < 10; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = (0.8 + Math.random() * 2.4) * tileSize;
            this.particles.push({
                kind: 'chunk',
                x: x + (Math.random() - 0.5) * tileSize * 0.4,
                y: y + (Math.random() - 0.5) * tileSize * 0.4,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - tileSize * 0.8,
                gravity: tileSize * 5.2,
                size: tileSize * (0.12 + Math.random() * 0.12),
                rot: Math.random() * Math.PI * 2,
                vrot: (Math.random() - 0.5) * 12,
                color: colors[i % colors.length],
                life: 0.35 + Math.random() * 0.22,
                maxLife: 0.57
            });
        }
    }

    spawnExplosionSparks(x, y, tileSize) {
        const colors = ['#f59e0b', '#ef4444', '#fde047', '#ffffff'];
        for (let i = 0; i < 9; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = (0.9 + Math.random() * 2.2) * tileSize;
            this.particles.push({
                kind: 'spark',
                x,
                y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                gravity: 0,
                size: tileSize * (0.09 + Math.random() * 0.09),
                color: colors[i % colors.length],
                life: 0.22 + Math.random() * 0.18,
                maxLife: 0.4
            });
        }
        // Soft matte smoke puff
        for (let i = 0; i < 4; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = (0.2 + Math.random() * 0.6) * tileSize;
            this.particles.push({
                kind: 'smoke',
                x: x + (Math.random() - 0.5) * tileSize * 0.3,
                y: y + (Math.random() - 0.5) * tileSize * 0.3,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - tileSize * 0.3,
                gravity: 0,
                size: tileSize * (0.18 + Math.random() * 0.14),
                color: '#374151',
                life: 0.32 + Math.random() * 0.22,
                maxLife: 0.54
            });
        }
    }

    spawnPlayerBurst(x, y, color, tileSize) {
        for (let i = 0; i < 18; i++) {
            const angle = (Math.PI * 2 * i) / 18 + Math.random() * 0.2;
            const speed = (1.2 + Math.random() * 2.6) * tileSize;
            this.particles.push({
                kind: 'chunk',
                x,
                y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - tileSize * 0.5,
                gravity: tileSize * 4.0,
                size: tileSize * (0.11 + Math.random() * 0.1),
                rot: Math.random() * Math.PI,
                vrot: (Math.random() - 0.5) * 14,
                color: i % 3 === 0 ? '#ffffff' : color,
                life: 0.45 + Math.random() * 0.25,
                maxLife: 0.7
            });
        }
    }

    spawnShieldShatter(x, y, tileSize) {
        for (let i = 0; i < 14; i++) {
            const angle = (Math.PI * 2 * i) / 14;
            const speed = (1.4 + Math.random() * 1.4) * tileSize;
            this.particles.push({
                kind: 'spark',
                x,
                y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                gravity: 0,
                size: tileSize * 0.13,
                color: i % 2 === 0 ? '#22c55e' : '#dcfce7',
                life: 0.32,
                maxLife: 0.32
            });
        }
    }

    spawnFloatingText(x, y, text, color = '#11141b', bg = '#f59e0b') {
        this.texts.push({
            x,
            y,
            text,
            color,
            bg,
            life: 0.95,
            maxLife: 0.95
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
            p.vy += (p.gravity || 0) * dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vx *= 0.96;
            if (p.vrot) p.rot += p.vrot * dt;
        }

        for (let i = this.texts.length - 1; i >= 0; i--) {
            const t = this.texts[i];
            t.life -= dt;
            t.y -= 36 * dt;
            if (t.life <= 0) {
                this.texts.splice(i, 1);
            }
        }
    }

    draw(ctx) {
        for (const p of this.particles) {
            const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
            ctx.save();
            ctx.globalAlpha = p.kind === 'smoke' ? alpha * 0.45 : alpha;
            ctx.translate(p.x, p.y);
            if (p.kind === 'chunk') {
                ctx.rotate(p.rot || 0);
                ctx.fillStyle = p.color;
                ctx.strokeStyle = '#11141b';
                ctx.lineWidth = 1.6;
                ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
                ctx.strokeRect(-p.size / 2, -p.size / 2, p.size, p.size);
            } else {
                ctx.fillStyle = p.color;
                ctx.beginPath();
                ctx.arc(0, 0, p.size * (p.kind === 'smoke' ? 1.2 - alpha * 0.4 : 0.65), 0, Math.PI * 2);
                ctx.fill();
                if (p.kind === 'spark') {
                    ctx.strokeStyle = '#11141b';
                    ctx.lineWidth = 1.2;
                    ctx.stroke();
                }
            }
            ctx.restore();
        }

        for (const t of this.texts) {
            const alpha = Math.max(0, Math.min(1, t.life / (t.maxLife * 0.6)));
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.font = '700 13px "Segoe UI", Arial, sans-serif';
            const padX = 7;
            const w = ctx.measureText(t.text).width + padX * 2;
            const h = 21;
            ctx.fillStyle = t.bg;
            ctx.strokeStyle = '#11141b';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(t.x - w / 2, t.y - h / 2, w, h, 6);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = t.color;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(t.text, t.x, t.y + 0.5);
            ctx.restore();
        }
    }
}
