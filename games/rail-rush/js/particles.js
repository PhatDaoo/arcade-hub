// Rail Rush — Crisp Tabletop Arcade Particle & Floating Text System (Zero Neon Glow)

export class ParticleSystem {
    constructor() {
        this.particles = [];
        this.texts = [];
    }

    clear() {
        this.particles.length = 0;
        this.texts.length = 0;
    }

    spawnDust(x, y, vx = 0, vy = 0, color = '#cfc8b6') {
        if (this.particles.length > 260) return;
        this.particles.push({
            kind: 'circle',
            x,
            y,
            vx: vx + (Math.random() - 0.5) * 45,
            vy: vy + (Math.random() - 0.5) * 45,
            radius: 3 + Math.random() * 4,
            color,
            life: 0.25 + Math.random() * 0.2,
            maxLife: 0.45,
            drag: 0.9
        });
    }

    spawnShoveBurst(x, y, dirX, dirY, color = '#f59e0b') {
        for (let i = 0; i < 12; i++) {
            const spread = (Math.random() - 0.5) * 1.5;
            const baseAngle = Math.atan2(dirY, dirX) + spread;
            const spd = 110 + Math.random() * 210;
            this.particles.push({
                kind: 'rect',
                x,
                y,
                vx: Math.cos(baseAngle) * spd,
                vy: Math.sin(baseAngle) * spd,
                size: 5 + Math.random() * 5,
                angle: Math.random() * Math.PI,
                vAngle: (Math.random() - 0.5) * 12,
                color: i % 3 === 0 ? '#ffffff' : color,
                life: 0.26 + Math.random() * 0.16,
                maxLife: 0.42,
                drag: 0.88
            });
        }
    }

    spawnTrainSparks(x, y, dirSign) {
        if (this.particles.length > 260) return;
        for (let i = 0; i < 3; i++) {
            this.particles.push({
                kind: 'spark',
                x,
                y: y + (Math.random() - 0.5) * 8,
                vx: -dirSign * (180 + Math.random() * 260),
                vy: (Math.random() - 0.5) * 110,
                size: 6 + Math.random() * 6,
                color: i === 0 ? '#fef08a' : '#f59e0b',
                life: 0.16 + Math.random() * 0.12,
                maxLife: 0.28,
                drag: 0.94
            });
        }
    }

    spawnEliminationBurst(x, y, color, dirSign) {
        for (let i = 0; i < 18; i++) {
            this.particles.push({
                kind: 'rect',
                x,
                y,
                vx: dirSign * (220 + Math.random() * 340) + (Math.random() - 0.5) * 140,
                vy: (Math.random() - 0.5) * 280,
                size: 6 + Math.random() * 6,
                angle: Math.random() * Math.PI,
                vAngle: (Math.random() - 0.5) * 14,
                color: i % 3 === 0 ? '#ef4444' : color,
                life: 0.4 + Math.random() * 0.25,
                maxLife: 0.65,
                drag: 0.92
            });
        }
    }

    spawnText(x, y, text, color = '#ffffff', size = 18) {
        this.texts.push({
            x,
            y,
            vy: -55,
            text,
            color,
            size,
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
            const damp = Math.pow(p.drag, dt * 60);
            p.vx *= damp;
            p.vy *= damp;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            if (p.vAngle) p.angle += p.vAngle * dt;
        }

        for (let i = this.texts.length - 1; i >= 0; i--) {
            const ft = this.texts[i];
            ft.life -= dt;
            if (ft.life <= 0) {
                this.texts.splice(i, 1);
                continue;
            }
            ft.y += ft.vy * dt;
            ft.vy *= Math.pow(0.92, dt * 60);
        }
    }

    draw(ctx) {
        for (const p of this.particles) {
            const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
            ctx.save();
            ctx.globalAlpha = alpha;
            if (p.kind === 'circle') {
                ctx.fillStyle = p.color;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.radius * (0.5 + 0.5 * alpha), 0, Math.PI * 2);
                ctx.fill();
            } else if (p.kind === 'rect') {
                ctx.translate(p.x, p.y);
                ctx.rotate(p.angle || 0);
                ctx.fillStyle = p.color;
                ctx.strokeStyle = '#11141b';
                ctx.lineWidth = 1.6;
                const s = p.size;
                ctx.fillRect(-s / 2, -s / 2, s, s);
                ctx.strokeRect(-s / 2, -s / 2, s, s);
            } else if (p.kind === 'spark') {
                ctx.strokeStyle = '#11141b';
                ctx.lineWidth = 4;
                ctx.beginPath();
                ctx.moveTo(p.x, p.y);
                ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
                ctx.stroke();

                ctx.strokeStyle = p.color;
                ctx.lineWidth = 2.2;
                ctx.beginPath();
                ctx.moveTo(p.x, p.y);
                ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
                ctx.stroke();
            }
            ctx.restore();
        }

        for (const ft of this.texts) {
            const alpha = Math.max(0, Math.min(1, ft.life / ft.maxLife));
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.font = `700 ${ft.size}px Arial, Helvetica, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.lineWidth = 4;
            ctx.strokeStyle = '#11141b';
            ctx.strokeText(ft.text, ft.x, ft.y);
            ctx.fillStyle = ft.color;
            ctx.fillText(ft.text, ft.x, ft.y);
            ctx.restore();
        }
    }
}
