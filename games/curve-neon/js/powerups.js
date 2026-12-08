// 3-Color Arcade Power-Up Tokens with Custom Canvas2D Vector Glyphs (Zero Emojis)

export const POWERUP_DEFS = [
    // GREEN — Self Buffs
    {
        type: 'speedUp',
        category: 'self',
        color: '#22c55e',
        rimColor: '#15803d',
        tag: 'SPD',
        label: 'SPEED UP',
        duration: 4.0,
        weight: 1.2
    },
    {
        type: 'thinTrail',
        category: 'self',
        color: '#22c55e',
        rimColor: '#15803d',
        tag: 'THIN',
        label: 'THIN TRAIL',
        duration: 5.0,
        weight: 1.0
    },
    {
        type: 'ghost',
        category: 'self',
        color: '#22c55e',
        rimColor: '#15803d',
        tag: 'GHOST',
        label: 'GHOST',
        duration: 3.0,
        weight: 1.0
    },
    {
        type: 'wallWrap',
        category: 'self',
        color: '#22c55e',
        rimColor: '#15803d',
        tag: 'WRAP',
        label: 'WALL WRAP',
        duration: 6.0,
        weight: 1.1
    },

    // RED — Enemy Debuffs
    {
        type: 'reverse',
        category: 'debuff',
        color: '#ef4444',
        rimColor: '#b91c1c',
        tag: 'REV',
        label: 'REVERSE',
        duration: 4.0,
        weight: 1.2
    },
    {
        type: 'thickTrail',
        category: 'debuff',
        color: '#ef4444',
        rimColor: '#b91c1c',
        tag: 'THICK',
        label: 'THICK TRAIL',
        duration: 5.0,
        weight: 1.0
    },
    {
        type: 'speedSurge',
        category: 'debuff',
        color: '#ef4444',
        rimColor: '#b91c1c',
        tag: 'SURGE',
        label: 'SPEED SURGE',
        duration: 3.5,
        weight: 1.0
    },

    // BLUE — Global
    {
        type: 'clearBoard',
        category: 'global',
        color: '#0ea5e9',
        rimColor: '#0369a1',
        tag: 'CLEAR',
        label: 'CLEAR BOARD',
        duration: 0,
        weight: 1.1
    }
];

const TOTAL_WEIGHT = POWERUP_DEFS.reduce((acc, p) => acc + p.weight, 0);

export class PowerupManager {
    constructor(width, height) {
        this.width = width;
        this.height = height;
        this.enabled = true;
        this.orbs = [];
        this.spawnTimer = 2.6;
        this.maxOrbs = 5;
        this.orbRadius = 18;
    }

    reset(enabled = true) {
        this.enabled = enabled;
        this.orbs = [];
        this.spawnTimer = 2.5 + Math.random() * 1.5;
    }

    _pickRandomDef() {
        let r = Math.random() * TOTAL_WEIGHT;
        for (const def of POWERUP_DEFS) {
            r -= def.weight;
            if (r <= 0) return def;
        }
        return POWERUP_DEFS[0];
    }

    spawnOrb(players) {
        const margin = 72;
        let bestX = this.width / 2;
        let bestY = this.height / 2;

        for (let attempt = 0; attempt < 12; attempt++) {
            const cx = margin + Math.random() * (this.width - margin * 2);
            const cy = margin + Math.random() * (this.height - margin * 2);
            let ok = true;

            for (const p of players) {
                if (!p.alive) continue;
                if (Math.hypot(p.x - cx, p.y - cy) < 92) {
                    ok = false;
                    break;
                }
            }
            if (ok) {
                for (const o of this.orbs) {
                    if (Math.hypot(o.x - cx, o.y - cy) < 78) {
                        ok = false;
                        break;
                    }
                }
            }
            if (ok) {
                bestX = cx;
                bestY = cy;
                break;
            }
        }

        const def = this._pickRandomDef();
        this.orbs.push({
            x: bestX,
            y: bestY,
            radius: this.orbRadius,
            age: 0,
            ...def
        });
    }

    update(dt, players, collisionArena, particles, onPickup) {
        if (!this.enabled) return;

        this.spawnTimer -= dt;
        if (this.spawnTimer <= 0 && this.orbs.length < this.maxOrbs) {
            this.spawnOrb(players);
            this.spawnTimer = 3.4 + Math.random() * 2.2;
        }

        for (let i = this.orbs.length - 1; i >= 0; i--) {
            const orb = this.orbs[i];
            orb.age += dt;

            let picker = null;
            for (const p of players) {
                if (!p.alive) continue;
                const dist = Math.hypot(p.x - orb.x, p.y - orb.y);
                if (dist <= orb.radius + p.getCurrentRadius() + 3) {
                    picker = p;
                    break;
                }
            }

            if (picker) {
                this.orbs.splice(i, 1);
                const affected = this._applyOrb(orb, picker, players, collisionArena, particles);
                if (onPickup) {
                    onPickup(picker, orb, affected);
                }
            }
        }
    }

    _applyOrb(orb, picker, players, collisionArena, particles) {
        particles.spawnPickup(orb.x, orb.y, orb.color);
        const affected = [];

        if (orb.category === 'self') {
            picker.addEffect(orb.type, orb.duration, orb.category, orb.label, orb.tag);
            affected.push(picker);
        } else if (orb.category === 'debuff') {
            for (const p of players) {
                if (p.alive && p.slot !== picker.slot) {
                    p.addEffect(orb.type, orb.duration, orb.category, orb.label, orb.tag);
                    affected.push(p);
                }
            }
        } else if (orb.category === 'global') {
            if (orb.type === 'clearBoard') {
                collisionArena.clear();
                particles.spawnBoardClear('#0ea5e9');
            }
        }

        return affected;
    }

    /**
     * Draws custom geometric Canvas2D vector glyph centered at (0, 0) for each power-up type.
     */
    _drawGlyph(ctx, type, s) {
        ctx.strokeStyle = '#ffffff';
        ctx.fillStyle = '#ffffff';
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.lineWidth = Math.max(2, s * 0.15);

        switch (type) {
            case 'speedUp': {
                // Double forward chevrons >>
                for (const ox of [-s * 0.24, s * 0.18]) {
                    ctx.beginPath();
                    ctx.moveTo(ox - s * 0.2, -s * 0.34);
                    ctx.lineTo(ox + s * 0.18, 0);
                    ctx.lineTo(ox - s * 0.2, s * 0.34);
                    ctx.stroke();
                }
                break;
            }
            case 'speedSurge': {
                // Triple sharp chevrons >>>
                ctx.lineWidth = Math.max(1.8, s * 0.13);
                for (const ox of [-s * 0.34, 0, s * 0.34]) {
                    ctx.beginPath();
                    ctx.moveTo(ox - s * 0.15, -s * 0.3);
                    ctx.lineTo(ox + s * 0.14, 0);
                    ctx.lineTo(ox - s * 0.15, s * 0.3);
                    ctx.stroke();
                }
                break;
            }
            case 'thinTrail': {
                // Slim center bar with inward pinch arrows >|<
                ctx.beginPath();
                ctx.moveTo(0, -s * 0.42);
                ctx.lineTo(0, s * 0.42);
                ctx.stroke();
                // Left inward chevron
                ctx.beginPath();
                ctx.moveTo(-s * 0.46, -s * 0.22);
                ctx.lineTo(-s * 0.22, 0);
                ctx.lineTo(-s * 0.46, s * 0.22);
                ctx.stroke();
                // Right inward chevron
                ctx.beginPath();
                ctx.moveTo(s * 0.46, -s * 0.22);
                ctx.lineTo(s * 0.22, 0);
                ctx.lineTo(s * 0.46, s * 0.22);
                ctx.stroke();
                break;
            }
            case 'thickTrail': {
                // Thick solid bar with outward arrows <■>
                ctx.fillRect(-s * 0.16, -s * 0.38, s * 0.32, s * 0.76);
                ctx.beginPath();
                ctx.moveTo(-s * 0.28, -s * 0.22);
                ctx.lineTo(-s * 0.48, 0);
                ctx.lineTo(-s * 0.28, s * 0.22);
                ctx.stroke();
                ctx.beginPath();
                ctx.moveTo(s * 0.28, -s * 0.22);
                ctx.lineTo(s * 0.48, 0);
                ctx.lineTo(s * 0.28, s * 0.22);
                ctx.stroke();
                break;
            }
            case 'ghost': {
                // Dashed hollow ring + inner dot
                ctx.setLineDash([s * 0.22, s * 0.18]);
                ctx.beginPath();
                ctx.arc(0, 0, s * 0.4, 0, Math.PI * 2);
                ctx.stroke();
                ctx.setLineDash([]);
                ctx.beginPath();
                ctx.arc(0, 0, s * 0.13, 0, Math.PI * 2);
                ctx.fill();
                break;
            }
            case 'wallWrap': {
                // Two vertical portal walls with wrap-through arrow
                ctx.beginPath();
                ctx.moveTo(-s * 0.42, -s * 0.36);
                ctx.lineTo(-s * 0.42, s * 0.36);
                ctx.moveTo(s * 0.42, -s * 0.36);
                ctx.lineTo(s * 0.42, s * 0.36);
                ctx.stroke();
                // Arrow crossing right
                ctx.beginPath();
                ctx.moveTo(-s * 0.26, 0);
                ctx.lineTo(s * 0.26, 0);
                ctx.moveTo(s * 0.06, -s * 0.2);
                ctx.lineTo(s * 0.26, 0);
                ctx.lineTo(s * 0.06, s * 0.2);
                ctx.stroke();
                break;
            }
            case 'reverse': {
                // Opposing horizontal swap arrows
                // Top arrow ->
                ctx.beginPath();
                ctx.moveTo(-s * 0.38, -s * 0.18);
                ctx.lineTo(s * 0.36, -s * 0.18);
                ctx.moveTo(s * 0.16, -s * 0.36);
                ctx.lineTo(s * 0.36, -s * 0.18);
                ctx.lineTo(s * 0.16, 0);
                ctx.stroke();
                // Bottom arrow <-
                ctx.beginPath();
                ctx.moveTo(s * 0.38, s * 0.2);
                ctx.lineTo(-s * 0.36, s * 0.2);
                ctx.moveTo(-s * 0.16, s * 0.02);
                ctx.lineTo(-s * 0.36, s * 0.2);
                ctx.lineTo(-s * 0.16, s * 0.38);
                ctx.stroke();
                break;
            }
            case 'clearBoard': {
                // 4-point clean board-wipe diamond burst
                const outer = s * 0.48;
                const inner = s * 0.14;
                ctx.beginPath();
                ctx.moveTo(0, -outer);
                ctx.lineTo(inner, -inner);
                ctx.lineTo(outer, 0);
                ctx.lineTo(inner, inner);
                ctx.lineTo(0, outer);
                ctx.lineTo(-inner, inner);
                ctx.lineTo(-outer, 0);
                ctx.lineTo(-inner, -inner);
                ctx.closePath();
                ctx.fill();
                break;
            }
            default:
                break;
        }
    }

    render(ctx, timeSec) {
        if (!this.enabled || this.orbs.length === 0) return;

        ctx.save();
        for (const orb of this.orbs) {
            const scaleIn = Math.min(1, orb.age / 0.22);
            const bob = Math.sin(timeSec * 4.5 + orb.x * 0.05) * 1.5;
            const r = orb.radius * scaleIn;
            const cx = orb.x;
            const cy = orb.y + bob;

            // Tabletop 3D token drop shadow (hard matte shadow, no blur)
            ctx.beginPath();
            ctx.arc(cx, cy + 3.5, r, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(20, 23, 31, 0.24)';
            ctx.fill();

            // 3D bottom rim
            ctx.beginPath();
            ctx.arc(cx, cy + 2, r, 0, Math.PI * 2);
            ctx.fillStyle = orb.rimColor;
            ctx.fill();

            // Main colored arcade token disc
            ctx.beginPath();
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
            ctx.fillStyle = orb.color;
            ctx.fill();
            ctx.lineWidth = 2.4;
            ctx.strokeStyle = '#14171f';
            ctx.stroke();

            // Subtle inner bevel ring
            ctx.beginPath();
            ctx.arc(cx, cy, r * 0.78, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
            ctx.lineWidth = 1.2;
            ctx.stroke();

            // Custom Canvas2D vector glyph
            ctx.save();
            ctx.translate(cx, cy);
            this._drawGlyph(ctx, orb.type, r);
            ctx.restore();
        }
        ctx.restore();
    }
}
