// Bomb, Explosion Flames, Chain Reaction (60ms), Kick Sliding & Remote Detonate

import { TILE } from './grid.js';

let nextBombId = 1;

export class BombManager {
    constructor() {
        this.bombs = [];
        this.flames = [];
    }

    clear() {
        this.bombs = [];
        this.flames = [];
    }

    countByOwner(slot) {
        let count = 0;
        for (const b of this.bombs) {
            if (b.ownerSlot === slot) count++;
        }
        return count;
    }

    getBombAt(col, row, ignoreBomb = null) {
        return this.bombs.find((b) => b !== ignoreBomb && b.col === col && b.row === row) || null;
    }

    placeBomb(owner, col, row, grid, players, isGhostThrow = false) {
        if (!grid.inPlayableBounds(col, row)) return null;
        if (grid.isSolid(col, row)) return null;
        if (this.getBombAt(col, row)) return null;

        if (!isGhostThrow && this.countByOwner(owner.slot) >= owner.maxBombs) {
            return null;
        }

        const center = grid.tileToPixelCenter(col, row);
        const passThroughIds = new Set();
        // Anyone currently overlapping this tile can exit it once
        for (const p of players) {
            if (p.state !== 'alive') continue;
            if (this.isPlayerOverlappingTile(p, col, row, grid)) {
                passThroughIds.add(p.slot);
            }
        }

        const isRemote = !isGhostThrow && owner.hasRemote;
        const bomb = {
            id: nextBombId++,
            ownerSlot: owner.slot,
            ownerColor: owner.color,
            col,
            row,
            x: center.x,
            y: center.y,
            fireRange: isGhostThrow ? 2 : owner.fireRange,
            timer: isRemote ? 5.0 : 2.4,
            maxTimer: isRemote ? 5.0 : 2.4,
            isRemote,
            isGhostThrow,
            chainTriggered: false,
            passThroughIds,
            slideDx: 0,
            slideDy: 0,
            slideSpeedTiles: 8.6,
            age: 0
        };

        this.bombs.push(bomb);
        return bomb;
    }

    isPlayerOverlappingTile(player, col, row, grid) {
        const ts = grid.tileSize;
        const tileLeft = grid.offsetX + col * ts;
        const tileRight = tileLeft + ts;
        const tileTop = grid.offsetY + row * ts;
        const tileBottom = tileTop + ts;
        const r = player.getHitRadius(ts);
        return (
            player.x + r > tileLeft + 1 &&
            player.x - r < tileRight - 1 &&
            player.y + r > tileTop + 1 &&
            player.y - r < tileBottom - 1
        );
    }

    isSolidForPlayer(col, row, player) {
        const b = this.getBombAt(col, row);
        if (!b) return false;
        return !b.passThroughIds.has(player.slot);
    }

    kickBomb(bomb, dx, dy, grid, players) {
        if (!bomb || (dx === 0 && dy === 0)) return false;
        if (bomb.slideDx !== 0 || bomb.slideDy !== 0) return false;

        const nextCol = bomb.col + dx;
        const nextRow = bomb.row + dy;
        if (!this.canSlideInto(nextCol, nextRow, bomb, grid, players)) {
            return false;
        }
        bomb.slideDx = dx;
        bomb.slideDy = dy;
        bomb.passThroughIds.clear();
        return true;
    }

    canSlideInto(col, row, selfBomb, grid, players) {
        if (!grid.inPlayableBounds(col, row)) return false;
        if (grid.isSolid(col, row)) return false;
        if (this.getBombAt(col, row, selfBomb)) return false;
        for (const p of players) {
            if (p.state !== 'alive') continue;
            const pt = grid.pixelToTile(p.x, p.y);
            if (pt.col === col && pt.row === row) return false;
        }
        return true;
    }

    detonateRemoteForOwner(slot, grid, players, callbacks) {
        // Detonate oldest bomb belonging to this owner
        const bomb = this.bombs.find((b) => b.ownerSlot === slot && !b.isGhostThrow);
        if (!bomb) return false;
        this.explodeBomb(bomb, grid, players, callbacks);
        return true;
    }

    removeAt(col, row) {
        const idx = this.bombs.findIndex((b) => b.col === col && b.row === row);
        if (idx !== -1) {
            this.bombs.splice(idx, 1);
            return true;
        }
        return false;
    }

    update(dt, grid, players, callbacks) {
        const ts = grid.tileSize;

        // 1. Update passThroughIds, sliding, and timers
        for (let i = this.bombs.length - 1; i >= 0; i--) {
            const b = this.bombs[i];
            b.age += dt;
            b.timer -= dt;

            // Update passThroughIds: once a player exits the tile, bomb becomes solid to them
            if (b.passThroughIds.size > 0) {
                for (const slot of Array.from(b.passThroughIds)) {
                    const p = players.find((pl) => pl.slot === slot);
                    if (!p || p.state !== 'alive' || !this.isPlayerOverlappingTile(p, b.col, b.row, grid)) {
                        b.passThroughIds.delete(slot);
                    }
                }
            }

            // Sliding kicked bomb
            if (b.slideDx !== 0 || b.slideDy !== 0) {
                const step = b.slideSpeedTiles * ts * dt;
                const nextX = b.x + b.slideDx * step;
                const nextY = b.y + b.slideDy * step;

                const curCenter = grid.tileToPixelCenter(b.col, b.row);
                const passedCenter =
                    (b.slideDx > 0 && nextX >= curCenter.x) ||
                    (b.slideDx < 0 && nextX <= curCenter.x) ||
                    (b.slideDy > 0 && nextY >= curCenter.y) ||
                    (b.slideDy < 0 && nextY <= curCenter.y);

                const aheadCol = b.col + b.slideDx;
                const aheadRow = b.row + b.slideDy;

                if (passedCenter && !this.canSlideInto(aheadCol, aheadRow, b, grid, players)) {
                    b.x = curCenter.x;
                    b.y = curCenter.y;
                    b.slideDx = 0;
                    b.slideDy = 0;
                } else {
                    b.x = nextX;
                    b.y = nextY;
                    const t = grid.pixelToTile(b.x, b.y);
                    if (t.col !== b.col || t.row !== b.row) {
                        b.col = t.col;
                        b.row = t.row;
                    }
                }
            } else {
                // Keep aligned with tile center (e.g. if canvas resized)
                const c = grid.tileToPixelCenter(b.col, b.row);
                b.x = c.x;
                b.y = c.y;
            }

            // Check if bomb hits an active flame -> chain reaction (60ms)
            if (!b.chainTriggered && this.hasFlameAt(b.col, b.row)) {
                b.chainTriggered = true;
                b.timer = Math.min(b.timer, 0.06);
            }
        }

        // 2. Detonate expired bombs
        const toExplode = this.bombs.filter((b) => b.timer <= 0);
        for (const b of toExplode) {
            if (this.bombs.includes(b)) {
                this.explodeBomb(b, grid, players, callbacks);
            }
        }

        // 3. Update active flames
        for (let i = this.flames.length - 1; i >= 0; i--) {
            this.flames[i].timer -= dt;
            if (this.flames[i].timer <= 0) {
                this.flames.splice(i, 1);
            }
        }
    }

    explodeBomb(bomb, grid, players, callbacks = {}) {
        const idx = this.bombs.indexOf(bomb);
        if (idx !== -1) this.bombs.splice(idx, 1);

        const flameDuration = 0.42;
        const originCol = bomb.col;
        const originRow = bomb.row;

        this.addFlame(originCol, originRow, 'center', flameDuration, bomb.ownerSlot);

        const dirs = [
            { dc: 1, dr: 0, kind: 'h', tip: 'right' },
            { dc: -1, dr: 0, kind: 'h', tip: 'left' },
            { dc: 0, dr: 1, kind: 'v', tip: 'down' },
            { dc: 0, dr: -1, kind: 'v', tip: 'up' }
        ];

        const destroyedSofts = [];

        for (const d of dirs) {
            for (let step = 1; step <= bomb.fireRange; step++) {
                const c = originCol + d.dc * step;
                const r = originRow + d.dr * step;
                if (!grid.inBounds(c, r)) break;

                const tile = grid.get(c, r);
                if (tile === TILE.HARD || tile === TILE.IRON) {
                    break;
                }

                if (tile === TILE.SOFT) {
                    grid.set(c, r, TILE.EMPTY);
                    destroyedSofts.push({ col: c, row: r });
                    this.addFlame(c, r, d.tip, flameDuration, bomb.ownerSlot);
                    break; // Destroys at most 1 soft wall per direction
                }

                // Check chain reaction on another bomb
                const otherBomb = this.getBombAt(c, r);
                if (otherBomb) {
                    otherBomb.chainTriggered = true;
                    otherBomb.timer = Math.min(otherBomb.timer, 0.06);
                    this.addFlame(c, r, step === bomb.fireRange ? d.tip : d.kind, flameDuration, bomb.ownerSlot);
                    break;
                }

                this.addFlame(c, r, step === bomb.fireRange ? d.tip : d.kind, flameDuration, bomb.ownerSlot);
            }
        }

        if (callbacks.onExplode) {
            callbacks.onExplode(bomb, destroyedSofts);
        }
    }

    addFlame(col, row, shape, duration, ownerSlot) {
        const existing = this.flames.find((f) => f.col === col && f.row === row);
        if (existing) {
            existing.timer = Math.max(existing.timer, duration);
            existing.maxTimer = Math.max(existing.maxTimer, duration);
            if (shape === 'center') existing.shape = 'center';
            return;
        }
        this.flames.push({
            col,
            row,
            shape,
            timer: duration,
            maxTimer: duration,
            ownerSlot
        });
    }

    hasFlameAt(col, row) {
        return this.flames.some((f) => f.col === col && f.row === row);
    }

    draw(ctx, grid) {
        const ts = grid.tileSize;

        // Draw bombs first
        for (const b of this.bombs) {
            this.drawBomb(ctx, b, ts);
        }

        // Draw flames on top
        for (const f of this.flames) {
            this.drawFlame(ctx, f, grid);
        }
    }

    drawBomb(ctx, b, ts) {
        const urgency = 1 - Math.max(0, b.timer / b.maxTimer);
        const pulseSpeed = 8 + urgency * 18;
        const scale = 1 + Math.sin(b.age * pulseSpeed) * (0.04 + urgency * 0.06);
        const radius = ts * 0.36 * scale;

        ctx.save();
        ctx.translate(b.x, b.y);

        // Ground shadow
        ctx.fillStyle = 'rgba(17, 20, 27, 0.25)';
        ctx.beginPath();
        ctx.ellipse(0, ts * 0.3, radius * 0.85, radius * 0.32, 0, 0, Math.PI * 2);
        ctx.fill();

        // Bomb body
        ctx.fillStyle = urgency > 0.72 && Math.floor(b.age * 16) % 2 === 0 ? '#dc2626' : '#1f2430';
        ctx.strokeStyle = '#11141b';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, ts * 0.04, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Owner color band/highlight
        ctx.fillStyle = b.ownerColor;
        ctx.beginPath();
        ctx.arc(-radius * 0.28, -radius * 0.22, radius * 0.26, 0, Math.PI * 2);
        ctx.fill();

        // Remote detonator indicator LED
        if (b.isRemote) {
            ctx.fillStyle = Math.floor(b.age * 8) % 2 === 0 ? '#a855f7' : '#f43f5e';
            ctx.strokeStyle = '#11141b';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.arc(0, ts * 0.04, radius * 0.28, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        }

        // Cap & fuse
        ctx.fillStyle = '#475569';
        ctx.strokeStyle = '#11141b';
        ctx.lineWidth = 2;
        ctx.fillRect(-radius * 0.24, -radius * 1.02, radius * 0.48, radius * 0.24);
        ctx.strokeRect(-radius * 0.24, -radius * 1.02, radius * 0.48, radius * 0.24);

        // Curved fuse
        ctx.strokeStyle = '#d6c7a9';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, -radius * 1.02);
        ctx.quadraticCurveTo(radius * 0.45, -radius * 1.4, radius * 0.65, -radius * 1.12);
        ctx.stroke();

        // Crisp spark star at fuse tip
        const sx = radius * 0.65;
        const sy = -radius * 1.12;
        const sparkR = radius * (0.24 + 0.1 * Math.sin(b.age * 28));
        ctx.fillStyle = Math.floor(b.age * 20) % 2 === 0 ? '#fde047' : '#f59e0b';
        ctx.strokeStyle = '#11141b';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(sx, sy, sparkR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.restore();
    }

    drawFlame(ctx, f, grid) {
        const ts = grid.tileSize;
        const x = grid.offsetX + f.col * ts;
        const y = grid.offsetY + f.row * ts;
        const ratio = Math.max(0, f.timer / f.maxTimer);
        const thickness = ts * (0.56 + 0.26 * Math.sin(ratio * Math.PI));
        const innerThick = thickness * 0.56;
        const pad = (ts - thickness) / 2;
        const innerPad = (ts - innerThick) / 2;

        ctx.save();
        ctx.fillStyle = '#ef4444';
        ctx.strokeStyle = '#11141b';
        ctx.lineWidth = 2.2;

        if (f.shape === 'center') {
            ctx.beginPath();
            ctx.roundRect(x + 2, y + 2, ts - 4, ts - 4, 10);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = '#f59e0b';
            ctx.beginPath();
            ctx.roundRect(x + ts * 0.16, y + ts * 0.16, ts * 0.68, ts * 0.68, 8);
            ctx.fill();

            ctx.fillStyle = '#fef08a';
            ctx.beginPath();
            ctx.arc(x + ts / 2, y + ts / 2, ts * 0.22 * (0.7 + 0.3 * ratio), 0, Math.PI * 2);
            ctx.fill();
        } else if (f.shape === 'h' || f.shape === 'left' || f.shape === 'right') {
            const rx = f.shape === 'left' ? x + 4 : x;
            const rw = f.shape === 'h' ? ts : ts - 4;
            ctx.beginPath();
            ctx.roundRect(rx, y + pad, rw, thickness, f.shape === 'h' ? 0 : 12);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = '#fde047';
            ctx.fillRect(rx + 2, y + innerPad, rw - 4, innerThick);
        } else {
            const ry = f.shape === 'up' ? y + 4 : y;
            const rh = f.shape === 'v' ? ts : ts - 4;
            ctx.beginPath();
            ctx.roundRect(x + pad, ry, thickness, rh, f.shape === 'v' ? 0 : 12);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = '#fde047';
            ctx.fillRect(x + innerPad, ry + 2, innerThick, rh - 4);
        }
        ctx.restore();
    }
}
