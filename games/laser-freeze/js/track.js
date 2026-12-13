// Laser Freeze — 3 Race Tracks (Cover Pillars + Cover Shadows, Mud Zones, Ice Zones)
// 100% Canvas 2D on matte #f2efe6 with crisp #11141b ink outlines.

import { t } from './i18n.js';

export const ARENA = {
    width: 1280,
    height: 720,
    left: 44,
    right: 1148,
    top: 56,
    bottom: 664,
    startX: 128,
    finishX: 1094,
    turretX: 1212,
    turretY: 360
};

export const TRACKS = [
    {
        id: 0,
        nameKey: 'trackClassic',
        pillars: [
            { x: 370, y: 225, r: 34 },
            { x: 545, y: 490, r: 36 },
            { x: 740, y: 255, r: 36 },
            { x: 910, y: 475, r: 34 }
        ],
        mudZones: [
            { x: 645, y: 360, rx: 72, ry: 48 }
        ],
        iceZones: []
    },
    {
        id: 1,
        nameKey: 'trackMud',
        pillars: [
            { x: 400, y: 360, r: 36 },
            { x: 680, y: 195, r: 34 },
            { x: 680, y: 525, r: 34 },
            { x: 925, y: 360, r: 35 }
        ],
        mudZones: [
            { x: 300, y: 175, rx: 95, ry: 55 },
            { x: 320, y: 545, rx: 95, ry: 55 },
            { x: 560, y: 360, rx: 88, ry: 68 },
            { x: 825, y: 230, rx: 75, ry: 52 },
            { x: 825, y: 495, rx: 75, ry: 52 }
        ],
        iceZones: []
    },
    {
        id: 2,
        nameKey: 'trackIce',
        pillars: [
            { x: 420, y: 215, r: 35 },
            { x: 420, y: 505, r: 35 },
            { x: 760, y: 360, r: 38 }
        ],
        mudZones: [
            { x: 945, y: 190, rx: 66, ry: 44 },
            { x: 945, y: 530, rx: 66, ry: 44 }
        ],
        iceZones: [
            { x: 310, y: 360, rx: 96, ry: 95 },
            { x: 600, y: 215, rx: 118, ry: 72 },
            { x: 600, y: 505, rx: 118, ry: 72 },
            { x: 930, y: 360, rx: 105, ry: 90 }
        ]
    }
];

export function getTrack(index) {
    return TRACKS[index] || TRACKS[0];
}

// Compute shadow polygon cast by a circular pillar away from the laser turret
export function computePillarShadowPoly(pillar, turretX = ARENA.turretX, turretY = ARENA.turretY) {
    const dx = pillar.x - turretX;
    const dy = pillar.y - turretY;
    const dist = Math.hypot(dx, dy);
    if (dist <= pillar.r + 1) return null;

    const baseAng = Math.atan2(dy, dx);
    const spread = Math.asin(Math.min(0.99, pillar.r / dist));
    const ang1 = baseAng - spread;
    const ang2 = baseAng + spread;

    // Tangent contact points on pillar
    const tanDist = Math.sqrt(Math.max(1, dist * dist - pillar.r * pillar.r));
    const t1x = turretX + Math.cos(ang1) * tanDist;
    const t1y = turretY + Math.sin(ang1) * tanDist;
    const t2x = turretX + Math.cos(ang2) * tanDist;
    const t2y = turretY + Math.sin(ang2) * tanDist;

    // Project shadow behind the pillar up to cover length (generous cover cone behind pillar)
    const castLen = 250;
    const e1x = t1x + Math.cos(ang1) * castLen;
    const e1y = t1y + Math.sin(ang1) * castLen;
    const e2x = t2x + Math.cos(ang2) * castLen;
    const e2y = t2y + Math.sin(ang2) * castLen;

    return {
        points: [
            { x: t1x, y: t1y },
            { x: e1x, y: e1y },
            { x: e2x, y: e2y },
            { x: t2x, y: t2y }
        ],
        ang1,
        ang2,
        tanDist,
        maxDist: tanDist + castLen
    };
}

// Exact cover check: is (px, py) hidden inside any pillar's shadow cone cast from the turret?
export function isPointInCover(px, py, track, turretX = ARENA.turretX, turretY = ARENA.turretY) {
    for (const pillar of track.pillars) {
        const dxP = pillar.x - turretX;
        const dyP = pillar.y - turretY;
        const distP = Math.hypot(dxP, dyP);

        const dx = px - turretX;
        const dy = py - turretY;
        const dist = Math.hypot(dx, dy);

        // Must be behind the pillar (further from turret than pillar) and within shadow reach
        const maxReach = distP + 250;
        if (dist <= distP || dist > maxReach) continue;

        // Shortest distance from pillar center to ray (turret -> player)
        const ux = dx / dist;
        const uy = dy / dist;
        const proj = dxP * ux + dyP * uy;
        if (proj <= 0 || proj >= dist) continue;

        const perpDist = Math.abs(dxP * uy - dyP * ux);
        if (perpDist <= pillar.r - 2) {
            return true;
        }
    }
    return false;
}

export function getSurfaceAt(px, py, track) {
    for (const z of track.iceZones) {
        const nx = (px - z.x) / z.rx;
        const ny = (py - z.y) / z.ry;
        if (nx * nx + ny * ny <= 1) return 'ice';
    }
    for (const z of track.mudZones) {
        const nx = (px - z.x) / z.rx;
        const ny = (py - z.y) / z.ry;
        if (nx * nx + ny * ny <= 1) return 'mud';
    }
    return 'normal';
}

export function drawTrackBase(ctx, track, turretState) {
    // 1. Matte parchment/sand race surface (#f2efe6)
    ctx.fillStyle = '#f2efe6';
    ctx.fillRect(0, 0, ARENA.width, ARENA.height);

    // Subtle matte lane bands & distance markers
    const laneCount = 6;
    const laneH = (ARENA.bottom - ARENA.top) / laneCount;
    for (let i = 0; i < laneCount; i++) {
        if (i % 2 === 1) {
            ctx.fillStyle = 'rgba(17, 20, 27, 0.03)';
            ctx.fillRect(ARENA.left, ARENA.top + i * laneH, ARENA.right - ARENA.left, laneH);
        }
        if (i > 0) {
            ctx.save();
            ctx.strokeStyle = 'rgba(17, 20, 27, 0.09)';
            ctx.lineWidth = 1.5;
            ctx.setLineDash([8, 10]);
            ctx.beginPath();
            ctx.moveTo(ARENA.startX, ARENA.top + i * laneH);
            ctx.lineTo(ARENA.finishX, ARENA.top + i * laneH);
            ctx.stroke();
            ctx.restore();
        }
    }

    // Distance percentage markers (25%, 50%, 75%)
    ctx.save();
    ctx.font = '700 11px Arial, Helvetica, sans-serif';
    ctx.fillStyle = 'rgba(17, 20, 27, 0.25)';
    ctx.textAlign = 'center';
    for (const pct of [0.25, 0.5, 0.75]) {
        const mx = ARENA.startX + (ARENA.finishX - ARENA.startX) * pct;
        ctx.strokeStyle = 'rgba(17, 20, 27, 0.1)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(mx, ARENA.top);
        ctx.lineTo(mx, ARENA.bottom);
        ctx.stroke();
        ctx.fillText(`${Math.round(pct * 100)}%`, mx, ARENA.top + 16);
    }
    ctx.restore();

    // 2. Mud zones (warm brown matte puddles with ink outline)
    for (const z of track.mudZones) {
        ctx.save();
        ctx.fillStyle = '#a8845e';
        ctx.strokeStyle = '#11141b';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(z.x, z.y, z.rx, z.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Inner mud ripple
        ctx.fillStyle = '#8f6c47';
        ctx.beginPath();
        ctx.ellipse(z.x - z.rx * 0.14, z.y + z.ry * 0.08, z.rx * 0.55, z.ry * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.font = '700 12px Arial, Helvetica, sans-serif';
        ctx.fillStyle = '#f4f6fa';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(t('canvasMud'), z.x, z.y);
        ctx.restore();
    }

    // 3. Ice zones (cool cyan-white slick pads with diagonal sheen lines)
    for (const z of track.iceZones) {
        ctx.save();
        ctx.fillStyle = '#bae6fd';
        ctx.strokeStyle = '#11141b';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(z.x, z.y, z.rx, z.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.clip();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
        ctx.lineWidth = 5;
        for (let k = -2; k <= 2; k++) {
            ctx.beginPath();
            ctx.moveTo(z.x + k * 36 - 40, z.y - z.ry);
            ctx.lineTo(z.x + k * 36 + 40, z.y + z.ry);
            ctx.stroke();
        }

        ctx.font = '700 12px Arial, Helvetica, sans-serif';
        ctx.fillStyle = '#0c4a6e';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(t('canvasIce'), z.x, z.y);
        ctx.restore();
    }

    // 4. Start Line (Left)
    ctx.save();
    ctx.fillStyle = '#e5e0d2';
    ctx.fillRect(ARENA.left, ARENA.top, ARENA.startX - ARENA.left, ARENA.bottom - ARENA.top);
    ctx.strokeStyle = '#11141b';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(ARENA.startX, ARENA.top);
    ctx.lineTo(ARENA.startX, ARENA.bottom);
    ctx.stroke();

    ctx.translate(ARENA.left + 32, ARENA.height / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.font = '700 18px Arial, Helvetica, sans-serif';
    ctx.fillStyle = '#11141b';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(t('canvasStart'), 0, 0);
    ctx.restore();

    // 5. Checkered Finish Line (Right)
    const sq = 16;
    const cols = 2;
    const rows = Math.ceil((ARENA.bottom - ARENA.top) / sq);
    ctx.save();
    ctx.beginPath();
    ctx.rect(ARENA.finishX, ARENA.top, sq * cols, ARENA.bottom - ARENA.top);
    ctx.clip();
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            ctx.fillStyle = (r + c) % 2 === 0 ? '#11141b' : '#ffffff';
            ctx.fillRect(ARENA.finishX + c * sq, ARENA.top + r * sq, sq, sq);
        }
    }
    ctx.restore();

    ctx.strokeStyle = '#11141b';
    ctx.lineWidth = 3;
    ctx.strokeRect(ARENA.finishX, ARENA.top, sq * cols, ARENA.bottom - ARENA.top);

    // Finish safe zone strip
    ctx.fillStyle = 'rgba(34, 197, 94, 0.14)';
    ctx.fillRect(ARENA.finishX + sq * cols, ARENA.top, ARENA.right - (ARENA.finishX + sq * cols), ARENA.bottom - ARENA.top);

    // 6. Cover Shadow Zones behind pillars (drawn on floor so players clearly see safe spots!)
    const isRed = turretState === 'red';
    for (const pillar of track.pillars) {
        const poly = computePillarShadowPoly(pillar);
        if (!poly) continue;
        ctx.save();
        ctx.beginPath();
        ctx.rect(ARENA.left, ARENA.top, ARENA.right - ARENA.left, ARENA.bottom - ARENA.top);
        ctx.clip();

        ctx.beginPath();
        ctx.moveTo(poly.points[0].x, poly.points[0].y);
        for (let i = 1; i < poly.points.length; i++) {
            ctx.lineTo(poly.points[i].x, poly.points[i].y);
        }
        ctx.closePath();

        ctx.fillStyle = isRed ? 'rgba(30, 41, 59, 0.28)' : 'rgba(30, 41, 59, 0.14)';
        ctx.fill();
        ctx.strokeStyle = isRed ? 'rgba(17, 20, 27, 0.45)' : 'rgba(17, 20, 27, 0.22)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 5]);
        ctx.stroke();
        ctx.restore();
    }

    // 7. Outer Track Fence Border
    ctx.save();
    ctx.strokeStyle = '#11141b';
    ctx.lineWidth = 4;
    ctx.strokeRect(ARENA.left, ARENA.top, ARENA.right - ARENA.left, ARENA.bottom - ARENA.top);

    // Top/Bottom dark cabinet trim strips
    ctx.fillStyle = '#272c38';
    ctx.fillRect(0, 0, ARENA.width, ARENA.top - 2);
    ctx.fillRect(0, ARENA.bottom + 2, ARENA.width, ARENA.height - ARENA.bottom);
    ctx.fillRect(0, 0, ARENA.left - 2, ARENA.height);
    ctx.fillRect(ARENA.right + 2, 0, ARENA.width - ARENA.right, ARENA.height);

    // Re-stroke inner border cleanly
    ctx.strokeStyle = '#11141b';
    ctx.lineWidth = 4;
    ctx.strokeRect(ARENA.left, ARENA.top, ARENA.right - ARENA.left, ARENA.bottom - ARENA.top);
    ctx.restore();
}

export function drawTrackPillars(ctx, track) {
    for (const pillar of track.pillars) {
        ctx.save();
        // Hard matte drop shadow
        ctx.fillStyle = 'rgba(17, 20, 27, 0.26)';
        ctx.beginPath();
        ctx.arc(pillar.x + 5, pillar.y + 6, pillar.r, 0, Math.PI * 2);
        ctx.fill();

        // Stone pillar base
        ctx.fillStyle = '#64748b';
        ctx.strokeStyle = '#11141b';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(pillar.x, pillar.y, pillar.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Inner bevel cap
        ctx.fillStyle = '#94a3b8';
        ctx.beginPath();
        ctx.arc(pillar.x - 2, pillar.y - 2, pillar.r * 0.72, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#11141b';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Crisp label
        ctx.font = '700 11px Arial, Helvetica, sans-serif';
        ctx.fillStyle = '#11141b';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(t('canvasCover'), pillar.x - 1, pillar.y - 1);
        ctx.restore();
    }
}
