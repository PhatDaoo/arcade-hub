// Crowd AI: Controls 30–60 NPCs with natural landmark visits, idle observation, and gentle separation
// Also provides optional Bot AI for Bot-filled player slots.

import { CHARACTER_RADIUS, CHARACTER_SPEED, generateAppearance } from './character.js';
import { getRandomWalkablePoint, resolveMapCollisions, isBlocked } from './maps.js';

export function createNPCs(count, map) {
    const npcs = [];
    for (let i = 0; i < count; i++) {
        const pos = getRandomWalkablePoint(map, 55);
        const target = pickDestination(map);
        npcs.push({
            id: `npc-${i}`,
            isPlayer: false,
            x: pos.x,
            y: pos.y,
            vx: 0,
            vy: 0,
            angle: Math.random() * Math.PI * 2,
            speed: 0,
            alive: true,
            appearance: generateAppearance(),
            animPhase: Math.random() * Math.PI * 2,
            state: Math.random() < 0.35 ? 'idle' : 'walk',
            stateTimer: 1.5 + Math.random() * 4.5,
            targetX: target.x,
            targetY: target.y,
            lookAngle: Math.random() * Math.PI * 2,
            isDoingTask: false,
            marked: false,
            panicTimer: 0
        });
    }
    return npcs;
}

function pickDestination(map) {
    // 72% chance to visit near a Landmark, 28% chance random stroll point
    if (Math.random() < 0.72 && map.landmarks.length > 0) {
        const lm = map.landmarks[Math.floor(Math.random() * map.landmarks.length)];
        for (let tries = 0; tries < 15; tries++) {
            const ang = Math.random() * Math.PI * 2;
            const dist = 24 + Math.random() * (lm.radius - 16);
            const tx = lm.x + Math.cos(ang) * dist;
            const ty = lm.y + Math.sin(ang) * dist;
            if (!isBlocked(map, tx, ty, CHARACTER_RADIUS + 4)) {
                return { x: tx, y: ty, lookAtX: lm.x, lookAtY: lm.y };
            }
        }
    }
    const pt = getRandomWalkablePoint(map, 55);
    return { x: pt.x, y: pt.y, lookAtX: null, lookAtY: null };
}

/**
 * Triggers a brief natural scatter for NPCs near an explosion/gunshot.
 */
export function triggerCrowdPanic(npcs, originX, originY, radius = 190) {
    for (const npc of npcs) {
        if (!npc.alive) continue;
        const dx = npc.x - originX;
        const dy = npc.y - originY;
        const dist = Math.hypot(dx, dy);
        if (dist < radius && dist > 1) {
            npc.panicTimer = 1.6 + Math.random() * 1.2;
            npc.state = 'walk';
            npc.targetX = npc.x + (dx / dist) * (90 + Math.random() * 80);
            npc.targetY = npc.y + (dy / dist) * (90 + Math.random() * 80);
        }
    }
}

export function updateNPCs(npcs, allEntities, map, dt) {
    for (const npc of npcs) {
        if (!npc.alive) {
            npc.speed = 0;
            continue;
        }

        if (npc.panicTimer > 0) {
            npc.panicTimer = Math.max(0, npc.panicTimer - dt);
        }

        if (npc.state === 'idle') {
            npc.stateTimer -= dt;
            npc.vx *= 0.82;
            npc.vy *= 0.82;
            npc.speed = Math.hypot(npc.vx, npc.vy);
            // Smoothly turn towards lookAngle
            npc.angle = lerpAngle(npc.angle, npc.lookAngle, dt * 3.5);

            if (npc.stateTimer <= 0) {
                const dest = pickDestination(map);
                npc.targetX = dest.x;
                npc.targetY = dest.y;
                npc.lookAtX = dest.lookAtX;
                npc.lookAtY = dest.lookAtY;
                npc.state = 'walk';
                npc.stateTimer = 6 + Math.random() * 7;
            }
            continue;
        }

        // WALK state
        npc.stateTimer -= dt;
        const dx = npc.targetX - npc.x;
        const dy = npc.targetY - npc.y;
        const dist = Math.hypot(dx, dy);

        if (dist < 14 || npc.stateTimer <= 0) {
            npc.state = 'idle';
            npc.stateTimer = 2.0 + Math.random() * 4.5;
            if (npc.lookAtX != null && npc.lookAtY != null) {
                npc.lookAngle = Math.atan2(npc.lookAtY - npc.y, npc.lookAtX - npc.x);
            } else {
                npc.lookAngle = npc.angle + (Math.random() - 0.5) * 1.6;
            }
            npc.vx = 0;
            npc.vy = 0;
            npc.speed = 0;
            continue;
        }

        // Desired direction
        let dirX = dx / dist;
        let dirY = dy / dist;

        // Gentle separation from nearby crowd members
        let sepX = 0;
        let sepY = 0;
        for (const other of allEntities) {
            if (other === npc || !other.alive) continue;
            const ox = npc.x - other.x;
            const oy = npc.y - other.y;
            const dSq = ox * ox + oy * oy;
            if (dSq > 0.1 && dSq < 900) {
                const d = Math.sqrt(dSq);
                const strength = (30 - d) / 30;
                sepX += (ox / d) * strength * 0.7;
                sepY += (oy / d) * strength * 0.7;
            }
        }

        dirX += sepX;
        dirY += sepY;
        const mag = Math.hypot(dirX, dirY) || 1;
        dirX /= mag;
        dirY /= mag;

        // Slight speed variation (0.85..1.0 of CHARACTER_SPEED, or 1.05 when briefly startled)
        const desiredSpeed = npc.panicTimer > 0 ? CHARACTER_SPEED * 1.05 : CHARACTER_SPEED * 0.94;
        npc.vx = dirX * desiredSpeed;
        npc.vy = dirY * desiredSpeed;

        const prevX = npc.x;
        const prevY = npc.y;
        npc.x += npc.vx * dt;
        npc.y += npc.vy * dt;
        resolveMapCollisions(npc, map, CHARACTER_RADIUS);

        const moved = Math.hypot(npc.x - prevX, npc.y - prevY);
        npc.speed = moved / Math.max(dt, 0.001);

        if (moved < 0.25 && npc.stateTimer < 11) {
            // Stuck on obstacle — pick a fresh destination
            const dest = pickDestination(map);
            npc.targetX = dest.x;
            npc.targetY = dest.y;
            npc.stateTimer = 6 + Math.random() * 5;
        } else {
            const targetAngle = Math.atan2(npc.vy, npc.vx);
            npc.angle = lerpAngle(npc.angle, targetAngle, dt * 7);
        }
    }
}

/**
 * Simple Bot Player AI so Bot-filled slots can walk to their secret landmarks and complete tasks naturally.
 */
export function computeBotInput(player, map, dt) {
    if (!player.alive) return { vx: 0, vy: 0, holdingTask: false };

    const nextTask = (player.tasks || []).find((t) => !t.done);
    if (!nextTask) {
        return { vx: 0, vy: 0, holdingTask: false };
    }

    const lm = map.landmarks.find((l) => l.id === nextTask.landmarkId);
    if (!lm) return { vx: 0, vy: 0, holdingTask: false };

    if (player._botPause === undefined) player._botPause = 1.5 + Math.random() * 2.5;
    if (player._botPause > 0) {
        player._botPause -= dt;
        return { vx: 0, vy: 0, holdingTask: false };
    }

    const dx = lm.x - player.x;
    const dy = lm.y - player.y;
    const dist = Math.hypot(dx, dy);

    if (dist < lm.radius - 14) {
        return { vx: 0, vy: 0, holdingTask: true };
    }

    // Stuck detection & perpendicular detour steering around walls/obstacles
    if (player._botLastX !== undefined) {
        const moved = Math.hypot(player.x - player._botLastX, player.y - player._botLastY);
        if (moved < 18 * dt) {
            player._botStuckTimer = (player._botStuckTimer || 0) + dt;
            if (player._botStuckTimer > 0.35) {
                player._botDetourTimer = 0.75;
                player._botDetourSign = (player._botDetourSign || 1) * -1;
                player._botStuckTimer = 0;
            }
        } else {
            player._botStuckTimer = 0;
        }
    }
    player._botLastX = player.x;
    player._botLastY = player.y;

    let vx = dx / dist;
    let vy = dy / dist;
    if (player._botDetourTimer > 0) {
        player._botDetourTimer -= dt;
        const sign = player._botDetourSign || 1;
        const px = -vy * sign;
        const py = vx * sign;
        vx = vx * 0.25 + px * 0.95;
        vy = vy * 0.25 + py * 0.95;
        const len = Math.hypot(vx, vy) || 1;
        vx /= len;
        vy /= len;
    }

    return {
        vx,
        vy,
        holdingTask: false
    };
}

export function lerpAngle(a, b, t) {
    let diff = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    return a + diff * Math.min(1, t);
}
