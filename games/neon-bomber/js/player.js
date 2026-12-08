// Player Entity: Grid Movement + Smooth Corner Assist (<=38%), Shield, Ghost Revenge

export const PLAYER_COLORS = [
    { name: 'Crimson', fill: '#ef4444', dark: '#b91c1c', light: '#fca5a5' },
    { name: 'Sky', fill: '#0ea5e9', dark: '#0369a1', light: '#7dd3fc' },
    { name: 'Emerald', fill: '#22c55e', dark: '#15803d', light: '#86efac' },
    { name: 'Amber', fill: '#f59e0b', dark: '#b45309', light: '#fde68a' },
    { name: 'Violet', fill: '#8b5cf6', dark: '#6d28d9', light: '#c4b5fd' },
    { name: 'Pink', fill: '#ec4899', dark: '#be185d', light: '#f9a8d4' }
];

const DIR_VEC = {
    up: { dx: 0, dy: -1 },
    down: { dx: 0, dy: 1 },
    left: { dx: -1, dy: 0 },
    right: { dx: 1, dy: 0 }
};

export class Player {
    constructor(config, spawnTile, grid) {
        this.slot = config.slot;
        this.name = config.name;
        this.isAI = config.type === 'ai';
        this.colorIndex = config.colorIndex;
        const palette = PLAYER_COLORS[this.colorIndex] || PLAYER_COLORS[0];
        this.color = palette.fill;
        this.colorDark = palette.dark;
        this.colorLight = palette.light;

        this.score = config.score || 0;
        this.resetForRound(spawnTile, grid);
    }

    resetForRound(spawnTile, grid) {
        const c = grid.tileToPixelCenter(spawnTile.col, spawnTile.row);
        this.x = c.x;
        this.y = c.y;
        this.facing = 'down';
        this.state = 'alive'; // 'alive' | 'ghost' | 'dead'

        // Stats
        this.maxBombs = 1;
        this.fireRange = 2;
        this.speedLevel = 1;
        this.hasKick = false;
        this.hasRemote = false;
        this.hasShield = false;
        this.invulnTimer = 0;

        // Ghost Revenge state
        this.ghostCooldown = 0;

        // Animation & input edge triggers
        this.walkCycle = 0;
        this.prevBombBtn = false;
        this.prevSpecialBtn = false;
    }

    getHitRadius(tileSize) {
        return tileSize * 0.35;
    }

    getSpeedPixels(tileSize) {
        // Base 3.35 tiles/sec + 0.42 per speed level
        return (3.35 + (this.speedLevel - 1) * 0.42) * tileSize;
    }

    isBlockedTile(col, row, grid, bombManager) {
        if (grid.isSolid(col, row)) return true;
        if (bombManager.isSolidForPlayer(col, row, this)) return true;
        return false;
    }

    update(dt, moveDir, bombBtn, specialBtn, grid, bombManager, players, callbacks = {}) {
        if (this.invulnTimer > 0) {
            this.invulnTimer = Math.max(0, this.invulnTimer - dt);
        }

        const bombJustPressed = bombBtn && !this.prevBombBtn;
        const specialJustPressed = specialBtn && !this.prevSpecialBtn;
        this.prevBombBtn = bombBtn;
        this.prevSpecialBtn = specialBtn;

        if (this.state === 'dead') return;

        if (this.state === 'ghost') {
            this.updateGhost(dt, moveDir, bombJustPressed || specialJustPressed, grid, bombManager, players, callbacks);
            return;
        }

        // ALIVE movement with Corner Assist (<= 38% tile offset)
        if (moveDir && DIR_VEC[moveDir]) {
            this.facing = moveDir;
            this.walkCycle += dt * (8 + this.speedLevel * 1.2);
            const { dx, dy } = DIR_VEC[moveDir];
            this.moveWithCornerAssist(dt, dx, dy, grid, bombManager, players, callbacks);
        }

        // Bomb placement
        if (bombJustPressed) {
            const tile = grid.pixelToTile(this.x, this.y);
            const placed = bombManager.placeBomb(this, tile.col, tile.row, grid, players, false);
            if (placed && callbacks.onBombPlaced) {
                callbacks.onBombPlaced(this, placed);
            }
        }

        // Remote Detonate
        if (specialJustPressed && this.hasRemote) {
            const detonated = bombManager.detonateRemoteForOwner(this.slot, grid, players, callbacks);
            if (detonated && callbacks.onRemoteDetonate) {
                callbacks.onRemoteDetonate(this);
            }
        }
    }

    moveWithCornerAssist(dt, dx, dy, grid, bombManager, players, callbacks) {
        const ts = grid.tileSize;
        const speed = this.getSpeedPixels(ts);
        const step = speed * dt;
        const curTile = grid.pixelToTile(this.x, this.y);
        const center = grid.tileToPixelCenter(curTile.col, curTile.row);
        const assistThreshold = ts * 0.38;

        // Kick check if moving into a solid bomb directly ahead
        const aheadCol = curTile.col + dx;
        const aheadRow = curTile.row + dy;
        const aheadBomb = bombManager.getBombAt(aheadCol, aheadRow);
        if (aheadBomb && !aheadBomb.passThroughIds.has(this.slot) && this.hasKick) {
            const distToBombEdge =
                dx !== 0
                    ? Math.abs(aheadBomb.x - this.x) - ts * 0.85
                    : Math.abs(aheadBomb.y - this.y) - ts * 0.85;
            if (distToBombEdge <= step + ts * 0.08) {
                if (bombManager.kickBomb(aheadBomb, dx, dy, grid, players)) {
                    if (callbacks.onBombKicked) callbacks.onBombKicked(this, aheadBomb);
                }
            }
        }

        // Try direct movement first
        const targetX = this.x + dx * step;
        const targetY = this.y + dy * step;

        if (!this.collidesAt(targetX, targetY, grid, bombManager)) {
            this.x = targetX;
            this.y = targetY;
            // Subtle corridor centering while walking freely
            if (dx !== 0 && Math.abs(this.y - center.y) < ts * 0.14) {
                this.y += (center.y - this.y) * Math.min(1, dt * 14);
            } else if (dy !== 0 && Math.abs(this.x - center.x) < ts * 0.14) {
                this.x += (center.x - this.x) * Math.min(1, dt * 14);
            }
            return;
        }

        // CORNER ASSIST:
        // Case A: The tile directly ahead in current lane is OPEN, but our perpendicular offset grazes a pillar.
        if (!this.isBlockedTile(aheadCol, aheadRow, grid, bombManager)) {
            if (dx !== 0) {
                const diffY = center.y - this.y;
                if (Math.abs(diffY) <= assistThreshold) {
                    const nudge = Math.sign(diffY) * Math.min(Math.abs(diffY), step * 1.15);
                    if (!this.collidesAt(this.x, this.y + nudge, grid, bombManager)) {
                        this.y += nudge;
                        if (!this.collidesAt(this.x + dx * step * 0.6, this.y, grid, bombManager)) {
                            this.x += dx * step * 0.6;
                        }
                        return;
                    }
                }
            } else if (dy !== 0) {
                const diffX = center.x - this.x;
                if (Math.abs(diffX) <= assistThreshold) {
                    const nudge = Math.sign(diffX) * Math.min(Math.abs(diffX), step * 1.15);
                    if (!this.collidesAt(this.x + nudge, this.y, grid, bombManager)) {
                        this.x += nudge;
                        if (!this.collidesAt(this.x, this.y + dy * step * 0.6, grid, bombManager)) {
                            this.y += dy * step * 0.6;
                        }
                        return;
                    }
                }
            }
        } else {
            // Case B: Tile directly ahead is a pillar/wall, check adjacent perpendicular corridor within <= 38%
            if (dx !== 0) {
                const offsetY = this.y - center.y;
                const side = offsetY < 0 ? -1 : 1;
                const sideRow = curTile.row + side;
                const distToEdge = ts * 0.5 - Math.abs(offsetY);
                if (
                    Math.abs(offsetY) > ts * 0.05 &&
                    distToEdge <= assistThreshold &&
                    !this.isBlockedTile(curTile.col, sideRow, grid, bombManager) &&
                    !this.isBlockedTile(aheadCol, sideRow, grid, bombManager)
                ) {
                    const nudgeY = side * step * 0.95;
                    if (!this.collidesAt(this.x, this.y + nudgeY, grid, bombManager)) {
                        this.y += nudgeY;
                        return;
                    }
                }
            } else if (dy !== 0) {
                const offsetX = this.x - center.x;
                const side = offsetX < 0 ? -1 : 1;
                const sideCol = curTile.col + side;
                const distToEdge = ts * 0.5 - Math.abs(offsetX);
                if (
                    Math.abs(offsetX) > ts * 0.05 &&
                    distToEdge <= assistThreshold &&
                    !this.isBlockedTile(sideCol, curTile.row, grid, bombManager) &&
                    !this.isBlockedTile(sideCol, aheadRow, grid, bombManager)
                ) {
                    const nudgeX = side * step * 0.95;
                    if (!this.collidesAt(this.x + nudgeX, this.y, grid, bombManager)) {
                        this.x += nudgeX;
                        return;
                    }
                }
            }
        }

        // Slide flush up to the blocking tile edge
        if (dx !== 0) {
            const flushX = center.x + dx * (ts * 0.5 - this.getHitRadius(ts) - 0.5);
            if ((dx > 0 && flushX > this.x) || (dx < 0 && flushX < this.x)) {
                if (!this.collidesAt(flushX, this.y, grid, bombManager)) {
                    this.x = flushX;
                }
            }
        } else if (dy !== 0) {
            const flushY = center.y + dy * (ts * 0.5 - this.getHitRadius(ts) - 0.5);
            if ((dy > 0 && flushY > this.y) || (dy < 0 && flushY < this.y)) {
                if (!this.collidesAt(this.x, flushY, grid, bombManager)) {
                    this.y = flushY;
                }
            }
        }
    }

    collidesAt(px, py, grid, bombManager) {
        const ts = grid.tileSize;
        const r = this.getHitRadius(ts);
        const corners = [
            [px - r, py - r],
            [px + r, py - r],
            [px - r, py + r],
            [px + r, py + r]
        ];
        for (const [cx, cy] of corners) {
            const t = grid.pixelToTile(cx, cy);
            if (this.isBlockedTile(t.col, t.row, grid, bombManager)) {
                return true;
            }
        }
        return false;
    }

    // ==================== GHOST REVENGE ====================
    enterGhostMode(grid) {
        this.state = 'ghost';
        this.ghostCooldown = 2.0;
        // Snap to nearest outer border track tile
        const tile = grid.pixelToTile(this.x, this.y);
        const dTop = tile.row;
        const dBot = grid.rows - 1 - tile.row;
        const dLeft = tile.col;
        const dRight = grid.cols - 1 - tile.col;
        const m = Math.min(dTop, dBot, dLeft, dRight);
        let gc = tile.col;
        let gr = tile.row;
        if (m === dTop) gr = 0;
        else if (m === dBot) gr = grid.rows - 1;
        else if (m === dLeft) gc = 0;
        else gc = grid.cols - 1;

        gc = Math.max(0, Math.min(grid.cols - 1, gc));
        gr = Math.max(0, Math.min(grid.rows - 1, gr));
        const pos = grid.tileToPixelCenter(gc, gr);
        this.x = pos.x;
        this.y = pos.y;
    }

    updateGhost(dt, moveDir, throwPressed, grid, bombManager, players, callbacks) {
        if (this.ghostCooldown > 0) {
            this.ghostCooldown = Math.max(0, this.ghostCooldown - dt);
        }

        const ts = grid.tileSize;
        const speed = 4.6 * ts;
        const minX = grid.offsetX + ts * 0.5;
        const maxX = grid.offsetX + (grid.cols - 0.5) * ts;
        const minY = grid.offsetY + ts * 0.5;
        const maxY = grid.offsetY + (grid.rows - 0.5) * ts;

        if (moveDir && DIR_VEC[moveDir]) {
            this.facing = moveDir;
            const { dx, dy } = DIR_VEC[moveDir];
            const onTop = Math.abs(this.y - minY) < ts * 0.35;
            const onBot = Math.abs(this.y - maxY) < ts * 0.35;
            const onLeft = Math.abs(this.x - minX) < ts * 0.35;
            const onRight = Math.abs(this.x - maxX) < ts * 0.35;

            if (dx !== 0 && (onTop || onBot)) {
                this.y = onTop ? minY : maxY;
                this.x = Math.max(minX, Math.min(maxX, this.x + dx * speed * dt));
            } else if (dy !== 0 && (onLeft || onRight)) {
                this.x = onLeft ? minX : maxX;
                this.y = Math.max(minY, Math.min(maxY, this.y + dy * speed * dt));
            }
        }

        // Throw bomb inward along current row/column every 4s
        if (throwPressed && this.ghostCooldown <= 0) {
            const tile = grid.pixelToTile(this.x, this.y);
            let dc = 0;
            let dr = 0;
            if (tile.row === 0) dr = 1;
            else if (tile.row === grid.rows - 1) dr = -1;
            else if (tile.col === 0) dc = 1;
            else if (tile.col === grid.cols - 1) dc = -1;

            if (dc !== 0 || dr !== 0) {
                // Find an empty playable tile 1..4 steps inward
                for (let dist = 1; dist <= 4; dist++) {
                    const tc = tile.col + dc * dist;
                    const tr = tile.row + dr * dist;
                    if (!grid.inPlayableBounds(tc, tr)) break;
                    if (!grid.isSolid(tc, tr) && !bombManager.getBombAt(tc, tr)) {
                        const thrown = bombManager.placeBomb(this, tc, tr, grid, players, true);
                        if (thrown) {
                            this.ghostCooldown = 4.0;
                            if (callbacks.onGhostThrow) callbacks.onGhostThrow(this, thrown);
                            break;
                        }
                    }
                }
            }
        }
    }

    draw(ctx, grid) {
        if (this.state === 'dead') return;
        const ts = grid.tileSize;

        if (this.state === 'ghost') {
            this.drawGhost(ctx, ts);
            return;
        }

        const bob = Math.sin(this.walkCycle) * (ts * 0.04);
        const r = ts * 0.36;

        ctx.save();
        ctx.translate(this.x, this.y);

        // Invulnerability blink
        if (this.invulnTimer > 0 && Math.floor(this.invulnTimer * 16) % 2 === 0) {
            ctx.globalAlpha = 0.5;
        }

        // Ground shadow
        ctx.fillStyle = 'rgba(17, 20, 27, 0.24)';
        ctx.beginPath();
        ctx.ellipse(0, r * 0.82, r * 0.82, r * 0.32, 0, 0, Math.PI * 2);
        ctx.fill();

        // Shield ring (tactile crisp ring, zero glow)
        if (this.hasShield) {
            ctx.strokeStyle = '#22c55e';
            ctx.lineWidth = 3.5;
            ctx.beginPath();
            ctx.arc(0, bob * 0.5, r * 1.24, 0, Math.PI * 2);
            ctx.stroke();

            ctx.strokeStyle = '#11141b';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.arc(0, bob * 0.5, r * 1.32, 0, Math.PI * 2);
            ctx.stroke();
        }

        // Feet
        const footSwing = Math.sin(this.walkCycle) * (r * 0.22);
        ctx.fillStyle = this.colorDark;
        ctx.strokeStyle = '#11141b';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(-r * 0.36, r * 0.64 + footSwing * 0.4, r * 0.28, r * 0.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(r * 0.36, r * 0.64 - footSwing * 0.4, r * 0.28, r * 0.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Torso / Helmet body
        ctx.fillStyle = this.color;
        ctx.strokeStyle = '#11141b';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, bob, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Top helmet highlight
        ctx.fillStyle = this.colorLight;
        ctx.beginPath();
        ctx.ellipse(-r * 0.24, -r * 0.46 + bob, r * 0.32, r * 0.16, -0.35, 0, Math.PI * 2);
        ctx.fill();

        // Visor face plate oriented by facing direction
        let vx = 0;
        let vy = r * 0.06;
        if (this.facing === 'left') vx = -r * 0.28;
        else if (this.facing === 'right') vx = r * 0.28;
        else if (this.facing === 'up') vy = -r * 0.34;
        else if (this.facing === 'down') vy = r * 0.16;

        ctx.fillStyle = '#f8f6f0';
        ctx.strokeStyle = '#11141b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(vx - r * 0.46, vy - r * 0.26 + bob, r * 0.92, r * 0.52, r * 0.22);
        ctx.fill();
        ctx.stroke();

        // Eyes (unless facing straight up)
        if (this.facing !== 'up') {
            ctx.fillStyle = '#11141b';
            ctx.beginPath();
            ctx.arc(vx - r * 0.18, vy + bob, r * 0.11, 0, Math.PI * 2);
            ctx.arc(vx + r * 0.18, vy + bob, r * 0.11, 0, Math.PI * 2);
            ctx.fill();
        }

        // Player slot badge above head
        ctx.font = '700 10px "Segoe UI", Arial, sans-serif';
        const tag = `P${this.slot}`;
        const tw = 22;
        const th = 14;
        ctx.fillStyle = '#11141b';
        ctx.beginPath();
        ctx.roundRect(-tw / 2, -r - th - 3 + bob, tw, th, 4);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(tag, 0, -r - th / 2 - 2.5 + bob);

        ctx.restore();
    }

    drawGhost(ctx, ts) {
        const r = ts * 0.34;
        const floatY = Math.sin(performance.now() * 0.006 + this.slot) * 3;
        ctx.save();
        ctx.translate(this.x, this.y + floatY);
        ctx.globalAlpha = 0.78;

        ctx.fillStyle = this.colorLight;
        ctx.strokeStyle = '#11141b';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, -r * 0.1, r * 0.85, Math.PI, 0);
        ctx.lineTo(r * 0.85, r * 0.75);
        ctx.lineTo(r * 0.35, r * 0.45);
        ctx.lineTo(0, r * 0.75);
        ctx.lineTo(-r * 0.35, r * 0.45);
        ctx.lineTo(-r * 0.85, r * 0.75);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Ghost eyes
        ctx.fillStyle = '#11141b';
        ctx.beginPath();
        ctx.arc(-r * 0.25, -r * 0.1, r * 0.13, 0, Math.PI * 2);
        ctx.arc(r * 0.25, -r * 0.1, r * 0.13, 0, Math.PI * 2);
        ctx.fill();

        // Cooldown bar
        if (this.ghostCooldown > 0) {
            const pct = 1 - this.ghostCooldown / 4.0;
            const bw = r * 1.5;
            ctx.fillStyle = '#11141b';
            ctx.fillRect(-bw / 2, -r - 8, bw, 5);
            ctx.fillStyle = '#f59e0b';
            ctx.fillRect(-bw / 2 + 1, -r - 7, (bw - 2) * pct, 3);
        }

        ctx.restore();
    }
}
