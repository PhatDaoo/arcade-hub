// Bomb Tag — Smart Bot AI (Chaser with Lunge Dash & Portal Ambush, Runner with Corner Escape)

import { ARENA_WIDTH, ARENA_HEIGHT, WALL_THICKNESS } from './maps.js';

function segmentHitsRect(x1, y1, x2, y2, r, pad = 18) {
    const rx = r.x - pad;
    const ry = r.y - pad;
    const rw = r.w + pad * 2;
    const rh = r.h + pad * 2;

    // Sample points along ray (fast & deterministic for small obstacle counts)
    const steps = 6;
    for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const px = x1 + (x2 - x1) * t;
        const py = y1 + (y2 - y1) * t;
        if (px >= rx && px <= rx + rw && py >= ry && py <= ry + rh) {
            return true;
        }
    }
    return false;
}

function isBlocked(x, y, map, pad = 26) {
    if (
        x < WALL_THICKNESS + pad ||
        x > ARENA_WIDTH - WALL_THICKNESS - pad ||
        y < WALL_THICKNESS + pad ||
        y > ARENA_HEIGHT - WALL_THICKNESS - pad
    ) {
        return true;
    }
    for (const obs of map.obstacles) {
        if (
            x >= obs.x - pad &&
            x <= obs.x + obs.w + pad &&
            y >= obs.y - pad &&
            y <= obs.y + obs.h + pad
        ) {
            return true;
        }
    }
    return false;
}

function steerAroundObstacles(bot, desiredX, desiredY, map) {
    const baseAngle = Math.atan2(desiredY, desiredX);
    const probeDist = 66;

    // Check straight ahead first
    const sx = bot.x + Math.cos(baseAngle) * probeDist;
    const sy = bot.y + Math.sin(baseAngle) * probeDist;
    let straightClear = !isBlocked(sx, sy, map, 24);
    if (straightClear) {
        for (const obs of map.obstacles) {
            if (segmentHitsRect(bot.x, bot.y, sx, sy, obs, 20)) {
                straightClear = false;
                break;
            }
        }
    }
    if (straightClear) {
        return { x: Math.cos(baseAngle), y: Math.sin(baseAngle) };
    }

    // Fan out left and right to find the clearest steering direction
    const offsets = [0.42, -0.42, 0.85, -0.85, 1.3, -1.3, 1.8, -1.8, Math.PI];
    for (const off of offsets) {
        const ang = baseAngle + off;
        const tx = bot.x + Math.cos(ang) * probeDist;
        const ty = bot.y + Math.sin(ang) * probeDist;
        if (!isBlocked(tx, ty, map, 22)) {
            return { x: Math.cos(ang), y: Math.sin(ang) };
        }
    }

    return { x: Math.cos(baseAngle), y: Math.sin(baseAngle) };
}

export function computeBotControl(bot, players, bombs, map, canPassPairFn, timeSec) {
    if (!bot.alive) return { x: 0, y: 0, dash: false };

    let desiredX = 0;
    let desiredY = 0;
    let wantsDash = false;

    if (bot.hasBomb) {
        // CHASER MODE: Hunt nearest alive survivor without a bomb and not on pass-lock
        let bestTarget = null;
        let bestDist = Infinity;

        for (const other of players) {
            if (!other.alive || other.slot === bot.slot || other.hasBomb) continue;
            if (!canPassPairFn(bot.slot, other.slot)) continue;
            const d = Math.hypot(other.x - bot.x, other.y - bot.y);
            if (d < bestDist) {
                bestDist = d;
                bestTarget = other;
            }
        }

        if (bestTarget) {
            // Lead target slightly
            let goalX = bestTarget.x + bestTarget.vx * 0.16;
            let goalY = bestTarget.y + bestTarget.vy * 0.16;

            // Check if taking a portal cuts the distance significantly
            if (bot.portalCooldown <= 0 && map.portals.length > 0 && bestDist > 360) {
                for (const p of map.portals) {
                    const dest = map.portals.find((q) => q.id === p.pairId);
                    if (!dest) continue;
                    const distViaPortal =
                        Math.hypot(p.x - bot.x, p.y - bot.y) +
                        Math.hypot(bestTarget.x - dest.x, bestTarget.y - dest.y);
                    if (distViaPortal + 120 < bestDist) {
                        goalX = p.x;
                        goalY = p.y;
                        break;
                    }
                }
            }

            desiredX = goalX - bot.x;
            desiredY = goalY - bot.y;

            // Dash lunge when within striking distance
            if (bestDist > 85 && bestDist < 225 && bot.dashCooldown <= 0) {
                wantsDash = true;
            }
        } else {
            // Orbit center if all other survivors are momentarily locked
            desiredX = ARENA_WIDTH / 2 - bot.x;
            desiredY = ARENA_HEIGHT / 2 - bot.y;
        }
    } else {
        // RUNNER MODE: Flee from all bomb holders, avoid corners, use portals & dash
        let nearestThreat = null;
        let nearestThreatDist = Infinity;

        for (const other of players) {
            if (!other.alive || !other.hasBomb || other.slot === bot.slot) continue;
            const dx = bot.x - other.x;
            const dy = bot.y - other.y;
            const d = Math.hypot(dx, dy) || 1;
            if (d < nearestThreatDist) {
                nearestThreatDist = d;
                nearestThreat = other;
            }
            const weight = 1 / Math.pow(Math.max(d, 40), 1.6);
            desiredX += (dx / d) * weight * 12000;
            desiredY += (dy / d) * weight * 12000;
        }

        // Anti-wall & anti-corner repulsion so bots don't trap themselves in corners
        const margin = 155;
        const leftSpace = bot.x - WALL_THICKNESS;
        const rightSpace = ARENA_WIDTH - WALL_THICKNESS - bot.x;
        const topSpace = bot.y - WALL_THICKNESS;
        const botSpace = ARENA_HEIGHT - WALL_THICKNESS - bot.y;

        if (leftSpace < margin) desiredX += ((margin - leftSpace) / margin) * 1.45;
        if (rightSpace < margin) desiredX -= ((margin - rightSpace) / margin) * 1.45;
        if (topSpace < margin) desiredY += ((margin - topSpace) / margin) * 1.45;
        if (botSpace < margin) desiredY -= ((margin - botSpace) / margin) * 1.45;

        // Slight tangential drift so bots loop around the arena instead of backing into corners
        const cx = ARENA_WIDTH / 2 - bot.x;
        const cy = ARENA_HEIGHT / 2 - bot.y;
        const orbitSign = bot.slot % 2 === 0 ? 1 : -1;
        desiredX += (-cy / 600) * 0.45 * orbitSign + Math.cos(timeSec * 1.5 + bot.slot) * 0.12;
        desiredY += (cx / 600) * 0.45 * orbitSign + Math.sin(timeSec * 1.5 + bot.slot) * 0.12;

        // Smart portal escape when threat is close and a portal is nearby
        if (bot.portalCooldown <= 0 && map.portals.length > 0 && nearestThreat && nearestThreatDist < 260) {
            for (const p of map.portals) {
                const dToPortal = Math.hypot(p.x - bot.x, p.y - bot.y);
                const dest = map.portals.find((q) => q.id === p.pairId);
                if (dToPortal < 190 && dest) {
                    const destDistFromThreat = Math.hypot(dest.x - nearestThreat.x, dest.y - nearestThreat.y);
                    if (destDistFromThreat > nearestThreatDist + 180) {
                        desiredX = p.x - bot.x;
                        desiredY = p.y - bot.y;
                        break;
                    }
                }
            }
        }

        // Emergency Dash when a bomb holder closes in
        if (nearestThreat && nearestThreatDist < 135 && bot.dashCooldown <= 0) {
            wantsDash = true;
        }
    }

    if (Math.hypot(desiredX, desiredY) < 0.01) {
        desiredX = Math.cos(timeSec + bot.slot);
        desiredY = Math.sin(timeSec + bot.slot);
    }

    const steered = steerAroundObstacles(bot, desiredX, desiredY, map);
    return {
        x: steered.x,
        y: steered.y,
        dash: wantsDash
    };
}
