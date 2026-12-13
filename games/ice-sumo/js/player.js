// Ice Sumo — Sumo Fighter Entity (CHARGE 0..100%, Lunge, Buffs, Fall-in-Water)

export const ARCADE_COLORS = [
    { name: 'Blue',   hex: '#0ea5e9', dark: '#0369a1' },
    { name: 'Red',    hex: '#ef4444', dark: '#b91c1c' },
    { name: 'Green',  hex: '#22c55e', dark: '#15803d' },
    { name: 'Amber',  hex: '#f59e0b', dark: '#b45309' },
    { name: 'Purple', hex: '#8b5cf6', dark: '#6d28d9' },
    { name: 'Pink',   hex: '#ec4899', dark: '#be185d' }
];

export const CHARGE_MIN_TIME = 0.1;
export const CHARGE_MAX_TIME = 0.9;
export const DASH_COOLDOWN = 0.55;

export class SumoPlayer {
    constructor(config) {
        this.slot = config.slot;
        this.name = config.name || `Player ${config.slot}`;
        this.isAI = Boolean(config.isAI);
        this.colorIndex = config.colorIndex ?? (config.slot - 1) % ARCADE_COLORS.length;
        this.color = ARCADE_COLORS[this.colorIndex]?.hex || '#0ea5e9';
        this.colorDark = ARCADE_COLORS[this.colorIndex]?.dark || '#0369a1';

        this.score = config.score || 0;
        this.baseRadius = 23;
        this.radius = this.baseRadius;
        this.baseMass = 1.0;

        this.resetForRound(640, 360, 0);
    }

    resetForRound(x, y, angle = 0) {
        this.x = x;
        this.y = y;
        this.vx = 0;
        this.vy = 0;
        this.angle = angle;

        this.alive = true;
        this.falling = false;
        this.fallTimer = 0;
        this.fallScale = 1;

        this.charging = false;
        this.chargeTime = 0;
        this.chargePct = 0;
        this.dashCooldown = 0;
        this.dashActiveTimer = 0;
        this.dashPower = 0;

        // Input state (updated each frame from keyboard / phone / AI)
        this.inputVx = 0;
        this.inputVy = 0;
        this.chargeHeld = false;
        this.prevChargeHeld = false;

        // Active power-up buffs (seconds remaining)
        this.buffs = {
            heavy: 0,      // 2x mass for 5s
            shockwave: 0,  // next lunge also triggers shockwave (5s)
            anchor: 0      // anti-slip high traction + knockback resist (5s)
        };

        this.lastHitBy = null;
        this.hitFlash = 0;
        this.chargeTickAccum = 0;
    }

    getMass() {
        let m = this.baseMass;
        if (this.buffs.heavy > 0) m *= 2.0;
        if (this.buffs.anchor > 0) m *= 1.35;
        return m;
    }

    getRadius() {
        const heavyBonus = this.buffs.heavy > 0 ? 4.5 : 0;
        const chargeSwell = this.charging ? this.chargePct * 4.5 : 0;
        return this.baseRadius + heavyBonus + chargeSwell;
    }

    getActiveBuffInfo() {
        // Return the strongest/most recent active buff for controller HUD
        if (this.buffs.heavy > 0) return { type: 'heavy', remaining: Math.ceil(this.buffs.heavy) };
        if (this.buffs.anchor > 0) return { type: 'anchor', remaining: Math.ceil(this.buffs.anchor) };
        if (this.buffs.shockwave > 0) return { type: 'shockwave', remaining: Math.ceil(this.buffs.shockwave) };
        return null;
    }

    getActiveBuffList() {
        const list = [];
        if (this.buffs.heavy > 0) list.push({ type: 'heavy', remaining: Math.ceil(this.buffs.heavy) });
        if (this.buffs.shockwave > 0) list.push({ type: 'shockwave', remaining: Math.ceil(this.buffs.shockwave) });
        if (this.buffs.anchor > 0) list.push({ type: 'anchor', remaining: Math.ceil(this.buffs.anchor) });
        return list;
    }

    applyBuff(type, duration = 5.0) {
        if (type in this.buffs) {
            this.buffs[type] = duration;
        }
    }

    updateBuffs(dt) {
        if (this.buffs.heavy > 0) this.buffs.heavy = Math.max(0, this.buffs.heavy - dt);
        if (this.buffs.shockwave > 0) this.buffs.shockwave = Math.max(0, this.buffs.shockwave - dt);
        if (this.buffs.anchor > 0) this.buffs.anchor = Math.max(0, this.buffs.anchor - dt);
        if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);
        if (this.dashActiveTimer > 0) this.dashActiveTimer = Math.max(0, this.dashActiveTimer - dt);
        if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
    }

    startFalling() {
        if (this.falling || !this.alive) return;
        this.alive = false;
        this.falling = true;
        this.fallTimer = 0;
        this.charging = false;
        this.chargeTime = 0;
        this.chargePct = 0;
    }

    updateFalling(dt) {
        if (!this.falling) return;
        this.fallTimer += dt;
        this.x += this.vx * dt * 0.45;
        this.y += this.vy * dt * 0.45;
        this.vx *= Math.pow(0.88, dt * 60);
        this.vy *= Math.pow(0.88, dt * 60);
        this.fallScale = Math.max(0, 1 - this.fallTimer * 2.2);
        if (this.fallScale <= 0) {
            this.falling = false;
        }
    }

    draw(ctx) {
        if (!this.alive && !this.falling) return;

        const r = this.getRadius() * (this.falling ? this.fallScale : 1);
        if (r <= 1) return;

        ctx.save();
        ctx.translate(this.x, this.y);
        if (this.falling) {
            ctx.globalAlpha = Math.max(0, this.fallScale);
        }

        // Ground shadow on ice
        if (!this.falling) {
            ctx.fillStyle = 'rgba(17, 20, 27, 0.25)';
            ctx.beginPath();
            ctx.ellipse(0, r * 0.32 + 5, r * 0.96, r * 0.72, 0, 0, Math.PI * 2);
            ctx.fill();
        }

        // Anchor ring indicator
        if (this.buffs.anchor > 0 && !this.falling) {
            ctx.strokeStyle = '#0ea5e9';
            ctx.lineWidth = 3.5;
            ctx.setLineDash([6, 4]);
            ctx.beginPath();
            ctx.arc(0, 0, r + 9, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
        }

        // Shockwave ready indicator
        if (this.buffs.shockwave > 0 && !this.falling) {
            ctx.strokeStyle = '#ef4444';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(0, 0, r + 6, 0, Math.PI * 2);
            ctx.stroke();
        }

        // Charge radial gauge + directional launch arrow
        if (this.charging && !this.falling) {
            const pct = this.chargePct;
            // Background gauge arc
            ctx.strokeStyle = 'rgba(17, 20, 27, 0.35)';
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.arc(0, 0, r + 10, 0, Math.PI * 2);
            ctx.stroke();

            // Active charge arc
            ctx.strokeStyle = pct > 0.78 ? '#ef4444' : '#f59e0b';
            ctx.lineWidth = 5;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.arc(0, 0, r + 10, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
            ctx.stroke();

            // Crisp directional launch arrow
            const arrowLen = r + 16 + pct * 34;
            ctx.save();
            ctx.rotate(this.angle);
            ctx.fillStyle = pct > 0.78 ? '#ef4444' : '#f59e0b';
            ctx.strokeStyle = '#11141b';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.moveTo(r + 6, -5);
            ctx.lineTo(arrowLen - 11, -5);
            ctx.lineTo(arrowLen - 11, -12);
            ctx.lineTo(arrowLen + 4, 0);
            ctx.lineTo(arrowLen - 11, 12);
            ctx.lineTo(arrowLen - 11, 5);
            ctx.lineTo(r + 6, 5);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.restore();
        }

        // Main Sumo body circle
        ctx.save();
        ctx.rotate(this.angle);

        // Heavy armor outer steel ring
        if (this.buffs.heavy > 0) {
            ctx.fillStyle = '#475569';
            ctx.strokeStyle = '#11141b';
            ctx.lineWidth = 3.2;
            ctx.beginPath();
            ctx.arc(0, 0, r + 2.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        }

        // Base color body
        ctx.fillStyle = this.hitFlash > 0 ? '#ffffff' : this.color;
        ctx.strokeStyle = '#11141b';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Top highlight arc (matte tactile feel)
        ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.beginPath();
        ctx.arc(-r * 0.22, -r * 0.22, r * 0.45, 0, Math.PI * 2);
        ctx.fill();

        // Sumo mawashi / headband stripe across body
        ctx.fillStyle = this.colorDark;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.88, Math.PI * 0.65, Math.PI * 1.35);
        ctx.closePath();
        ctx.fill();

        // Forward eyes / fierce brow showing facing direction
        const eyeX = r * 0.38;
        const eyeY = r * 0.3;
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#11141b';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(eyeX, -eyeY, r * 0.2, 0, Math.PI * 2);
        ctx.arc(eyeX, eyeY, r * 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#11141b';
        ctx.beginPath();
        ctx.arc(eyeX + r * 0.06, -eyeY, r * 0.09, 0, Math.PI * 2);
        ctx.arc(eyeX + r * 0.06, eyeY, r * 0.09, 0, Math.PI * 2);
        ctx.fill();

        // Small hands pushing forward when dashing
        if (this.dashActiveTimer > 0) {
            ctx.fillStyle = '#f2efe6';
            ctx.strokeStyle = '#11141b';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.arc(r * 0.92, -r * 0.45, r * 0.24, 0, Math.PI * 2);
            ctx.arc(r * 0.92, r * 0.45, r * 0.24, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        }

        ctx.restore();

        // Slot badge (P1..P6) above player
        if (!this.falling) {
            ctx.font = '700 12px Arial, Helvetica, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            const label = `P${this.slot}`;
            const labelY = -r - 14;
            ctx.fillStyle = '#11141b';
            ctx.beginPath();
            ctx.roundRect(-16, labelY - 9, 32, 17, 5);
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.fillText(label, 0, labelY);
        }

        ctx.restore();
    }
}
