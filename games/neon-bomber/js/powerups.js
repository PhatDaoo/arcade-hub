// 6 Power-up Types & Canvas 2D Tactile Icons (Zero Emoji)

export const POWERUP_TYPES = [
    { id: 'bomb', label: '+1 BOMB', color: '#0ea5e9', weight: 28 },
    { id: 'fire', label: '+1 FIRE', color: '#ef4444', weight: 28 },
    { id: 'speed', label: '+SPEED', color: '#f59e0b', weight: 20 },
    { id: 'kick', label: 'KICK BOMB', color: '#14b8a6', weight: 10 },
    { id: 'remote', label: 'REMOTE', color: '#8b5cf6', weight: 7 },
    { id: 'shield', label: 'SHIELD', color: '#22c55e', weight: 7 }
];

const TOTAL_WEIGHT = POWERUP_TYPES.reduce((acc, p) => acc + p.weight, 0);

export class PowerupManager {
    constructor() {
        this.items = [];
    }

    clear() {
        this.items = [];
    }

    trySpawn(col, row, chance = 0.38) {
        if (Math.random() > chance) return null;
        if (this.getAt(col, row)) return null;

        let roll = Math.random() * TOTAL_WEIGHT;
        let chosen = POWERUP_TYPES[0];
        for (const p of POWERUP_TYPES) {
            roll -= p.weight;
            if (roll <= 0) {
                chosen = p;
                break;
            }
        }

        const item = {
            col,
            row,
            type: chosen.id,
            label: chosen.label,
            color: chosen.color,
            age: 0,
            spawnGrace: 0.65 // Cannot be burned by the same blast that revealed it
        };
        this.items.push(item);
        return item;
    }

    getAt(col, row) {
        return this.items.find((it) => it.col === col && it.row === row) || null;
    }

    removeAt(col, row, respectGrace = false) {
        const idx = this.items.findIndex((it) => it.col === col && it.row === row);
        if (idx === -1) return false;
        if (respectGrace && this.items[idx].spawnGrace > 0) return false;
        this.items.splice(idx, 1);
        return true;
    }

    update(dt) {
        for (const it of this.items) {
            it.age += dt;
            if (it.spawnGrace > 0) it.spawnGrace = Math.max(0, it.spawnGrace - dt);
        }
    }

    applyToPlayer(player, item) {
        switch (item.type) {
            case 'bomb':
                player.maxBombs = Math.min(6, player.maxBombs + 1);
                break;
            case 'fire':
                player.fireRange = Math.min(7, player.fireRange + 1);
                break;
            case 'speed':
                player.speedLevel = Math.min(5, player.speedLevel + 1);
                break;
            case 'kick':
                player.hasKick = true;
                break;
            case 'remote':
                player.hasRemote = true;
                break;
            case 'shield':
                player.hasShield = true;
                break;
        }
    }

    draw(ctx, grid) {
        const ts = grid.tileSize;
        for (const it of this.items) {
            const center = grid.tileToPixelCenter(it.col, it.row);
            const bob = Math.sin(it.age * 5.2) * (ts * 0.045);
            const boxSize = ts * 0.72;
            const half = boxSize / 2;
            const x = center.x - half;
            const y = center.y - half + bob;

            ctx.save();
            // Ground shadow
            ctx.fillStyle = 'rgba(17, 20, 27, 0.22)';
            ctx.beginPath();
            ctx.ellipse(center.x, center.y + half * 0.85, half * 0.72, half * 0.26, 0, 0, Math.PI * 2);
            ctx.fill();

            // 3D tactile tile badge
            ctx.fillStyle = '#11141b';
            ctx.beginPath();
            ctx.roundRect(x, y + 3, boxSize, boxSize, 8);
            ctx.fill();

            ctx.fillStyle = it.color;
            ctx.strokeStyle = '#11141b';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.roundRect(x, y, boxSize, boxSize, 8);
            ctx.fill();
            ctx.stroke();

            // Inner white/cream plate
            const pad = boxSize * 0.14;
            ctx.fillStyle = '#f8f6f0';
            ctx.beginPath();
            ctx.roundRect(x + pad, y + pad, boxSize - pad * 2, boxSize - pad * 2, 5);
            ctx.fill();

            // Draw crisp Canvas 2D icon
            ctx.translate(center.x, center.y + bob);
            this.drawIcon(ctx, it.type, boxSize * 0.34, it.color);
            ctx.restore();
        }
    }

    drawIcon(ctx, type, r, color) {
        ctx.strokeStyle = '#11141b';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        if (type === 'bomb') {
            ctx.fillStyle = '#1e222b';
            ctx.beginPath();
            ctx.arc(-r * 0.1, r * 0.16, r * 0.65, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            // Fuse
            ctx.beginPath();
            ctx.moveTo(r * 0.25, -r * 0.32);
            ctx.quadraticCurveTo(r * 0.55, -r * 0.78, r * 0.78, -r * 0.52);
            ctx.stroke();
            // Spark
            ctx.fillStyle = '#f59e0b';
            ctx.beginPath();
            ctx.arc(r * 0.8, -r * 0.52, r * 0.22, 0, Math.PI * 2);
            ctx.fill();
        } else if (type === 'fire') {
            ctx.fillStyle = '#ef4444';
            ctx.beginPath();
            ctx.moveTo(0, -r * 0.85);
            ctx.bezierCurveTo(r * 0.7, -r * 0.2, r * 0.75, r * 0.65, 0, r * 0.82);
            ctx.bezierCurveTo(-r * 0.75, r * 0.65, -r * 0.7, -r * 0.2, 0, -r * 0.85);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#fde047';
            ctx.beginPath();
            ctx.arc(0, r * 0.26, r * 0.28, 0, Math.PI * 2);
            ctx.fill();
        } else if (type === 'speed') {
            ctx.fillStyle = '#f59e0b';
            ctx.beginPath();
            ctx.moveTo(r * 0.15, -r * 0.85);
            ctx.lineTo(-r * 0.65, r * 0.1);
            ctx.lineTo(0, r * 0.1);
            ctx.lineTo(-r * 0.18, r * 0.85);
            ctx.lineTo(r * 0.65, -r * 0.1);
            ctx.lineTo(0, -r * 0.1);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
        } else if (type === 'kick') {
            // Boot + motion lines
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.moveTo(-r * 0.65, -r * 0.55);
            ctx.lineTo(-r * 0.05, -r * 0.55);
            ctx.lineTo(-r * 0.05, r * 0.1);
            ctx.lineTo(r * 0.72, r * 0.22);
            ctx.lineTo(r * 0.72, r * 0.65);
            ctx.lineTo(-r * 0.65, r * 0.65);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
        } else if (type === 'remote') {
            // Detonator box + antenna + red button
            ctx.fillStyle = '#303746';
            ctx.beginPath();
            ctx.roundRect(-r * 0.52, -r * 0.25, r * 1.04, r * 1.0, 3);
            ctx.fill();
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(0, -r * 0.25);
            ctx.lineTo(0, -r * 0.78);
            ctx.stroke();
            ctx.fillStyle = '#ef4444';
            ctx.beginPath();
            ctx.arc(0, r * 0.25, r * 0.24, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        } else if (type === 'shield') {
            ctx.fillStyle = '#22c55e';
            ctx.beginPath();
            ctx.moveTo(0, -r * 0.82);
            ctx.lineTo(r * 0.72, -r * 0.48);
            ctx.lineTo(r * 0.62, r * 0.24);
            ctx.lineTo(0, r * 0.84);
            ctx.lineTo(-r * 0.62, r * 0.24);
            ctx.lineTo(-r * 0.72, -r * 0.48);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
        }
    }
}
