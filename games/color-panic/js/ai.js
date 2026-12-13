// Color Panic — Bot AI (Finds nearest safe tile + tactical SHOVE near tile edges)

import { SHOVE_RANGE } from './player.js';

export class BotAI {
    constructor() {
        this.botMemory = new Map(); // slot -> { reactionTimer, jitterX, jitterY, targetTileIdx }
    }

    resetForTurn(players, turnNumber) {
        this.botMemory.clear();
        for (const p of players) {
            if (p.type !== 'bot') continue;
            // Faster reaction as turns escalate, with small human-like variance
            const baseDelay = Math.max(0.14, 0.42 - turnNumber * 0.032);
            this.botMemory.set(p.slot, {
                reactionTimer: baseDelay + Math.random() * 0.22,
                jitterX: (Math.random() - 0.5) * 18,
                jitterY: (Math.random() - 0.5) * 18,
                shoveThinkCd: 0.25 + Math.random() * 0.35
            });
        }
    }

    updateBot(player, dt, board, allPlayers, phase, phaseTimeLeft) {
        if (!player.alive || player.falling || player.type !== 'bot') return;

        let mem = this.botMemory.get(player.slot);
        if (!mem) {
            mem = { reactionTimer: 0.2, jitterX: 0, jitterY: 0, shoveThinkCd: 0.3 };
            this.botMemory.set(player.slot, mem);
        }

        if (mem.reactionTimer > 0) {
            mem.reactionTimer -= dt;
        }
        if (mem.shoveThinkCd > 0) {
            mem.shoveThinkCd -= dt;
        }

        // During RESTORE, drift loosely toward the center of the board
        if (phase === 'RESTORE' || phase === 'COUNTDOWN') {
            const cx = board.originX + board.boardSize / 2 + mem.jitterX * 3;
            const cy = board.originY + board.boardSize / 2 + mem.jitterY * 3;
            const dx = cx - player.x;
            const dy = cy - player.y;
            const dist = Math.hypot(dx, dy);
            if (dist > 36) {
                player.inputVx = (dx / dist) * 0.55;
                player.inputVy = (dy / dist) * 0.55;
            } else {
                player.inputVx = 0;
                player.inputVy = 0;
            }
            return;
        }

        const safeTiles = board.getSafeTiles();
        if (safeTiles.length === 0) return;

        // Wait briefly during reaction time at the start of ANNOUNCE
        if (phase === 'ANNOUNCE' && mem.reactionTimer > 0) {
            player.inputVx *= 0.85;
            player.inputVy *= 0.85;
            return;
        }

        // Choose nearest safe tile (prefer slightly less crowded safe tile if close)
        let bestTile = safeTiles[0];
        let bestScore = Infinity;
        for (const tile of safeTiles) {
            const dist = Math.hypot(tile.cx - player.x, tile.cy - player.y);
            let crowdPenalty = 0;
            for (const other of allPlayers) {
                if (other === player || !other.alive || other.falling) continue;
                const od = Math.hypot(tile.cx - other.x, tile.cy - other.y);
                if (od < tile.size * 0.6) crowdPenalty += 28;
            }
            const score = dist + crowdPenalty;
            if (score < bestScore) {
                bestScore = score;
                bestTile = tile;
            }
        }

        const goalX = bestTile.cx + (phase === 'DROP' ? 0 : mem.jitterX);
        const goalY = bestTile.cy + (phase === 'DROP' ? 0 : mem.jitterY);
        const dx = goalX - player.x;
        const dy = goalY - player.y;
        const distToGoal = Math.hypot(dx, dy);

        if (distToGoal > 8) {
            const speedScale = distToGoal < 24 ? distToGoal / 24 : 1;
            let ivx = (dx / distToGoal) * speedScale;
            let ivy = (dy / distToGoal) * speedScale;

            // Avoid stepping into permanently eroded outer lava tiles while running
            const probeX = player.x + ivx * 26;
            const probeY = player.y + ivy * 26;
            if (phase === 'ANNOUNCE' && board.isPositionEroded(probeX, probeY)) {
                const cx = board.originX + board.boardSize / 2;
                const cy = board.originY + board.boardSize / 2;
                const cdx = cx - player.x;
                const cdy = cy - player.y;
                const cdist = Math.hypot(cdx, cdy) || 1;
                ivx = cdx / cdist;
                ivy = cdy / cdist;
            }
            player.inputVx = ivx;
            player.inputVy = ivy;
        } else {
            player.inputVx = 0;
            player.inputVy = 0;
        }

        // Tactical SHOVE: if bot is safely inside a target tile and an opponent is close (especially near edge or during DROP / late ANNOUNCE)
        if (player.canShove() && mem.shoveThinkCd <= 0) {
            const currentTile = board.getTileAt(player.x, player.y);
            const botIsSafe = currentTile && currentTile.colorIndex === board.targetColorIndex;
            const highStakes = phase === 'DROP' || (phase === 'ANNOUNCE' && phaseTimeLeft < 0.75);

            if (botIsSafe && highStakes) {
                for (const other of allPlayers) {
                    if (other === player || !other.alive || other.falling) continue;
                    const odx = other.x - player.x;
                    const ody = other.y - player.y;
                    const odist = Math.hypot(odx, ody);
                    if (odist <= SHOVE_RANGE * 0.88) {
                        // Prefer shoving enemies closer to the tile edge
                        const otherDistFromCenter = Math.hypot(other.x - currentTile.cx, other.y - currentTile.cy);
                        if (otherDistFromCenter > currentTile.size * 0.2 || phase === 'DROP') {
                            player.shoveRequested = true;
                            mem.shoveThinkCd = 0.55 + Math.random() * 0.45;
                            break;
                        }
                    }
                }
            }
        }
    }
}
