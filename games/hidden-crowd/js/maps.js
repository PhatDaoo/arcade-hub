// 3 Hand-Crafted Tabletop Maps: Quảng Trường, Bảo Tàng, Tiệc Dạ Hội
// Arena dimensions: 1280 x 720, matte surface (#f2efe6), crisp ink outlines (#11141b)

import { getLang } from './i18n.js';

export const ARENA_WIDTH = 1280;
export const ARENA_HEIGHT = 720;
export const WALL_MARGIN = 26;

export const MAPS = {
    plaza: {
        id: 'plaza',
        name: 'Quảng Trường',
        subtitle: 'Grand Plaza',
        floorColor: '#f2efe6',
        tileColor: '#e7e2d5',
        accentColor: '#c9a66b',
        obstacles: [
            // Central fountain basin
            { x: 585, y: 315, w: 110, h: 90, kind: 'fountain' },
            // Four corner planter benches
            { x: 245, y: 185, w: 86, h: 28, kind: 'planter' },
            { x: 949, y: 185, w: 86, h: 28, kind: 'planter' },
            { x: 245, y: 507, w: 86, h: 28, kind: 'planter' },
            { x: 949, y: 507, w: 86, h: 28, kind: 'planter' },
            // Two stone pillars
            { x: 425, y: 342, w: 34, h: 36, kind: 'pillar' },
            { x: 821, y: 342, w: 34, h: 36, kind: 'pillar' }
        ],
        landmarks: [
            { id: 'fountain', name: 'Đài Phun Nước', nameEn: 'Fountain', x: 640, y: 360, radius: 92, icon: 'fountain', color: '#0ea5e9' },
            { id: 'statue', name: 'Tượng Đài', nameEn: 'Monument', x: 165, y: 135, radius: 74, icon: 'statue', color: '#f59e0b' },
            { id: 'cafe', name: 'Quầy Cà Phê', nameEn: 'Cafe Kiosk', x: 1110, y: 135, radius: 76, icon: 'kiosk', color: '#b84a39' },
            { id: 'clock', name: 'Tháp Đồng Hồ', nameEn: 'Clock Pillar', x: 640, y: 105, radius: 72, icon: 'clock', color: '#6c5b7b' },
            { id: 'pergola', name: 'Vòm Hoa', nameEn: 'Flower Pergola', x: 165, y: 585, radius: 76, icon: 'garden', color: '#22c55e' },
            { id: 'newsstand', name: 'Sạp Báo', nameEn: 'Newsstand', x: 1110, y: 585, radius: 76, icon: 'kiosk', color: '#d97706' },
            { id: 'bandstand', name: 'Sân Khấu Nhạc', nameEn: 'Bandstand', x: 640, y: 615, radius: 76, icon: 'stage', color: '#4c5c68' },
            { id: 'bench', name: 'Ghế Công Viên', nameEn: 'Park Bench', x: 155, y: 360, radius: 68, icon: 'bench', color: '#6d7f52' }
        ]
    },
    museum: {
        id: 'museum',
        name: 'Bảo Tàng',
        subtitle: 'Royal Museum',
        floorColor: '#efeae0',
        tileColor: '#e4dccb',
        accentColor: '#9c7a4c',
        obstacles: [
            // Gallery partition walls with wide walkways
            { x: 350, y: 120, w: 22, h: 170, kind: 'wall' },
            { x: 350, y: 430, w: 22, h: 170, kind: 'wall' },
            { x: 908, y: 120, w: 22, h: 170, kind: 'wall' },
            { x: 908, y: 430, w: 22, h: 170, kind: 'wall' },
            // Center display island
            { x: 588, y: 326, w: 104, h: 68, kind: 'case' },
            // Two small velvet benches
            { x: 590, y: 185, w: 100, h: 24, kind: 'bench' },
            { x: 590, y: 511, w: 100, h: 24, kind: 'bench' }
        ],
        landmarks: [
            { id: 'crown', name: 'Vương Miện Vàng', nameEn: 'Golden Crown', x: 640, y: 360, radius: 86, icon: 'crown', color: '#f59e0b' },
            { id: 'painting', name: 'Bức Tranh Cổ', nameEn: 'Old Painting', x: 165, y: 130, radius: 74, icon: 'painting', color: '#b84a39' },
            { id: 'fossil', name: 'Hóa Thạch Khủng Long', nameEn: 'Dino Fossil', x: 1110, y: 135, radius: 78, icon: 'fossil', color: '#6d7f52' },
            { id: 'vase', name: 'Bình Gốm Minh', nameEn: 'Ming Vase', x: 165, y: 360, radius: 72, icon: 'vase', color: '#0ea5e9' },
            { id: 'bust', name: 'Tượng Bán Thân', nameEn: 'Marble Bust', x: 165, y: 585, radius: 74, icon: 'statue', color: '#6c5b7b' },
            { id: 'security', name: 'Bàn An Ninh', nameEn: 'Security Desk', x: 640, y: 105, radius: 72, icon: 'kiosk', color: '#4c5c68' },
            { id: 'tapestry', name: 'Thảm Dệt Hoàng Gia', nameEn: 'Royal Tapestry', x: 1110, y: 360, radius: 74, icon: 'painting', color: '#9e5a63' },
            { id: 'sculpture', name: 'Điêu Khắc Đá', nameEn: 'Stone Sculpture', x: 1110, y: 585, radius: 76, icon: 'statue', color: '#c98a2c' }
        ]
    },
    gala: {
        id: 'gala',
        name: 'Tiệc Dạ Hội',
        subtitle: 'Grand Gala',
        floorColor: '#f3eee4',
        tileColor: '#e6dfd1',
        accentColor: '#b94e48',
        obstacles: [
            // Grand banquet tables
            { x: 250, y: 235, w: 96, h: 48, kind: 'table' },
            { x: 934, y: 235, w: 96, h: 48, kind: 'table' },
            { x: 250, y: 440, w: 96, h: 48, kind: 'table' },
            { x: 934, y: 440, w: 96, h: 48, kind: 'table' },
            // Center champagne pedestal
            { x: 604, y: 324, w: 72, h: 72, kind: 'fountain' },
            // Ballroom pillars
            { x: 465, y: 165, w: 32, h: 32, kind: 'pillar' },
            { x: 783, y: 165, w: 32, h: 32, kind: 'pillar' },
            { x: 465, y: 523, w: 32, h: 32, kind: 'pillar' },
            { x: 783, y: 523, w: 32, h: 32, kind: 'pillar' }
        ],
        landmarks: [
            { id: 'champagne', name: 'Tháp Champagne', nameEn: 'Champagne Tower', x: 640, y: 360, radius: 86, icon: 'crown', color: '#f59e0b' },
            { id: 'bar', name: 'Quầy Bar Chính', nameEn: 'Grand Bar', x: 155, y: 130, radius: 76, icon: 'kiosk', color: '#b84a39' },
            { id: 'quartet', name: 'Dàn Nhạc Dây', nameEn: 'String Quartet', x: 640, y: 100, radius: 78, icon: 'stage', color: '#6c5b7b' },
            { id: 'buffet', name: 'Bàn Tiệc Buffet', nameEn: 'Buffet Table', x: 1120, y: 130, radius: 76, icon: 'table', color: '#d97706' },
            { id: 'vip', name: 'Phòng VIP', nameEn: 'VIP Lounge', x: 155, y: 590, radius: 76, icon: 'bench', color: '#4c5c68' },
            { id: 'ice', name: 'Tượng Băng', nameEn: 'Ice Sculpture', x: 1120, y: 590, radius: 76, icon: 'fountain', color: '#0ea5e9' },
            { id: 'balcony', name: 'Ban Công Đêm', nameEn: 'Night Balcony', x: 640, y: 620, radius: 76, icon: 'garden', color: '#22c55e' },
            { id: 'gallery', name: 'Sảnh Đón Khách', nameEn: 'Grand Foyer', x: 155, y: 360, radius: 72, icon: 'painting', color: '#9e5a63' }
        ]
    }
};

export function getMap(mapId) {
    return MAPS[mapId] || MAPS.plaza;
}

export function getMapDisplayName(map, lang = getLang()) {
    return lang === 'en' ? (map.subtitle || map.name) : map.name;
}

export function getLandmarkDisplayName(lm, lang = getLang()) {
    return lang === 'en' ? (lm.nameEn || lm.name) : lm.name;
}

/**
 * Checks if a circle (x, y, r) overlaps any obstacle or outer wall.
 */
export function isBlocked(map, x, y, r = 14) {
    if (x < WALL_MARGIN + r || x > ARENA_WIDTH - WALL_MARGIN - r ||
        y < WALL_MARGIN + r || y > ARENA_HEIGHT - WALL_MARGIN - r) {
        return true;
    }
    for (const obs of map.obstacles) {
        const nearestX = Math.max(obs.x, Math.min(x, obs.x + obs.w));
        const nearestY = Math.max(obs.y, Math.min(y, obs.y + obs.h));
        const dx = x - nearestX;
        const dy = y - nearestY;
        if (dx * dx + dy * dy < r * r) return true;
    }
    return false;
}

/**
 * Resolves entity circle against arena boundaries and rectangular obstacles.
 */
export function resolveMapCollisions(entity, map, r = 13) {
    entity.x = Math.max(WALL_MARGIN + r, Math.min(ARENA_WIDTH - WALL_MARGIN - r, entity.x));
    entity.y = Math.max(WALL_MARGIN + r, Math.min(ARENA_HEIGHT - WALL_MARGIN - r, entity.y));

    for (const obs of map.obstacles) {
        const nearestX = Math.max(obs.x, Math.min(entity.x, obs.x + obs.w));
        const nearestY = Math.max(obs.y, Math.min(entity.y, obs.y + obs.h));
        const dx = entity.x - nearestX;
        const dy = entity.y - nearestY;
        const distSq = dx * dx + dy * dy;

        if (distSq < r * r) {
            if (distSq > 0.0001) {
                const dist = Math.sqrt(distSq);
                const push = r - dist;
                entity.x += (dx / dist) * push;
                entity.y += (dy / dist) * push;
            } else {
                // Inside rect — push out to nearest edge
                const leftPen = entity.x - obs.x;
                const rightPen = obs.x + obs.w - entity.x;
                const topPen = entity.y - obs.y;
                const bottomPen = obs.y + obs.h - entity.y;
                const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);
                if (minPen === leftPen) entity.x = obs.x - r;
                else if (minPen === rightPen) entity.x = obs.x + obs.w + r;
                else if (minPen === topPen) entity.y = obs.y - r;
                else entity.y = obs.y + obs.h + r;
            }
        }
    }
}

/**
 * Picks a valid walkable spawn point on the map.
 */
export function getRandomWalkablePoint(map, margin = 52) {
    for (let attempt = 0; attempt < 80; attempt++) {
        const x = margin + Math.random() * (ARENA_WIDTH - margin * 2);
        const y = margin + Math.random() * (ARENA_HEIGHT - margin * 2);
        if (!isBlocked(map, x, y, 22)) {
            return { x, y };
        }
    }
    return { x: 200, y: 200 };
}

/**
 * Draws the matte architectural floor, landmark zones, obstacles, and landmark labels.
 */
export function drawMapFloor(ctx, map) {
    const ink = '#11141b';

    // Base matte board surface
    ctx.fillStyle = map.floorColor;
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

    // Subtle tile / parquet grid
    ctx.save();
    if (map.id === 'gala') {
        const tile = 48;
        ctx.fillStyle = map.tileColor;
        for (let y = WALL_MARGIN; y < ARENA_HEIGHT - WALL_MARGIN; y += tile) {
            for (let x = WALL_MARGIN; x < ARENA_WIDTH - WALL_MARGIN; x += tile) {
                if (((Math.floor(x / tile) + Math.floor(y / tile)) % 2) === 0) {
                    ctx.fillRect(x, y, tile, tile);
                }
            }
        }
        // Red carpet cross runners
        ctx.fillStyle = 'rgba(185, 78, 72, 0.14)';
        ctx.fillRect(ARENA_WIDTH / 2 - 44, WALL_MARGIN, 88, ARENA_HEIGHT - WALL_MARGIN * 2);
        ctx.fillRect(WALL_MARGIN, ARENA_HEIGHT / 2 - 44, ARENA_WIDTH - WALL_MARGIN * 2, 88);
    } else if (map.id === 'museum') {
        ctx.strokeStyle = 'rgba(17, 20, 27, 0.06)';
        ctx.lineWidth = 1;
        for (let x = WALL_MARGIN; x < ARENA_WIDTH - WALL_MARGIN; x += 64) {
            ctx.beginPath();
            ctx.moveTo(x, WALL_MARGIN);
            ctx.lineTo(x, ARENA_HEIGHT - WALL_MARGIN);
            ctx.stroke();
        }
        for (let y = WALL_MARGIN; y < ARENA_HEIGHT - WALL_MARGIN; y += 32) {
            ctx.beginPath();
            ctx.moveTo(WALL_MARGIN, y);
            ctx.lineTo(ARENA_WIDTH - WALL_MARGIN, y);
            ctx.stroke();
        }
    } else {
        // Plaza cobblestones & pathways
        ctx.strokeStyle = 'rgba(17, 20, 27, 0.06)';
        ctx.lineWidth = 1;
        for (let x = WALL_MARGIN; x < ARENA_WIDTH - WALL_MARGIN; x += 40) {
            ctx.beginPath();
            ctx.moveTo(x, WALL_MARGIN);
            ctx.lineTo(x, ARENA_HEIGHT - WALL_MARGIN);
            ctx.stroke();
        }
        for (let y = WALL_MARGIN; y < ARENA_HEIGHT - WALL_MARGIN; y += 40) {
            ctx.beginPath();
            ctx.moveTo(WALL_MARGIN, y);
            ctx.lineTo(ARENA_WIDTH - WALL_MARGIN, y);
            ctx.stroke();
        }
        // Central stone circle
        ctx.strokeStyle = 'rgba(17, 20, 27, 0.12)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(ARENA_WIDTH / 2, ARENA_HEIGHT / 2, 145, 0, Math.PI * 2);
        ctx.stroke();
    }
    ctx.restore();

    // Outer architectural border wall
    ctx.fillStyle = '#d4ccb9';
    ctx.fillRect(0, 0, ARENA_WIDTH, WALL_MARGIN);
    ctx.fillRect(0, ARENA_HEIGHT - WALL_MARGIN, ARENA_WIDTH, WALL_MARGIN);
    ctx.fillRect(0, 0, WALL_MARGIN, ARENA_HEIGHT);
    ctx.fillRect(ARENA_WIDTH - WALL_MARGIN, 0, WALL_MARGIN, ARENA_HEIGHT);

    ctx.strokeStyle = ink;
    ctx.lineWidth = 3;
    ctx.strokeRect(WALL_MARGIN, WALL_MARGIN, ARENA_WIDTH - WALL_MARGIN * 2, ARENA_HEIGHT - WALL_MARGIN * 2);

    // Draw Landmark zones (subtle dashed floor rings + props)
    for (const lm of map.landmarks) {
        ctx.save();
        ctx.fillStyle = hexToRgba(lm.color, 0.09);
        ctx.strokeStyle = hexToRgba(lm.color, 0.48);
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.arc(lm.x, lm.y, lm.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);

        // Landmark center prop icon (only if not overlapped by a center obstacle)
        drawLandmarkProp(ctx, lm, ink);
        ctx.restore();
    }

    // Draw Obstacles (with crisp ink outline & drop shadow)
    for (const obs of map.obstacles) {
        drawObstacle(ctx, obs, ink);
    }
}

/**
 * Draws landmark labels above characters so they remain crisp and readable from across the room.
 */
export function drawMapLabels(ctx, map) {
    ctx.save();
    ctx.font = '700 12px Arial, Helvetica, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const lang = getLang();
    for (const lm of map.landmarks) {
        const text = getLandmarkDisplayName(lm, lang);
        const tw = ctx.measureText(text).width;
        const pw = tw + 16;
        const ph = 20;
        const lx = lm.x;
        const ly = lm.y - lm.radius + 14;

        ctx.fillStyle = 'rgba(30, 34, 43, 0.88)';
        ctx.strokeStyle = '#11141b';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(lx - pw / 2, ly - ph / 2, pw, ph, 6);
        ctx.fill();
        ctx.stroke();

        // Small color dot
        ctx.fillStyle = lm.color;
        ctx.beginPath();
        ctx.arc(lx - pw / 2 + 7, ly, 3, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#f4f6fa';
        ctx.fillText(text, lx + 3, ly + 0.5);
    }
    ctx.restore();
}

function drawLandmarkProp(ctx, lm, ink) {
    const { x, y, icon, color } = lm;
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;

    if (icon === 'statue') {
        ctx.fillStyle = '#c8c2b4';
        ctx.beginPath();
        ctx.roundRect(-16, -16, 32, 32, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(0, 0, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    } else if (icon === 'kiosk') {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.roundRect(-22, -14, 44, 28, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#f2efe6';
        ctx.fillRect(-16, -8, 32, 6);
    } else if (icon === 'clock') {
        ctx.fillStyle = '#d8d0bf';
        ctx.beginPath();
        ctx.arc(0, 0, 17, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -10);
        ctx.moveTo(0, 0);
        ctx.lineTo(8, 3);
        ctx.stroke();
    } else if (icon === 'garden') {
        ctx.fillStyle = '#6da365';
        for (let i = 0; i < 4; i++) {
            const a = (i * Math.PI) / 2 + 0.4;
            ctx.beginPath();
            ctx.arc(Math.cos(a) * 10, Math.sin(a) * 10, 8, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        }
    } else if (icon === 'stage') {
        ctx.fillStyle = '#a67c52';
        ctx.beginPath();
        ctx.arc(0, 0, 22, Math.PI, Math.PI * 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
    } else if (icon === 'painting') {
        ctx.fillStyle = '#d9a441';
        ctx.beginPath();
        ctx.roundRect(-20, -12, 40, 24, 3);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = color;
        ctx.fillRect(-14, -7, 28, 14);
    } else if (icon === 'fossil') {
        ctx.fillStyle = '#dfd7c5';
        ctx.beginPath();
        ctx.ellipse(0, 0, 22, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-12, 0);
        ctx.lineTo(12, 0);
        ctx.stroke();
    } else if (icon === 'vase') {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#f2efe6';
        ctx.beginPath();
        ctx.arc(0, 0, 5, 0, Math.PI * 2);
        ctx.fill();
    } else if (icon === 'bench' || icon === 'table') {
        ctx.fillStyle = '#9c7248';
        ctx.beginPath();
        ctx.roundRect(-20, -9, 40, 18, 4);
        ctx.fill();
        ctx.stroke();
    }
    ctx.restore();
}

function drawObstacle(ctx, obs, ink) {
    ctx.save();
    // Soft ground shadow
    ctx.fillStyle = 'rgba(17, 20, 27, 0.16)';
    ctx.beginPath();
    ctx.roundRect(obs.x + 4, obs.y + 5, obs.w, obs.h, 6);
    ctx.fill();

    if (obs.kind === 'fountain') {
        ctx.fillStyle = '#c5bfb0';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(obs.x, obs.y, obs.w, obs.h, 16);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#7dd3fc';
        ctx.beginPath();
        ctx.roundRect(obs.x + 10, obs.y + 10, obs.w - 20, obs.h - 20, 10);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath();
        ctx.arc(obs.x + obs.w / 2, obs.y + obs.h / 2, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    } else if (obs.kind === 'planter') {
        ctx.fillStyle = '#b7aa94';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.roundRect(obs.x, obs.y, obs.w, obs.h, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#589352';
        ctx.beginPath();
        ctx.roundRect(obs.x + 6, obs.y + 5, obs.w - 12, obs.h - 10, 4);
        ctx.fill();
    } else if (obs.kind === 'wall') {
        ctx.fillStyle = '#646e7d';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(obs.x, obs.y, obs.w, obs.h, 4);
        ctx.fill();
        ctx.stroke();
    } else if (obs.kind === 'case') {
        ctx.fillStyle = '#b9d8e8';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.roundRect(obs.x, obs.y, obs.w, obs.h, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(obs.x + obs.w / 2, obs.y + obs.h / 2, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    } else if (obs.kind === 'table') {
        ctx.fillStyle = '#e8dfd1';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.roundRect(obs.x, obs.y, obs.w, obs.h, 10);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#c85a53';
        ctx.fillRect(obs.x + 12, obs.y + obs.h / 2 - 5, obs.w - 24, 10);
    } else if (obs.kind === 'bench') {
        ctx.fillStyle = '#8b4646';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.roundRect(obs.x, obs.y, obs.w, obs.h, 5);
        ctx.fill();
        ctx.stroke();
    } else {
        // pillar
        ctx.fillStyle = '#b8b1a3';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.roundRect(obs.x, obs.y, obs.w, obs.h, 6);
        ctx.fill();
        ctx.stroke();
    }
    ctx.restore();
}

function hexToRgba(hex, alpha) {
    const clean = hex.replace('#', '');
    const bigint = parseInt(clean, 16);
    const r = (bigint >> 16) & 255;
    const g = (bigint >> 8) & 255;
    const b = bigint & 255;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
