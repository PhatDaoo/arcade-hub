// 3 Interactive Arenas for Crown Keep (1280x720 Logical Canvas, Matte #f2efe6 + #11141b Ink Outlines)

export const ARENA_WIDTH = 1280;
export const ARENA_HEIGHT = 720;
export const WALL_THICKNESS = 26;

export const BOOST_MULTIPLIER = 1.45; // +45% speed
export const BOOST_DURATION = 1.2;    // 1.2 seconds

function createBaseBorderWalls() {
    const t = WALL_THICKNESS;
    return [
        { x: 0, y: 0, w: ARENA_WIDTH, h: t, border: true },
        { x: 0, y: ARENA_HEIGHT - t, w: ARENA_WIDTH, h: t, border: true },
        { x: 0, y: t, w: t, h: ARENA_HEIGHT - t * 2, border: true },
        { x: ARENA_WIDTH - t, y: t, w: t, h: ARENA_HEIGHT - t * 2, border: true }
    ];
}

export const MAPS = {
    bumper: {
        id: 'bumper',
        nameKey: 'mapBumper',
        crownSpawn: { x: 640, y: 360 },
        spawns: [
            { x: 145, y: 145 },
            { x: 1135, y: 145 },
            { x: 145, y: 575 },
            { x: 1135, y: 575 },
            { x: 640, y: 110 },
            { x: 640, y: 610 }
        ],
        walls: [
            ...createBaseBorderWalls(),
            // Corner deflectors / tactical cover pillars
            { x: 210, y: 315, w: 34, h: 90 },
            { x: 1036, y: 315, w: 34, h: 90 },
            { x: 560, y: 175, w: 160, h: 24 },
            { x: 560, y: 521, w: 160, h: 24 }
        ],
        bumpers: [
            { x: 390, y: 230, r: 38, power: 680, flash: 0 },
            { x: 890, y: 230, r: 38, power: 680, flash: 0 },
            { x: 390, y: 490, r: 38, power: 680, flash: 0 },
            { x: 890, y: 490, r: 38, power: 680, flash: 0 }
        ],
        boostPads: []
    },

    boost: {
        id: 'boost',
        nameKey: 'mapBoost',
        crownSpawn: { x: 640, y: 360 },
        spawns: [
            { x: 220, y: 175 },
            { x: 1060, y: 175 },
            { x: 220, y: 545 },
            { x: 1060, y: 545 },
            { x: 430, y: 360 },
            { x: 850, y: 360 }
        ],
        walls: [
            ...createBaseBorderWalls(),
            // Inner circuit rails with generous shortcut gaps
            { x: 220, y: 150, w: 280, h: 24 },
            { x: 780, y: 150, w: 280, h: 24 },
            { x: 220, y: 546, w: 280, h: 24 },
            { x: 780, y: 546, w: 280, h: 24 },
            { x: 220, y: 245, w: 24, h: 230 },
            { x: 1036, y: 245, w: 24, h: 230 }
        ],
        bumpers: [],
        boostPads: [
            // Top corridor (rightward)
            { x: 520, y: 56, w: 240, h: 64, dirX: 1, dirY: 0 },
            // Bottom corridor (leftward)
            { x: 520, y: 600, w: 240, h: 64, dirX: -1, dirY: 0 },
            // Left corridor (upward)
            { x: 64, y: 250, w: 68, h: 220, dirX: 0, dirY: -1 },
            // Right corridor (downward)
            { x: 1148, y: 250, w: 68, h: 220, dirX: 0, dirY: 1 }
        ]
    },

    maze: {
        id: 'maze',
        nameKey: 'mapMaze',
        crownSpawn: { x: 640, y: 360 },
        spawns: [
            { x: 115, y: 115 },
            { x: 1165, y: 115 },
            { x: 115, y: 605 },
            { x: 1165, y: 605 },
            { x: 640, y: 105 },
            { x: 640, y: 615 }
        ],
        walls: [
            ...createBaseBorderWalls(),
            // Top-left L-wall
            { x: 195, y: 150, w: 155, h: 26 },
            { x: 195, y: 150, w: 26, h: 135 },
            // Top-right L-wall
            { x: 930, y: 150, w: 155, h: 26 },
            { x: 1059, y: 150, w: 26, h: 135 },
            // Bottom-left L-wall
            { x: 195, y: 544, w: 155, h: 26 },
            { x: 195, y: 435, w: 26, h: 135 },
            // Bottom-right L-wall
            { x: 930, y: 544, w: 155, h: 26 },
            { x: 1059, y: 435, w: 26, h: 135 },
            // Center flanking L-corners (open cross at 640,360)
            { x: 465, y: 235, w: 96, h: 24 },
            { x: 465, y: 235, w: 24, h: 78 },
            { x: 719, y: 235, w: 96, h: 24 },
            { x: 791, y: 235, w: 24, h: 78 },
            { x: 465, y: 461, w: 96, h: 24 },
            { x: 465, y: 407, w: 24, h: 78 },
            { x: 719, y: 461, w: 96, h: 24 },
            { x: 791, y: 407, w: 24, h: 78 }
        ],
        bumpers: [],
        boostPads: []
    }
};

export function createMapInstance(mapId) {
    const template = MAPS[mapId] || MAPS.bumper;
    return {
        id: template.id,
        nameKey: template.nameKey,
        crownSpawn: { ...template.crownSpawn },
        spawns: template.spawns.map((s) => ({ ...s })),
        walls: template.walls.map((w) => ({ ...w })),
        bumpers: template.bumpers.map((b) => ({ ...b, flash: 0 })),
        boostPads: template.boostPads.map((p) => ({ ...p }))
    };
}

export function resolveCircleWalls(entity, map) {
    const r = entity.radius;
    let hitWall = false;
    let normalX = 0;
    let normalY = 0;

    // Two iterations prevent corner snagging in L-shaped walls
    for (let iter = 0; iter < 2; iter++) {
        for (const w of map.walls) {
            const closestX = Math.max(w.x, Math.min(entity.x, w.x + w.w));
            const closestY = Math.max(w.y, Math.min(entity.y, w.y + w.h));
            const dx = entity.x - closestX;
            const dy = entity.y - closestY;
            const distSq = dx * dx + dy * dy;

            if (distSq < r * r) {
                hitWall = true;
                if (distSq > 0.0001) {
                    const dist = Math.sqrt(distSq);
                    const nx = dx / dist;
                    const ny = dy / dist;
                    const overlap = r - dist;
                    entity.x += nx * overlap;
                    entity.y += ny * overlap;
                    normalX = nx;
                    normalY = ny;
                } else {
                    // Center inside rect fallback: push along shallowest axis
                    const leftPen = entity.x - w.x;
                    const rightPen = w.x + w.w - entity.x;
                    const topPen = entity.y - w.y;
                    const bottomPen = w.y + w.h - entity.y;
                    const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);
                    if (minPen === leftPen) { entity.x = w.x - r; normalX = -1; normalY = 0; }
                    else if (minPen === rightPen) { entity.x = w.x + w.w + r; normalX = 1; normalY = 0; }
                    else if (minPen === topPen) { entity.y = w.y - r; normalX = 0; normalY = -1; }
                    else { entity.y = w.y + w.h + r; normalX = 0; normalY = 1; }
                }
            }
        }
    }

    // Hard safety clamp inside arena borders
    const minX = WALL_THICKNESS + r;
    const maxX = ARENA_WIDTH - WALL_THICKNESS - r;
    const minY = WALL_THICKNESS + r;
    const maxY = ARENA_HEIGHT - WALL_THICKNESS - r;
    entity.x = Math.max(minX, Math.min(maxX, entity.x));
    entity.y = Math.max(minY, Math.min(maxY, entity.y));

    return { hitWall, normalX, normalY };
}

export function updateMapEffects(map, dt) {
    for (const b of map.bumpers) {
        if (b.flash > 0) {
            b.flash = Math.max(0, b.flash - dt);
        }
    }
}

export function checkPlayerBumpers(player, map, onBump) {
    for (const b of map.bumpers) {
        const dx = player.x - b.x;
        const dy = player.y - b.y;
        const dist = Math.hypot(dx, dy);
        const minDist = player.radius + b.r;
        if (dist < minDist) {
            const nx = dist > 0.001 ? dx / dist : 1;
            const ny = dist > 0.001 ? dy / dist : 0;
            player.x = b.x + nx * (minDist + 2);
            player.y = b.y + ny * (minDist + 2);
            player.knockVx = nx * b.power;
            player.knockVy = ny * b.power;
            player.dashTimer = 0;
            b.flash = 0.22;
            if (onBump) onBump(player, b, nx, ny);
            return true;
        }
    }
    return false;
}

export function checkPlayerBoostPads(player, map, onBoost) {
    for (const pad of map.boostPads) {
        if (
            player.x >= pad.x &&
            player.x <= pad.x + pad.w &&
            player.y >= pad.y &&
            player.y <= pad.y + pad.h
        ) {
            const wasBoosted = player.boostTimer > 0.35;
            player.boostTimer = BOOST_DURATION;
            player.boostDirX = pad.dirX;
            player.boostDirY = pad.dirY;
            if (!wasBoosted && onBoost) {
                onBoost(player, pad);
            }
            return true;
        }
    }
    return false;
}

export function drawArenaMap(ctx, map, timeSec, overtime = false) {
    // 1. Matte parchment board surface (#f2efe6)
    ctx.fillStyle = '#f2efe6';
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

    // Subtle tabletop tile grid
    ctx.strokeStyle = overtime ? 'rgba(239, 68, 68, 0.12)' : 'rgba(17, 20, 27, 0.065)';
    ctx.lineWidth = 1;
    const gridSize = 48;
    ctx.beginPath();
    for (let x = WALL_THICKNESS; x < ARENA_WIDTH - WALL_THICKNESS; x += gridSize) {
        ctx.moveTo(x, WALL_THICKNESS);
        ctx.lineTo(x, ARENA_HEIGHT - WALL_THICKNESS);
    }
    for (let y = WALL_THICKNESS; y < ARENA_HEIGHT - WALL_THICKNESS; y += gridSize) {
        ctx.moveTo(WALL_THICKNESS, y);
        ctx.lineTo(ARENA_WIDTH - WALL_THICKNESS, y);
    }
    ctx.stroke();

    // Overtime pulsing border tint on floor (matte, no glow)
    if (overtime) {
        const pulse = 0.08 + 0.06 * Math.sin(timeSec * 8);
        ctx.strokeStyle = `rgba(239, 68, 68, ${pulse + 0.22})`;
        ctx.lineWidth = 14;
        ctx.strokeRect(
            WALL_THICKNESS + 7,
            WALL_THICKNESS + 7,
            ARENA_WIDTH - (WALL_THICKNESS + 7) * 2,
            ARENA_HEIGHT - (WALL_THICKNESS + 7) * 2
        );
    }

    // Center court medallion (Crown Pedestal)
    const cx = map.crownSpawn.x;
    const cy = map.crownSpawn.y;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, 62, 0, Math.PI * 2);
    ctx.fillStyle = overtime ? '#fde6d2' : '#eae3d2';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#c8beaa';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 42, 0, Math.PI * 2);
    ctx.strokeStyle = overtime ? '#f59e0b' : '#d4c8b0';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // 2. Boost Pads (flat arcade arrow strips)
    for (const pad of map.boostPads) {
        ctx.save();
        ctx.fillStyle = '#dcfce7';
        ctx.strokeStyle = '#11141b';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(pad.x, pad.y, pad.w, pad.h, 10);
        ctx.fill();
        ctx.stroke();

        // Inner green stripe border
        ctx.strokeStyle = '#16a34a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(pad.x + 4, pad.y + 4, pad.w - 8, pad.h - 8, 7);
        ctx.stroke();

        // Animated chevron arrows
        const isHorizontal = Math.abs(pad.dirX) > 0;
        const chevCount = 4;
        const phase = (timeSec * 2.8) % 1;

        ctx.strokeStyle = '#15803d';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        for (let i = 0; i < chevCount; i++) {
            const frac = ((i + phase) / chevCount);
            if (isHorizontal) {
                const dir = pad.dirX;
                const px = dir > 0
                    ? pad.x + 22 + frac * (pad.w - 44)
                    : pad.x + pad.w - 22 - frac * (pad.w - 44);
                const py = pad.y + pad.h / 2;
                ctx.beginPath();
                ctx.moveTo(px - dir * 10, py - 14);
                ctx.lineTo(px + dir * 6, py);
                ctx.lineTo(px - dir * 10, py + 14);
                ctx.stroke();
            } else {
                const dir = pad.dirY;
                const px = pad.x + pad.w / 2;
                const py = dir > 0
                    ? pad.y + 22 + frac * (pad.h - 44)
                    : pad.y + pad.h - 22 - frac * (pad.h - 44);
                ctx.beginPath();
                ctx.moveTo(px - 14, py - dir * 10);
                ctx.lineTo(px, py + dir * 6);
                ctx.lineTo(px + 14, py - dir * 10);
                ctx.stroke();
            }
        }
        ctx.restore();
    }

    // 3. Walls (Tabletop 3D bevel + crisp #11141b ink outline)
    for (const w of map.walls) {
        // Drop shadow for interior walls
        if (!w.border) {
            ctx.fillStyle = 'rgba(17, 20, 27, 0.16)';
            ctx.beginPath();
            ctx.roundRect(w.x + 4, w.y + 5, w.w, w.h, 6);
            ctx.fill();
        }

        ctx.fillStyle = w.border ? '#272c38' : '#3b4354';
        ctx.strokeStyle = '#11141b';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        if (w.border) {
            ctx.rect(w.x, w.y, w.w, w.h);
        } else {
            ctx.roundRect(w.x, w.y, w.w, w.h, 6);
        }
        ctx.fill();
        ctx.stroke();

        // Top highlight strip on interior walls
        if (!w.border) {
            ctx.fillStyle = '#525d73';
            ctx.beginPath();
            ctx.roundRect(w.x + 3, w.y + 3, Math.max(0, w.w - 6), Math.min(7, w.h - 6), 3);
            ctx.fill();
        }
    }

    // 4. Pinball Bumpers
    for (const b of map.bumpers) {
        const scale = b.flash > 0 ? 1 + (b.flash / 0.22) * 0.18 : 1;
        const r = b.r * scale;

        ctx.save();
        // Floor shadow
        ctx.fillStyle = 'rgba(17, 20, 27, 0.18)';
        ctx.beginPath();
        ctx.arc(b.x + 3, b.y + 5, r, 0, Math.PI * 2);
        ctx.fill();

        // Outer red rubber ring
        ctx.fillStyle = b.flash > 0 ? '#fbbf24' : '#ef4444';
        ctx.strokeStyle = '#11141b';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(b.x, b.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Inner white bumper cap
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.arc(b.x, b.y, r * 0.66, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 2.2;
        ctx.stroke();

        // Center amber star/circle bolt
        ctx.fillStyle = b.flash > 0 ? '#ef4444' : '#f59e0b';
        ctx.beginPath();
        ctx.arc(b.x, b.y, r * 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
    }
}
