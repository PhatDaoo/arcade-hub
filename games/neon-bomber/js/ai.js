// Smart Time-Aware BFS Bot AI:
// - Computes exact time-to-blast per tile (including chain reactions & sliding bombs)
// - Commits to a safe refuge tile without oscillating
// - Aligns cleanly to corridor center so it never snags on corners/pillars
// - Never steps from a safe tile into a danger zone
// - Verifies timed escape path before placing any bomb

import { TILE } from './grid.js';

const DIRS = [
    { name: 'up', dc: 0, dr: -1 },
    { name: 'down', dc: 0, dr: 1 },
    { name: 'left', dc: -1, dr: 0 },
    { name: 'right', dc: 1, dr: 0 }
];

const DIR_BY_NAME = {
    up: { dc: 0, dr: -1 },
    down: { dc: 0, dr: 1 },
    left: { dc: -1, dr: 0 },
    right: { dc: 1, dr: 0 }
};

export class BotAI {
    constructor() {
        this.botMemory = new Map();
    }

    reset() {
        this.botMemory.clear();
    }

    getMem(slot) {
        if (!this.botMemory.has(slot)) {
            this.botMemory.set(slot, {
                thinkTimer: 0,
                targetTile: null, // { col, row }
                escapeGoal: null, // { col, row } committed safe refuge
                bombCooldown: 0.35 + Math.random() * 0.35
            });
        }
        return this.botMemory.get(slot);
    }

    // Returns 2D array of seconds until tile becomes lethal (Infinity = completely safe, 0 = active flame)
    computeDangerTimeMap(grid, bombManager, suddenDeath, extraBomb = null) {
        const rows = grid.rows;
        const cols = grid.cols;
        const dangerTime = Array.from({ length: rows }, () => Array(cols).fill(Infinity));

        // 1. Active flames are lethal immediately (0s)
        for (const f of bombManager.flames) {
            if (grid.inBounds(f.col, f.row)) {
                dangerTime[f.row][f.col] = 0;
            }
        }

        // 2. Sudden Death warnings
        for (const w of suddenDeath.warnings) {
            if (grid.inBounds(w.col, w.row)) {
                dangerTime[w.row][w.col] = Math.min(dangerTime[w.row][w.col], Math.max(0, w.timer));
            }
        }

        // 3. Collect all bombs + optional simulated bomb
        const allBombs = [];
        for (const b of bombManager.bombs) {
            allBombs.push({
                col: b.col,
                row: b.row,
                fireRange: b.fireRange,
                timer: Math.max(0.02, b.timer),
                slideDx: b.slideDx || 0,
                slideDy: b.slideDy || 0
            });
        }
        if (extraBomb) {
            allBombs.push({
                col: extraBomb.col,
                row: extraBomb.row,
                fireRange: extraBomb.fireRange,
                timer: extraBomb.timer ?? 2.4,
                slideDx: 0,
                slideDy: 0
            });
        }

        // Helper: get all tiles hit by a bomb
        const getBlastTiles = (b) => {
            const tiles = [{ col: b.col, row: b.row }];
            for (const d of DIRS) {
                for (let step = 1; step <= b.fireRange; step++) {
                    const c = b.col + d.dc * step;
                    const r = b.row + d.dr * step;
                    if (!grid.inBounds(c, r)) break;
                    const tile = grid.get(c, r);
                    if (tile === TILE.HARD || tile === TILE.IRON) break;
                    tiles.push({ col: c, row: r });
                    if (tile === TILE.SOFT) break;
                }
            }
            return tiles;
        };

        // Propagate chain reactions (2-3 passes is enough for any chain)
        const blastCache = allBombs.map((b) => getBlastTiles(b));
        for (let pass = 0; pass < 4; pass++) {
            let changed = false;
            for (let i = 0; i < allBombs.length; i++) {
                const bi = allBombs[i];
                for (const t of blastCache[i]) {
                    for (let j = 0; j < allBombs.length; j++) {
                        if (i === j) continue;
                        const bj = allBombs[j];
                        if (bj.col === t.col && bj.row === t.row) {
                            const chainTime = bi.timer + 0.06;
                            if (chainTime < bj.timer) {
                                bj.timer = chainTime;
                                changed = true;
                            }
                        }
                    }
                }
            }
            if (!changed) break;
        }

        // Write bomb blast times into dangerTime
        for (let i = 0; i < allBombs.length; i++) {
            const b = allBombs[i];
            for (const t of blastCache[i]) {
                if (b.timer < dangerTime[t.row][t.col]) {
                    dangerTime[t.row][t.col] = b.timer;
                }
            }
            // If bomb is sliding, also mark tiles ahead in its slide path as dangerous
            if (b.slideDx !== 0 || b.slideDy !== 0) {
                let c = b.col + b.slideDx;
                let r = b.row + b.slideDy;
                while (grid.inPlayableBounds(c, r) && !grid.isSolid(c, r)) {
                    dangerTime[r][c] = Math.min(dangerTime[r][c], Math.min(b.timer, 0.8));
                    c += b.slideDx;
                    r += b.slideDy;
                }
            }
        }

        return dangerTime;
    }

    isWalkableForBot(col, row, player, grid, bombManager, blockedExtra = null) {
        if (!grid.inPlayableBounds(col, row)) return false;
        if (grid.isSolid(col, row)) return false;
        if (blockedExtra && col === blockedExtra.col && row === blockedExtra.row) return false;
        if (bombManager.isSolidForPlayer(col, row, player)) return false;
        return true;
    }

    // Time-aware BFS: guarantees bot arrives at each step BEFORE that tile explodes
    bfsFindPath(
        startCol,
        startRow,
        goalFn,
        {
            allowDanger = false,
            dangerTime,
            player,
            grid,
            bombManager,
            maxDepth = 16,
            blockedExtra = null,
            safetyMargin = 0.28
        }
    ) {
        const rows = grid.rows;
        const cols = grid.cols;
        const speedTilesPerSec = 3.35 + (player.speedLevel - 1) * 0.42;
        const timePerTile = 1 / speedTilesPerSec;

        const visited = Array.from({ length: rows }, () => Array(cols).fill(false));
        const queue = [];
        visited[startRow][startCol] = true;

        // Deterministic direction ordering (prefer facing direction first to avoid jitter)
        const orderedDirs = [...DIRS].sort((a, b) => {
            if (a.name === player.facing) return -1;
            if (b.name === player.facing) return 1;
            return 0;
        });

        for (const d of orderedDirs) {
            const nc = startCol + d.dc;
            const nr = startRow + d.dr;
            if (!this.isWalkableForBot(nc, nr, player, grid, bombManager, blockedExtra)) continue;

            const arrivalTime = timePerTile;
            const tileDanger = dangerTime[nr][nc];
            if (tileDanger <= 0) continue; // never step into active flame
            if (!allowDanger && tileDanger < Infinity) continue;
            if (allowDanger && arrivalTime + safetyMargin >= tileDanger) continue;

            visited[nr][nc] = true;
            const node = {
                col: nc,
                row: nr,
                firstCol: nc,
                firstRow: nr,
                firstDir: d.name,
                dist: 1
            };
            if (goalFn(nc, nr, 1)) return node;
            queue.push(node);
        }

        let head = 0;
        while (head < queue.length) {
            const cur = queue[head++];
            if (cur.dist >= maxDepth) continue;

            for (const d of orderedDirs) {
                const nc = cur.col + d.dc;
                const nr = cur.row + d.dr;
                if (nc < 1 || nc >= cols - 1 || nr < 1 || nr >= rows - 1) continue;
                if (visited[nr][nc]) continue;
                if (!this.isWalkableForBot(nc, nr, player, grid, bombManager, blockedExtra)) continue;

                const nextDist = cur.dist + 1;
                const arrivalTime = nextDist * timePerTile;
                const tileDanger = dangerTime[nr][nc];
                if (tileDanger <= 0) continue;
                if (!allowDanger && tileDanger < Infinity) continue;
                if (allowDanger && arrivalTime + safetyMargin >= tileDanger) continue;

                visited[nr][nc] = true;
                const node = {
                    col: nc,
                    row: nr,
                    firstCol: cur.firstCol,
                    firstRow: cur.firstRow,
                    firstDir: cur.firstDir,
                    dist: nextDist
                };
                if (goalFn(nc, nr, nextDist)) return node;
                queue.push(node);
            }
        }

        return null;
    }

    // Fallback when completely trapped: pick reachable tile with maximum survival time
    findBestSurvivalStep(startCol, startRow, dangerTime, player, grid, bombManager) {
        let best = null;
        let bestScore = dangerTime[startRow][startCol];
        for (const d of DIRS) {
            const nc = startCol + d.dc;
            const nr = startRow + d.dr;
            if (!this.isWalkableForBot(nc, nr, player, grid, bombManager)) continue;
            const t = dangerTime[nr][nc];
            if (t > bestScore) {
                bestScore = t;
                best = { firstCol: nc, firstRow: nr, firstDir: d.name, col: nc, row: nr };
            }
        }
        return best;
    }

    hasTimedEscapeAfterBomb(col, row, player, grid, bombManager, suddenDeath) {
        const fakeBomb = { col, row, fireRange: player.fireRange, timer: 2.4 };
        const simDanger = this.computeDangerTimeMap(grid, bombManager, suddenDeath, fakeBomb);
        // Must reach a completely safe tile with comfortable margin (0.45s) before blast
        const path = this.bfsFindPath(col, row, (c, r) => simDanger[r][c] === Infinity, {
            allowDanger: true,
            dangerTime: simDanger,
            player,
            grid,
            bombManager,
            maxDepth: 7,
            safetyMargin: 0.45
        });
        return path;
    }

    // Corridor-aligned steering: aligns perpendicular axis first so bot NEVER snags on pillars
    steerToTile(player, curTile, nextCol, nextRow, grid) {
        const ts = grid.tileSize;
        const curCenter = grid.tileToPixelCenter(curTile.col, curTile.row);
        const alignTol = ts * 0.16;

        // If target is current tile, center on it
        if (nextCol === curTile.col && nextRow === curTile.row) {
            const dx = curCenter.x - player.x;
            const dy = curCenter.y - player.y;
            if (Math.abs(dx) > ts * 0.08 || Math.abs(dy) > ts * 0.08) {
                return Math.abs(dx) >= Math.abs(dy)
                    ? dx > 0
                        ? 'right'
                        : 'left'
                    : dy > 0
                      ? 'down'
                      : 'up';
            }
            return null;
        }

        // Moving horizontally -> align Y to corridor center first if off by > 16%
        if (nextCol !== curTile.col) {
            const dy = curCenter.y - player.y;
            if (Math.abs(dy) > alignTol) {
                return dy > 0 ? 'down' : 'up';
            }
            return nextCol > curTile.col ? 'right' : 'left';
        }

        // Moving vertically -> align X to corridor center first if off by > 16%
        if (nextRow !== curTile.row) {
            const dx = curCenter.x - player.x;
            if (Math.abs(dx) > alignTol) {
                return dx > 0 ? 'right' : 'left';
            }
            return nextRow > curTile.row ? 'down' : 'up';
        }

        return null;
    }

    decide(dt, player, grid, bombManager, powerupManager, suddenDeath, players) {
        if (player.state === 'dead') {
            return { dir: null, bomb: false, special: false };
        }
        if (player.state === 'ghost') {
            return this.decideGhost(player, grid, players);
        }

        const mem = this.getMem(player.slot);
        mem.bombCooldown = Math.max(0, mem.bombCooldown - dt);
        mem.thinkTimer -= dt;

        const tile = grid.pixelToTile(player.x, player.y);
        const dangerTime = this.computeDangerTimeMap(grid, bombManager, suddenDeath);
        const curDanger = dangerTime[tile.row]?.[tile.col] ?? Infinity;
        const inDanger = curDanger < Infinity;

        // Remote detonate if an enemy is in our bomb's blast and we are safe
        let special = false;
        if (player.hasRemote && !inDanger) {
            const myBomb = bombManager.bombs.find((b) => b.ownerSlot === player.slot && !b.isGhostThrow);
            if (myBomb) {
                const enemyInBlast = players.some((other) => {
                    if (other.slot === player.slot || other.state !== 'alive') return false;
                    const ot = grid.pixelToTile(other.x, other.y);
                    if (ot.row === myBomb.row && Math.abs(ot.col - myBomb.col) <= myBomb.fireRange) {
                        const step = ot.col >= myBomb.col ? 1 : -1;
                        for (let c = myBomb.col + step; c !== ot.col; c += step) {
                            if (grid.isSolid(c, myBomb.row)) return false;
                        }
                        return true;
                    }
                    if (ot.col === myBomb.col && Math.abs(ot.row - myBomb.row) <= myBomb.fireRange) {
                        const step = ot.row >= myBomb.row ? 1 : -1;
                        for (let r = myBomb.row + step; r !== ot.row; r += step) {
                            if (grid.isSolid(myBomb.col, r)) return false;
                        }
                        return true;
                    }
                    return false;
                });
                if (enemyInBlast) special = true;
            }
        }

        // ==================== 1. URGENT ESCAPE IF IN DANGER ====================
        if (inDanger) {
            let escapeStep = null;

            // If we already committed to a safe refuge tile and it's still safe, keep heading to it!
            if (
                mem.escapeGoal &&
                grid.inPlayableBounds(mem.escapeGoal.col, mem.escapeGoal.row) &&
                dangerTime[mem.escapeGoal.row][mem.escapeGoal.col] === Infinity
            ) {
                escapeStep = this.bfsFindPath(
                    tile.col,
                    tile.row,
                    (c, r) => c === mem.escapeGoal.col && r === mem.escapeGoal.row,
                    {
                        allowDanger: true,
                        dangerTime,
                        player,
                        grid,
                        bombManager,
                        maxDepth: 10,
                        safetyMargin: 0.22
                    }
                );
            }

            // Otherwise find nearest reachable safe tile
            if (!escapeStep) {
                escapeStep = this.bfsFindPath(
                    tile.col,
                    tile.row,
                    (c, r) => dangerTime[r][c] === Infinity,
                    {
                        allowDanger: true,
                        dangerTime,
                        player,
                        grid,
                        bombManager,
                        maxDepth: 10,
                        safetyMargin: 0.22
                    }
                );
                if (escapeStep) {
                    mem.escapeGoal = { col: escapeStep.col, row: escapeStep.row };
                }
            }

            // Last resort: step toward tile with longest time before detonation
            if (!escapeStep) {
                escapeStep = this.findBestSurvivalStep(tile.col, tile.row, dangerTime, player, grid, bombManager);
            }

            if (escapeStep) {
                const dir = this.steerToTile(player, tile, escapeStep.firstCol, escapeStep.firstRow, grid);
                return { dir, bomb: false, special };
            }
            return { dir: null, bomb: false, special };
        }

        // We are on a SAFE tile! Clear escape goal.
        mem.escapeGoal = null;

        // If we are near the edge of a danger tile, center cleanly on our safe tile first
        const curCenter = grid.tileToPixelCenter(tile.col, tile.row);
        const r = player.getHitRadius(grid.tileSize);
        const overlapsDanger = [
            [player.x - r, player.y],
            [player.x + r, player.y],
            [player.x, player.y - r],
            [player.x, player.y + r]
        ].some(([px, py]) => {
            const pt = grid.pixelToTile(px, py);
            return (dangerTime[pt.row]?.[pt.col] ?? Infinity) < Infinity;
        });

        if (overlapsDanger) {
            const dir = this.steerToTile(player, tile, tile.col, tile.row, grid);
            return { dir, bomb: false, special };
        }

        // ==================== 2. CONSIDER PLACING A BOMB ====================
        if (
            mem.bombCooldown <= 0 &&
            bombManager.countByOwner(player.slot) < player.maxBombs &&
            !bombManager.getBombAt(tile.col, tile.row)
        ) {
            const nearSoft = DIRS.some((d) => grid.get(tile.col + d.dc, tile.row + d.dr) === TILE.SOFT);
            const nearEnemy = players.some((other) => {
                if (other.slot === player.slot || other.state !== 'alive') return false;
                const ot = grid.pixelToTile(other.x, other.y);
                const sameLine =
                    (ot.row === tile.row && Math.abs(ot.col - tile.col) <= player.fireRange) ||
                    (ot.col === tile.col && Math.abs(ot.row - tile.row) <= player.fireRange);
                const close = Math.abs(ot.col - tile.col) + Math.abs(ot.row - tile.row) <= 2;
                return sameLine || close;
            });

            if (nearSoft || nearEnemy) {
                const escapePlan = this.hasTimedEscapeAfterBomb(tile.col, tile.row, player, grid, bombManager, suddenDeath);
                if (escapePlan) {
                    mem.bombCooldown = 1.25;
                    mem.escapeGoal = { col: escapePlan.col, row: escapePlan.row };
                    mem.targetTile = null;
                    // Pause movement for this single frame (16ms) so the bomb is placed
                    // on the exact tile where escapePlan was verified.
                    return { dir: null, bomb: true, special };
                }
            }
        }

        // ==================== 3. SAFE NAVIGATION (POWER-UPS / SOFT BRICKS / RIVALS) ====================
        // Re-plan if timer expired or previous target is reached/unsafe
        const needReplan =
            mem.thinkTimer <= 0 ||
            !mem.targetTile ||
            (mem.targetTile.col === tile.col && mem.targetTile.row === tile.row) ||
            (dangerTime[mem.targetTile.row]?.[mem.targetTile.col] ?? 0) < Infinity;

        if (needReplan) {
            mem.thinkTimer = 0.16;
            let plan = null;

            // Priority A: safe power-up within 9 tiles
            if (powerupManager.items.length > 0) {
                plan = this.bfsFindPath(tile.col, tile.row, (c, r) => !!powerupManager.getAt(c, r), {
                    allowDanger: false,
                    dangerTime,
                    player,
                    grid,
                    bombManager,
                    maxDepth: 9
                });
            }

            // Priority B: move to a safe tile adjacent to a soft brick or close to an enemy
            if (!plan) {
                plan = this.bfsFindPath(
                    tile.col,
                    tile.row,
                    (c, r) => {
                        for (const d of DIRS) {
                            if (grid.get(c + d.dc, r + d.dr) === TILE.SOFT) return true;
                        }
                        for (const other of players) {
                            if (other.slot === player.slot || other.state !== 'alive') continue;
                            const ot = grid.pixelToTile(other.x, other.y);
                            if (Math.abs(ot.col - c) + Math.abs(ot.row - r) <= 2) return true;
                        }
                        return false;
                    },
                    {
                        allowDanger: false,
                        dangerTime,
                        player,
                        grid,
                        bombManager,
                        maxDepth: 16
                    }
                );
            }

            // Priority C: move safely toward center (especially during Sudden Death)
            if (!plan) {
                const cx = Math.floor(grid.cols / 2);
                const cy = Math.floor(grid.rows / 2);
                plan = this.bfsFindPath(
                    tile.col,
                    tile.row,
                    (c, r) => Math.abs(c - cx) + Math.abs(r - cy) <= 2,
                    {
                        allowDanger: false,
                        dangerTime,
                        player,
                        grid,
                        bombManager,
                        maxDepth: 16
                    }
                );
            }

            mem.targetTile = plan ? { col: plan.firstCol, row: plan.firstRow } : null;
        }

        // Strict safety guard: never walk from a safe tile into a dangerous tile
        if (mem.targetTile) {
            const tCol = mem.targetTile.col;
            const tRow = mem.targetTile.row;
            if (
                !this.isWalkableForBot(tCol, tRow, player, grid, bombManager) ||
                (dangerTime[tRow]?.[tCol] ?? 0) < Infinity
            ) {
                mem.targetTile = null;
                return { dir: null, bomb: false, special };
            }

            const dir = this.steerToTile(player, tile, tCol, tRow, grid);
            // Extra check: ensure the pixel direction we're about to press doesn't lead into a danger tile
            if (dir && DIR_BY_NAME[dir]) {
                const dv = DIR_BY_NAME[dir];
                const nextC = tile.col + dv.dc;
                const nextR = tile.row + dv.dr;
                if ((dangerTime[nextR]?.[nextC] ?? Infinity) < Infinity) {
                    const distToCenter = Math.hypot(curCenter.x - player.x, curCenter.y - player.y);
                    if (distToCenter > grid.tileSize * 0.1) {
                        return { dir: this.steerToTile(player, tile, tile.col, tile.row, grid), bomb: false, special };
                    }
                    return { dir: null, bomb: false, special };
                }
            }
            return { dir, bomb: false, special };
        }

        return { dir: null, bomb: false, special };
    }

    decideGhost(player, grid, players) {
        const alive = players.filter((p) => p.state === 'alive');
        if (alive.length === 0) return { dir: null, bomb: false, special: false };

        const target = alive[0];
        const gt = grid.pixelToTile(player.x, player.y);
        const tt = grid.pixelToTile(target.x, target.y);

        let dir = null;
        let throwBomb = false;

        if (gt.row === 0 || gt.row === grid.rows - 1) {
            if (tt.col > gt.col) dir = 'right';
            else if (tt.col < gt.col) dir = 'left';
            else throwBomb = player.ghostCooldown <= 0;
        } else {
            if (tt.row > gt.row) dir = 'down';
            else if (tt.row < gt.row) dir = 'up';
            else throwBomb = player.ghostCooldown <= 0;
        }

        return { dir, bomb: throwBomb, special: throwBomb };
    }
}
