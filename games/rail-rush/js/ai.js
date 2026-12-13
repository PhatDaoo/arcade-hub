// Rail Rush — Bot AI (Track Roaming, Nearest Open Alcove Rush & Tactical SHOVE Stealing)

import { WALL_LEFT, WALL_RIGHT, TRACK_TOP, TRACK_BOTTOM, TRACK_CENTER_Y } from './tunnel.js';

export class BotController {
    constructor() {
        this.memory = new Map(); // slot -> { roamX, roamY, roamTimer, reactDelay, targetAlcoveId }
    }

    reset() {
        this.memory.clear();
    }

    _getMem(slot) {
        if (!this.memory.has(slot)) {
            this.memory.set(slot, {
                roamX: 300 + Math.random() * 680,
                roamY: TRACK_CENTER_Y + (Math.random() - 0.5) * 180,
                roamTimer: 0.4 + Math.random() * 1.1,
                reactDelay: 0.12 + Math.random() * 0.24,
                targetAlcoveId: null
            });
        }
        return this.memory.get(slot);
    }

    onScrambleStart() {
        for (const mem of this.memory.values()) {
            mem.reactDelay = 0.1 + Math.random() * 0.24;
            mem.targetAlcoveId = null;
        }
    }

    computeInput(bot, players, tunnel, phase, dt) {
        const mem = this._getMem(bot.slot);
        let vx = 0;
        let vy = 0;
        let wantShove = false;

        if (!bot.alive || bot.stunTimer > 0) {
            return { vx: 0, vy: 0, shove: false };
        }

        if (phase === 'roam' || phase === 'result') {
            mem.roamTimer -= dt;
            const distToRoam = Math.hypot(mem.roamX - bot.x, mem.roamY - bot.y);
            if (mem.roamTimer <= 0 || distToRoam < 36) {
                mem.roamX = WALL_LEFT + 110 + Math.random() * (WALL_RIGHT - WALL_LEFT - 220);
                mem.roamY = TRACK_TOP + 60 + Math.random() * (TRACK_BOTTOM - TRACK_TOP - 120);
                mem.roamTimer = 0.7 + Math.random() * 1.1;
            }
            const dx = mem.roamX - bot.x;
            const dy = mem.roamY - bot.y;
            const d = Math.hypot(dx, dy) || 1;
            vx = (dx / d) * 0.78;
            vy = (dy / d) * 0.78;
            return this._avoidCrates(bot, vx, vy, wantShove, tunnel);
        }

        if (phase === 'scramble' || phase === 'train') {
            if (mem.reactDelay > 0) {
                mem.reactDelay -= dt;
                return { vx: 0, vy: 0, shove: false };
            }

            // If already safely inside an OPEN alcove, hold center & defend with SHOVE if rival approaches!
            const currentAlcove = tunnel.alcoves.find((a) => a.id === bot.inAlcoveId);
            if (currentAlcove && currentAlcove.state === 'open') {
                const dx = currentAlcove.cx - bot.x;
                const dy = currentAlcove.cy - bot.y;
                const d = Math.hypot(dx, dy);
                if (d > 6) {
                    vx = dx / d;
                    vy = dy / d;
                }
                // Check if an enemy is right at the alcove mouth trying to steal
                for (const other of players) {
                    if (!other.alive || other.slot === bot.slot) continue;
                    const od = Math.hypot(other.x - bot.x, other.y - bot.y);
                    if (od < 72 && bot.shoveCooldown <= 0 && Math.random() < 0.08) {
                        const ox = other.x - bot.x;
                        const oy = other.y - bot.y;
                        vx = ox / (od || 1);
                        vy = oy / (od || 1);
                        wantShove = true;
                        break;
                    }
                }
                return { vx, vy, shove: wantShove };
            }

            // Otherwise find best open alcove (prefer empty green alcoves, then occupied green alcoves to SHOVE-steal)
            const candidates = tunnel.alcoves.filter((a) => a.state === 'open' || (a.state === 'fake' && !a.fakeWarning));
            let bestAlcove = null;
            let bestScore = Infinity;

            for (const a of candidates) {
                const dist = Math.hypot(a.cx - bot.x, a.cy - bot.y);
                let penalty = 0;
                if (a.state === 'fake') penalty += 90; // bots are slightly cautious of orange fake alcoves
                if (a.occupantSlot !== null && a.occupantSlot !== bot.slot) {
                    penalty += 220; // prefer empty first, but will contest if needed
                }
                const score = dist + penalty;
                if (score < bestScore) {
                    bestScore = score;
                    bestAlcove = a;
                }
            }

            if (bestAlcove) {
                // Aim first for the mouth alignment so bot doesn't snag on alcove wall corners
                const mouthApproachY = bestAlcove.side === 'top' ? TRACK_TOP + 26 : TRACK_BOTTOM - 26;
                const alignedX = Math.abs(bot.x - bestAlcove.cx) < 18;
                const targetX = bestAlcove.cx;
                const targetY = alignedX ? bestAlcove.cy : mouthApproachY;

                const dx = targetX - bot.x;
                const dy = targetY - bot.y;
                const d = Math.hypot(dx, dy) || 1;
                vx = dx / d;
                vy = dy / d;

                // Tactical SHOVE: if alcove is occupied by another player and we're close, SHOVE them out!
                if (bestAlcove.occupantSlot !== null && bestAlcove.occupantSlot !== bot.slot && bot.shoveCooldown <= 0) {
                    const occupant = players.find((p) => p.slot === bestAlcove.occupantSlot && p.alive);
                    if (occupant) {
                        const od = Math.hypot(occupant.x - bot.x, occupant.y - bot.y);
                        if (od < 74) {
                            vx = (occupant.x - bot.x) / (od || 1);
                            vy = (occupant.y - bot.y) / (od || 1);
                            wantShove = true;
                        }
                    }
                }

                // Or SHOVE a rival racing right next to us for the same alcove
                if (!wantShove && bot.shoveCooldown <= 0) {
                    for (const other of players) {
                        if (!other.alive || other.slot === bot.slot) continue;
                        const od = Math.hypot(other.x - bot.x, other.y - bot.y);
                        if (od < 58 && Math.random() < 0.045) {
                            vx = (other.x - bot.x) / (od || 1);
                            vy = (other.y - bot.y) / (od || 1);
                            wantShove = true;
                            break;
                        }
                    }
                }
            }

            return this._avoidCrates(bot, vx, vy, wantShove, tunnel);
        }

        return { vx, vy, shove: false };
    }

    _avoidCrates(bot, vx, vy, shove, tunnel) {
        let ax = vx;
        let ay = vy;
        for (const c of tunnel.crates) {
            if (!c.intact) continue;
            const cx = c.x + c.w / 2;
            const cy = c.y + c.h / 2;
            const dx = bot.x - cx;
            const dy = bot.y - cy;
            const dist = Math.hypot(dx, dy) || 1;
            if (dist < 74) {
                const push = (74 - dist) / 74;
                ax += (dx / dist) * push * 1.4;
                ay += (dy / dist) * push * 1.4;
            }
        }
        const mag = Math.hypot(ax, ay);
        if (mag > 1) {
            ax /= mag;
            ay /= mag;
        }
        return { vx: ax, vy: ay, shove };
    }
}
