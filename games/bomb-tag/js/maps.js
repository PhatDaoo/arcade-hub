// Bomb Tag — 4 Interactive Tabletop Arcade Maps (1280x720, Matte Canvas 2D, Ink Outline #11141b)

export const ARENA_WIDTH = 1280;
export const ARENA_HEIGHT = 720;
export const WALL_THICKNESS = 28;

const INK = '#11141b';

export const MAPS = {
    warehouse: {
        id: 'warehouse',
        nameKey: 'map_warehouse',
        floorColor: '#f2efe6',
        gridColor: 'rgba(17, 20, 27, 0.055)',
        isIce: false,
        friction: 11.5,
        accel: 14.5,
        obstacles: [
            { x: 260, y: 170, w: 150, h: 64, style: 'crate' },
            { x: 870, y: 170, w: 150, h: 64, style: 'crate' },
            { x: 260, y: 486, w: 150, h: 64, style: 'crate' },
            { x: 870, y: 486, w: 150, h: 64, style: 'crate' },
            { x: 196, y: 318, w: 72, h: 84, style: 'crate' },
            { x: 1012, y: 318, w: 72, h: 84, style: 'crate' },
            { x: 514, y: 276, w: 78, h: 168, style: 'crate' },
            { x: 688, y: 276, w: 78, h: 168, style: 'crate' }
        ],
        portals: [],
        conveyors: [],
        spawns: [
            { x: 140, y: 135 },
            { x: 640, y: 112 },
            { x: 1140, y: 135 },
            { x: 140, y: 585 },
            { x: 640, y: 608 },
            { x: 1140, y: 585 }
        ]
    },

    portal_lab: {
        id: 'portal_lab',
        nameKey: 'map_portal_lab',
        floorColor: '#f0eee8',
        gridColor: 'rgba(14, 165, 233, 0.08)',
        isIce: false,
        friction: 11.5,
        accel: 14.5,
        obstacles: [
            { x: 350, y: 210, w: 140, h: 46, style: 'metal' },
            { x: 790, y: 210, w: 140, h: 46, style: 'metal' },
            { x: 350, y: 464, w: 140, h: 46, style: 'metal' },
            { x: 790, y: 464, w: 140, h: 46, style: 'metal' },
            { x: 594, y: 314, w: 92, h: 92, style: 'metal' }
        ],
        portals: [
            { id: 'A1', pairId: 'A2', x: 108, y: 108, r: 34, color: '#0ea5e9', label: 'A' },
            { id: 'A2', pairId: 'A1', x: 1172, y: 612, r: 34, color: '#0ea5e9', label: 'A' },
            { id: 'B1', pairId: 'B2', x: 1172, y: 108, r: 34, color: '#f59e0b', label: 'B' },
            { id: 'B2', pairId: 'B1', x: 108, y: 612, r: 34, color: '#f59e0b', label: 'B' }
        ],
        conveyors: [],
        spawns: [
            { x: 250, y: 130 },
            { x: 640, y: 115 },
            { x: 1030, y: 130 },
            { x: 250, y: 590 },
            { x: 640, y: 605 },
            { x: 1030, y: 590 }
        ]
    },

    factory: {
        id: 'factory',
        nameKey: 'map_factory',
        floorColor: '#efece3',
        gridColor: 'rgba(17, 20, 27, 0.06)',
        isIce: false,
        friction: 11.5,
        accel: 14.5,
        obstacles: [
            { x: 570, y: 334, w: 140, h: 52, style: 'hazard' },
            { x: 112, y: 320, w: 68, h: 80, style: 'hazard' },
            { x: 1100, y: 320, w: 68, h: 80, style: 'hazard' },
            { x: 350, y: 92, w: 120, h: 44, style: 'metal' },
            { x: 810, y: 584, w: 120, h: 44, style: 'metal' }
        ],
        portals: [],
        conveyors: [
            { x: 250, y: 222, w: 780, h: 86, vx: 215, vy: 0 },
            { x: 250, y: 412, w: 780, h: 86, vx: -215, vy: 0 }
        ],
        spawns: [
            { x: 145, y: 140 },
            { x: 640, y: 122 },
            { x: 1135, y: 140 },
            { x: 145, y: 580 },
            { x: 640, y: 598 },
            { x: 1135, y: 580 }
        ]
    },

    ice_rink: {
        id: 'ice_rink',
        nameKey: 'map_ice_rink',
        floorColor: '#e7f1f6',
        gridColor: 'rgba(14, 165, 233, 0.09)',
        isIce: true,
        friction: 1.85,
        accel: 4.1,
        obstacles: [
            { x: 310, y: 196, w: 96, h: 52, style: 'ice' },
            { x: 874, y: 196, w: 96, h: 52, style: 'ice' },
            { x: 310, y: 472, w: 96, h: 52, style: 'ice' },
            { x: 874, y: 472, w: 96, h: 52, style: 'ice' },
            { x: 604, y: 324, w: 72, h: 72, style: 'ice' }
        ],
        portals: [],
        conveyors: [],
        spawns: [
            { x: 145, y: 140 },
            { x: 640, y: 118 },
            { x: 1135, y: 140 },
            { x: 145, y: 580 },
            { x: 640, y: 602 },
            { x: 1135, y: 580 }
        ]
    }
};

export const MAP_ORDER = ['warehouse', 'portal_lab', 'factory', 'ice_rink'];

export function getMapById(id) {
    return MAPS[id] || MAPS.warehouse;
}

export function drawMap(ctx, map, timeSec) {
    // 1. Floor surface
    ctx.fillStyle = map.floorColor;
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

    // Subtle tabletop tile grid
    ctx.strokeStyle = map.gridColor;
    ctx.lineWidth = 1.5;
    const tile = 64;
    ctx.beginPath();
    for (let x = WALL_THICKNESS; x < ARENA_WIDTH - WALL_THICKNESS; x += tile) {
        ctx.moveTo(x, WALL_THICKNESS);
        ctx.lineTo(x, ARENA_HEIGHT - WALL_THICKNESS);
    }
    for (let y = WALL_THICKNESS; y < ARENA_HEIGHT - WALL_THICKNESS; y += tile) {
        ctx.moveTo(WALL_THICKNESS, y);
        ctx.lineTo(ARENA_WIDTH - WALL_THICKNESS, y);
    }
    ctx.stroke();

    // Ice Rink floor markings
    if (map.isIce) {
        ctx.save();
        ctx.strokeStyle = 'rgba(14, 165, 233, 0.25)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(ARENA_WIDTH / 2, WALL_THICKNESS);
        ctx.lineTo(ARENA_WIDTH / 2, ARENA_HEIGHT - WALL_THICKNESS);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(ARENA_WIDTH / 2, ARENA_HEIGHT / 2, 130, 0, Math.PI * 2);
        ctx.stroke();

        // Diagonal matte sheen bands
        ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
        ctx.beginPath();
        ctx.moveTo(180, WALL_THICKNESS);
        ctx.lineTo(290, WALL_THICKNESS);
        ctx.lineTo(110, ARENA_HEIGHT - WALL_THICKNESS);
        ctx.lineTo(WALL_THICKNESS, ARENA_HEIGHT - WALL_THICKNESS);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(920, WALL_THICKNESS);
        ctx.lineTo(1010, WALL_THICKNESS);
        ctx.lineTo(830, ARENA_HEIGHT - WALL_THICKNESS);
        ctx.lineTo(740, ARENA_HEIGHT - WALL_THICKNESS);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }

    // 2. Conveyor belts (drawn under players)
    for (const belt of map.conveyors) {
        drawConveyor(ctx, belt, timeSec);
    }

    // 3. Portals (drawn under players)
    for (const portal of map.portals) {
        drawPortal(ctx, portal, timeSec);
    }

    // 4. Obstacles
    for (const obs of map.obstacles) {
        drawObstacle(ctx, obs);
    }

    // 5. Outer Cabinet Walls
    drawOuterWalls(ctx);
}

function drawOuterWalls(ctx) {
    ctx.save();
    ctx.fillStyle = '#303746';
    // Top, Bottom, Left, Right walls
    ctx.fillRect(0, 0, ARENA_WIDTH, WALL_THICKNESS);
    ctx.fillRect(0, ARENA_HEIGHT - WALL_THICKNESS, ARENA_WIDTH, WALL_THICKNESS);
    ctx.fillRect(0, 0, WALL_THICKNESS, ARENA_HEIGHT);
    ctx.fillRect(ARENA_WIDTH - WALL_THICKNESS, 0, WALL_THICKNESS, ARENA_HEIGHT);

    // Crisp inner wall border
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.strokeRect(
        WALL_THICKNESS,
        WALL_THICKNESS,
        ARENA_WIDTH - WALL_THICKNESS * 2,
        ARENA_HEIGHT - WALL_THICKNESS * 2
    );

    // Corner bolts
    const bolts = [
        [14, 14],
        [ARENA_WIDTH - 14, 14],
        [14, ARENA_HEIGHT - 14],
        [ARENA_WIDTH - 14, ARENA_HEIGHT - 14]
    ];
    for (const [bx, by] of bolts) {
        ctx.fillStyle = '#64748b';
        ctx.beginPath();
        ctx.arc(bx, by, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = INK;
        ctx.stroke();
    }
    ctx.restore();
}

function drawConveyor(ctx, belt, timeSec) {
    ctx.save();
    // Base belt housing
    ctx.fillStyle = '#374151';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    roundRect(ctx, belt.x, belt.y, belt.w, belt.h, 10);
    ctx.fill();
    ctx.stroke();

    // Inner track
    ctx.save();
    roundRect(ctx, belt.x + 5, belt.y + 7, belt.w - 10, belt.h - 14, 6);
    ctx.clip();

    ctx.fillStyle = '#4b5563';
    ctx.fillRect(belt.x + 5, belt.y + 7, belt.w - 10, belt.h - 14);

    // Moving chevron arrows
    const dir = belt.vx >= 0 ? 1 : -1;
    const spacing = 54;
    const offset = ((timeSec * Math.abs(belt.vx) * 0.55) % spacing) * dir;
    const midY = belt.y + belt.h / 2;

    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (let x = belt.x - spacing; x < belt.x + belt.w + spacing; x += spacing) {
        const cx = x + offset;
        ctx.beginPath();
        ctx.moveTo(cx - 12 * dir, midY - 18);
        ctx.lineTo(cx + 8 * dir, midY);
        ctx.lineTo(cx - 12 * dir, midY + 18);
        ctx.stroke();
    }
    ctx.restore();

    // Side rails
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(belt.x + 8, belt.y + 2, belt.w - 16, 4);
    ctx.fillRect(belt.x + 8, belt.y + belt.h - 6, belt.w - 16, 4);
    ctx.restore();
}

function drawPortal(ctx, portal, timeSec) {
    ctx.save();
    ctx.translate(portal.x, portal.y);

    // Outer metallic ring
    ctx.fillStyle = '#272c38';
    ctx.beginPath();
    ctx.arc(0, 0, portal.r + 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = INK;
    ctx.stroke();

    // Portal vortex fill
    ctx.fillStyle = portal.color;
    ctx.beginPath();
    ctx.arc(0, 0, portal.r - 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = INK;
    ctx.stroke();

    // Rotating dashed inner rings
    ctx.save();
    ctx.rotate(timeSec * 2.2);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.5;
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.arc(0, 0, portal.r * 0.62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Center badge
    ctx.fillStyle = '#1e222b';
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '700 13px Arial, Helvetica, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(portal.label, 0, 1);

    ctx.restore();
}

function drawObstacle(ctx, obs) {
    ctx.save();
    // Hard drop shadow (tabletop depth, zero blur/glow)
    ctx.fillStyle = 'rgba(17, 20, 27, 0.22)';
    roundRect(ctx, obs.x + 5, obs.y + 6, obs.w, obs.h, 8);
    ctx.fill();

    if (obs.style === 'crate') {
        ctx.fillStyle = '#c98a4b';
        roundRect(ctx, obs.x, obs.y, obs.w, obs.h, 8);
        ctx.fill();

        // Inner recessed wood panel
        ctx.fillStyle = '#b47438';
        ctx.fillRect(obs.x + 9, obs.y + 9, obs.w - 18, obs.h - 18);

        // Diagonal plank cross
        ctx.strokeStyle = '#8b5422';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(obs.x + 10, obs.y + 10);
        ctx.lineTo(obs.x + obs.w - 10, obs.y + obs.h - 10);
        ctx.moveTo(obs.x + obs.w - 10, obs.y + 10);
        ctx.lineTo(obs.x + 10, obs.y + obs.h - 10);
        ctx.stroke();

        // Outer frame border
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3.5;
        roundRect(ctx, obs.x, obs.y, obs.w, obs.h, 8);
        ctx.stroke();
    } else if (obs.style === 'ice') {
        ctx.fillStyle = '#7dd3fc';
        roundRect(ctx, obs.x, obs.y, obs.w, obs.h, 12);
        ctx.fill();

        ctx.fillStyle = '#bae6fd';
        roundRect(ctx, obs.x + 6, obs.y + 6, obs.w - 12, obs.h * 0.42, 6);
        ctx.fill();

        ctx.strokeStyle = INK;
        ctx.lineWidth = 3.5;
        roundRect(ctx, obs.x, obs.y, obs.w, obs.h, 12);
        ctx.stroke();
    } else if (obs.style === 'hazard') {
        ctx.fillStyle = '#334155';
        roundRect(ctx, obs.x, obs.y, obs.w, obs.h, 8);
        ctx.fill();

        // Hazard amber bar on top & bottom
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(obs.x + 6, obs.y + 6, obs.w - 12, 8);
        ctx.fillRect(obs.x + 6, obs.y + obs.h - 14, obs.w - 12, 8);

        ctx.strokeStyle = INK;
        ctx.lineWidth = 3.5;
        roundRect(ctx, obs.x, obs.y, obs.w, obs.h, 8);
        ctx.stroke();
    } else {
        // metal lab block
        ctx.fillStyle = '#64748b';
        roundRect(ctx, obs.x, obs.y, obs.w, obs.h, 8);
        ctx.fill();

        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(obs.x + 7, obs.y + 7, obs.w - 14, 10);

        ctx.strokeStyle = INK;
        ctx.lineWidth = 3.5;
        roundRect(ctx, obs.x, obs.y, obs.w, obs.h, 8);
        ctx.stroke();
    }
    ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
}
