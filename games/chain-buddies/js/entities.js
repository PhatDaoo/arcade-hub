// Entities, Player Rendering & Matte Tabletop Canvas 2D Art (Zero Neon Glow, Zero System Emojis)

import { GRID_COLS, GRID_ROWS, TILE_SIZE, LINK_COLORS } from './levels.js';
import { drawEmoteBubble } from './particles.js';
import { soundManager } from './sound.js';

export const PLAYER_W = 30;
export const PLAYER_H = 34;

export const PLAYER_PALETTE = [
    { slot: 1, name: 'P1', color: '#ef4444', shade: '#b91c1c' }, // Coral Red
    { slot: 2, name: 'P2', color: '#0ea5e9', shade: '#0369a1' }, // Sky Blue
    { slot: 3, name: 'P3', color: '#f59e0b', shade: '#b45309' }, // Amber Gold
    { slot: 4, name: 'P4', color: '#22c55e', shade: '#15803d' }, // Emerald Green
    { slot: 5, name: 'P5', color: '#8b5cf6', shade: '#6d28d9' }, // Violet
    { slot: 6, name: 'P6', color: '#ec4899', shade: '#be185d' }  // Rose Pink
];

function isSafeSpawnPos(world, x, y) {
    if (!world) return true;
    if (x < 4 || x + PLAYER_W > GRID_COLS * TILE_SIZE - 4) return false;
    const minC = Math.max(0, Math.floor(x / TILE_SIZE));
    const maxC = Math.min(GRID_COLS - 1, Math.floor((x + PLAYER_W - 0.5) / TILE_SIZE));
    const minR = Math.max(0, Math.floor(y / TILE_SIZE));
    const maxR = Math.min(GRID_ROWS - 1, Math.floor((y + PLAYER_H - 0.5) / TILE_SIZE));
    for (let r = minR; r <= maxR; r++) {
        for (let c = minC; c <= maxC; c++) {
            if (world.tiles[r][c] === 1) return false;
        }
    }
    // Ensure solid floor beneath spawn
    const floorR = Math.min(GRID_ROWS - 1, Math.floor((y + PLAYER_H + 4) / TILE_SIZE));
    let hasFloor = false;
    for (let c = minC; c <= maxC; c++) {
        if (world.tiles[floorR][c] === 1) { hasFloor = true; break; }
    }
    if (!hasFloor) return false;
    for (const blk of world.blocks) {
        if (rectsOverlap(x, y, PLAYER_W, PLAYER_H, blk.x, blk.y, blk.w, blk.h)) return false;
    }
    for (const sp of world.springs) {
        if (rectsOverlap(x, y, PLAYER_W, PLAYER_H, sp.x, sp.y, sp.w, sp.h)) return false;
    }
    for (const sk of world.spikes) {
        if (rectsOverlap(x, y, PLAYER_W, PLAYER_H, sk.x, sk.y, sk.w, sk.h)) return false;
    }
    return true;
}

export function createPlayers(count, spawns, world = null) {
    const players = [];
    for (let i = 0; i < count; i++) {
        const pal = PLAYER_PALETTE[i % PLAYER_PALETTE.length];
        const sp = spawns[i % spawns.length];
        const spreadIdx = Math.floor(i / spawns.length);
        const step = PLAYER_W + 6;
        let px = sp.x + (spawns.length === 1 ? i * step : spreadIdx * step);
        let py = sp.y;

        if (world && !isSafeSpawnPos(world, px, py)) {
            // Try alternating safe horizontal offsets around spawn, else stack vertically on spawn
            let placed = false;
            const candidates = [0, -24, 24, -48, 48, -72, 72, -16, 16];
            for (const dx of candidates) {
                const cx = sp.x + dx;
                const overlapsExisting = players.some((op) => Math.abs(op.x - cx) < PLAYER_W - 4 && Math.abs(op.y - sp.y) < PLAYER_H);
                if (!overlapsExisting && isSafeSpawnPos(world, cx, sp.y)) {
                    px = cx;
                    py = sp.y;
                    placed = true;
                    break;
                }
            }
            if (!placed) {
                const stackRow = Math.floor(i / 2);
                const stackCol = i % 2;
                px = sp.x + stackCol * (PLAYER_W + 4);
                py = Math.max(TILE_SIZE, sp.y - stackRow * (PLAYER_H + 2));
                if (!isSafeSpawnPos(world, px, sp.y)) {
                    px = sp.x;
                    py = Math.max(TILE_SIZE, sp.y - i * (PLAYER_H + 2));
                }
            }
        }

        players.push({
            slot: i + 1,
            name: pal.name,
            color: pal.color,
            shade: pal.shade,
            x: px,
            y: py,
            w: PLAYER_W,
            h: PLAYER_H,
            vx: 0,
            vy: 0,
            lastDx: 0,
            lastDy: 0,
            facing: 1,
            onGround: false,
            standingOn: null,
            coyoteTimer: 0,
            jumpBufferTimer: 0,
            jumpHeldPrev: false,
            springLaunched: false,
            walkCycle: 0,
            scaleX: 1,
            scaleY: 1,
            inDoor: false,
            emoteIcon: null,
            emoteTimer: 0
        });
    }
    return players;
}

function rectsOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

/**
 * Update buttons, gates, bridges, springs, spikes, key, and exit door.
 * Returns { hazardHit, keyPicked, doorUnlocked, levelCleared }.
 */
export function updateEntities(world, players, dt, particles, onHaptic) {
    const result = {
        hazardHit: false,
        keyPicked: false,
        doorUnlocked: false,
        levelCleared: false
    };

    const activePlayers = players.filter((p) => !p.inDoor);

    // 1. Pressure Buttons
    const activeIds = new Set();
    for (const btn of world.buttons) {
        const wasPressed = btn.pressed;
        let pressed = false;

        for (const p of activePlayers) {
            if (rectsOverlap(p.x, p.y, p.w, p.h + 2, btn.x, btn.y - 4, btn.w, btn.h + 6)) {
                pressed = true;
                break;
            }
        }
        if (!pressed) {
            for (const b of world.blocks) {
                if (rectsOverlap(b.x, b.y, b.w, b.h + 2, btn.x, btn.y - 4, btn.w, btn.h + 6)) {
                    pressed = true;
                    break;
                }
            }
        }

        btn.pressed = pressed;
        if (pressed) activeIds.add(btn.id);
        if (pressed !== wasPressed) {
            soundManager.playButton(pressed);
        }
    }

    // 2. Gates (a..d: open when button pressed) & Bridges (A..D: solid when button pressed)
    for (const gate of world.gates) {
        gate.open = activeIds.has(gate.id);
    }
    for (const bridge of world.bridges) {
        bridge.solid = activeIds.has(bridge.id);
    }

    // 3. Springs
    for (const sp of world.springs) {
        if (sp.bounceAnim > 0) {
            sp.bounceAnim = Math.max(0, sp.bounceAnim - dt * 5);
        }
        for (const p of activePlayers) {
            if (rectsOverlap(p.x + 2, p.y + p.h - 10, p.w - 4, 12, sp.x + 4, sp.y + 16, sp.w - 8, 24)) {
                if (p.vy >= -40) {
                    p.vy = -900;
                    p.springLaunched = true;
                    p.onGround = false;
                    p.standingOn = null;
                    p.coyoteTimer = 0;
                    p.scaleX = 0.72;
                    p.scaleY = 1.32;
                    sp.bounceAnim = 1;
                    soundManager.playSpring();
                    particles.spawnDust(sp.x + sp.w / 2, sp.y + 18, '#f59e0b', 7);
                    if (onHaptic) onHaptic(p.slot, [25]);
                }
            }
        }
    }

    // 4. Spikes (forgiving inset hitbox)
    for (const spike of world.spikes) {
        const sx = spike.x + 7;
        const sy = spike.y + 16;
        const sw = spike.w - 14;
        const sh = spike.h - 16;
        for (const p of activePlayers) {
            if (rectsOverlap(p.x + 3, p.y + 3, p.w - 6, p.h - 4, sx, sy, sw, sh)) {
                result.hazardHit = true;
                particles.spawnBurst(p.x + p.w / 2, p.y + p.h / 2, p.color, 14);
                return result;
            }
        }
    }

    // 5. Key
    if (world.key && !world.key.used) {
        world.key.bobPhase += dt * 4;
        if (!world.key.collectedBy) {
            for (const p of activePlayers) {
                if (rectsOverlap(p.x, p.y, p.w, p.h, world.key.x - 14, world.key.y - 14, 28, 28)) {
                    world.key.collectedBy = p;
                    result.keyPicked = true;
                    soundManager.playKeyPickup();
                    particles.spawnBurst(world.key.x, world.key.y, '#f59e0b', 14);
                    if (onHaptic) onHaptic(p.slot, [35, 25, 60]);
                    break;
                }
            }
        } else {
            const carrier = world.key.collectedBy;
            const targetX = carrier.x + carrier.w / 2 - carrier.facing * 26;
            const targetY = carrier.y + 6 + Math.sin(world.key.bobPhase) * 4;
            world.key.x += (targetX - world.key.x) * Math.min(1, dt * 10);
            world.key.y += (targetY - world.key.y) * Math.min(1, dt * 10);
        }
    }

    // 6. Exit Door
    const door = world.exitDoor;
    if (door) {
        if (!door.unlocked && world.key && world.key.collectedBy) {
            const c = world.key.collectedBy;
            if (rectsOverlap(c.x, c.y, c.w, c.h, door.x - 6, door.y, door.w + 12, door.h)) {
                door.unlocked = true;
                world.key.used = true;
                result.doorUnlocked = true;
                soundManager.playDoorUnlock();
                particles.spawnBurst(door.x + door.w / 2, door.y + door.h / 2, '#22c55e', 16);
                if (onHaptic) onHaptic(null, [40, 30, 40]);
            }
        }

        if (door.unlocked) {
            for (const p of activePlayers) {
                if (rectsOverlap(p.x + 5, p.y + 4, p.w - 10, p.h - 4, door.x + 4, door.y + 8, door.w - 8, door.h - 8)) {
                    p.inDoor = true;
                    p.vx = 0;
                    p.vy = 0;
                    p.standingOn = null;
                    if (!door.enteredSlots.includes(p.slot)) {
                        door.enteredSlots.push(p.slot);
                    }
                    soundManager.playDoorEnter();
                    particles.spawnDust(door.x + door.w / 2, door.y + door.h - 10, p.color, 6);
                }
            }

            if (players.length > 0 && players.every((p) => p.inDoor)) {
                result.levelCleared = true;
            }
        }
    }

    // 7. Update player visual squash/stretch & emote timers
    for (const p of players) {
        p.scaleX += (1 - p.scaleX) * Math.min(1, dt * 14);
        p.scaleY += (1 - p.scaleY) * Math.min(1, dt * 14);
        if (p.emoteTimer > 0) {
            p.emoteTimer = Math.max(0, p.emoteTimer - dt);
        }
        if (Math.abs(p.vx) > 20 && p.onGround) {
            p.walkCycle += dt * 13;
        } else {
            p.walkCycle = 0;
        }
    }

    return result;
}

// ==================== CANVAS 2D MATTE TABLETOP RENDERING ====================

export function drawWorld(ctx, world, players, activePlayerCount, time) {
    const W = GRID_COLS * TILE_SIZE;
    const H = GRID_ROWS * TILE_SIZE;

    // 1. Matte paper-cream board surface
    ctx.fillStyle = '#f2efe6';
    ctx.fillRect(0, 0, W, H);

    // Subtle tabletop dot grid
    ctx.fillStyle = 'rgba(17, 20, 27, 0.07)';
    for (let r = 1; r < GRID_ROWS; r++) {
        for (let c = 1; c < GRID_COLS; c++) {
            ctx.fillRect(c * TILE_SIZE - 1, r * TILE_SIZE - 1, 2, 2);
        }
    }

    // 2. Exit Door (behind players)
    if (world.exitDoor) {
        drawExitDoor(ctx, world.exitDoor, players.length);
    }

    // 3. Gates & Bridges
    for (const g of world.gates) {
        drawGateOrBridge(ctx, g, !g.open, false);
    }
    for (const br of world.bridges) {
        drawGateOrBridge(ctx, br, br.solid, true);
    }

    // 4. Solid Tiles (#)
    for (let r = 0; r < GRID_ROWS; r++) {
        for (let c = 0; c < GRID_COLS; c++) {
            if (world.tiles[r][c] === 1) {
                const topExposed = r === 0 || world.tiles[r - 1][c] === 0;
                drawSolidTile(ctx, c * TILE_SIZE, r * TILE_SIZE, topExposed);
            }
        }
    }

    // 5. Spikes
    for (const sp of world.spikes) {
        drawSpike(ctx, sp.x, sp.y, sp.w, sp.h);
    }

    // 6. Springs
    for (const sp of world.springs) {
        drawSpring(ctx, sp);
    }

    // 7. Pressure Buttons
    for (const btn of world.buttons) {
        drawButton(ctx, btn);
    }

    // 8. Heavy Push Blocks
    for (const blk of world.blocks) {
        const effWeight = Math.max(1, Math.min(blk.weight, activePlayerCount));
        drawHeavyBlock(ctx, blk, effWeight);
    }

    // 9. Key
    if (world.key && !world.key.used) {
        drawKey(ctx, world.key, time);
    }
}

function drawSolidTile(ctx, x, y, topExposed) {
    ctx.fillStyle = '#d9ccb8';
    ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);

    // Subtle matte bevel
    ctx.fillStyle = '#cbbba4';
    ctx.fillRect(x + 2, y + TILE_SIZE - 7, TILE_SIZE - 4, 5);

    if (topExposed) {
        ctx.fillStyle = '#e7dfd0';
        ctx.fillRect(x + 2, y + 2, TILE_SIZE - 4, 7);
    }

    // Brick detail line
    ctx.strokeStyle = 'rgba(17, 20, 27, 0.14)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x + 2, y + TILE_SIZE * 0.5);
    ctx.lineTo(x + TILE_SIZE - 2, y + TILE_SIZE * 0.5);
    ctx.stroke();

    // Sharp ink outline
    ctx.strokeStyle = '#11141b';
    ctx.lineWidth = 2.2;
    ctx.strokeRect(x + 1, y + 1, TILE_SIZE - 2, TILE_SIZE - 2);
}

function drawSpike(ctx, x, y, w, h) {
    const count = 3;
    const sw = w / count;
    for (let i = 0; i < count; i++) {
        const sx = x + i * sw;
        ctx.beginPath();
        ctx.moveTo(sx + 1, y + h);
        ctx.lineTo(sx + sw * 0.5, y + h - 22);
        ctx.lineTo(sx + sw - 1, y + h);
        ctx.closePath();
        ctx.fillStyle = '#ef4444';
        ctx.fill();
        ctx.strokeStyle = '#11141b';
        ctx.lineWidth = 2.2;
        ctx.stroke();
    }
}

function drawSpring(ctx, sp) {
    const ext = sp.bounceAnim * 12;
    const padY = sp.y + 18 - ext;
    const baseY = sp.y + sp.h - 4;

    // Coils
    ctx.strokeStyle = '#11141b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(sp.x + 10, baseY);
    ctx.lineTo(sp.x + sp.w - 10, (baseY + padY) * 0.5 + 4);
    ctx.lineTo(sp.x + 10, padY + 8);
    ctx.lineTo(sp.x + sp.w - 10, padY + 8);
    ctx.stroke();

    // Base plate
    ctx.fillStyle = '#475569';
    ctx.strokeStyle = '#11141b';
    ctx.lineWidth = 2;
    ctx.fillRect(sp.x + 5, baseY - 3, sp.w - 10, 6);
    ctx.strokeRect(sp.x + 5, baseY - 3, sp.w - 10, 6);

    // Top bounce pad
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(sp.x + 3, padY, sp.w - 6, 10);
    ctx.strokeRect(sp.x + 3, padY, sp.w - 6, 10);
}

function drawButton(ctx, btn) {
    const color = LINK_COLORS[btn.id] || '#ef4444';
    const pressOffset = btn.pressed ? 6 : 0;

    // Button cap
    ctx.fillStyle = color;
    ctx.strokeStyle = '#11141b';
    ctx.lineWidth = 2.2;
    ctx.fillRect(btn.x + 3, btn.y + pressOffset, btn.w - 6, btn.h - pressOffset);
    ctx.strokeRect(btn.x + 3, btn.y + pressOffset, btn.w - 6, btn.h - pressOffset);

    // Base housing
    ctx.fillStyle = '#334155';
    ctx.fillRect(btn.x, btn.y + btn.h - 5, btn.w, 6);
    ctx.strokeRect(btn.x, btn.y + btn.h - 5, btn.w, 6);

    // Small ID tag
    ctx.fillStyle = '#11141b';
    ctx.font = '700 10px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(btn.id), btn.x + btn.w / 2, btn.y - 3 + pressOffset);
}

function drawGateOrBridge(ctx, obj, isSolid, isBridge) {
    const color = LINK_COLORS[obj.id] || '#ef4444';

    if (isSolid) {
        // Hard shadow
        ctx.fillStyle = 'rgba(17, 20, 27, 0.16)';
        ctx.fillRect(obj.x + 3, obj.y + 3, obj.w, obj.h);

        ctx.fillStyle = color;
        ctx.fillRect(obj.x + 1, obj.y + 1, obj.w - 2, obj.h - 2);

        // Diagonal stripe or rivets
        ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
        if (isBridge) {
            ctx.fillRect(obj.x + 4, obj.y + 4, obj.w - 8, 6);
        } else {
            ctx.fillRect(obj.x + 6, obj.y + 4, 6, obj.h - 8);
        }

        ctx.strokeStyle = '#11141b';
        ctx.lineWidth = 2.4;
        ctx.strokeRect(obj.x + 1, obj.y + 1, obj.w - 2, obj.h - 2);

        // Link ID badge
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 13px Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(obj.id), obj.x + obj.w / 2, obj.y + obj.h / 2 + 1);
    } else {
        // Ghost dashed outline when passable
        ctx.save();
        ctx.setLineDash([5, 4]);
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.strokeRect(obj.x + 3, obj.y + 3, obj.w - 6, obj.h - 6);
        ctx.restore();

        ctx.fillStyle = color;
        ctx.globalAlpha = 0.45;
        ctx.font = '700 11px Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(obj.id), obj.x + obj.w / 2, obj.y + obj.h / 2);
        ctx.globalAlpha = 1;
    }
}

function drawHeavyBlock(ctx, blk, effectiveWeight) {
    // Hard ink shadow
    ctx.fillStyle = 'rgba(17, 20, 27, 0.2)';
    ctx.fillRect(blk.x + 3, blk.y + 3, blk.w, blk.h);

    const moving = blk.pushCount >= effectiveWeight;
    ctx.fillStyle = moving ? '#f59e0b' : '#64748b';
    ctx.fillRect(blk.x, blk.y, blk.w, blk.h);

    // Inner bevel frame
    ctx.fillStyle = moving ? '#fbbf24' : '#94a3b8';
    ctx.fillRect(blk.x + 5, blk.y + 5, blk.w - 10, blk.h - 10);

    ctx.strokeStyle = '#11141b';
    ctx.lineWidth = 2.6;
    ctx.strokeRect(blk.x, blk.y, blk.w, blk.h);

    // Weight number
    ctx.fillStyle = '#11141b';
    ctx.font = '700 18px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(effectiveWeight), blk.x + blk.w / 2, blk.y + blk.h / 2 + 1);

    // Push progress dots on top edge if being pushed
    if (blk.pushCount > 0) {
        const dotGap = 9;
        const startX = blk.x + blk.w / 2 - ((effectiveWeight - 1) * dotGap) / 2;
        for (let i = 0; i < effectiveWeight; i++) {
            ctx.beginPath();
            ctx.arc(startX + i * dotGap, blk.y - 7, 3.5, 0, Math.PI * 2);
            ctx.fillStyle = i < blk.pushCount ? '#22c55e' : '#cbd5e1';
            ctx.fill();
            ctx.strokeStyle = '#11141b';
            ctx.lineWidth = 1.6;
            ctx.stroke();
        }
    }
}

function drawKey(ctx, key, time) {
    const bob = key.collectedBy ? 0 : Math.sin(time * 4.5) * 4;
    const x = key.x;
    const y = key.y + bob;

    ctx.save();
    ctx.translate(x, y);

    // Key shaft & teeth
    ctx.fillStyle = '#f59e0b';
    ctx.strokeStyle = '#11141b';
    ctx.lineWidth = 2.4;

    ctx.beginPath();
    ctx.rect(2, -3, 14, 6);
    ctx.rect(9, 3, 4, 5);
    ctx.rect(14, 3, 4, 6);
    ctx.fill();
    ctx.stroke();

    // Key ring head
    ctx.beginPath();
    ctx.arc(-5, 0, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(-5, 0, 3, 0, Math.PI * 2);
    ctx.fillStyle = '#f2efe6';
    ctx.fill();
    ctx.stroke();

    ctx.restore();
}

function drawExitDoor(ctx, door, totalPlayers) {
    // Door frame
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#11141b';
    ctx.lineWidth = 2.6;
    ctx.fillRect(door.x - 3, door.y - 3, door.w + 6, door.h + 3);
    ctx.strokeRect(door.x - 3, door.y - 3, door.w + 6, door.h + 3);

    // Door interior
    if (door.unlocked) {
        ctx.fillStyle = '#1e222b';
        ctx.fillRect(door.x + 2, door.y + 2, door.w - 4, door.h - 2);
        // Green open arch highlight
        ctx.strokeStyle = '#22c55e';
        ctx.lineWidth = 3;
        ctx.strokeRect(door.x + 3, door.y + 3, door.w - 6, door.h - 4);
    } else {
        ctx.fillStyle = '#b45309';
        ctx.fillRect(door.x + 2, door.y + 2, door.w - 4, door.h - 2);
        // Keyhole vector
        const cx = door.x + door.w / 2;
        const cy = door.y + door.h / 2 - 2;
        ctx.fillStyle = '#11141b';
        ctx.beginPath();
        ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(cx - 3, cy + 2);
        ctx.lineTo(cx + 3, cy + 2);
        ctx.lineTo(cx + 4.5, cy + 12);
        ctx.lineTo(cx - 4.5, cy + 12);
        ctx.closePath();
        ctx.fill();
    }

    // Top status pill
    const pillText = door.unlocked ? `${door.enteredSlots.length}/${totalPlayers}` : 'LOCKED';
    ctx.fillStyle = door.unlocked ? '#22c55e' : '#f59e0b';
    ctx.strokeStyle = '#11141b';
    ctx.lineWidth = 2;
    const pw = door.unlocked ? 38 : 48;
    const px = door.x + door.w / 2 - pw / 2;
    const py = door.y - 22;
    ctx.fillRect(px, py, pw, 16);
    ctx.strokeRect(px, py, pw, 16);

    ctx.fillStyle = '#11141b';
    ctx.font = '700 10px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pillText, door.x + door.w / 2, py + 8.5);
}

export function drawPlayers(ctx, players) {
    for (const p of players) {
        if (p.inDoor) continue;
        drawBuddy(ctx, p);
    }
    // Draw emote bubbles on top of all characters
    for (const p of players) {
        if (p.inDoor || p.emoteTimer <= 0) continue;
        drawEmoteBubble(ctx, p.x + p.w / 2, p.y, p.emoteIcon, p.emoteTimer);
    }
}

function drawBuddy(ctx, p) {
    const cx = p.x + p.w / 2;
    const bottomY = p.y + p.h;

    ctx.save();
    ctx.translate(cx, bottomY);
    ctx.scale(p.scaleX, p.scaleY);

    const w = p.w;
    const h = p.h;
    const legLift = Math.sin(p.walkCycle) * 3.5;

    // Tiny legs
    ctx.fillStyle = p.shade;
    ctx.strokeStyle = '#11141b';
    ctx.lineWidth = 2.2;
    ctx.fillRect(-w * 0.34, -7 + Math.min(0, legLift), 7, 7);
    ctx.strokeRect(-w * 0.34, -7 + Math.min(0, legLift), 7, 7);
    ctx.fillRect(w * 0.34 - 7, -7 + Math.min(0, -legLift), 7, 7);
    ctx.strokeRect(w * 0.34 - 7, -7 + Math.min(0, -legLift), 7, 7);

    // Hard ink shadow behind body
    ctx.fillStyle = 'rgba(17, 20, 27, 0.16)';
    ctx.fillRect(-w / 2 + 3, -h + 3, w, h - 5);

    // Blocky rounded buddy torso/head
    ctx.fillStyle = p.color;
    ctx.strokeStyle = '#11141b';
    ctx.lineWidth = 2.5;
    drawRoundedRect(ctx, -w / 2, -h, w, h - 5, 7);
    ctx.fill();
    ctx.stroke();

    // Top highlight band
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.fillRect(-w / 2 + 4, -h + 3, w - 8, 4);

    // Expressive eyes looking in facing direction
    const eyeShift = p.facing * 3.5;
    const eyeY = -h + 12;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#11141b';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(-4.5 + eyeShift, eyeY, 3.6, 0, Math.PI * 2);
    ctx.arc(4.5 + eyeShift, eyeY, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#11141b';
    ctx.beginPath();
    ctx.arc(-4.5 + eyeShift + p.facing * 1.1, eyeY, 1.7, 0, Math.PI * 2);
    ctx.arc(4.5 + eyeShift + p.facing * 1.1, eyeY, 1.7, 0, Math.PI * 2);
    ctx.fill();

    // Cute slot label below eyes
    ctx.fillStyle = '#11141b';
    ctx.font = '700 9px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(p.name, 0, -10);

    ctx.restore();
}

function drawRoundedRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
}
