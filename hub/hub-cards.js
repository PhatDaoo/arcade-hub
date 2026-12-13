// Canvas 2D Matte Tabletop Thumbnails for all 8 games (Zero Neon Glow, Zero System Emojis)

const INK = '#11141b';
const BOARD = '#f2efe6';

function setupCanvas(canvas) {
    const w = 320;
    const h = 160;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = BOARD;
    ctx.fillRect(0, 0, w, h);

    // Subtle matte grid
    ctx.strokeStyle = 'rgba(17, 20, 27, 0.06)';
    ctx.lineWidth = 1;
    for (let x = 20; x < w; x += 20) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 20; y < h; y += 20) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
    return { ctx, w, h };
}

function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
}

export function drawGameThumbnail(canvas, gameId) {
    const { ctx, w, h } = setupCanvas(canvas);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    if (gameId === 'curve-neon') {
        const trails = [
            { color: '#ef4444', pts: [[26, 130], [72, 118], [92, 65], [148, 48], [192, 76]] },
            { color: '#0ea5e9', pts: [[290, 32], [238, 46], [220, 102], [162, 118], [126, 94]] },
            { color: '#22c55e', pts: [[48, 30], [116, 32], [134, 72]] },
            { color: '#f59e0b', pts: [[274, 132], [218, 134], [250, 92]] }
        ];
        for (const tr of trails) {
            ctx.beginPath();
            tr.pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
            ctx.strokeStyle = INK;
            ctx.lineWidth = 11;
            ctx.stroke();
            ctx.strokeStyle = tr.color;
            ctx.lineWidth = 6.5;
            ctx.stroke();
            const [hx, hy] = tr.pts[tr.pts.length - 1];
            ctx.beginPath();
            ctx.arc(hx, hy, 6.5, 0, Math.PI * 2);
            ctx.fillStyle = '#ffffff';
            ctx.fill();
            ctx.lineWidth = 2.5;
            ctx.strokeStyle = INK;
            ctx.stroke();
        }
        return;
    }

    if (gameId === 'neon-bomber') {
        // Hard pillars
        const pillars = [[40, 26], [110, 26], [180, 26], [250, 26], [40, 96], [250, 96]];
        for (const [px, py] of pillars) {
            roundRect(ctx, px, py, 34, 34, 6);
            ctx.fillStyle = '#475569';
            ctx.fill();
            ctx.lineWidth = 2.5;
            ctx.strokeStyle = INK;
            ctx.stroke();
        }
        // Cross blast
        ctx.fillStyle = '#f59e0b';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.5;
        roundRect(ctx, 112, 72, 104, 24, 8); ctx.fill(); ctx.stroke();
        roundRect(ctx, 152, 32, 24, 104, 8); ctx.fill(); ctx.stroke();
        // Bomb in center
        ctx.beginPath();
        ctx.arc(164, 84, 20, 0, Math.PI * 2);
        ctx.fillStyle = '#1e222b';
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        ctx.stroke();
        // Fuse spark
        ctx.beginPath();
        ctx.moveTo(175, 67);
        ctx.quadraticCurveTo(188, 52, 198, 58);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(199, 58, 6, 0, Math.PI * 2);
        ctx.fillStyle = '#ef4444';
        ctx.fill();
        ctx.stroke();
        return;
    }

    if (gameId === 'hidden-crowd') {
        // Crowd dots
        const people = [
            [42, 42, '#64748b'], [88, 66, '#0ea5e9'], [64, 118, '#f59e0b'],
            [132, 48, '#22c55e'], [118, 112, '#64748b'], [172, 82, '#ef4444'],
            [216, 46, '#0ea5e9'], [238, 106, '#f59e0b'], [278, 66, '#64748b'], [270, 126, '#22c55e']
        ];
        for (const [x, y, col] of people) {
            ctx.beginPath();
            ctx.arc(x, y + 6, 11, 0, Math.PI * 2);
            ctx.fillStyle = col;
            ctx.fill();
            ctx.lineWidth = 2.2;
            ctx.strokeStyle = INK;
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(x, y - 5, 7, 0, Math.PI * 2);
            ctx.fillStyle = '#fde68a';
            ctx.fill();
            ctx.stroke();
        }
        // Sniper reticle over target
        const rx = 172, ry = 82;
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(rx, ry, 28, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(rx - 38, ry); ctx.lineTo(rx - 14, ry);
        ctx.moveTo(rx + 14, ry); ctx.lineTo(rx + 38, ry);
        ctx.moveTo(rx, ry - 38); ctx.lineTo(rx, ry - 14);
        ctx.moveTo(rx, ry + 14); ctx.lineTo(rx, ry + 38);
        ctx.stroke();
        return;
    }

    if (gameId === 'chain-buddies') {
        // Floor & ledge
        ctx.fillStyle = '#334155';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.5;
        roundRect(ctx, 18, 126, 284, 22, 5); ctx.fill(); ctx.stroke();
        roundRect(ctx, 210, 74, 92, 18, 5); ctx.fill(); ctx.stroke();
        // Rope curve between P1 & P2
        ctx.beginPath();
        ctx.moveTo(86, 108);
        ctx.quadraticCurveTo(136, 134, 178, 108);
        ctx.strokeStyle = INK; ctx.lineWidth = 7; ctx.stroke();
        ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 3.5; ctx.stroke();
        // Stacked buddies
        const drawBuddy = (x, y, color) => {
            roundRect(ctx, x, y, 28, 30, 6);
            ctx.fillStyle = color; ctx.fill();
            ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
            ctx.fillStyle = '#fff';
            ctx.fillRect(x + 6, y + 8, 5, 6);
            ctx.fillRect(x + 17, y + 8, 5, 6);
            ctx.fillStyle = INK;
            ctx.fillRect(x + 8, y + 10, 2.5, 3);
            ctx.fillRect(x + 19, y + 10, 2.5, 3);
        };
        drawBuddy(64, 96, '#ef4444');
        drawBuddy(64, 65, '#0ea5e9');
        drawBuddy(164, 96, '#22c55e');
        // Key on upper ledge
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath(); ctx.arc(248, 56, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillRect(256, 53, 18, 6); ctx.strokeRect(256, 53, 18, 6);
        return;
    }

    if (gameId === 'turbo-monopoly') {
        // Mini board frame
        roundRect(ctx, 34, 14, 252, 132, 8);
        ctx.fillStyle = '#e7e2d4'; ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
        // Color property bands
        const topColors = ['#ef4444', '#ef4444', '#f59e0b', '#f59e0b', '#22c55e', '#0ea5e9'];
        topColors.forEach((c, i) => {
            ctx.fillStyle = c;
            ctx.fillRect(58 + i * 34, 16, 30, 12);
            ctx.strokeRect(58 + i * 34, 16, 30, 12);
        });
        // Two tilted dice in center
        const drawDie = (x, y, rot, pips) => {
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(rot);
            roundRect(ctx, -20, -20, 40, 40, 7);
            ctx.fillStyle = '#ffffff'; ctx.fill();
            ctx.lineWidth = 2.8; ctx.strokeStyle = INK; ctx.stroke();
            ctx.fillStyle = INK;
            for (const [px, py] of pips) {
                ctx.beginPath(); ctx.arc(px, py, 3.6, 0, Math.PI * 2); ctx.fill();
            }
            ctx.restore();
        };
        drawDie(132, 84, -0.18, [[-9, -9], [9, 9], [0, 0]]);
        drawDie(188, 88, 0.16, [[-9, -9], [9, -9], [-9, 9], [9, 9], [0, 0]]);
        return;
    }

    if (gameId === 'tank-az') {
        // Maze walls
        ctx.strokeStyle = INK;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(40, 28); ctx.lineTo(145, 28); ctx.lineTo(145, 86);
        ctx.moveTo(190, 132); ctx.lineTo(280, 132); ctx.lineTo(280, 52);
        ctx.stroke();
        // Ricochet laser/bullet path
        ctx.setLineDash([7, 6]);
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(86, 108); ctx.lineTo(140, 62); ctx.lineTo(222, 92);
        ctx.stroke();
        ctx.setLineDash([]);
        // Two tanks
        const drawTank = (x, y, ang, color) => {
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(ang);
            ctx.fillStyle = color; ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
            roundRect(ctx, -18, -14, 36, 28, 4); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#334155';
            ctx.fillRect(4, -4, 22, 8); ctx.strokeRect(4, -4, 22, 8);
            ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill(); ctx.stroke();
            ctx.restore();
        };
        drawTank(76, 114, -0.65, '#22c55e');
        drawTank(234, 92, 2.9, '#ef4444');
        return;
    }

    if (gameId === 'fireboy-watergirl') {
        // Temple stone platforms
        ctx.fillStyle = '#57534e'; ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
        roundRect(ctx, 20, 122, 280, 24, 5); ctx.fill(); ctx.stroke();
        // Lava & Water pools
        ctx.fillStyle = '#ef4444'; ctx.fillRect(58, 122, 74, 10); ctx.strokeRect(58, 122, 74, 10);
        ctx.fillStyle = '#0ea5e9'; ctx.fillRect(188, 122, 74, 10); ctx.strokeRect(188, 122, 74, 10);
        // Fireboy (flame silhouette)
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.moveTo(95, 42); ctx.quadraticCurveTo(118, 72, 108, 112); ctx.lineTo(82, 112); ctx.quadraticCurveTo(72, 72, 95, 42);
        ctx.fill(); ctx.stroke();
        // Watergirl (drop silhouette)
        ctx.fillStyle = '#0ea5e9';
        ctx.beginPath();
        ctx.moveTo(225, 42); ctx.quadraticCurveTo(248, 76, 238, 112); ctx.lineTo(212, 112); ctx.quadraticCurveTo(202, 76, 225, 42);
        ctx.fill(); ctx.stroke();
        // Gems
        const drawGem = (x, y, col) => {
            ctx.beginPath();
            ctx.moveTo(x, y - 12); ctx.lineTo(x + 10, y); ctx.lineTo(x, y + 12); ctx.lineTo(x - 10, y); ctx.closePath();
            ctx.fillStyle = col; ctx.fill(); ctx.stroke();
        };
        drawGem(146, 62, '#ef4444');
        drawGem(174, 62, '#0ea5e9');
        return;
    }

    if (gameId === 'gun-mayhem') {
        // Floating platforms
        ctx.fillStyle = '#334155'; ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
        roundRect(ctx, 36, 112, 248, 18, 6); ctx.fill(); ctx.stroke();
        roundRect(ctx, 106, 62, 108, 14, 5); ctx.fill(); ctx.stroke();
        // Fighter 1 shooting
        ctx.fillStyle = '#0ea5e9';
        roundRect(ctx, 72, 76, 24, 34, 6); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#1e222b';
        ctx.fillRect(94, 88, 22, 8); ctx.strokeRect(94, 88, 22, 8);
        // Muzzle flash & bullets
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(126, 89, 14, 5); ctx.strokeRect(126, 89, 14, 5);
        ctx.fillRect(154, 89, 14, 5); ctx.strokeRect(154, 89, 14, 5);
        // Fighter 2 knocked back
        ctx.save();
        ctx.translate(226, 88);
        ctx.rotate(0.28);
        ctx.fillStyle = '#ef4444';
        roundRect(ctx, -12, -17, 24, 34, 6); ctx.fill(); ctx.stroke();
        ctx.restore();
        return;
    }

    if (gameId === 'rail-rush') {
        // Subway tracks in middle
        ctx.fillStyle = '#d6d1c4';
        ctx.fillRect(0, 48, w, 64);
        ctx.strokeStyle = '#78716c';
        ctx.lineWidth = 4;
        for (let x = 16; x < w; x += 24) {
            ctx.beginPath(); ctx.moveTo(x, 54); ctx.lineTo(x, 106); ctx.stroke();
        }
        ctx.strokeStyle = INK; ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, 62); ctx.lineTo(w, 62);
        ctx.moveTo(0, 98); ctx.lineTo(w, 98);
        ctx.stroke();
        // Top & bottom alcoves (green safe + red closed)
        const alcoves = [[42, 8, '#22c55e'], [138, 8, '#22c55e'], [234, 8, '#ef4444'], [42, 120, '#22c55e'], [138, 120, '#ef4444'], [234, 120, '#22c55e']];
        for (const [ax, ay, col] of alcoves) {
            roundRect(ctx, ax, ay, 44, 32, 6);
            ctx.fillStyle = col; ctx.fill();
            ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
        }
        // Train rushing from left
        roundRect(ctx, 18, 56, 152, 48, 10);
        ctx.fillStyle = '#f59e0b'; ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#1e222b';
        roundRect(ctx, 136, 64, 24, 32, 4); ctx.fill(); ctx.stroke();
        // Runner dodging
        ctx.beginPath(); ctx.arc(212, 80, 12, 0, Math.PI * 2);
        ctx.fillStyle = '#0ea5e9'; ctx.fill(); ctx.stroke();
        return;
    }

    if (gameId === 'bomb-tag') {
        // Obstacles
        ctx.fillStyle = '#94a3b8'; ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
        roundRect(ctx, 36, 30, 44, 36, 6); ctx.fill(); ctx.stroke();
        roundRect(ctx, 236, 94, 48, 36, 6); ctx.fill(); ctx.stroke();
        // Portal rings
        ctx.beginPath(); ctx.arc(266, 38, 16, 0, Math.PI * 2);
        ctx.fillStyle = '#0ea5e9'; ctx.fill(); ctx.stroke();
        // Chaser with burning bomb
        ctx.beginPath(); ctx.arc(138, 86, 16, 0, Math.PI * 2);
        ctx.fillStyle = '#ef4444'; ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(154, 64, 11, 0, Math.PI * 2);
        ctx.fillStyle = '#1e222b'; ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(166, 52, 5, 0, Math.PI * 2);
        ctx.fillStyle = '#f59e0b'; ctx.fill(); ctx.stroke();
        // Runner fleeing
        ctx.beginPath(); ctx.arc(204, 72, 14, 0, Math.PI * 2);
        ctx.fillStyle = '#22c55e'; ctx.fill(); ctx.stroke();
        return;
    }

    if (gameId === 'ice-sumo') {
        // Deep water background
        ctx.fillStyle = '#1e3a5f';
        ctx.fillRect(0, 0, w, h);
        // Hexagonal ice island
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
            const a = (Math.PI / 3) * i - Math.PI / 6;
            const px = 160 + Math.cos(a) * 86;
            const py = 80 + Math.sin(a) * 66;
            if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = '#e8f1f5'; ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
        // Sumo collision
        ctx.beginPath(); ctx.arc(136, 80, 18, 0, Math.PI * 2);
        ctx.fillStyle = '#ef4444'; ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(184, 80, 18, 0, Math.PI * 2);
        ctx.fillStyle = '#f59e0b'; ctx.fill(); ctx.stroke();
        // Impact star
        ctx.strokeStyle = '#0ea5e9'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(160, 58); ctx.lineTo(160, 102); ctx.stroke();
        return;
    }

    if (gameId === 'laser-freeze') {
        // Finish line stripes on right
        for (let r = 0; r < 8; r++) {
            ctx.fillStyle = r % 2 === 0 ? INK : '#ffffff';
            ctx.fillRect(256, r * 20, 14, 20);
        }
        // Cover pillar
        ctx.fillStyle = '#475569'; ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
        roundRect(ctx, 132, 54, 28, 52, 6); ctx.fill(); ctx.stroke();
        // Laser turret & beam
        ctx.fillStyle = '#ef4444';
        ctx.beginPath(); ctx.moveTo(286, 80); ctx.lineTo(160, 20); ctx.lineTo(160, 140); ctx.closePath();
        ctx.globalAlpha = 0.22; ctx.fill(); ctx.globalAlpha = 1;
        ctx.beginPath(); ctx.arc(288, 80, 18, 0, Math.PI * 2);
        ctx.fillStyle = '#ef4444'; ctx.fill(); ctx.stroke();
        // Players
        ctx.beginPath(); ctx.arc(76, 52, 12, 0, Math.PI * 2);
        ctx.fillStyle = '#22c55e'; ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(114, 82, 12, 0, Math.PI * 2);
        ctx.fillStyle = '#0ea5e9'; ctx.fill(); ctx.stroke();
        return;
    }

    if (gameId === 'color-panic') {
        const cols = ['#ef4444', '#0ea5e9', '#f59e0b', '#22c55e', '#a855f7', '#fb923c'];
        const tileW = 42, tileH = 34, startX = 34, startY = 12;
        for (let r = 0; r < 4; r++) {
            for (let c = 0; c < 6; c++) {
                const col = cols[(r * 2 + c) % cols.length];
                roundRect(ctx, startX + c * tileW, startY + r * tileH, tileW - 4, tileH - 4, 5);
                ctx.fillStyle = (r === 1 && c === 3) ? '#1e222b' : col;
                ctx.fill();
                ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
            }
        }
        // Player standing on safe amber tile
        ctx.beginPath(); ctx.arc(140, 62, 11, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff'; ctx.fill();
        ctx.lineWidth = 2.8; ctx.strokeStyle = INK; ctx.stroke();
        return;
    }

    if (gameId === 'crown-keep') {
        // Pinball bumpers
        const bumpers = [[70, 50], [250, 50], [70, 112], [250, 112]];
        for (const [bx, by] of bumpers) {
            ctx.beginPath(); ctx.arc(bx, by, 14, 0, Math.PI * 2);
            ctx.fillStyle = '#0ea5e9'; ctx.fill();
            ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
        }
        // King player in center
        ctx.beginPath(); ctx.arc(160, 92, 18, 0, Math.PI * 2);
        ctx.fillStyle = '#22c55e'; ctx.fill(); ctx.stroke();
        // Golden Crown above king
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.moveTo(142, 66); ctx.lineTo(145, 44); ctx.lineTo(154, 56);
        ctx.lineTo(160, 40); ctx.lineTo(166, 56); ctx.lineTo(175, 44);
        ctx.lineTo(178, 66); ctx.closePath();
        ctx.fill(); ctx.stroke();
    }
}
