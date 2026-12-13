// Ice Sumo — Canvas 2D Particles (Water Splash, Ice Shards, Impact Sparks, Shockwave Rings)

export class ParticleSystem {
    constructor() {
        this.particles = [];
        this.rings = [];
    }

    clear() {
        this.particles = [];
        this.rings = [];
    }

    spawnSplash(x, y, color = '#e8f1f5') {
        // Expanding water ripples
        this.rings.push({
            x, y,
            radius: 10,
            maxRadius: 68,
            life: 0.65,
            maxLife: 0.65,
            color: '#e8f1f5',
            lineWidth: 4
        });
        this.rings.push({
            x, y,
            radius: 6,
            maxRadius: 46,
            life: 0.45,
            maxLife: 0.45,
            color: '#93c5fd',
            lineWidth: 3
        });

        // Foam droplets
        for (let i = 0; i < 20; i++) {
            const ang = (Math.PI * 2 * i) / 20 + (Math.random() - 0.5) * 0.35;
            const spd = 75 + Math.random() * 140;
            this.particles.push({
                kind: 'drop',
                x, y,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                size: 4 + Math.random() * 5,
                life: 0.42 + Math.random() * 0.28,
                maxLife: 0.7,
                color: i % 4 === 0 ? color : (i % 2 === 0 ? '#ffffff' : '#bae6fd'),
                drag: 0.92
            });
        }
    }

    spawnIceBreak(x, y) {
        // Ice shards flying out from sunken hex tile
        for (let i = 0; i < 9; i++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 40 + Math.random() * 110;
            this.particles.push({
                kind: 'shard',
                x: x + (Math.random() - 0.5) * 26,
                y: y + (Math.random() - 0.5) * 26,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd - 20,
                size: 6 + Math.random() * 7,
                angle: Math.random() * Math.PI * 2,
                spin: (Math.random() - 0.5) * 9,
                life: 0.5 + Math.random() * 0.35,
                maxLife: 0.85,
                color: i % 2 === 0 ? '#f2efe6' : '#cfe3ec',
                drag: 0.94
            });
        }
        this.rings.push({
            x, y,
            radius: 14,
            maxRadius: 44,
            life: 0.45,
            maxLife: 0.45,
            color: '#bae6fd',
            lineWidth: 2.5
        });
    }

    spawnImpact(x, y, colorA = '#f59e0b', colorB = '#ffffff', intensity = 1) {
        const count = Math.round(10 + intensity * 8);
        for (let i = 0; i < count; i++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = (90 + Math.random() * 170) * Math.max(0.7, intensity);
            this.particles.push({
                kind: 'spark',
                x, y,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                size: 3.5 + Math.random() * 4.5,
                life: 0.22 + Math.random() * 0.18,
                maxLife: 0.4,
                color: i % 3 === 0 ? colorA : (i % 3 === 1 ? colorB : '#f59e0b'),
                drag: 0.88
            });
        }
        this.rings.push({
            x, y,
            radius: 8,
            maxRadius: 34 + intensity * 24,
            life: 0.24,
            maxLife: 0.24,
            color: '#f59e0b',
            lineWidth: 3.5
        });
    }

    spawnShockwave(x, y, maxRadius = 210) {
        this.rings.push({
            x, y,
            radius: 16,
            maxRadius,
            life: 0.38,
            maxLife: 0.38,
            color: '#ef4444',
            lineWidth: 6
        });
        this.rings.push({
            x, y,
            radius: 10,
            maxRadius: maxRadius * 0.72,
            life: 0.32,
            maxLife: 0.32,
            color: '#f59e0b',
            lineWidth: 4
        });
        for (let i = 0; i < 18; i++) {
            const ang = (Math.PI * 2 * i) / 18;
            const spd = 220 + Math.random() * 90;
            this.particles.push({
                kind: 'spark',
                x, y,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                size: 5,
                life: 0.3,
                maxLife: 0.3,
                color: i % 2 === 0 ? '#ef4444' : '#f59e0b',
                drag: 0.9
            });
        }
    }

    spawnIceSkid(x, y) {
        this.particles.push({
            kind: 'drop',
            x: x + (Math.random() - 0.5) * 10,
            y: y + (Math.random() - 0.5) * 10,
            vx: (Math.random() - 0.5) * 35,
            vy: (Math.random() - 0.5) * 35,
            size: 2.5 + Math.random() * 2.5,
            life: 0.22,
            maxLife: 0.22,
            color: '#ffffff',
            drag: 0.9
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
            const factor = Math.pow(p.drag, dt * 60);
            p.vx *= factor;
            p.vy *= factor;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            if (p.kind === 'shard') {
                p.angle += p.spin * dt;
            }
        }

        for (let i = this.rings.length - 1; i >= 0; i--) {
            const r = this.rings[i];
            r.life -= dt;
            if (r.life <= 0) {
                this.rings.splice(i, 1);
                continue;
            }
            const t = 1 - r.life / r.maxLife;
            r.radius = r.maxRadius * (0.18 + 0.82 * (1 - Math.pow(1 - t, 2)));
        }
    }

    draw(ctx) {
        // Draw rings
        for (const r of this.rings) {
            const alpha = Math.max(0, r.life / r.maxLife);
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.strokeStyle = r.color;
            ctx.lineWidth = r.lineWidth * (0.4 + 0.6 * alpha);
            ctx.beginPath();
            ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }

        // Draw particles
        for (const p of this.particles) {
            const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.translate(p.x, p.y);
            if (p.kind === 'shard') {
                ctx.rotate(p.angle);
                ctx.fillStyle = p.color;
                ctx.strokeStyle = '#11141b';
                ctx.lineWidth = 1.6;
                ctx.beginPath();
                ctx.moveTo(-p.size, -p.size * 0.45);
                ctx.lineTo(p.size * 0.7, -p.size * 0.7);
                ctx.lineTo(p.size * 0.9, p.size * 0.55);
                ctx.lineTo(-p.size * 0.4, p.size * 0.8);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
            } else if (p.kind === 'spark') {
                ctx.fillStyle = p.color;
                ctx.strokeStyle = '#11141b';
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.arc(0, 0, p.size * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
            } else {
                ctx.fillStyle = p.color;
                ctx.beginPath();
                ctx.arc(0, 0, p.size * (0.35 + 0.65 * alpha), 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        }
    }
}
