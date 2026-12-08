// 2D Co-op Platformer Physics: Coyote Time, Jump Buffer, Player-on-Player Stacking (carryVx), Heavy Push Blocks

import { GRID_COLS, GRID_ROWS, TILE_SIZE, WORLD_WIDTH, WORLD_HEIGHT } from './levels.js';
import { soundManager } from './sound.js';

export const GRAVITY = 1450;
export const MAX_FALL_SPEED = 760;
export const MOVE_SPEED = 255;
export const JUMP_VEL = -620;
export const PUSH_SPEED = 115;
export const COYOTE_TIME = 0.10;
export const JUMP_BUFFER_TIME = 0.10;

function rectsOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

/**
 * Collect all static solid rectangles (tiles, closed gates, active bridges) overlapping an AABB.
 */
export function getWorldSolids(world, x, y, w, h) {
    const solids = [];

    const minC = Math.max(0, Math.floor(x / TILE_SIZE));
    const maxC = Math.min(GRID_COLS - 1, Math.floor((x + w - 0.01) / TILE_SIZE));
    const minR = Math.max(0, Math.floor(y / TILE_SIZE));
    const maxR = Math.min(GRID_ROWS - 1, Math.floor((y + h - 0.01) / TILE_SIZE));

    for (let r = minR; r <= maxR; r++) {
        for (let c = minC; c <= maxC; c++) {
            if (world.tiles[r][c] === 1) {
                solids.push({ x: c * TILE_SIZE, y: r * TILE_SIZE, w: TILE_SIZE, h: TILE_SIZE });
            }
        }
    }

    for (const g of world.gates) {
        if (!g.open && rectsOverlap(x, y, w, h, g.x, g.y, g.w, g.h)) {
            solids.push(g);
        }
    }

    for (const br of world.bridges) {
        if (br.solid && rectsOverlap(x, y, w, h, br.x, br.y, br.w, br.h)) {
            solids.push(br);
        }
    }

    return solids;
}

/**
 * Push a rectangle out of overlapping world solids along the shortest axis (used after rope constraints).
 */
export function resolveWorldOverlap(world, rect) {
    const solids = getWorldSolids(world, rect.x, rect.y, rect.w, rect.h);
    if (world.blocks && world.blocks.length > 0) {
        for (const blk of world.blocks) {
            if (rectsOverlap(rect.x, rect.y, rect.w, rect.h, blk.x, blk.y, blk.w, blk.h)) {
                solids.push(blk);
            }
        }
    }
    for (const s of solids) {
        if (!rectsOverlap(rect.x, rect.y, rect.w, rect.h, s.x, s.y, s.w, s.h)) continue;
        const overlapLeft = rect.x + rect.w - s.x;
        const overlapRight = s.x + s.w - rect.x;
        const overlapTop = rect.y + rect.h - s.y;
        const overlapBottom = s.y + s.h - rect.y;
        const minOverlap = Math.min(overlapLeft, overlapRight, overlapTop, overlapBottom);

        if (minOverlap === overlapTop) {
            rect.y = s.y - rect.h;
            if (rect.vy > 0) rect.vy = 0;
            rect.onGround = true;
        } else if (minOverlap === overlapBottom) {
            rect.y = s.y + s.h;
            if (rect.vy < 0) rect.vy = 0;
        } else if (minOverlap === overlapLeft) {
            rect.x = s.x - rect.w;
            if (rect.vx > 0) rect.vx = 0;
        } else {
            rect.x = s.x + s.w;
            if (rect.vx < 0) rect.vx = 0;
        }
    }
    rect.x = Math.max(0, Math.min(WORLD_WIDTH - rect.w, rect.x));
}

/**
 * Count players pushing a heavy block in direction dir (+1 right, -1 left),
 * including Pico-Park style push chains (P2 pushing behind P1!).
 */
function countPushers(block, dir, activePlayers, getInput) {
    const pushingSet = new Set();
    const queue = [];

    // Seed with players directly touching the push side of the block
    for (const p of activePlayers) {
        const inp = getInput(p.slot);
        const wantDir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
        if (wantDir !== dir) continue;

        const vertOverlap = p.y + p.h > block.y + 4 && p.y < block.y + block.h - 4;
        if (!vertOverlap) continue;

        const touching =
            dir === 1
                ? Math.abs(p.x + p.w - block.x) <= 7
                : Math.abs(p.x - (block.x + block.w)) <= 7;

        if (touching) {
            pushingSet.add(p);
            queue.push(p);
        }
    }

    // BFS chain: players behind pushing players also contribute force!
    while (queue.length > 0) {
        const front = queue.shift();
        for (const p of activePlayers) {
            if (pushingSet.has(p)) continue;
            const inp = getInput(p.slot);
            const wantDir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
            if (wantDir !== dir) continue;

            const vertOverlap = p.y + p.h > front.y + 4 && p.y < front.y + front.h - 4;
            if (!vertOverlap) continue;

            const touching =
                dir === 1
                    ? Math.abs(p.x + p.w - front.x) <= 8
                    : Math.abs(p.x - (front.x + front.w)) <= 8;

            if (touching) {
                pushingSet.add(p);
                queue.push(p);
            }
        }
    }

    return pushingSet.size;
}

function updateHeavyBlocks(world, activePlayers, getInput, dt) {
    const activeCount = Math.max(1, activePlayers.length);

    for (const blk of world.blocks) {
        const prevX = blk.x;
        const prevY = blk.y;
        const effectiveWeight = Math.max(1, Math.min(blk.weight, activeCount));

        const pushRight = countPushers(blk, 1, activePlayers, getInput);
        const pushLeft = countPushers(blk, -1, activePlayers, getInput);

        if (pushRight > pushLeft) {
            blk.pushCount = pushRight;
            blk.pushDir = 1;
        } else if (pushLeft > pushRight) {
            blk.pushCount = pushLeft;
            blk.pushDir = -1;
        } else {
            blk.pushCount = Math.max(pushRight, pushLeft);
            blk.pushDir = 0;
        }

        if (blk.pushDir !== 0 && blk.pushCount >= effectiveWeight) {
            blk.vx = blk.pushDir * PUSH_SPEED;
        } else {
            blk.vx = 0;
        }

        // Move block horizontally
        if (blk.vx !== 0) {
            blk.x += blk.vx * dt;
            const solids = getWorldSolids(world, blk.x, blk.y, blk.w, blk.h);
            for (const s of solids) {
                if (rectsOverlap(blk.x, blk.y, blk.w, blk.h, s.x, s.y, s.w, s.h)) {
                    if (blk.vx > 0) blk.x = s.x - blk.w;
                    else blk.x = s.x + s.w;
                    blk.vx = 0;
                }
            }
            for (const other of world.blocks) {
                if (other === blk) continue;
                if (rectsOverlap(blk.x, blk.y, blk.w, blk.h, other.x, other.y, other.w, other.h)) {
                    if (blk.vx > 0) blk.x = other.x - blk.w;
                    else blk.x = other.x + other.w;
                    blk.vx = 0;
                }
            }
        }

        // Gravity & vertical collision for block
        blk.vy = Math.min(MAX_FALL_SPEED, blk.vy + GRAVITY * dt);
        blk.y += blk.vy * dt;
        blk.onGround = false;

        const vSolids = getWorldSolids(world, blk.x, blk.y, blk.w, blk.h);
        for (const s of vSolids) {
            if (rectsOverlap(blk.x, blk.y, blk.w, blk.h, s.x, s.y, s.w, s.h)) {
                if (blk.vy > 0) {
                    blk.y = s.y - blk.h;
                    blk.vy = 0;
                    blk.onGround = true;
                } else if (blk.vy < 0) {
                    blk.y = s.y + s.h;
                    blk.vy = 0;
                }
            }
        }
        for (const other of world.blocks) {
            if (other === blk) continue;
            if (rectsOverlap(blk.x, blk.y, blk.w, blk.h, other.x, other.y, other.w, other.h)) {
                if (blk.vy > 0) {
                    blk.y = other.y - blk.h;
                    blk.vy = 0;
                    blk.onGround = true;
                } else if (blk.vy < 0) {
                    blk.y = other.y + other.h;
                    blk.vy = 0;
                }
            }
        }

        blk.lastDx = blk.x - prevX;
        blk.lastDy = blk.y - prevY;
    }
}

/**
 * Step all platformer physics for one frame.
 * Returns { fellOut: boolean } if any active player falls below the map.
 */
export function stepPhysics(world, players, getInput, dt, particles) {
    const activePlayers = players.filter((p) => !p.inDoor);

    // 1. Update Heavy Push Blocks first
    updateHeavyBlocks(world, activePlayers, getInput, dt);

    // 2. Sort players from bottom to top (descending y) so carryVx propagates cleanly up a stack!
    const ordered = [...activePlayers].sort((a, b) => b.y - a.y || a.slot - b.slot);

    let fellOut = false;

    for (const p of ordered) {
        const inp = getInput(p.slot);
        const moveDir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);

        if (moveDir !== 0) {
            p.facing = moveDir;
        }

        // Coyote Time & Jump Buffering (100ms each)
        if (p.onGround) {
            p.coyoteTimer = COYOTE_TIME;
        } else {
            p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
        }

        const jumpJustPressed = inp.jump && !p.jumpHeldPrev;
        if (jumpJustPressed) {
            p.jumpBufferTimer = JUMP_BUFFER_TIME;
        } else {
            p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);
        }
        p.jumpHeldPrev = inp.jump;

        // Inherit carry displacement from whatever player/block we are standing on
        let carryDx = 0;
        if (p.standingOn && p.standingOn !== 'world' && !p.standingOn.inDoor) {
            carryDx = p.standingOn.lastDx || 0;
        }

        const prevX = p.x;
        const prevY = p.y;
        const prevBottom = p.y + p.h;

        // Horizontal movement
        p.vx = moveDir * MOVE_SPEED;
        const totalDx = p.vx * dt + carryDx;
        p.x += totalDx;

        // Clamp to world boundaries
        if (p.x < 0) p.x = 0;
        if (p.x + p.w > WORLD_WIDTH) p.x = WORLD_WIDTH - p.w;

        // Resolve horizontal world solids
        const hSolids = getWorldSolids(world, p.x, p.y, p.w, p.h);
        for (const s of hSolids) {
            if (rectsOverlap(p.x, p.y, p.w, p.h, s.x, s.y, s.w, s.h)) {
                if (totalDx > 0) {
                    p.x = s.x - p.w;
                } else if (totalDx < 0) {
                    p.x = s.x + s.w;
                } else {
                    // Gate closed on stationary player: push horizontally to nearest side
                    const overlapLeft = p.x + p.w - s.x;
                    const overlapRight = s.x + s.w - p.x;
                    if (overlapLeft <= overlapRight) p.x = s.x - p.w;
                    else p.x = s.x + s.w;
                }
            }
        }

        // Resolve horizontal heavy blocks
        for (const blk of world.blocks) {
            if (rectsOverlap(p.x, p.y, p.w, p.h, blk.x, blk.y, blk.w, blk.h)) {
                if (totalDx > 0) {
                    p.x = blk.x - p.w;
                } else if (totalDx < 0) {
                    p.x = blk.x + blk.w;
                } else {
                    // Block moved into player
                    if (blk.lastDx > 0) p.x = blk.x + blk.w;
                    else if (blk.lastDx < 0) p.x = blk.x - p.w;
                }
            }
        }

        // Resolve horizontal side-to-side player collision (prevents overlapping horizontally while allowing head-stacking)
        for (const other of activePlayers) {
            if (other === p) continue;
            // Ignore if we are clearly above or below the other player
            if (p.y + p.h <= other.y + 6 || p.y >= other.y + other.h - 6) continue;
            if (rectsOverlap(p.x, p.y, p.w, p.h, other.x, other.y, other.w, other.h)) {
                if (totalDx > 0) {
                    p.x = other.x - p.w;
                } else if (totalDx < 0) {
                    p.x = other.x + other.w;
                }
            }
        }

        // Execute Jump (Coyote + Jump Buffer)
        if (p.jumpBufferTimer > 0 && p.coyoteTimer > 0) {
            p.vy = JUMP_VEL;
            p.springLaunched = false;
            p.onGround = false;
            p.standingOn = null;
            p.coyoteTimer = 0;
            p.jumpBufferTimer = 0;
            p.scaleX = 0.8;
            p.scaleY = 1.22;
            soundManager.playJump(p.slot - 1);
            particles.spawnDust(p.x + p.w / 2, p.y + p.h, '#d6cfc0', 5);
        }

        if (p.vy >= 0) {
            p.springLaunched = false;
        }

        // Variable jump height (short hop when releasing jump early — never cut spring bounces)
        if (!inp.jump && !p.springLaunched && p.vy < -210) {
            p.vy *= 0.86;
        }

        // Apply Gravity & vertical movement
        p.vy = Math.min(MAX_FALL_SPEED, p.vy + GRAVITY * dt);
        p.y += p.vy * dt;

        const wasGrounded = p.onGround;
        p.onGround = false;
        p.standingOn = null;

        // Vertical world solids
        const vSolids = getWorldSolids(world, p.x, p.y, p.w, p.h);
        for (const s of vSolids) {
            if (rectsOverlap(p.x, p.y, p.w, p.h, s.x, s.y, s.w, s.h)) {
                if (p.vy >= 0) {
                    p.y = s.y - p.h;
                    p.vy = 0;
                    p.onGround = true;
                    p.standingOn = 'world';
                } else {
                    p.y = s.y + s.h;
                    p.vy = 0;
                }
            }
        }

        // Vertical heavy blocks
        for (const blk of world.blocks) {
            if (rectsOverlap(p.x, p.y, p.w, p.h, blk.x, blk.y, blk.w, blk.h)) {
                if (p.vy >= 0 && prevBottom <= blk.y + 12) {
                    p.y = blk.y - p.h;
                    p.vy = 0;
                    p.onGround = true;
                    p.standingOn = blk;
                } else if (p.vy < 0) {
                    p.y = blk.y + blk.h;
                    p.vy = 0;
                }
            }
        }

        // Vertical Player-on-Player Stacking!
        for (const other of activePlayers) {
            if (other === p) continue;
            // Require meaningful horizontal overlap to stand on head
            if (p.x + p.w - 3 <= other.x || p.x + 3 >= other.x + other.w) continue;

            if (rectsOverlap(p.x, p.y, p.w, p.h, other.x, other.y, other.w, other.h)) {
                if (p.vy >= 0 && prevBottom <= other.y + 12) {
                    p.y = other.y - p.h;
                    p.vy = 0;
                    p.onGround = true;
                    p.standingOn = other;
                } else if (p.vy < 0 && prevY >= other.y + other.h - 12) {
                    // Gently lift the buddy standing on our head if we jump underneath them!
                    const liftY = p.y - other.h;
                    const ceilingCheck = getWorldSolids(world, other.x, liftY, other.w, other.h);
                    if (ceilingCheck.length === 0) {
                        other.y = liftY;
                        other.vy = Math.min(other.vy, p.vy * 0.65);
                    } else {
                        p.y = other.y + other.h;
                        p.vy = 0;
                    }
                }
            }
        }

        // Landing squash animation
        if (!wasGrounded && p.onGround) {
            p.scaleX = 1.18;
            p.scaleY = 0.84;
            particles.spawnDust(p.x + p.w / 2, p.y + p.h, '#d6cfc0', 4);
        }

        p.lastDx = p.x - prevX;
        p.lastDy = p.y - prevY;

        if (p.y > WORLD_HEIGHT + 60) {
            fellOut = true;
        }
    }

    return { fellOut };
}
