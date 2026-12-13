// Laser Freeze — Bot AI (Runs on Green, Brakes on Yellow, Uses Cover Pillars, Shoves Rivals)

import { ARENA, isPointInCover } from './track.js';
import { PLAYER_CONST } from './player.js';

export class BotController {
    constructor() {
        this.mem = new Map(); // slot -> per-bot personality & timers
    }

    reset() {
        this.mem.clear();
    }

    _getState(slot) {
        if (!this.mem.has(slot)) {
            this.mem.set(slot, {
                reactionDelay: 0.08 + Math.random() * 0.16,
                yellowSeenAt: 0,
                pushAggression: 0.35 + Math.random() * 0.45,
                preferredYOffset: (Math.random() - 0.5) * 44,
                pushDecisionTimer: 0.4 + Math.random() * 0.6
            });
        }
        return this.mem.get(slot);
    }

    updateBot(bot, dt, allPlayers, track, turret) {
        if (!bot.alive || bot.finished) {
            bot.inputX = 0;
            bot.inputY = 0;
            return;
        }

        const st = this._getState(bot.slot);
        st.pushDecisionTimer -= dt;

        // 1. RED LIGHT: Freeze completely unless already safely inside Cover shadow!
        if (turret.state === 'red') {
            if (isPointInCover(bot.x, bot.y, track)) {
                // Can creep slightly forward only if staying deep inside cover
                const testX = bot.x + 22;
                if (isPointInCover(testX, bot.y, track)) {
                    bot.inputX = 0.45;
                    bot.inputY = 0;
                } else {
                    bot.inputX = 0;
                    bot.inputY = 0;
                }
            } else {
                bot.inputX = 0;
                bot.inputY = 0;
            }
            return;
        }

        // 2. YELLOW WARNING: Brake in time, OR duck behind a very close pillar, OR cheeky late-yellow PUSH!
        if (turret.state === 'yellow') {
            // Check if a rival is right next to us during early/mid yellow -> cheeky shove!
            if (bot.pushCooldown <= 0 && turret.stateElapsed > 0.15 && turret.stateElapsed < 0.52 && st.pushDecisionTimer <= 0) {
                const target = this._findPushTarget(bot, allPlayers);
                if (target && Math.random() < st.pushAggression) {
                    bot.pushQueued = true;
                    st.pushDecisionTimer = 0.8;
                }
            }

            // If on ice, brake immediately so we don't slide into Red!
            if (bot.surface === 'ice') {
                bot.inputX = 0;
                bot.inputY = 0;
                return;
            }

            // If we are very close to a pillar's cover spot, slip into cover during first 0.32s of yellow
            if (turret.stateElapsed < 0.3) {
                const coverSpot = this._findNearbyCoverSpot(bot, track, 62);
                if (coverSpot) {
                    const dx = coverSpot.x - bot.x;
                    const dy = coverSpot.y - bot.y;
                    const d = Math.hypot(dx, dy);
                    if (d > 8) {
                        bot.inputX = dx / d;
                        bot.inputY = dy / d;
                        return;
                    }
                }
            }

            // Otherwise brake cleanly after a brief reaction delay
            if (turret.stateElapsed >= st.reactionDelay) {
                bot.inputX = 0;
                bot.inputY = 0;
            } else {
                bot.inputX = 0.5;
                bot.inputY = 0;
            }
            return;
        }

        // 3. GREEN LIGHT: Sprint toward finish line while steering around pillars & mud
        let vx = 1.0;
        let vy = 0;

        // Gently bias toward a nearby pillar's cover zone if we're approaching one
        const aheadPillar = this._findPillarAhead(bot, track);
        if (aheadPillar) {
            const dx = aheadPillar.x - bot.x;
            const dy = aheadPillar.y - bot.y;
            const dist = Math.hypot(dx, dy);
            const avoidRadius = aheadPillar.r + PLAYER_CONST.radius + 20;
            if (dist < avoidRadius && dx > -10) {
                // Steer cleanly around the pillar (prefer side closer to center)
                const goUp = bot.y < aheadPillar.y ? -1 : 1;
                vy += goUp * 0.95;
            }
        }

        // Mildly avoid mud zones when not forced into them
        for (const mud of track.mudZones) {
            const dx = mud.x - bot.x;
            const dy = mud.y - bot.y;
            if (dx > -20 && dx < mud.rx + 55 && Math.abs(dy) < mud.ry + 18) {
                vy += (bot.y < mud.y ? -0.55 : 0.55);
            }
        }

        // Keep away from top/bottom walls
        if (bot.y < ARENA.top + 52) vy += 0.6;
        if (bot.y > ARENA.bottom - 52) vy -= 0.6;

        // Normalize
        const len = Math.hypot(vx, vy) || 1;
        bot.inputX = vx / len;
        bot.inputY = vy / len;

        // Occasional playful push during Green when close to a rival
        if (bot.pushCooldown <= 0 && st.pushDecisionTimer <= 0) {
            const target = this._findPushTarget(bot, allPlayers);
            if (target && Math.random() < st.pushAggression * 0.35) {
                bot.pushQueued = true;
            }
            st.pushDecisionTimer = 0.7 + Math.random() * 0.8;
        }
    }

    _findPushTarget(bot, allPlayers) {
        let best = null;
        let bestDist = PLAYER_CONST.pushRange - 6;
        for (const other of allPlayers) {
            if (other === bot || !other.alive || other.finished) continue;
            if (other.pushImmunityTimer > 0) continue;
            const d = Math.hypot(other.x - bot.x, other.y - bot.y);
            if (d < bestDist) {
                bestDist = d;
                best = other;
            }
        }
        return best;
    }

    _findPillarAhead(bot, track) {
        let best = null;
        let bestDist = 140;
        for (const p of track.pillars) {
            const dx = p.x - bot.x;
            if (dx < -15 || dx > 130) continue;
            const d = Math.hypot(dx, p.y - bot.y);
            if (d < bestDist) {
                bestDist = d;
                best = p;
            }
        }
        return best;
    }

    _findNearbyCoverSpot(bot, track, maxDist) {
        let best = null;
        let bestD = maxDist;
        for (const p of track.pillars) {
            const dxP = p.x - ARENA.turretX;
            const dyP = p.y - ARENA.turretY;
            const len = Math.hypot(dxP, dyP) || 1;
            const spotX = p.x + (dxP / len) * (p.r + PLAYER_CONST.radius + 14);
            const spotY = p.y + (dyP / len) * (p.r + PLAYER_CONST.radius + 14);
            const d = Math.hypot(spotX - bot.x, spotY - bot.y);
            if (d < bestD && isPointInCover(spotX, spotY, track)) {
                bestD = d;
                best = { x: spotX, y: spotY };
            }
        }
        return best;
    }
}
