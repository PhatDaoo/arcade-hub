// Physics Rope Tether (Iterative Distance Constraints + Matte Inked Cord Rendering)

import { resolveWorldOverlap } from './physics.js';

const CONSTRAINT_ITERATIONS = 5;

/**
 * Enforce distance constraints between sequential active players (P1—P2—P3...).
 * Grounded buddies anchor slightly heavier so they can hoist dangling teammates out of pits.
 */
export function solveRopeConstraints(players, world, maxLength) {
    if (players.length < 2) return;

    const tautPairs = new Set();

    for (let iter = 0; iter < CONSTRAINT_ITERATIONS; iter++) {
        for (let i = 0; i < players.length - 1; i++) {
            const a = players[i];
            const b = players[i + 1];
            if (a.inDoor || b.inDoor) continue;

            const ax = a.x + a.w * 0.5;
            const ay = a.y + a.h * 0.5;
            const bx = b.x + b.w * 0.5;
            const by = b.y + b.h * 0.5;

            const dx = bx - ax;
            const dy = by - ay;
            const dist = Math.hypot(dx, dy);

            if (dist <= maxLength || dist < 0.001) continue;

            tautPairs.add(i);
            const nx = dx / dist;
            const ny = dy / dist;
            const excess = dist - maxLength;

            // Grounded players resist pull more so they can anchor dangling teammates
            let wA = 0.5;
            let wB = 0.5;
            if (a.onGround && !b.onGround) {
                wA = 0.28;
                wB = 0.72;
            } else if (!a.onGround && b.onGround) {
                wA = 0.72;
                wB = 0.28;
            }

            a.x += nx * excess * wA;
            a.y += ny * excess * wA;
            b.x -= nx * excess * wB;
            b.y -= ny * excess * wB;

            // Never pull a buddy inside solid world geometry or heavy blocks
            resolveWorldOverlap(world, a);
            resolveWorldOverlap(world, b);
        }
    }

    // Damp outward vertical velocity on any pair that stretched taut this frame
    for (const i of tautPairs) {
        const a = players[i];
        const b = players[i + 1];
        const dx = (b.x + b.w * 0.5) - (a.x + a.w * 0.5);
        const dy = (b.y + b.h * 0.5) - (a.y + a.h * 0.5);
        const dist = Math.hypot(dx, dy);
        if (dist < 0.001) continue;
        const nx = dx / dist;
        const ny = dy / dist;
        const wA = a.onGround && !b.onGround ? 0.28 : (!a.onGround && b.onGround ? 0.72 : 0.5);
        const wB = 1 - wA;
        const outwardVel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (outwardVel > 0) {
            a.vy += ny * outwardVel * wA * 0.85;
            b.vy -= ny * outwardVel * wB * 0.85;
        }
    }
}

/**
 * Draw matte ink-outlined rope segments between sequential active players.
 */
export function drawRopes(ctx, players, maxLength) {
    if (players.length < 2) return;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (let i = 0; i < players.length - 1; i++) {
        const a = players[i];
        const b = players[i + 1];
        if (a.inDoor || b.inDoor) continue;

        const ax = a.x + a.w * 0.5;
        const ay = a.y + a.h * 0.55;
        const bx = b.x + b.w * 0.5;
        const by = b.y + b.h * 0.55;

        const dist = Math.hypot(bx - ax, by - ay);
        const tension = Math.min(1, dist / Math.max(1, maxLength));
        const sag = Math.max(0, (1 - tension) * 34);

        const midX = (ax + bx) * 0.5;
        const midY = (ay + by) * 0.5 + sag;

        // Outer ink outline
        ctx.strokeStyle = '#11141b';
        ctx.lineWidth = 8.5;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.quadraticCurveTo(midX, midY, bx, by);
        ctx.stroke();

        // Inner rope cord (warm hemp when relaxed, crimson when stretched tight)
        ctx.strokeStyle = tension > 0.92 ? '#ef4444' : '#f59e0b';
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.quadraticCurveTo(midX, midY, bx, by);
        ctx.stroke();

        // Anchor rings on players
        ctx.fillStyle = '#334155';
        ctx.strokeStyle = '#11141b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(ax, ay, 4.2, 0, Math.PI * 2);
        ctx.arc(bx, by, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    }

    ctx.restore();
}
