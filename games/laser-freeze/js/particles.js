// Laser Freeze — Canvas 2D Particles (Laser Beam Hits, Scorch Smoke, Braking Dust, Push Waves, Confetti)
// Matte tabletop arcade style — zero neon glow, crisp ink outlines.

export class ParticleSystem {
    constructor() {
        this.particles = [];
        this.beams = [];
        this.rings = [];
        this.scorches = [];
    }

    clear() {
        this.particles = [];
        this.beams = [];
        this.rings = [];
        this.scorches = [];
    }

    spawnLaserHit(fromX, fromY, toX, toY, playerColor = '#ef4444') {
        this.beams.push({
            x1: fromX,
            y1: fromY,
            x2: toX,
            y2: toY,
            life: 0.34,
            maxLife: 0.34
        });

        this.scorches.push({
            x: toX,
            y: toY,
            r: 22 + Math.random() * 6
        });

        // Smoke & sparks
        for (let i = 0; i < 18; i++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 60 + Math.random() * 190;
            this.particles.push({
                kind: i % 3 === 0 ? 'smoke' : 'spark',
                x: toX,
                y: toY,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                size: i % 3 === 0 ? 9 + Math.random() * 7 : 4 + Math.random() * 4,
                color: i % 3 === 0 ? '#374151' : (i % 2 === 0 ? '#ef4444' : playerColor),
                life: 0.45 + Math.random() * 0.35,
                maxLife: 0.8,
                drag: 0.92
            });
        }
    }

    spawnBrakeDust(x, y, vx, vy) {
        if (Math.random() > 0.55) return;
        this.particles.push({
            kind: 'dust',
            x: x + (Math.random() - 0.5) * 10,
            y: y + 10 + (Math.random() - 0.5) * 6,
            vx: -vx * 0.18 + (Math.random() - 0.5) * 35,
            vy: -vy * 0.18 + (Math.random() - 0.5) * 35,
            size: 4 + Math.random() * 4,
            color: '#c8c2b4',
            life: 0.25 + Math.random() * 0.18,
            maxLife: 0.43,
            drag: 0.88
        });
    }

    spawnPushWave(x, y, color = '#0ea5e9', hitTarget = null) {
        this.rings.push({
            x,
            y,
            r: 14,
            maxR: 62,
            color,
            life: 0.24,
            maxLife: 0.24
        });

        if (hitTarget) {
            for (let i = 0; i < 10; i++) {
                const ang = Math.random() * Math.PI * 2;
                const spd = 55 + Math.random() * 110;
                this.particles.push({
                    kind: 'spark',
                    x: hitTarget.x,
                    y: hitTarget.y,
                    vx: Math.cos(ang) * spd,
                    vy: Math.sin(ang) * spd,
                    size: 4 + Math.random() * 3,
                    color: '#f59e0b',
                    life: 0.26 + Math.random() * 0.14,
                    maxLife: 0.4,
                    drag: 0.9
                });
            }
        }
    }

    spawnConfetti(x, y) {
        const palette = ['#f59e0b', '#22c55e', '#0ea5e9', '#ef4444', '#a855f7', '#ec4899'];
        for (let i = 0; i < 28; i++) {
            const ang = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
            const spd = 90 + Math.random() * 210;
            this.particles.push({
                kind: 'confetti',
                x,
                y,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd - 40,
                rot: Math.random() * Math.PI * 2,
                vrot: (Math.random() - 0.5) * 12,
                size: 5 + Math.random() * 4,
                color: palette[i % palette.length],
                life: 0.85 + Math.random() * 0.65,
                maxLife: 1.5,
                drag: 0.96,
                gravity: 260
            });
        }
    }

    update(dt) {
        for (let i = this.beams.length - 1; i >= 0; i--) {
            this.beams[i].life -= dt;
            if (this.beams[i].life <= 0) this.beams.splice(i, 1);
        }

        for (let i = this.rings.length - 1; i >= 0; i--) {
            const r = this.rings[i];
            r.life -= dt;
            const p = 1 - Math.max(0, r.life / r.maxLife);
            r.r = 14 + (r.maxR - 14) * p;
            if (r.life <= 0) this.rings.splice(i, 1);
        }

        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            p.life -= dt;
            if (p.life <= 0) {
                this.particles.splice(i, 1);
                continue;
            }
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            if (p.gravity) p.vy += p.gravity * dt;
            const dragPow = Math.pow(p.drag || 0.92, dt * 60);
            p.vx *= dragPow;
            p.vy *= dragPow;
            if (p.rot !== undefined) p.rot += p.vrot * dt;
        }
    }

    drawScorches(ctx) {
        for (const s of this.scorches) {
            ctx.save();
            ctx.fillStyle = 'rgba(17, 20, 27, 0.28)';
            ctx.beginPath();
            ctx.ellipse(s.x, s.y + 4, s.r, s.r * 0.65, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = 'rgba(17, 20, 27, 0.45)';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.restore();
        }
    }

    drawForeground(ctx) {
        // Push rings
        for (const r of this.rings) {
            const alpha = Math.max(0, r.life / r.maxLife);
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.strokeStyle = '#11141b';
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
            ctx.stroke();

            ctx.strokeStyle = r.color;
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }

        // Laser kill beams (bold solid ink-bordered beam, zero neon blur)
        for (const b of this.beams) {
            const ratio = Math.max(0, b.life / b.maxLife);
            ctx.save();
            ctx.lineCap = 'round';
            // Dark ink border
            ctx.strokeStyle = '#11141b';
            ctx.lineWidth = 14 * ratio + 4;
            ctx.beginPath();
            ctx.moveTo(b.x1, b.y1);
            ctx.lineTo(b.x2, b.y2);
            ctx.stroke();

            // Bold red core
            ctx.strokeStyle = '#ef4444';
            ctx.lineWidth = 9 * ratio + 2;
            ctx.beginPath();
            ctx.moveTo(b.x1, b.y1);
            ctx.lineTo(b.x2, b.y2);
            ctx.stroke();

            // Crisp white inner streak
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = Math.max(1.5, 3.5 * ratio);
            ctx.beginPath();
            ctx.moveTo(b.x1, b.y1);
            ctx.lineTo(b.x2, b.y2);
            ctx.stroke();
            ctx.restore();
        }

        // Particles
        for (const p of this.particles) {
            const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
            ctx.save();
            ctx.globalAlpha = alpha;
            if (p.kind === 'confetti') {
                ctx.translate(p.x, p.y);
                ctx.rotate(p.rot || 0);
                ctx.fillStyle = p.color;
                ctx.strokeStyle = '#11141b';
                ctx.lineWidth = 1.4;
                ctx.fillRect(-p.size / 2, -p.size * 0.35, p.size, p.size * 0.7);
                ctx.strokeRect(-p.size / 2, -p.size * 0.35, p.size, p.size * 0.7);
            } else if (p.kind === 'smoke') {
                ctx.fillStyle = p.color;
                ctx.strokeStyle = '#11141b';
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.size * (1.2 - alpha * 0.3), 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
            } else {
                ctx.fillStyle = p.color;
                ctx.strokeStyle = '#11141b';
                ctx.lineWidth = 1.4;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
            }
            ctx.restore();
        }
    }
}
