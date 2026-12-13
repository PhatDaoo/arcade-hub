// Rail Rush — Tunnel Geometry, 6 Alcoves (3 Top / 3 Bottom), Rolling Shutters, Train & Chaos Modifiers
// 100% Canvas 2D, Tabletop Arcade Theme (#f2efe6 board surface, #11141b crisp ink outlines, zero neon glow)

export const ARENA_W = 1280;
export const ARENA_H = 720;

export const WALL_LEFT = 36;
export const WALL_RIGHT = ARENA_W - 36; // 1244
export const TRACK_TOP = 166;
export const TRACK_BOTTOM = 554;
export const TRACK_CENTER_Y = (TRACK_TOP + TRACK_BOTTOM) / 2; // 360

export const ALCOVE_W = 78;
export const ALCOVE_D = 78;
export const ALCOVE_XS = [290, 640, 990];

export const TRAIN_TOP = TRACK_TOP + 10;
export const TRAIN_BOTTOM = TRACK_BOTTOM - 10;
export const TRAIN_LENGTH = 1950;

export class TunnelArena {
    constructor() {
        this.alcoves = [];
        this.oilSpills = [];
        this.crates = [];
        this.activeModifiers = { fakeAlcove: false, oilSpill: false, crates: false };

        this.trainDir = 1; // 1 = left->right, -1 = right->left
        this.trainActive = false;
        this.trainFrontX = -100;
        this.trainTailX = -2050;
        this.signalPhase = 'roam'; // 'roam' | 'scramble' | 'train' | 'result'
        this.blinkTimer = 0;

        this._buildAlcoves();
    }

    _buildAlcoves() {
        this.alcoves = [];
        let id = 0;
        // 3 Top alcoves
        for (const cx of ALCOVE_XS) {
            this.alcoves.push({
                id: id++,
                side: 'top',
                x: cx - ALCOVE_W / 2,
                y: TRACK_TOP - ALCOVE_D,
                w: ALCOVE_W,
                h: ALCOVE_D,
                cx,
                cy: TRACK_TOP - ALCOVE_D / 2 - 2,
                mouthY: TRACK_TOP,
                state: 'closed', // 'closed' | 'open' | 'fake' | 'fake_closed'
                shutter: 0, // 0 = closed, 1 = open
                occupantSlot: null,
                fakeWarning: false
            });
        }
        // 3 Bottom alcoves
        for (const cx of ALCOVE_XS) {
            this.alcoves.push({
                id: id++,
                side: 'bottom',
                x: cx - ALCOVE_W / 2,
                y: TRACK_BOTTOM,
                w: ALCOVE_W,
                h: ALCOVE_D,
                cx,
                cy: TRACK_BOTTOM + ALCOVE_D / 2 + 2,
                mouthY: TRACK_BOTTOM,
                state: 'closed',
                shutter: 0,
                occupantSlot: null,
                fakeWarning: false
            });
        }
    }

    resetForRoam(chaosEnabled = false) {
        this.signalPhase = 'roam';
        this.trainActive = false;
        this.trainDir = Math.random() < 0.5 ? 1 : -1;
        this.trainFrontX = this.trainDir === 1 ? -140 : ARENA_W + 140;
        this.trainTailX = this.trainFrontX - this.trainDir * TRAIN_LENGTH;

        for (const a of this.alcoves) {
            a.state = 'closed';
            a.occupantSlot = null;
            a.fakeWarning = false;
        }

        this.oilSpills = [];
        this.crates = [];
        this.activeModifiers = { fakeAlcove: false, oilSpill: false, crates: false };

        if (chaosEnabled) {
            // Spawn 1-2 oil spills on track
            this.activeModifiers.oilSpill = true;
            const spillCount = Math.random() < 0.55 ? 2 : 1;
            const spillXs = spillCount === 2 ? [465, 815] : [640];
            for (const sx of spillXs) {
                this.oilSpills.push({
                    x: sx + (Math.random() - 0.5) * 70,
                    y: TRACK_CENTER_Y + (Math.random() - 0.5) * 110,
                    rx: 72 + Math.random() * 18,
                    ry: 42 + Math.random() * 10
                });
            }

            // Spawn 2-3 track crates away from alcove mouths
            this.activeModifiers.crates = true;
            const crateSpots = [
                { x: 465, y: TRACK_CENTER_Y - 52 },
                { x: 815, y: TRACK_CENTER_Y + 52 },
                { x: 165, y: TRACK_CENTER_Y },
                { x: 1115, y: TRACK_CENTER_Y }
            ];
            const shuffled = crateSpots.sort(() => Math.random() - 0.5);
            const count = 2 + (Math.random() < 0.45 ? 1 : 0);
            for (let i = 0; i < count; i++) {
                this.crates.push({
                    x: shuffled[i].x - 30,
                    y: shuffled[i].y - 26,
                    w: 60,
                    h: 52,
                    intact: true
                });
            }
        }
    }

    openAlcovesForScramble(aliveCount, chaosEnabled = false) {
        this.signalPhase = 'scramble';
        const openCount = Math.max(1, Math.min(this.alcoves.length - 1, aliveCount - 1));
        const indices = [0, 1, 2, 3, 4, 5].sort(() => Math.random() - 0.5);

        for (const a of this.alcoves) {
            a.state = 'closed';
            a.occupantSlot = null;
            a.fakeWarning = false;
        }

        const openIndices = indices.slice(0, openCount);
        for (const idx of openIndices) {
            this.alcoves[idx].state = 'open';
        }

        // Chaos modifier: Fake Alcove (1 closed alcove lights up amber, slams shut 1.2s before train)
        this.activeModifiers.fakeAlcove = false;
        if (chaosEnabled && openCount < this.alcoves.length) {
            const fakeIdx = indices[openCount];
            this.alcoves[fakeIdx].state = 'fake';
            this.activeModifiers.fakeAlcove = true;
        }

        return openCount;
    }

    slamFakeAlcoves() {
        const slammed = [];
        for (const a of this.alcoves) {
            if (a.state === 'fake') {
                a.state = 'fake_closed';
                a.fakeWarning = false;
                slammed.push(a);
            }
        }
        return slammed;
    }

    startTrainImpact() {
        this.signalPhase = 'train';
        this.trainActive = true;
        this.trainFrontX = this.trainDir === 1 ? -80 : ARENA_W + 80;
        this.trainTailX = this.trainFrontX - this.trainDir * TRAIN_LENGTH;
    }

    updateTrain(progress, particles) {
        // progress 0 -> 1 over TRAIN_IMPACT duration (1.6s)
        const totalTravel = ARENA_W + TRAIN_LENGTH + 260;
        const startFront = this.trainDir === 1 ? -110 : ARENA_W + 110;
        this.trainFrontX = startFront + this.trainDir * (progress * totalTravel);
        this.trainTailX = this.trainFrontX - this.trainDir * TRAIN_LENGTH;

        // Destroy intact crates as train nose hits them
        for (const c of this.crates) {
            if (!c.intact) continue;
            const hit = this.trainDir === 1
                ? this.trainFrontX >= c.x && this.trainTailX <= c.x + c.w
                : this.trainFrontX <= c.x + c.w && this.trainTailX >= c.x;
            if (hit) {
                c.intact = false;
                if (particles) {
                    particles.spawnEliminationBurst(c.x + c.w / 2, c.y + c.h / 2, '#d97706', this.trainDir);
                }
            }
        }

        // Rail wheel sparks
        if (particles && progress > 0.04 && progress < 0.96) {
            const sparkX = Math.max(WALL_LEFT, Math.min(WALL_RIGHT, this.trainFrontX - this.trainDir * 120));
            if (sparkX > WALL_LEFT + 10 && sparkX < WALL_RIGHT - 10) {
                particles.spawnTrainSparks(sparkX, TRACK_TOP + 100, this.trainDir);
                particles.spawnTrainSparks(sparkX, TRACK_BOTTOM - 100, this.trainDir);
            }
        }
    }

    update(dt, scrambleRemaining = 99) {
        this.blinkTimer += dt;
        for (const a of this.alcoves) {
            const target = (a.state === 'open' || a.state === 'fake') ? 1 : 0;
            const speed = a.state === 'fake_closed' ? 11.0 : 6.2;
            if (a.shutter < target) {
                a.shutter = Math.min(target, a.shutter + speed * dt);
            } else if (a.shutter > target) {
                a.shutter = Math.max(target, a.shutter - speed * dt);
            }
            if (a.state === 'fake') {
                a.fakeWarning = scrambleRemaining <= 2.1;
            }
        }
    }

    isPointInOil(x, y) {
        for (const s of this.oilSpills) {
            const dx = (x - s.x) / s.rx;
            const dy = (y - s.y) / s.ry;
            if (dx * dx + dy * dy <= 1) return true;
        }
        return false;
    }

    isTrainTouchingX(x, radius) {
        if (!this.trainActive) return false;
        const minX = Math.min(this.trainFrontX, this.trainTailX);
        const maxX = Math.max(this.trainFrontX, this.trainTailX);
        return x + radius > minX && x - radius < maxX;
    }

    getAlcoveContaining(x, y, radius = 0) {
        for (const a of this.alcoves) {
            if (a.state !== 'open' && a.state !== 'fake') continue;
            if (x >= a.x + 4 && x <= a.x + a.w - 4) {
                if (a.side === 'top' && y <= a.mouthY - radius * 0.35 && y >= a.y) {
                    return a;
                }
                if (a.side === 'bottom' && y >= a.mouthY + radius * 0.35 && y <= a.y + a.h) {
                    return a;
                }
            }
        }
        return null;
    }

    isPlayerSafeInOpenAlcove(player) {
        for (const a of this.alcoves) {
            if (a.state !== 'open') continue;
            const insideX = player.x >= a.x + 2 && player.x <= a.x + a.w - 2;
            if (!insideX) continue;
            if (a.side === 'top' && player.y <= a.mouthY - player.radius * 0.45) {
                return a;
            }
            if (a.side === 'bottom' && player.y >= a.mouthY + player.radius * 0.45) {
                return a;
            }
        }
        return null;
    }

    // ==================== RENDERING (100% CANVAS 2D) ====================
    drawFloorAndTracks(ctx) {
        // 1. Matte light tunnel floor (--board-surface: #f2efe6)
        ctx.fillStyle = '#f2efe6';
        ctx.fillRect(0, 0, ARENA_W, ARENA_H);

        // Subtle ballast gravel bands in central track
        ctx.fillStyle = '#e7e2d4';
        ctx.fillRect(WALL_LEFT, TRACK_TOP + 34, WALL_RIGHT - WALL_LEFT, TRACK_BOTTOM - TRACK_TOP - 68);

        // Concrete side aprons
        ctx.fillStyle = '#dcd6c6';
        ctx.fillRect(WALL_LEFT, TRACK_TOP, WALL_RIGHT - WALL_LEFT, 34);
        ctx.fillRect(WALL_LEFT, TRACK_BOTTOM - 34, WALL_RIGHT - WALL_LEFT, 34);

        // Yellow-black hazard safety stripes along platform edges
        this._drawHazardEdge(ctx, WALL_LEFT, TRACK_TOP, WALL_RIGHT - WALL_LEFT, 10);
        this._drawHazardEdge(ctx, WALL_LEFT, TRACK_BOTTOM - 10, WALL_RIGHT - WALL_LEFT, 10);

        // Wooden / concrete railway sleepers (ties)
        const railTopY = TRACK_TOP + 98;
        const railBotY = TRACK_BOTTOM - 98;
        for (let tx = WALL_LEFT + 18; tx < WALL_RIGHT - 12; tx += 42) {
            ctx.fillStyle = '#b9afa0';
            ctx.strokeStyle = '#11141b';
            ctx.lineWidth = 2;
            ctx.fillRect(tx, railTopY - 22, 16, railBotY - railTopY + 44);
            ctx.strokeRect(tx, railTopY - 22, 16, railBotY - railTopY + 44);
        }

        // Steel rails (2 thick parallel tracks)
        for (const ry of [railTopY, railBotY]) {
            ctx.fillStyle = '#64748b';
            ctx.strokeStyle = '#11141b';
            ctx.lineWidth = 2.5;
            ctx.fillRect(WALL_LEFT, ry - 7, WALL_RIGHT - WALL_LEFT, 14);
            ctx.strokeRect(WALL_LEFT, ry - 7, WALL_RIGHT - WALL_LEFT, 14);

            // Metallic top rail highlight (crisp flat bar, no glow)
            ctx.fillStyle = '#cbd5e1';
            ctx.fillRect(WALL_LEFT + 2, ry - 4, WALL_RIGHT - WALL_LEFT - 4, 4);
        }

        // Track direction chevrons (subtle warning during SCRAMBLE / TRAIN)
        if (this.signalPhase === 'scramble' || this.signalPhase === 'train') {
            const flashOn = Math.floor(this.blinkTimer * (this.signalPhase === 'train' ? 14 : 6)) % 2 === 0;
            ctx.save();
            ctx.strokeStyle = this.signalPhase === 'train' ? '#ef4444' : (flashOn ? '#f59e0b' : '#cbd5e1');
            ctx.lineWidth = 5;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            const dir = this.trainDir;
            for (const cx of [210, 465, 815, 1070]) {
                ctx.beginPath();
                ctx.moveTo(cx - dir * 14, TRACK_CENTER_Y - 18);
                ctx.lineTo(cx + dir * 10, TRACK_CENTER_Y);
                ctx.lineTo(cx - dir * 14, TRACK_CENTER_Y + 18);
                ctx.stroke();
            }
            ctx.restore();
        }

        // Oil Spills (Chaos Modifier)
        for (const s of this.oilSpills) {
            ctx.save();
            ctx.fillStyle = '#262b36';
            ctx.strokeStyle = '#11141b';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.ellipse(s.x, s.y, s.rx, s.ry, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            // Inner matte sheen arc
            ctx.strokeStyle = '#475569';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.ellipse(s.x - 10, s.y - 6, s.rx * 0.58, s.ry * 0.45, -0.15, Math.PI * 1.1, Math.PI * 1.75);
            ctx.stroke();
            ctx.restore();
        }

        // Alcove interiors (drawn under players so players stand on top of alcove floor)
        for (const a of this.alcoves) {
            ctx.save();
            let floorCol = '#d5cfc0';
            if (a.state === 'open') floorCol = '#dcfce7';
            else if (a.state === 'fake') floorCol = '#fef3c7';

            ctx.fillStyle = floorCol;
            ctx.fillRect(a.x, a.y, a.w, a.h);

            // Safe zone checkerboard/stripe accent inside alcove
            if (a.state === 'open') {
                ctx.strokeStyle = '#22c55e';
                ctx.lineWidth = 3;
                ctx.strokeRect(a.x + 6, a.y + 6, a.w - 12, a.h - 12);
            } else if (a.state === 'fake') {
                ctx.strokeStyle = '#f59e0b';
                ctx.lineWidth = 3;
                ctx.setLineDash([7, 5]);
                ctx.strokeRect(a.x + 6, a.y + 6, a.w - 12, a.h - 12);
                ctx.setLineDash([]);
            }
            ctx.restore();
        }

        // Track Crates (Chaos Modifier)
        for (const c of this.crates) {
            if (!c.intact) continue;
            ctx.save();
            // Hard drop shadow
            ctx.fillStyle = '#11141b';
            ctx.fillRect(c.x + 5, c.y + 5, c.w, c.h);

            // Crate body
            ctx.fillStyle = '#d97706';
            ctx.strokeStyle = '#11141b';
            ctx.lineWidth = 3;
            ctx.fillRect(c.x, c.y, c.w, c.h);
            ctx.strokeRect(c.x, c.y, c.w, c.h);

            // Inner wood slats & diagonal brace
            ctx.fillStyle = '#f59e0b';
            ctx.fillRect(c.x + 7, c.y + 7, c.w - 14, c.h - 14);
            ctx.strokeRect(c.x + 7, c.y + 7, c.w - 14, c.h - 14);

            ctx.beginPath();
            ctx.moveTo(c.x + 7, c.y + 7);
            ctx.lineTo(c.x + c.w - 7, c.y + c.h - 7);
            ctx.moveTo(c.x + c.w - 7, c.y + 7);
            ctx.lineTo(c.x + 7, c.y + c.h - 7);
            ctx.stroke();
            ctx.restore();
        }
    }

    drawWallsAndShutters(ctx) {
        // Tunnel concrete walls (top, bottom, left, right) with cut-outs for alcoves
        ctx.save();
        ctx.fillStyle = '#303746';
        ctx.strokeStyle = '#11141b';
        ctx.lineWidth = 3;

        // Top wall solid back behind alcoves
        ctx.fillRect(0, 0, ARENA_W, TRACK_TOP - ALCOVE_D);
        // Bottom wall solid back behind alcoves
        ctx.fillRect(0, TRACK_BOTTOM + ALCOVE_D, ARENA_W, ARENA_H - (TRACK_BOTTOM + ALCOVE_D));

        // Top wall pillars between alcoves
        const topSegs = [
            [0, ALCOVE_XS[0] - ALCOVE_W / 2],
            [ALCOVE_XS[0] + ALCOVE_W / 2, ALCOVE_XS[1] - ALCOVE_W / 2],
            [ALCOVE_XS[1] + ALCOVE_W / 2, ALCOVE_XS[2] - ALCOVE_W / 2],
            [ALCOVE_XS[2] + ALCOVE_W / 2, ARENA_W]
        ];
        for (const [x1, x2] of topSegs) {
            ctx.fillStyle = '#303746';
            ctx.fillRect(x1, TRACK_TOP - ALCOVE_D, x2 - x1, ALCOVE_D);
            ctx.fillRect(x1, TRACK_BOTTOM, x2 - x1, ALCOVE_D);
        }

        // Left & Right concrete tunnel portals
        ctx.fillStyle = '#272c38';
        ctx.fillRect(0, TRACK_TOP, WALL_LEFT, TRACK_BOTTOM - TRACK_TOP);
        ctx.fillRect(WALL_RIGHT, TRACK_TOP, ARENA_W - WALL_RIGHT, TRACK_BOTTOM - TRACK_TOP);
        ctx.strokeRect(0, TRACK_TOP, WALL_LEFT, TRACK_BOTTOM - TRACK_TOP);
        ctx.strokeRect(WALL_RIGHT, TRACK_TOP, ARENA_W - WALL_RIGHT, TRACK_BOTTOM - TRACK_TOP);

        // Crisp ink outlines along top/bottom wall ledges
        for (const [x1, x2] of topSegs) {
            ctx.strokeRect(x1, TRACK_TOP - ALCOVE_D, x2 - x1, ALCOVE_D);
            ctx.strokeRect(x1, TRACK_BOTTOM, x2 - x1, ALCOVE_D);
        }

        // Concrete wall tile lines for subway look
        ctx.strokeStyle = 'rgba(17, 20, 27, 0.35)';
        ctx.lineWidth = 2;
        for (let wx = 64; wx < ARENA_W; wx += 64) {
            ctx.beginPath();
            ctx.moveTo(wx, 0);
            ctx.lineTo(wx, TRACK_TOP - ALCOVE_D);
            ctx.moveTo(wx, TRACK_BOTTOM + ALCOVE_D);
            ctx.lineTo(wx, ARENA_H);
            ctx.stroke();
        }

        // Draw each alcove frame, rolling iron shutter, and signal lamp
        for (const a of this.alcoves) {
            // Alcove back/side crisp border
            ctx.strokeStyle = '#11141b';
            ctx.lineWidth = 3;
            ctx.strokeRect(a.x, a.y, a.w, a.h);

            // Rolling iron shutter (closes across the mouth when shutter < 1)
            const closedFrac = 1 - a.shutter;
            if (closedFrac > 0.02) {
                const shutterH = Math.max(8, a.h * closedFrac);
                const sy = a.side === 'top' ? a.y : a.y + a.h - shutterH;

                ctx.fillStyle = '#475569';
                ctx.fillRect(a.x + 2, sy, a.w - 4, shutterH);

                // Horizontal metallic shutter slats
                ctx.strokeStyle = '#11141b';
                ctx.lineWidth = 2;
                for (let ly = sy + 10; ly < sy + shutterH - 4; ly += 12) {
                    ctx.beginPath();
                    ctx.moveTo(a.x + 2, ly);
                    ctx.lineTo(a.x + a.w - 2, ly);
                    ctx.stroke();
                }

                // Heavy bottom/top lock bar
                ctx.fillStyle = '#1e222b';
                const barY = a.side === 'top' ? sy + shutterH - 8 : sy;
                ctx.fillRect(a.x + 2, barY, a.w - 4, 8);
                ctx.strokeRect(a.x + 2, sy, a.w - 4, shutterH);
            }

            // Signal lamp housing above top alcoves / below bottom alcoves
            const lampX = a.cx;
            const lampY = a.side === 'top' ? a.y - 34 : a.y + a.h + 34;

            // Housing box
            ctx.fillStyle = '#1e222b';
            ctx.strokeStyle = '#11141b';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.roundRect(lampX - 30, lampY - 16, 60, 32, 8);
            ctx.fill();
            ctx.stroke();

            // Lamp color
            let lampCol = '#475569';
            if (this.signalPhase === 'train') {
                lampCol = a.state === 'open' ? '#22c55e' : '#ef4444';
            } else if (a.state === 'open') {
                lampCol = '#22c55e';
            } else if (a.state === 'fake') {
                const flash = a.fakeWarning && Math.floor(this.blinkTimer * 12) % 2 === 0;
                lampCol = flash ? '#ef4444' : '#f59e0b';
            } else if (a.state === 'fake_closed') {
                lampCol = '#ef4444';
            }

            ctx.fillStyle = lampCol;
            ctx.beginPath();
            ctx.arc(lampX, lampY, 10, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            // Alcove number label
            ctx.fillStyle = '#9aa4b8';
            ctx.font = '700 12px Arial, Helvetica, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            const numY = a.side === 'top' ? a.y - 62 : a.y + a.h + 62;
            ctx.fillText(`BAY 0${a.id + 1}`, lampX, numY);
        }

        // Tunnel-wide signal beacons on left & right walls
        this._drawWallSignalBeacons(ctx);
        ctx.restore();
    }

    _drawWallSignalBeacons(ctx) {
        let beaconColor = '#475569';
        if (this.signalPhase === 'scramble') {
            beaconColor = Math.floor(this.blinkTimer * 7) % 2 === 0 ? '#f59e0b' : '#78350f';
        } else if (this.signalPhase === 'train') {
            beaconColor = Math.floor(this.blinkTimer * 14) % 2 === 0 ? '#ef4444' : '#7f1d1d';
        }

        const spots = [
            [18, TRACK_TOP + 40],
            [18, TRACK_BOTTOM - 40],
            [ARENA_W - 18, TRACK_TOP + 40],
            [ARENA_W - 18, TRACK_BOTTOM - 40]
        ];
        for (const [bx, by] of spots) {
            ctx.fillStyle = '#11141b';
            ctx.beginPath();
            ctx.arc(bx, by, 11, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = beaconColor;
            ctx.beginPath();
            ctx.arc(bx, by, 7.5, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    _drawHazardEdge(ctx, x, y, w, h) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, y, w, h);
        ctx.clip();
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = '#1e222b';
        for (let sx = x - h; sx < x + w + h; sx += 28) {
            ctx.beginPath();
            ctx.moveTo(sx, y + h);
            ctx.lineTo(sx + 12, y + h);
            ctx.lineTo(sx + 20, y);
            ctx.lineTo(sx + 8, y);
            ctx.closePath();
            ctx.fill();
        }
        ctx.restore();
        ctx.strokeStyle = '#11141b';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, w, h);
    }

    drawTrain(ctx) {
        if (!this.trainActive) return;

        const minX = Math.min(this.trainFrontX, this.trainTailX);
        const trainH = TRAIN_BOTTOM - TRAIN_TOP;
        const numCars = 4;
        const gap = 14;
        const carLen = (TRAIN_LENGTH - gap * (numCars - 1)) / numCars;

        ctx.save();

        // Headlight cone ahead of train nose (flat translucent wedge, no neon glow)
        const noseX = this.trainFrontX;
        ctx.fillStyle = 'rgba(254, 240, 138, 0.35)';
        ctx.beginPath();
        ctx.moveTo(noseX, TRAIN_TOP + 42);
        ctx.lineTo(noseX + this.trainDir * 240, TRAIN_TOP - 10);
        ctx.lineTo(noseX + this.trainDir * 240, TRAIN_BOTTOM + 10);
        ctx.lineTo(noseX, TRAIN_BOTTOM - 42);
        ctx.closePath();
        ctx.fill();

        // Draw linked metro cars
        for (let i = 0; i < numCars; i++) {
            const cx = minX + i * (carLen + gap);
            const isFrontCar = (this.trainDir === 1 && i === numCars - 1) || (this.trainDir === -1 && i === 0);

            // Hard drop shadow on tracks
            ctx.fillStyle = 'rgba(17, 20, 27, 0.35)';
            ctx.fillRect(cx + 8, TRAIN_TOP + 10, carLen, trainH);

            // Coupler between cars
            if (i < numCars - 1) {
                ctx.fillStyle = '#1e222b';
                ctx.strokeStyle = '#11141b';
                ctx.lineWidth = 3;
                ctx.fillRect(cx + carLen - 2, TRACK_CENTER_Y - 46, gap + 4, 92);
                ctx.strokeRect(cx + carLen - 2, TRACK_CENTER_Y - 46, gap + 4, 92);
            }

            // Main car roof & body (silver-cream + bold red/amber express stripes)
            ctx.fillStyle = '#e2e8f0';
            ctx.strokeStyle = '#11141b';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.roundRect(cx, TRAIN_TOP, carLen, trainH, isFrontCar ? 26 : 10);
            ctx.fill();
            ctx.stroke();

            // Side express racing stripes (top & bottom edges)
            ctx.fillStyle = '#ef4444';
            ctx.fillRect(cx + 12, TRAIN_TOP + 14, carLen - 24, 24);
            ctx.fillRect(cx + 12, TRAIN_BOTTOM - 38, carLen - 24, 24);
            ctx.strokeStyle = '#11141b';
            ctx.lineWidth = 2.5;
            ctx.strokeRect(cx + 12, TRAIN_TOP + 14, carLen - 24, 24);
            ctx.strokeRect(cx + 12, TRAIN_BOTTOM - 38, carLen - 24, 24);

            // Center roof spine & AC units
            ctx.fillStyle = '#cbd5e1';
            ctx.fillRect(cx + 28, TRAIN_TOP + 62, carLen - 56, trainH - 124);
            ctx.strokeRect(cx + 28, TRAIN_TOP + 62, carLen - 56, trainH - 124);

            // Roof HVAC vents
            for (const vx of [cx + 85, cx + carLen - 165]) {
                ctx.fillStyle = '#64748b';
                ctx.fillRect(vx, TRACK_CENTER_Y - 48, 80, 96);
                ctx.strokeRect(vx, TRACK_CENTER_Y - 48, 80, 96);
                ctx.fillStyle = '#334155';
                ctx.fillRect(vx + 10, TRACK_CENTER_Y - 34, 60, 14);
                ctx.fillRect(vx + 10, TRACK_CENTER_Y - 7, 60, 14);
                ctx.fillRect(vx + 10, TRACK_CENTER_Y + 20, 60, 14);
            }

            // Front cab windshield & headlights
            if (isFrontCar) {
                const cabX = this.trainDir === 1 ? cx + carLen - 58 : cx + 14;
                ctx.fillStyle = '#1e293b';
                ctx.strokeStyle = '#11141b';
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.roundRect(cabX, TRAIN_TOP + 54, 44, trainH - 108, 10);
                ctx.fill();
                ctx.stroke();

                // Headlight lamps
                const hlX = this.trainDir === 1 ? cx + carLen - 12 : cx + 12;
                ctx.fillStyle = '#fef08a';
                for (const hly of [TRAIN_TOP + 76, TRAIN_BOTTOM - 76]) {
                    ctx.beginPath();
                    ctx.arc(hlX, hly, 11, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.stroke();
                }
            }
        }

        ctx.restore();
    }
}
