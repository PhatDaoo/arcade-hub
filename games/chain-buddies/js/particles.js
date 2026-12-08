// Canvas 2D Particles & Vector Emote Bubbles (Zero Neon Glow, Zero System Emojis)

export const EMOTE_MAP = {
    wave: 'wave',
    up: 'up',
    smile: 'smile',
    alert: 'alert'
};

export class ParticleSystem {
    constructor() {
        this.particles = [];
        this.confetti = [];
    }

    clear() {
        this.particles = [];
        this.confetti = [];
    }

    spawnDust(x, y, color = '#d6cfc0', count = 5) {
        for (let i = 0; i < count; i++) {
            const angle = -Math.PI * (0.15 + Math.random() * 0.7);
            const speed = 35 + Math.random() * 75;
            this.particles.push({
                x: x + (Math.random() - 0.5) * 14,
                y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed * 0.65,
                size: 4 + Math.random() * 4,
                color,
                life: 0.26 + Math.random() * 0.16,
                maxLife: 0.42,
                gravity: 220
            });
        }
    }

    spawnBurst(x, y, color = '#f59e0b', count = 12) {
        for (let i = 0; i < count; i++) {
            const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
            const speed = 70 + Math.random() * 140;
            this.particles.push({
                x,
                y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - 40,
                size: 5 + Math.random() * 4,
                color,
                life: 0.35 + Math.random() * 0.22,
                maxLife: 0.57,
                gravity: 420
            });
        }
    }

    spawnConfetti(worldWidth = 1200) {
        const colors = ['#ef4444', '#0ea5e9', '#f59e0b', '#22c55e', '#8b5cf6', '#ec4899'];
        for (let i = 0; i < 90; i++) {
            this.confetti.push({
                x: Math.random() * worldWidth,
                y: -20 - Math.random() * 180,
                vx: (Math.random() - 0.5) * 110,
                vy: 110 + Math.random() * 170,
                w: 8 + Math.random() * 6,
                h: 5 + Math.random() * 5,
                rot: Math.random() * Math.PI * 2,
                vrot: (Math.random() - 0.5) * 9,
                color: colors[i % colors.length],
                life: 3.2 + Math.random() * 1.4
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
            p.x += p.vx * dt;
            p.y += p.vy * dt;
        }

        for (let i = this.confetti.length - 1; i >= 0; i--) {
            const c = this.confetti[i];
            c.life -= dt;
            if (c.life <= 0) {
                this.confetti.splice(i, 1);
                continue;
            }
            c.x += c.vx * dt;
            c.y += c.vy * dt;
            c.rot += c.vrot * dt;
            c.vx *= 0.992;
        }
    }

    draw(ctx) {
        // Matte ink-outlined dust & burst squares/circles
        for (const p of this.particles) {
            const ratio = Math.max(0, p.life / p.maxLife);
            const r = p.size * ratio;
            if (r < 0.8) continue;
            ctx.fillStyle = p.color;
            ctx.strokeStyle = '#11141b';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.rect(p.x - r * 0.5, p.y - r * 0.5, r, r);
            ctx.fill();
            ctx.stroke();
        }

        // Matte ink-outlined confetti
        for (const c of this.confetti) {
            ctx.save();
            ctx.translate(c.x, c.y);
            ctx.rotate(c.rot);
            ctx.fillStyle = c.color;
            ctx.strokeStyle = '#11141b';
            ctx.lineWidth = 1.5;
            ctx.fillRect(-c.w * 0.5, -c.h * 0.5, c.w, c.h);
            ctx.strokeRect(-c.w * 0.5, -c.h * 0.5, c.w, c.h);
            ctx.restore();
        }
    }
}

/**
 * Draw a crisp Canvas 2D vector Emote/Ping bubble above a player (NO system emojis).
 */
export function drawEmoteBubble(ctx, cx, topY, rawIcon, timer) {
    if (timer <= 0) return;
    const type = EMOTE_MAP[rawIcon] || 'alert';
    const scale = timer > 1.75 ? 1 + (timer - 1.75) * 1.4 : Math.min(1, timer / 0.25);
    const bob = Math.sin(timer * 10) * 2.5;

    ctx.save();
    ctx.translate(cx, topY - 26 + bob);
    ctx.scale(scale, scale);

    // Speech bubble body with hard ink shadow
    const bw = 34;
    const bh = 28;
    ctx.fillStyle = '#11141b';
    roundRect(ctx, -bw / 2 + 2, -bh / 2 + 2, bw, bh, 8);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#11141b';
    ctx.lineWidth = 2.4;
    roundRect(ctx, -bw / 2, -bh / 2, bw, bh, 8);
    ctx.fill();
    ctx.stroke();

    // Pointer triangle
    ctx.beginPath();
    ctx.moveTo(-5, bh / 2 - 1);
    ctx.lineTo(0, bh / 2 + 6);
    ctx.lineTo(5, bh / 2 - 1);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.stroke();

    // Vector icon inside bubble
    ctx.strokeStyle = '#11141b';
    ctx.fillStyle = '#11141b';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (type === 'up') {
        // Bold Up Arrow
        ctx.strokeStyle = '#0ea5e9';
        ctx.beginPath();
        ctx.moveTo(0, 7);
        ctx.lineTo(0, -7);
        ctx.moveTo(-6, -1);
        ctx.lineTo(0, -7);
        ctx.lineTo(6, -1);
        ctx.stroke();
    } else if (type === 'alert') {
        // Bold Exclamation Mark
        ctx.strokeStyle = '#ef4444';
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.moveTo(0, -8);
        ctx.lineTo(0, 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 6.5, 1.8, 0, Math.PI * 2);
        ctx.fill();
    } else if (type === 'smile') {
        // Minimalist Ink Smiley Face
        ctx.beginPath();
        ctx.arc(-4.5, -2.5, 1.6, 0, Math.PI * 2);
        ctx.arc(4.5, -2.5, 1.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, 0.5, 6.5, 0.2 * Math.PI, 0.8 * Math.PI);
        ctx.stroke();
    } else {
        // 'wave' — stylized hand/flag wave lines
        ctx.strokeStyle = '#f59e0b';
        ctx.beginPath();
        ctx.moveTo(-6, 5);
        ctx.lineTo(-2, -6);
        ctx.moveTo(-1, 6);
        ctx.lineTo(2, -7);
        ctx.moveTo(4, 5);
        ctx.lineTo(6, -4);
        ctx.stroke();
        ctx.strokeStyle = '#11141b';
        ctx.beginPath();
        ctx.arc(-8, -3, 3, Math.PI * 0.7, Math.PI * 1.3);
        ctx.stroke();
    }

    ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
}
