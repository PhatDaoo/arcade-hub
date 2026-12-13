// Smart Bot AI for Crown Keep
// - Without Crown: chases/intercepts Crown or King, uses Boost Pads, triggers DASH to steal
// - With Crown: evades nearest chasers, uses Bumpers/Boost Pads & corners to escape

import { ARENA_WIDTH, ARENA_HEIGHT, WALL_THICKNESS } from './maps.js';

function pointInsideWalls(x, y, map, pad = 18) {
    for (const w of map.walls) {
        if (x >= w.x - pad && x <= w.x + w.w + pad && y >= w.y - pad && y <= w.y + w.h + pad) {
            return true;
        }
    }
    return false;
}

function steerAroundWalls(player, dirX, dirY, map) {
    const len = Math.hypot(dirX, dirY);
    if (len < 0.001) return { x: 0, y: 0 };
    const nx = dirX / len;
    const ny = dirY / len;

    const lookAhead = 44;
    if (!pointInsideWalls(player.x + nx * lookAhead, player.y + ny * lookAhead, map, player.radius + 4)) {
        return { x: nx, y: ny };
    }

    // Try angled alternatives (+/- 35°, 70°, 110°)
    const baseAng = Math.atan2(ny, nx);
    const offsets = [0.6, -0.6, 1.2, -1.2, 1.9, -1.9];
    for (const off of offsets) {
        const ax = Math.cos(baseAng + off);
        const ay = Math.sin(baseAng + off);
        if (!pointInsideWalls(player.x + ax * lookAhead, player.y + ay * lookAhead, map, player.radius + 2)) {
            return { x: ax, y: ay };
        }
    }
    return { x: -nx, y: -ny };
}

export function updateBotAI(bot, players, crown, map, dt) {
    if (!bot._aiState) {
        bot._aiState = {
            thinkTimer: 0,
            wanderAngle: Math.random() * Math.PI * 2,
            stuckTimer: 0,
            lastX: bot.x,
            lastY: bot.y,
            unstuckTimer: 0,
            unstuckX: 0,
            unstuckY: 0
        };
    }

    const st = bot._aiState;
    st.thinkTimer -= dt;

    // Detect getting snagged on a corner
    const moved = Math.hypot(bot.x - st.lastX, bot.y - st.lastY);
    if (moved < 25 * dt) {
        st.stuckTimer += dt;
    } else {
        st.stuckTimer = 0;
    }
    st.lastX = bot.x;
    st.lastY = bot.y;

    if (st.stuckTimer > 0.35) {
        st.stuckTimer = 0;
        st.unstuckTimer = 0.35;
        const ang = Math.atan2(ARENA_HEIGHT / 2 - bot.y, ARENA_WIDTH / 2 - bot.x) + (Math.random() - 0.5) * 1.4;
        st.unstuckX = Math.cos(ang);
        st.unstuckY = Math.sin(ang);
    }

    if (st.unstuckTimer > 0) {
        st.unstuckTimer -= dt;
        bot.inputX = st.unstuckX;
        bot.inputY = st.unstuckY;
        return;
    }

    if (bot.hasCrown) {
        runEvadeBehavior(bot, players, map);
    } else {
        runChaseBehavior(bot, players, crown, map);
    }
}

function runEvadeBehavior(bot, players, map) {
    let repelX = 0;
    let repelY = 0;
    let nearestDist = Infinity;

    // Repel away from all chasers (stronger weight for closer chasers)
    for (const other of players) {
        if (other.slot === bot.slot) continue;
        const dx = bot.x - other.x;
        const dy = bot.y - other.y;
        const dist = Math.hypot(dx, dy) || 1;
        if (dist < nearestDist) nearestDist = dist;

        const weight = 1 / Math.max(40, dist * dist) * 18000;
        repelX += (dx / dist) * weight;
        repelY += (dy / dist) * weight;
    }

    // Softly keep away from arena corners/borders so bot doesn't trap itself
    const margin = 120;
    if (bot.x < WALL_THICKNESS + margin) repelX += 1.6;
    if (bot.x > ARENA_WIDTH - WALL_THICKNESS - margin) repelX -= 1.6;
    if (bot.y < WALL_THICKNESS + margin) repelY += 1.6;
    if (bot.y > ARENA_HEIGHT - WALL_THICKNESS - margin) repelY -= 1.6;

    // Slight attraction to nearby Boost Pads when fleeing
    for (const pad of map.boostPads) {
        const px = pad.x + pad.w / 2;
        const py = pad.y + pad.h / 2;
        const dist = Math.hypot(px - bot.x, py - bot.y);
        if (dist < 230 && bot.boostTimer <= 0.2) {
            repelX += ((px - bot.x) / (dist || 1)) * 0.9;
            repelY += ((py - bot.y) / (dist || 1)) * 0.9;
        }
    }

    // If a chaser is very close on Bumper Arena, skim near a bumper to bounce away
    if (nearestDist < 130 && map.bumpers.length > 0) {
        let bestB = null;
        let bestD = 175;
        for (const b of map.bumpers) {
            const d = Math.hypot(b.x - bot.x, b.y - bot.y);
            if (d < bestD) {
                bestD = d;
                bestB = b;
            }
        }
        if (bestB) {
            repelX += ((bestB.x - bot.x) / (bestD || 1)) * 0.75;
            repelY += ((bestB.y - bot.y) / (bestD || 1)) * 0.75;
        }
    }

    const steered = steerAroundWalls(bot, repelX, repelY, map);
    bot.inputX = steered.x;
    bot.inputY = steered.y;

    // Defensive DASH when a chaser closes in within 95px
    if (nearestDist < 95 && bot.dashCooldown <= 0) {
        bot.dashRequested = true;
    }
}

function runChaseBehavior(bot, players, crown, map) {
    let targetX = crown.x;
    let targetY = crown.y;
    let chasingKing = false;

    if (crown.state === 'carried') {
        const king = players.find((p) => p.slot === crown.holderSlot);
        if (king) {
            chasingKing = true;
            // Lead the King's movement for smarter interception
            const dist = Math.hypot(king.x - bot.x, king.y - bot.y);
            const leadSec = Math.min(0.32, dist / 650);
            targetX = king.x + king.vx * leadSec;
            targetY = king.y + king.vy * leadSec;
        }
    } else if (crown.state === 'flying') {
        targetX = crown.x + crown.vx * 0.18;
        targetY = crown.y + crown.vy * 0.18;
    }

    const dx = targetX - bot.x;
    const dy = targetY - bot.y;
    const dist = Math.hypot(dx, dy) || 1;

    const steered = steerAroundWalls(bot, dx, dy, map);
    bot.inputX = steered.x;
    bot.inputY = steered.y;

    // Trigger DASH to lunge-steal or grab loose Crown
    if (bot.dashCooldown <= 0) {
        if (chasingKing && crown.canBeStolen() && dist > 38 && dist < 135) {
            bot.dashRequested = true;
        } else if (!chasingKing && crown.canPlayerPickUp(bot.slot) && dist > 45 && dist < 155) {
            bot.dashRequested = true;
        }
    }
}
