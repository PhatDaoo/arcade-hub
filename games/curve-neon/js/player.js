// Player entity: smooth curved steering, tactical gap generator, buffs/debuffs, Tabletop Arcade rendering

export const ARCADE_COLORS = [
    { name: 'Sky Blue', hex: '#0ea5e9' },
    { name: 'Coral Red', hex: '#ef4444' },
    { name: 'Leaf Green', hex: '#22c55e' },
    { name: 'Sunny Gold', hex: '#f59e0b' },
    { name: 'Grape Purple', hex: '#8b5cf6' },
    { name: 'Tangerine', hex: '#f97316' },
    { name: 'Hot Berry', hex: '#ec4899' },
    { name: 'Teal Mint', hex: '#14b8a6' }
];

export const BASE_SPEED = 148; // px / sec
export const BASE_TURN_RATE = 3.15; // rad / sec
export const BASE_RADIUS = 3.8; // px

export class Player {
    constructor(config) {
        this.slot = config.slot;
        this.name = config.name;
        this.colorIndex = config.colorIndex;
        this.color = ARCADE_COLORS[config.colorIndex]?.hex || '#0ea5e9';
        this.isAI = config.type === 'ai';
        this.score = 0;

        this.alive = true;
        this.x = 0;
        this.y = 0;
        this.prevX = 0;
        this.prevY = 0;
        this.angle = 0;

        // Tactical gap generator (every 1.8-3.2s, gap lasts 0.22s)
        this.gapCooldown = 2.0;
        this.gapTimer = 0;
        this.inGap = false;
        this.justWrapped = false;

        // Active status effects: Map<type, { type, label, tag, category, remaining, duration }>
        this.effects = new Map();

        // AI sensor cache for optional debug rendering
        this.lastRays = [];
    }

    resetForRound(x, y, angle) {
        this.alive = true;
        this.x = x;
        this.y = y;
        this.prevX = x;
        this.prevY = y;
        this.angle = angle;

        this.gapCooldown = 1.8 + Math.random() * 1.4;
        this.gapTimer = 0;
        this.inGap = false;
        this.justWrapped = false;
        this.effects.clear();
        this.lastRays = [];
    }

    addEffect(type, duration, category, label, tag = label) {
        this.effects.set(type, {
            type,
            label,
            tag,
            category,
            remaining: duration,
            duration
        });
    }

    hasEffect(type) {
        return this.effects.has(type);
    }

    getActiveEffectsList() {
        const list = [];
        for (const eff of this.effects.values()) {
            list.push({
                type: eff.type,
                label: eff.label,
                tag: eff.tag,
                category: eff.category,
                remaining: Number(eff.remaining.toFixed(1)),
                duration: eff.duration
            });
        }
        return list;
    }

    getCurrentSpeed() {
        let speed = BASE_SPEED;
        if (this.hasEffect('speedUp')) speed *= 1.42;
        if (this.hasEffect('speedSurge')) speed *= 1.62;
        return speed;
    }

    getCurrentTurnRate() {
        let rate = BASE_TURN_RATE;
        if (this.hasEffect('speedUp')) rate *= 1.15;
        if (this.hasEffect('speedSurge')) rate *= 0.88;
        return rate;
    }

    getCurrentRadius() {
        let radius = BASE_RADIUS;
        if (this.hasEffect('thinTrail')) radius *= 0.56;
        if (this.hasEffect('thickTrail')) radius *= 2.05;
        return radius;
    }

    /**
     * During the 3-second pre-round countdown, players can aim their starting arrow gently.
     */
    updateCountdown(dt, rawSteer) {
        if (!this.alive) return;
        this.angle += rawSteer * BASE_TURN_RATE * 0.55 * dt;
    }

    /**
     * Advances player physics, effects, gap timer, and boundary checks by fixed dt.
     */
    update(dt, rawSteer, arenaWidth, arenaHeight) {
        if (!this.alive) {
            return { hitWall: false, shouldDrawTrail: false, canCollideTrail: false };
        }

        // Update effect timers
        for (const [type, eff] of this.effects.entries()) {
            eff.remaining -= dt;
            if (eff.remaining <= 0) {
                this.effects.delete(type);
            }
        }

        // Apply Reverse Controls debuff
        const effectiveSteer = this.hasEffect('reverse') ? -rawSteer : rawSteer;

        const speed = this.getCurrentSpeed();
        const turnRate = this.getCurrentTurnRate();
        const radius = this.getCurrentRadius();

        this.angle += effectiveSteer * turnRate * dt;

        this.prevX = this.x;
        this.prevY = this.y;
        this.x += Math.cos(this.angle) * speed * dt;
        this.y += Math.sin(this.angle) * speed * dt;

        // Wall check / Wall Wrap handling
        this.justWrapped = false;
        const canWrap = this.hasEffect('wallWrap');

        if (canWrap) {
            if (this.x < 0) {
                this.x += arenaWidth;
                this.justWrapped = true;
            } else if (this.x >= arenaWidth) {
                this.x -= arenaWidth;
                this.justWrapped = true;
            }
            if (this.y < 0) {
                this.y += arenaHeight;
                this.justWrapped = true;
            } else if (this.y >= arenaHeight) {
                this.y -= arenaHeight;
                this.justWrapped = true;
            }
        } else {
            if (
                this.x < radius ||
                this.x > arenaWidth - radius ||
                this.y < radius ||
                this.y > arenaHeight - radius
            ) {
                this.x = Math.max(radius, Math.min(arenaWidth - radius, this.x));
                this.y = Math.max(radius, Math.min(arenaHeight - radius, this.y));
                return { hitWall: true, shouldDrawTrail: false, canCollideTrail: false };
            }
        }

        // Gap generator (1.8-3.2s solid -> 0.22s gap)
        if (this.inGap) {
            this.gapTimer -= dt;
            if (this.gapTimer <= 0) {
                this.inGap = false;
                this.gapCooldown = 1.8 + Math.random() * 1.4;
            }
        } else {
            this.gapCooldown -= dt;
            if (this.gapCooldown <= 0) {
                this.inGap = true;
                this.gapTimer = 0.22;
            }
        }

        const isGhost = this.hasEffect('ghost');
        return {
            hitWall: false,
            shouldDrawTrail: !this.inGap && !isGhost && !this.justWrapped,
            canCollideTrail: !isGhost
        };
    }

    renderHead(ctx, isCountdown = false, timeSec = 0) {
        const radius = this.getCurrentRadius();
        ctx.save();

        if (!this.alive) {
            // Crisp X crash marker on the tabletop board
            ctx.strokeStyle = '#14171f';
            ctx.globalAlpha = 0.55;
            ctx.lineWidth = 3.5;
            ctx.lineCap = 'round';
            const s = 5.5;
            ctx.beginPath();
            ctx.moveTo(this.x - s, this.y - s);
            ctx.lineTo(this.x + s, this.y + s);
            ctx.moveTo(this.x + s, this.y - s);
            ctx.lineTo(this.x - s, this.y + s);
            ctx.stroke();

            ctx.strokeStyle = this.color;
            ctx.globalAlpha = 0.9;
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.restore();
            return;
        }

        const isGhost = this.hasEffect('ghost');
        const isReversed = this.hasEffect('reverse');
        const isWallWrap = this.hasEffect('wallWrap');

        // Active status rings (crisp matte vector rings, no blur)
        if (isReversed) {
            const pulse = 0.55 + 0.45 * Math.sin(timeSec * 16);
            ctx.beginPath();
            ctx.arc(this.x, this.y, radius + 7, 0, Math.PI * 2);
            ctx.strokeStyle = `rgba(239, 68, 68, ${pulse})`;
            ctx.lineWidth = 2.6;
            ctx.stroke();
        }

        if (isWallWrap) {
            ctx.beginPath();
            ctx.setLineDash([4, 3]);
            ctx.arc(this.x, this.y, radius + 6, timeSec * 4, timeSec * 4 + Math.PI * 2);
            ctx.strokeStyle = '#16a34a';
            ctx.lineWidth = 2.2;
            ctx.stroke();
            ctx.setLineDash([]);
        }

        // Starting directional arrow + high-contrast name pill during 3s countdown
        if (isCountdown) {
            const arrowLen = 40;
            const tipX = this.x + Math.cos(this.angle) * arrowLen;
            const tipY = this.y + Math.sin(this.angle) * arrowLen;
            const headLen = 11;

            // Dark outline behind arrow for high contrast on light tabletop
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.strokeStyle = '#14171f';
            ctx.lineWidth = 6;
            ctx.beginPath();
            ctx.moveTo(this.x, this.y);
            ctx.lineTo(tipX, tipY);
            ctx.moveTo(tipX, tipY);
            ctx.lineTo(
                tipX - Math.cos(this.angle - 0.52) * headLen,
                tipY - Math.sin(this.angle - 0.52) * headLen
            );
            ctx.moveTo(tipX, tipY);
            ctx.lineTo(
                tipX - Math.cos(this.angle + 0.52) * headLen,
                tipY - Math.sin(this.angle + 0.52) * headLen
            );
            ctx.stroke();

            // Colored inner arrow
            ctx.strokeStyle = this.color;
            ctx.lineWidth = 3;
            ctx.stroke();

            // Dark pill name badge above spawn point
            ctx.font = '700 12px "Segoe UI", Arial, sans-serif';
            const textW = ctx.measureText(this.name).width;
            const pillW = textW + 14;
            const pillH = 20;
            const px = this.x - pillW / 2;
            const py = this.y - 34;

            ctx.fillStyle = '#14171f';
            ctx.beginPath();
            ctx.roundRect(px, py, pillW, pillH, 6);
            ctx.fill();

            ctx.fillStyle = '#ffffff';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(this.name, this.x, py + pillH / 2 + 0.5);
        }

        // Tactile board-game pawn/marble head
        ctx.globalAlpha = isGhost ? 0.45 : 1;

        // Crisp dark outline + solid color fill
        ctx.fillStyle = this.color;
        ctx.strokeStyle = '#14171f';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(this.x, this.y, radius + 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Crisp white highlight dot
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(this.x - radius * 0.25, this.y - radius * 0.25, Math.max(1.5, radius * 0.36), 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }
}
