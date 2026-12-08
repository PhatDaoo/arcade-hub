// Visual Effects System: Smoke Clouds, Sniper Shot Trails, Red Reveal Rings, Yellow Mark Rings, Strike Bursts
// 100% Canvas 2D — Tabletop Arcade Party Theme (Zero Neon Glow)

export class EffectsManager {
    constructor() {
        this.smokeClouds = [];
        this.shots = [];
        this.bursts = [];
        this.floatingTexts = [];
    }

    clear() {
        this.smokeClouds = [];
        this.shots = [];
        this.bursts = [];
        this.floatingTexts = [];
    }

    spawnSmoke(x, y, radius = 118, duration = 3.0) {
        const puffs = [];
        for (let i = 0; i < 14; i++) {
            const ang = (i / 14) * Math.PI * 2 + Math.random() * 0.4;
            const dist = Math.random() * radius * 0.62;
            puffs.push({
                ox: Math.cos(ang) * dist,
                oy: Math.sin(ang) * dist,
                r: radius * (0.34 + Math.random() * 0.24),
                phase: Math.random() * Math.PI * 2
            });
        }
        this.smokeClouds.push({
            x,
            y,
            radius,
            timeLeft: duration,
            maxTime: duration,
            puffs
        });
    }

    spawnSniperShot(x, y, hitType = 'miss') {
        this.shots.push({
            x,
            y,
            hitType, // 'spy' | 'civilian' | 'miss'
            timeLeft: 0.65,
            maxTime: 0.65
        });

        const color = hitType === 'spy' ? '#ef4444' : hitType === 'civilian' ? '#f59e0b' : '#9aa4b8';
        this.spawnBurst(x, y, color, hitType === 'spy' ? 16 : 9);
    }

    spawnBurst(x, y, color = '#ef4444', count = 12) {
        for (let i = 0; i < count; i++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 45 + Math.random() * 110;
            this.bursts.push({
                x,
                y,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                size: 3 + Math.random() * 4,
                color,
                timeLeft: 0.45 + Math.random() * 0.25,
                maxTime: 0.7
            });
        }
    }

    spawnFloatingText(x, y, text, color = '#ef4444') {
        this.floatingTexts.push({
            x,
            y,
            text,
            color,
            timeLeft: 1.4,
            maxTime: 1.4
        });
    }

    update(dt) {
        for (let i = this.smokeClouds.length - 1; i >= 0; i--) {
            this.smokeClouds[i].timeLeft -= dt;
            if (this.smokeClouds[i].timeLeft <= 0) {
                this.smokeClouds.splice(i, 1);
            }
        }

        for (let i = this.shots.length - 1; i >= 0; i--) {
            this.shots[i].timeLeft -= dt;
            if (this.shots[i].timeLeft <= 0) {
                this.shots.splice(i, 1);
            }
        }

        for (let i = this.bursts.length - 1; i >= 0; i--) {
            const b = this.bursts[i];
            b.x += b.vx * dt;
            b.y += b.vy * dt;
            b.vx *= 0.92;
            b.vy *= 0.92;
            b.timeLeft -= dt;
            if (b.timeLeft <= 0) {
                this.bursts.splice(i, 1);
            }
        }

        for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
            const ft = this.floatingTexts[i];
            ft.y -= 28 * dt;
            ft.timeLeft -= dt;
            if (ft.timeLeft <= 0) {
                this.floatingTexts.splice(i, 1);
            }
        }
    }

    /**
     * Draws red reveal rings (wrong strike penalty) and yellow sniper mark rings beneath/around characters.
     */
    drawCharacterRings(ctx, entities, timeSec) {
        for (const ent of entities) {
            if (!ent.alive) continue;

            // Yellow Sniper suspicion mark ring
            if (ent.marked) {
                ctx.save();
                ctx.strokeStyle = '#f59e0b';
                ctx.lineWidth = 3;
                ctx.setLineDash([6, 4]);
                ctx.beginPath();
                ctx.arc(ent.x, ent.y, 20, timeSec * 1.5, timeSec * 1.5 + Math.PI * 2);
                ctx.stroke();
                ctx.setLineDash([]);
                ctx.restore();
            }

            // Red reveal ring (Assassin Brawl wrong-strike penalty: 2.5s)
            if (ent.revealTimer > 0) {
                const pulse = 1 + Math.sin(timeSec * 14) * 0.12;
                ctx.save();
                ctx.fillStyle = 'rgba(239, 68, 68, 0.22)';
                ctx.strokeStyle = '#ef4444';
                ctx.lineWidth = 3.5;
                ctx.beginPath();
                ctx.arc(ent.x, ent.y, 23 * pulse, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();

                // Outer warning ring
                ctx.strokeStyle = '#11141b';
                ctx.lineWidth = 1.6;
                ctx.beginPath();
                ctx.arc(ent.x, ent.y, 26 * pulse, 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();
            }
        }
    }

    /**
     * Draws opaque matte smoke clouds over characters so Sniper/opponents cannot see inside.
     */
    drawSmokeClouds(ctx, timeSec) {
        for (const cloud of this.smokeClouds) {
            const fadeIn = Math.min(1, (cloud.maxTime - cloud.timeLeft) * 4);
            const fadeOut = Math.min(1, cloud.timeLeft * 1.6);
            const alpha = Math.min(fadeIn, fadeOut) * 0.94;

            ctx.save();
            ctx.globalAlpha = alpha;
            for (const p of cloud.puffs) {
                const driftX = Math.cos(timeSec * 1.4 + p.phase) * 5;
                const driftY = Math.sin(timeSec * 1.2 + p.phase) * 5;
                ctx.fillStyle = '#cfd5df';
                ctx.strokeStyle = '#475569';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(cloud.x + p.ox + driftX, cloud.y + p.oy + driftY, p.r, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
            }
            ctx.restore();
        }
    }

    /**
     * Draws bursts, sniper shot impacts, and floating alert callouts.
     */
    drawForegroundEffects(ctx) {
        // Particle bursts
        for (const b of this.bursts) {
            ctx.save();
            ctx.globalAlpha = Math.max(0, b.timeLeft / b.maxTime);
            ctx.fillStyle = b.color;
            ctx.strokeStyle = '#11141b';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.arc(b.x, b.y, b.size, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
        }

        // Sniper shot rings
        for (const s of this.shots) {
            const progress = 1 - s.timeLeft / s.maxTime;
            const radius = 8 + progress * 34;
            ctx.save();
            ctx.globalAlpha = 1 - progress;
            ctx.strokeStyle = s.hitType === 'spy' ? '#ef4444' : s.hitType === 'civilian' ? '#f59e0b' : '#475569';
            ctx.lineWidth = 3.5;
            ctx.beginPath();
            ctx.arc(s.x, s.y, radius, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }

        // Floating texts
        ctx.save();
        ctx.font = '700 15px Arial, Helvetica, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (const ft of this.floatingTexts) {
            ctx.globalAlpha = Math.min(1, ft.timeLeft * 1.5);
            ctx.lineWidth = 4;
            ctx.strokeStyle = '#11141b';
            ctx.strokeText(ft.text, ft.x, ft.y);
            ctx.fillStyle = ft.color;
            ctx.fillText(ft.text, ft.x, ft.y);
        }
        ctx.restore();
    }
}
