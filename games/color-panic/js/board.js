// Color Panic — 6x6 Collapsing Color Grid with Colorblind-Safe Geometric Vector Shapes

import { COLOR_PALETTE } from './i18n.js';

export const GRID_SIZE = 6;

export function drawShapeVector(ctx, shape, cx, cy, r, fillColor = '#f2efe6', strokeColor = '#11141b', lineWidth = 2.2) {
    ctx.save();
    ctx.fillStyle = fillColor;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = lineWidth;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    ctx.beginPath();
    if (shape === 'circle') {
        ctx.arc(cx, cy, r * 0.84, 0, Math.PI * 2);
    } else if (shape === 'square') {
        const s = r * 1.48;
        ctx.rect(cx - s / 2, cy - s / 2, s, s);
    } else if (shape === 'triangle') {
        ctx.moveTo(cx, cy - r * 0.95);
        ctx.lineTo(cx + r * 0.92, cy + r * 0.78);
        ctx.lineTo(cx - r * 0.92, cy + r * 0.78);
        ctx.closePath();
    } else if (shape === 'diamond') {
        ctx.moveTo(cx, cy - r * 0.98);
        ctx.lineTo(cx + r * 0.88, cy);
        ctx.lineTo(cx, cy + r * 0.98);
        ctx.lineTo(cx - r * 0.88, cy);
        ctx.closePath();
    } else if (shape === 'plus') {
        const arm = r * 0.34;
        const len = r * 0.92;
        ctx.moveTo(cx - arm, cy - len);
        ctx.lineTo(cx + arm, cy - len);
        ctx.lineTo(cx + arm, cy - arm);
        ctx.lineTo(cx + len, cy - arm);
        ctx.lineTo(cx + len, cy + arm);
        ctx.lineTo(cx + arm, cy + arm);
        ctx.lineTo(cx + arm, cy + len);
        ctx.lineTo(cx - arm, cy + len);
        ctx.lineTo(cx - arm, cy + arm);
        ctx.lineTo(cx - len, cy + arm);
        ctx.lineTo(cx - len, cy - arm);
        ctx.lineTo(cx - arm, cy - arm);
        ctx.closePath();
    } else if (shape === 'star') {
        const spikes = 5;
        const outerR = r * 0.98;
        const innerR = r * 0.46;
        for (let i = 0; i < spikes * 2; i++) {
            const rad = i % 2 === 0 ? outerR : innerR;
            const ang = (Math.PI / spikes) * i - Math.PI / 2;
            const px = cx + Math.cos(ang) * rad;
            const py = cy + Math.sin(ang) * rad;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.closePath();
    }
    ctx.fill();
    ctx.stroke();
    ctx.restore();
}

export function getShapeSvgMarkup(shape, colorHex = '#11141b') {
    const stroke = '#11141b';
    if (shape === 'circle') {
        return `<svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="11" fill="${colorHex}" stroke="${stroke}" stroke-width="3"/></svg>`;
    }
    if (shape === 'square') {
        return `<svg viewBox="0 0 36 36" aria-hidden="true"><rect x="7" y="7" width="22" height="22" rx="2" fill="${colorHex}" stroke="${stroke}" stroke-width="3"/></svg>`;
    }
    if (shape === 'triangle') {
        return `<svg viewBox="0 0 36 36" aria-hidden="true"><polygon points="18,5 31,29 5,29" fill="${colorHex}" stroke="${stroke}" stroke-width="3" stroke-linejoin="round"/></svg>`;
    }
    if (shape === 'diamond') {
        return `<svg viewBox="0 0 36 36" aria-hidden="true"><polygon points="18,4 31,18 18,32 5,18" fill="${colorHex}" stroke="${stroke}" stroke-width="3" stroke-linejoin="round"/></svg>`;
    }
    if (shape === 'plus') {
        return `<svg viewBox="0 0 36 36" aria-hidden="true"><path d="M13 5h10v8h8v10h-8v8H13v-8H5V13h8z" fill="${colorHex}" stroke="${stroke}" stroke-width="3" stroke-linejoin="round"/></svg>`;
    }
    // star
    return `<svg viewBox="0 0 36 36" aria-hidden="true"><polygon points="18,4 22.2,12.6 31.6,13.9 24.8,20.5 26.4,29.9 18,25.5 9.6,29.9 11.2,20.5 4.4,13.9 13.8,12.6" fill="${colorHex}" stroke="${stroke}" stroke-width="3" stroke-linejoin="round"/></svg>`;
}

export class GameBoard {
    constructor(canvasWidth = 780, canvasHeight = 780) {
        this.width = canvasWidth;
        this.height = canvasHeight;
        this.margin = 30;
        this.gap = 8;
        this.boardSize = Math.min(canvasWidth, canvasHeight) - this.margin * 2;
        this.tileSize = (this.boardSize - this.gap * (GRID_SIZE - 1)) / GRID_SIZE;
        this.originX = (canvasWidth - this.boardSize) / 2;
        this.originY = (canvasHeight - this.boardSize) / 2;

        this.tiles = [];
        this.erodedIndices = new Set();
        this.targetColorIndex = 0;
        this.lavaTime = 0;
        this.lavaBubbles = Array.from({ length: 18 }, () => ({
            x: Math.random(),
            y: Math.random(),
            r: 8 + Math.random() * 18,
            phase: Math.random() * Math.PI * 2,
            speed: 1.2 + Math.random() * 1.4
        }));

        this.generateGrid(1, 0);
    }

    getSafeTileRange(turnNumber) {
        if (turnNumber <= 1) return [6, 7];
        if (turnNumber <= 2) return [5, 6];
        if (turnNumber <= 4) return [4, 5];
        if (turnNumber <= 5) return [3, 4];
        return [2, 3];
    }

    getTargetActiveTileCount(turnNumber) {
        // Arena floor shrinks progressively from 36 tiles down to a tight 6-tile sudden-death core
        const schedule = [36, 31, 26, 21, 16, 12, 9, 6];
        const idx = Math.max(0, Math.min(schedule.length - 1, turnNumber - 1));
        return schedule[idx];
    }

    getActiveTileCount() {
        return GRID_SIZE * GRID_SIZE - this.erodedIndices.size;
    }

    erodeOuterTiles(targetActiveCount, protectedIndices = new Set()) {
        const desiredEroded = Math.max(0, GRID_SIZE * GRID_SIZE - targetActiveCount);
        if (this.erodedIndices.size >= desiredEroded) return;

        const center = (GRID_SIZE - 1) / 2;
        const candidates = [];
        for (let idx = 0; idx < GRID_SIZE * GRID_SIZE; idx++) {
            if (this.erodedIndices.has(idx) || protectedIndices.has(idx)) continue;
            const r = Math.floor(idx / GRID_SIZE);
            const c = idx % GRID_SIZE;
            const distFromCenter = Math.hypot(r - center, c - center);
            candidates.push({
                idx,
                score: distFromCenter + Math.random() * 0.35
            });
        }

        // Erode farthest outer tiles first so the arena shrinks inward
        candidates.sort((a, b) => b.score - a.score);
        for (const item of candidates) {
            if (this.erodedIndices.size >= desiredEroded) break;
            this.erodedIndices.add(item.idx);
        }
    }

    generateGrid(turnNumber = 1, targetColorIndex = null, keepEroded = false) {
        if (!keepEroded || turnNumber <= 1) {
            this.erodedIndices = new Set();
        }

        const chosenTarget = targetColorIndex === null
            ? Math.floor(Math.random() * COLOR_PALETTE.length)
            : targetColorIndex;
        this.targetColorIndex = chosenTarget;

        // Collect only non-eroded active tile indices
        const activeIndices = [];
        for (let i = 0; i < GRID_SIZE * GRID_SIZE; i++) {
            if (!this.erodedIndices.has(i)) activeIndices.push(i);
        }

        const [minSafe, maxSafe] = this.getSafeTileRange(turnNumber);
        const rawSafe = minSafe + Math.floor(Math.random() * (maxSafe - minSafe + 1));
        const safeCount = Math.min(activeIndices.length, Math.max(2, rawSafe));

        for (let i = activeIndices.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [activeIndices[i], activeIndices[j]] = [activeIndices[j], activeIndices[i]];
        }

        const safeSet = new Set();
        // Spread safe tiles with minimum Manhattan distance >= 2 when possible
        for (const idx of activeIndices) {
            if (safeSet.size >= safeCount) break;
            const r = Math.floor(idx / GRID_SIZE);
            const c = idx % GRID_SIZE;
            let tooClose = false;
            for (const sIdx of safeSet) {
                const sr = Math.floor(sIdx / GRID_SIZE);
                const sc = sIdx % GRID_SIZE;
                if (Math.abs(r - sr) + Math.abs(c - sc) < 2) {
                    tooClose = true;
                    break;
                }
            }
            if (!tooClose) safeSet.add(idx);
        }
        for (const idx of activeIndices) {
            if (safeSet.size >= safeCount) break;
            safeSet.add(idx);
        }

        const otherColors = [];
        for (let i = 0; i < COLOR_PALETTE.length; i++) {
            if (i !== chosenTarget) otherColors.push(i);
        }

        this.tiles = [];
        for (let row = 0; row < GRID_SIZE; row++) {
            for (let col = 0; col < GRID_SIZE; col++) {
                const idx = row * GRID_SIZE + col;
                const isEroded = this.erodedIndices.has(idx);
                const isSafe = !isEroded && safeSet.has(idx);
                const colorIdx = isSafe
                    ? chosenTarget
                    : otherColors[Math.floor(Math.random() * otherColors.length)];
                const x = this.originX + col * (this.tileSize + this.gap);
                const y = this.originY + row * (this.tileSize + this.gap);

                this.tiles.push({
                    row,
                    col,
                    index: idx,
                    x,
                    y,
                    cx: x + this.tileSize / 2,
                    cy: y + this.tileSize / 2,
                    size: this.tileSize,
                    colorIndex: colorIdx,
                    state: isEroded ? 'ERODED' : 'SOLID', // SOLID | SHAKING | DROPPED | RESTORING | ERODED
                    dropProgress: isEroded ? 1 : 0, // 0 = solid, 1 = fully collapsed
                    restoreDelay: (row + col) * 0.03,
                    shakePhase: Math.random() * Math.PI * 2
                });
            }
        }

        return safeSet.size;
    }

    getTargetColor() {
        return COLOR_PALETTE[this.targetColorIndex];
    }

    getSafeTiles() {
        return this.tiles.filter((tile) => tile.state !== 'ERODED' && tile.colorIndex === this.targetColorIndex);
    }

    setWarningShake(active) {
        for (const tile of this.tiles) {
            if (tile.state === 'ERODED' || tile.state === 'DROPPED') continue;
            if (tile.colorIndex !== this.targetColorIndex) {
                tile.state = active ? 'SHAKING' : 'SOLID';
            }
        }
    }

    triggerDrop(particles) {
        for (const tile of this.tiles) {
            if (tile.state === 'ERODED') continue;
            if (tile.colorIndex !== this.targetColorIndex) {
                tile.state = 'DROPPED';
                tile.dropProgress = 0.01;
                if (particles) {
                    const col = COLOR_PALETTE[tile.colorIndex];
                    particles.spawnTileDrop(tile.cx, tile.cy, tile.size, col.tileHex || col.hex);
                }
            } else {
                tile.state = 'SOLID';
                tile.dropProgress = 0;
            }
        }
    }

    startRestore(turnNumber, nextTargetColorIndex, protectedIndices = new Set()) {
        const prevDropped = new Set();
        const prevSafe = new Set();
        for (const tile of this.tiles) {
            if (tile.state === 'DROPPED') prevDropped.add(tile.index);
            else if (tile.state === 'SOLID') prevSafe.add(tile.index);
        }

        // Never erode a tile where an alive player is standing (or that stayed solid)
        const combinedProtected = new Set([...protectedIndices, ...prevSafe]);
        const targetActive = this.getTargetActiveTileCount(turnNumber);
        this.erodeOuterTiles(targetActive, combinedProtected);

        const safeCount = this.generateGrid(turnNumber, nextTargetColorIndex, true);
        for (const tile of this.tiles) {
            if (tile.state === 'ERODED') {
                tile.dropProgress = 1;
            } else if (prevDropped.has(tile.index)) {
                tile.state = 'RESTORING';
                tile.dropProgress = 1;
            } else {
                tile.state = 'SOLID';
                tile.dropProgress = 0;
            }
        }
        return safeCount;
    }

    finishRestore() {
        for (const tile of this.tiles) {
            if (tile.state === 'ERODED') continue;
            tile.state = 'SOLID';
            tile.dropProgress = 0;
        }
    }

    getTileAt(x, y) {
        const relX = x - this.originX;
        const relY = y - this.originY;
        if (relX < 0 || relY < 0 || relX > this.boardSize || relY > this.boardSize) {
            return null;
        }
        const stride = this.tileSize + this.gap;
        const col = Math.min(GRID_SIZE - 1, Math.floor(relX / stride));
        const row = Math.min(GRID_SIZE - 1, Math.floor(relY / stride));
        return this.tiles[row * GRID_SIZE + col] || null;
    }

    isPositionEroded(x, y) {
        const tile = this.getTileAt(x, y);
        return !tile || tile.state === 'ERODED';
    }

    isPositionSafe(x, y) {
        const tile = this.getTileAt(x, y);
        if (!tile) return false;
        return tile.state !== 'ERODED' && tile.state !== 'DROPPED' && tile.dropProgress < 0.35;
    }

    clampToBoard(x, y, radius = 16) {
        const minX = this.originX + radius;
        const maxX = this.originX + this.boardSize - radius;
        const minY = this.originY + radius;
        const maxY = this.originY + this.boardSize - radius;
        return {
            x: Math.max(minX, Math.min(maxX, x)),
            y: Math.max(minY, Math.min(maxY, y))
        };
    }

    getSpawnPoints(count) {
        const cx = this.originX + this.boardSize / 2;
        const cy = this.originY + this.boardSize / 2;
        const ringR = this.boardSize * 0.28;
        const pts = [];
        for (let i = 0; i < count; i++) {
            const ang = (Math.PI * 2 * i) / count - Math.PI / 2;
            pts.push({
                x: cx + Math.cos(ang) * ringR,
                y: cy + Math.sin(ang) * ringR
            });
        }
        return pts;
    }

    update(dt, phase) {
        this.lavaTime += dt;

        for (const tile of this.tiles) {
            if (tile.state === 'ERODED') continue;
            if (tile.state === 'SHAKING') {
                tile.shakePhase += dt * 44;
            } else if (tile.state === 'DROPPED') {
                tile.dropProgress = Math.min(1, tile.dropProgress + dt * 4.5);
            } else if (tile.state === 'RESTORING') {
                if (tile.restoreDelay > 0) {
                    tile.restoreDelay = Math.max(0, tile.restoreDelay - dt);
                } else {
                    tile.dropProgress = Math.max(0, tile.dropProgress - dt * 3.4);
                    if (tile.dropProgress <= 0.01) {
                        tile.dropProgress = 0;
                        tile.state = 'SOLID';
                    }
                }
            } else if (phase === 'ANNOUNCE' && tile.dropProgress > 0) {
                tile.dropProgress = 0;
            }
        }
    }

    draw(ctx, phase) {
        // Outer tabletop matte frame (#f2efe6)
        ctx.fillStyle = '#f2efe6';
        ctx.fillRect(0, 0, this.width, this.height);

        // Recessed Lava Pit inside board frame
        const pitPad = 10;
        const pitX = this.originX - pitPad;
        const pitY = this.originY - pitPad;
        const pitSize = this.boardSize + pitPad * 2;

        ctx.save();
        ctx.fillStyle = '#261316';
        ctx.beginPath();
        ctx.roundRect(pitX, pitY, pitSize, pitSize, 14);
        ctx.fill();

        // Lava surface pattern (matte flat volcanic layers, zero neon glow)
        ctx.clip();
        ctx.fillStyle = '#451a1a';
        ctx.fillRect(pitX, pitY, pitSize, pitSize);

        // Moving molten veins
        ctx.strokeStyle = '#c2410c';
        ctx.lineWidth = 10;
        for (let i = 0; i < 6; i++) {
            const yBase = pitY + (pitSize / 6) * (i + 0.5);
            ctx.beginPath();
            for (let x = pitX; x <= pitX + pitSize; x += 48) {
                const wave = Math.sin(x * 0.014 + this.lavaTime * 1.4 + i * 1.3) * 14;
                if (x === pitX) ctx.moveTo(x, yBase + wave);
                else ctx.lineTo(x, yBase + wave);
            }
            ctx.stroke();
        }

        // Lava bubbles
        for (const b of this.lavaBubbles) {
            const bx = pitX + b.x * pitSize;
            const by = pitY + b.y * pitSize;
            const pulse = 0.55 + 0.45 * Math.sin(this.lavaTime * b.speed + b.phase);
            ctx.beginPath();
            ctx.arc(bx, by, b.r * pulse, 0, Math.PI * 2);
            ctx.fillStyle = pulse > 0.78 ? '#f59e0b' : '#ea580c';
            ctx.fill();
            ctx.strokeStyle = '#7c2d12';
            ctx.lineWidth = 2;
            ctx.stroke();
        }
        ctx.restore();

        // Pit ink border
        ctx.strokeStyle = '#11141b';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(pitX, pitY, pitSize, pitSize, 14);
        ctx.stroke();

        // Draw 6x6 Tiles
        for (const tile of this.tiles) {
            if (tile.state === 'ERODED' || (tile.state === 'DROPPED' && tile.dropProgress >= 0.99)) continue;

            const col = COLOR_PALETTE[tile.colorIndex];
            const scale = 1 - tile.dropProgress * 0.65;
            const alpha = 1 - tile.dropProgress;
            if (alpha <= 0.02) continue;

            let shakeX = 0;
            let shakeY = 0;
            if (tile.state === 'SHAKING') {
                shakeX = Math.sin(tile.shakePhase) * 3.8;
                shakeY = Math.cos(tile.shakePhase * 1.3) * 2.5;
            }

            const drawSize = tile.size * scale;
            const dx = tile.cx - drawSize / 2 + shakeX;
            const dy = tile.cy - drawSize / 2 + shakeY + tile.dropProgress * 22;

            ctx.save();
            ctx.globalAlpha = alpha;

            // Tile 3D rim / base thickness (soft muted matte tone so players pop in foreground)
            const rimDepth = Math.max(2, 6 * scale);
            ctx.fillStyle = col.tileRimHex || col.darkHex;
            ctx.beginPath();
            ctx.roundRect(dx, dy + rimDepth, drawSize, drawSize, 10 * scale);
            ctx.fill();
            ctx.strokeStyle = '#11141b';
            ctx.lineWidth = 2.5;
            ctx.stroke();

            // Tile top matte face (desaturated pastel-matte)
            ctx.fillStyle = col.tileHex || col.hex;
            ctx.beginPath();
            ctx.roundRect(dx, dy, drawSize, drawSize, 10 * scale);
            ctx.fill();

            // Subtle inner highlight border for crisp tabletop feel
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(dx + 3, dy + 3, drawSize - 6, drawSize - 6, 7 * scale);
            ctx.stroke();

            // Outer ink outline (softer during normal play, bold during DROP)
            ctx.strokeStyle = phase === 'DROP' ? '#11141b' : 'rgba(17, 20, 27, 0.72)';
            ctx.lineWidth = phase === 'DROP' ? 3 : 2.2;
            ctx.beginPath();
            ctx.roundRect(dx, dy, drawSize, drawSize, 10 * scale);
            ctx.stroke();

            // Safe tile highlight ring during DROP phase
            if (phase === 'DROP' && tile.colorIndex === this.targetColorIndex) {
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 4;
                ctx.beginPath();
                ctx.roundRect(dx + 4, dy + 4, drawSize - 8, drawSize - 8, 7 * scale);
                ctx.stroke();
            }

            // Colorblind-safe geometric vector emblem (recessed into tile so players stand out clearly)
            drawShapeVector(
                ctx,
                col.shape,
                dx + drawSize / 2,
                dy + drawSize / 2,
                drawSize * 0.25,
                col.shapeFill || 'rgba(17, 20, 27, 0.22)',
                'rgba(17, 20, 27, 0.45)',
                2.2
            );

            ctx.restore();
        }
    }
}
