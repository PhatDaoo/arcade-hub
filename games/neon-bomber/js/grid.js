// Maze Grid Generator & Matte Tabletop Renderer (13x11 and 17x13)

export const TILE = {
    EMPTY: 0,
    HARD: 1,
    SOFT: 2,
    IRON: 3
};

export class MazeGrid {
    constructor(cols = 13, rows = 11) {
        this.cols = cols;
        this.rows = rows;
        this.cells = [];
        this.tileSize = 56;
        this.offsetX = 0;
        this.offsetY = 0;
        this.spawns = [];
        this.generate(cols, rows);
    }

    getSpawnCoords(cols, rows) {
        const right = cols - 2;
        const bottom = rows - 2;
        // Pick odd middle columns so spawn points never collide with even pillars
        const midTopCol = cols >= 17 ? 9 : 7;
        const midBotCol = cols >= 17 ? 7 : 5;
        return [
            { col: 1, row: 1 },
            { col: right, row: bottom },
            { col: right, row: 1 },
            { col: 1, row: bottom },
            { col: midTopCol, row: 1 },
            { col: midBotCol, row: bottom }
        ];
    }

    generate(cols = 13, rows = 11) {
        this.cols = cols;
        this.rows = rows;
        this.cells = Array.from({ length: rows }, () => Array(cols).fill(TILE.EMPTY));
        this.spawns = this.getSpawnCoords(cols, rows);

        // 1. Outer border + interior pillars on even (col, row)
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                const isBorder = r === 0 || r === rows - 1 || c === 0 || c === cols - 1;
                const isPillar = c % 2 === 0 && r % 2 === 0;
                if (isBorder || isPillar) {
                    this.cells[r][c] = TILE.HARD;
                }
            }
        }

        // 2. Reserve L-shaped safe spawn zones around all 6 spawn points
        const safeSet = new Set();
        for (const sp of this.spawns) {
            safeSet.add(`${sp.col},${sp.row}`);
            // Clear immediate orthogonal neighbors (within playable area) to form L-shaped safe zone
            const dirs = [
                [1, 0],
                [-1, 0],
                [0, 1],
                [0, -1]
            ];
            for (const [dc, dr] of dirs) {
                const nc = sp.col + dc;
                const nr = sp.row + dr;
                if (nc > 0 && nc < cols - 1 && nr > 0 && nr < rows - 1 && this.cells[nr][nc] === TILE.EMPTY) {
                    safeSet.add(`${nc},${nr}`);
                }
            }
        }

        // 3. Fill remaining empty cells with destructible soft bricks (~72% density)
        for (let r = 1; r < rows - 1; r++) {
            for (let c = 1; c < cols - 1; c++) {
                if (this.cells[r][c] !== TILE.EMPTY) continue;
                if (safeSet.has(`${c},${r}`)) continue;
                if (Math.random() < 0.72) {
                    this.cells[r][c] = TILE.SOFT;
                }
            }
        }
    }

    computeLayout(canvasWidth, canvasHeight) {
        const pad = 16;
        const maxW = canvasWidth - pad * 2;
        const maxH = canvasHeight - pad * 2;
        this.tileSize = Math.floor(Math.min(maxW / this.cols, maxH / this.rows));
        const boardW = this.tileSize * this.cols;
        const boardH = this.tileSize * this.rows;
        this.offsetX = Math.floor((canvasWidth - boardW) / 2);
        this.offsetY = Math.floor((canvasHeight - boardH) / 2);
    }

    inBounds(col, row) {
        return col >= 0 && col < this.cols && row >= 0 && row < this.rows;
    }

    inPlayableBounds(col, row) {
        return col >= 1 && col <= this.cols - 2 && row >= 1 && row <= this.rows - 2;
    }

    get(col, row) {
        if (!this.inBounds(col, row)) return TILE.HARD;
        return this.cells[row][col];
    }

    set(col, row, val) {
        if (this.inBounds(col, row)) {
            this.cells[row][col] = val;
        }
    }

    isSolid(col, row) {
        const t = this.get(col, row);
        return t === TILE.HARD || t === TILE.SOFT || t === TILE.IRON;
    }

    isIndestructible(col, row) {
        const t = this.get(col, row);
        return t === TILE.HARD || t === TILE.IRON;
    }

    tileToPixelCenter(col, row) {
        return {
            x: this.offsetX + (col + 0.5) * this.tileSize,
            y: this.offsetY + (row + 0.5) * this.tileSize
        };
    }

    pixelToTile(x, y) {
        return {
            col: Math.floor((x - this.offsetX) / this.tileSize),
            row: Math.floor((y - this.offsetY) / this.tileSize)
        };
    }

    draw(ctx, suddenDeathWarnings = []) {
        const ts = this.tileSize;
        const ox = this.offsetX;
        const oy = this.offsetY;
        const boardW = ts * this.cols;
        const boardH = ts * this.rows;

        // Matte tabletop background
        ctx.fillStyle = '#e7e2d4';
        ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);

        // Outer tabletop board shadow
        ctx.fillStyle = '#11141b';
        ctx.beginPath();
        ctx.roundRect(ox - 4, oy - 4, boardW + 8, boardH + 12, 10);
        ctx.fill();

        // Draw floor tiles
        for (let r = 0; r < this.rows; r++) {
            for (let c = 0; c < this.cols; c++) {
                const x = ox + c * ts;
                const y = oy + r * ts;
                ctx.fillStyle = (r + c) % 2 === 0 ? '#f2efe6' : '#e8e3d5';
                ctx.fillRect(x, y, ts, ts);
            }
        }

        // Subtle drop shadows cast by walls onto floor below
        ctx.fillStyle = 'rgba(17, 20, 27, 0.14)';
        for (let r = 0; r < this.rows - 1; r++) {
            for (let c = 0; c < this.cols; c++) {
                if (this.cells[r][c] !== TILE.EMPTY && this.cells[r + 1][c] === TILE.EMPTY) {
                    ctx.fillRect(ox + c * ts, oy + (r + 1) * ts, ts, Math.max(4, ts * 0.13));
                }
            }
        }

        // Draw sudden death warning tiles (flashing red border + X)
        if (suddenDeathWarnings.length > 0) {
            const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.02);
            for (const w of suddenDeathWarnings) {
                const x = ox + w.col * ts;
                const y = oy + w.row * ts;
                ctx.save();
                ctx.fillStyle = `rgba(239, 68, 68, ${0.24 + pulse * 0.32})`;
                ctx.fillRect(x + 2, y + 2, ts - 4, ts - 4);
                ctx.strokeStyle = '#ef4444';
                ctx.lineWidth = 3;
                ctx.strokeRect(x + 3, y + 3, ts - 6, ts - 6);

                // Warning exclamation/cross mark
                const m = ts * 0.28;
                ctx.beginPath();
                ctx.moveTo(x + m, y + m);
                ctx.lineTo(x + ts - m, y + ts - m);
                ctx.moveTo(x + ts - m, y + m);
                ctx.lineTo(x + m, y + ts - m);
                ctx.stroke();
                ctx.restore();
            }
        }

        // Draw walls
        for (let r = 0; r < this.rows; r++) {
            for (let c = 0; c < this.cols; c++) {
                const t = this.cells[r][c];
                if (t === TILE.EMPTY) continue;
                const x = ox + c * ts;
                const y = oy + r * ts;

                if (t === TILE.HARD) {
                    this.drawHardWall(ctx, x, y, ts);
                } else if (t === TILE.SOFT) {
                    this.drawSoftWall(ctx, x, y, ts);
                } else if (t === TILE.IRON) {
                    this.drawIronWall(ctx, x, y, ts);
                }
            }
        }
    }

    drawHardWall(ctx, x, y, ts) {
        const bevel = Math.max(4, Math.floor(ts * 0.14));
        // Base dark rim
        ctx.fillStyle = '#334155';
        ctx.fillRect(x + 1, y + 1, ts - 2, ts - 2);
        // Top tactile face
        ctx.fillStyle = '#526074';
        ctx.fillRect(x + 2, y + 2, ts - 4, ts - 4 - bevel);
        // Subtle top highlight
        ctx.fillStyle = '#6c7c93';
        ctx.fillRect(x + 4, y + 4, ts - 8, Math.max(3, ts * 0.08));
        // Corner rivets
        ctx.fillStyle = '#26303f';
        const rOff = Math.max(5, ts * 0.15);
        const rRad = Math.max(1.6, ts * 0.04);
        for (const [rx, ry] of [
            [x + rOff, y + rOff],
            [x + ts - rOff, y + rOff],
            [x + rOff, y + ts - bevel - rOff * 0.7],
            [x + ts - rOff, y + ts - bevel - rOff * 0.7]
        ]) {
            ctx.beginPath();
            ctx.arc(rx, ry, rRad, 0, Math.PI * 2);
            ctx.fill();
        }
        // Crisp ink outline
        ctx.strokeStyle = '#11141b';
        ctx.lineWidth = 2.2;
        ctx.strokeRect(x + 1, y + 1, ts - 2, ts - 2);
    }

    drawSoftWall(ctx, x, y, ts) {
        const bevel = Math.max(4, Math.floor(ts * 0.13));
        // Shadow base
        ctx.fillStyle = '#9a462d';
        ctx.fillRect(x + 1.5, y + 1.5, ts - 3, ts - 3);
        // Terracotta brick face
        ctx.fillStyle = '#cf6c4a';
        ctx.fillRect(x + 2, y + 2, ts - 4, ts - 4 - bevel);
        // Highlight strip
        ctx.fillStyle = '#e0896b';
        ctx.fillRect(x + 4, y + 4, ts - 8, Math.max(3, ts * 0.07));

        // Brick mortar lines
        const faceH = ts - 4 - bevel;
        const midY = y + 2 + faceH * 0.5;
        ctx.strokeStyle = '#7c3420';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + 2, midY);
        ctx.lineTo(x + ts - 2, midY);
        ctx.moveTo(x + ts * 0.5, y + 2);
        ctx.lineTo(x + ts * 0.5, midY);
        ctx.moveTo(x + ts * 0.25, midY);
        ctx.lineTo(x + ts * 0.25, y + 2 + faceH);
        ctx.moveTo(x + ts * 0.75, midY);
        ctx.lineTo(x + ts * 0.75, y + 2 + faceH);
        ctx.stroke();

        // Crisp ink outline
        ctx.strokeStyle = '#11141b';
        ctx.lineWidth = 2.2;
        ctx.strokeRect(x + 1.5, y + 1.5, ts - 3, ts - 3);
    }

    drawIronWall(ctx, x, y, ts) {
        const bevel = Math.max(4, Math.floor(ts * 0.15));
        ctx.fillStyle = '#1f2937';
        ctx.fillRect(x + 1, y + 1, ts - 2, ts - 2);
        ctx.fillStyle = '#374151';
        ctx.fillRect(x + 2, y + 2, ts - 4, ts - 4 - bevel);

        // Amber hazard chevron strip
        ctx.save();
        ctx.beginPath();
        ctx.rect(x + 4, y + 4, ts - 8, ts - 8 - bevel);
        ctx.clip();
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = Math.max(4, ts * 0.11);
        for (let d = -ts; d < ts * 2; d += ts * 0.34) {
            ctx.beginPath();
            ctx.moveTo(x + d, y + ts);
            ctx.lineTo(x + d + ts, y);
            ctx.stroke();
        }
        ctx.restore();

        // Inner dark plate
        const pad = ts * 0.22;
        ctx.fillStyle = '#272c38';
        ctx.fillRect(x + pad, y + pad, ts - pad * 2, ts - pad * 2 - bevel * 0.5);
        ctx.strokeStyle = '#11141b';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + pad, y + pad, ts - pad * 2, ts - pad * 2 - bevel * 0.5);

        // Outer ink outline
        ctx.strokeStyle = '#11141b';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(x + 1, y + 1, ts - 2, ts - 2);
    }
}
