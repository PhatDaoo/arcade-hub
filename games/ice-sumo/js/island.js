// Ice Sumo — Concentric Hexagonal Ice Island (Cracks & Shrinks Every 7s with 1.5s Warning)

const SQRT3 = Math.sqrt(3);

export class HexIsland {
    constructor(centerX = 640, centerY = 360, hexRadius = 41, maxRing = 4) {
        this.cx = centerX;
        this.cy = centerY;
        this.hexRadius = hexRadius;
        this.maxRing = maxRing;

        this.shrinkInterval = 7.0;  // Seconds between ring warnings
        this.warningDuration = 1.5; // Seconds of shake + red cracks before sinking

        this.tiles = [];
        this.currentOuterRing = maxRing;
        this.phase = 'stable'; // 'stable' | 'warning' | 'core'
        this.timer = this.shrinkInterval;
        this.waterTime = 0;

        this.reset();
    }

    reset() {
        this.tiles = [];
        this.currentOuterRing = this.maxRing;
        this.phase = 'stable';
        this.timer = this.shrinkInterval;

        // Axial coordinates (q, r) for pointy-top hexagons
        for (let q = -this.maxRing; q <= this.maxRing; q++) {
            const r1 = Math.max(-this.maxRing, -q - this.maxRing);
            const r2 = Math.min(this.maxRing, -q + this.maxRing);
            for (let r = r1; r <= r2; r++) {
                const s = -q - r;
                const ring = Math.max(Math.abs(q), Math.abs(r), Math.abs(s));
                const x = this.cx + this.hexRadius * SQRT3 * (q + r / 2);
                const y = this.cy + this.hexRadius * 1.5 * r;
                // Deterministic pseudo-random crack seed per tile
                const seed = Math.abs((q * 73856093) ^ (r * 19349663)) % 1000;
                this.tiles.push({
                    q, r, ring,
                    x, y,
                    state: 'intact', // 'intact' | 'warning' | 'sinking' | 'sunk'
                    sinkProgress: 0,
                    seed,
                    shade: (Math.abs(q + r * 2) % 2 === 0) ? '#f2efe6' : '#e8f1f5'
                });
            }
        }
    }

    update(dt, callbacks = {}) {
        this.waterTime += dt;

        // Animate sinking tiles
        for (const tile of this.tiles) {
            if (tile.state === 'sinking') {
                tile.sinkProgress += dt * 2.4;
                if (tile.sinkProgress >= 1) {
                    tile.sinkProgress = 1;
                    tile.state = 'sunk';
                }
            }
        }

        if (this.phase === 'core') return;

        this.timer -= dt;
        if (this.phase === 'stable' && this.timer <= 0) {
            // Begin 1.5s warning on outermost ring
            this.phase = 'warning';
            this.timer = this.warningDuration;
            for (const tile of this.tiles) {
                if (tile.ring === this.currentOuterRing && tile.state === 'intact') {
                    tile.state = 'warning';
                }
            }
            if (callbacks.onRingWarning) callbacks.onRingWarning(this.currentOuterRing);
        } else if (this.phase === 'warning' && this.timer <= 0) {
            // Shatter and sink the warning ring
            const brokenTiles = [];
            for (const tile of this.tiles) {
                if (tile.ring === this.currentOuterRing && tile.state === 'warning') {
                    tile.state = 'sinking';
                    tile.sinkProgress = 0;
                    brokenTiles.push(tile);
                }
            }
            if (callbacks.onRingSunk) callbacks.onRingSunk(this.currentOuterRing, brokenTiles);

            this.currentOuterRing -= 1;
            if (this.currentOuterRing <= 0) {
                // Keep ring 0 (center core) as the final tiny island!
                this.phase = 'core';
                this.timer = 0;
            } else {
                this.phase = 'stable';
                this.timer = this.shrinkInterval;
            }
        }
    }

    isPointInHex(px, py, hx, hy, radius) {
        const dx = Math.abs(px - hx);
        const dy = Math.abs(py - hy);
        const halfW = (SQRT3 / 2) * radius;
        if (dx > halfW || dy > radius) return false;
        return (halfW * radius - halfW * dy - (radius / 2) * dx) >= 0;
    }

    // Returns true if (x, y) is supported by any intact or warning hex tile
    isPointOnIce(x, y) {
        // Small grace margin (+2px) so tile seams never falsely drop a player
        const testR = this.hexRadius + 2;
        for (const tile of this.tiles) {
            if (tile.state === 'intact' || tile.state === 'warning') {
                if (this.isPointInHex(x, y, tile.x, tile.y, testR)) {
                    return true;
                }
            }
        }
        return false;
    }

    getTileAt(x, y) {
        const testR = this.hexRadius + 1;
        for (const tile of this.tiles) {
            if (tile.state === 'intact' || tile.state === 'warning') {
                if (this.isPointInHex(x, y, tile.x, tile.y, testR)) {
                    return tile;
                }
            }
        }
        return null;
    }

    // Approximate safe inner radius (excluding warning tiles)
    getSafeRadius() {
        const safeRing = this.phase === 'warning'
            ? Math.max(0, this.currentOuterRing - 1)
            : this.currentOuterRing;
        return Math.max(this.hexRadius * 0.85, (safeRing + 0.55) * this.hexRadius * SQRT3 * 0.92);
    }

    getRandomIntactPoint(preferInner = true) {
        const candidates = this.tiles.filter((t) => {
            if (t.state !== 'intact') return false;
            if (preferInner && this.currentOuterRing >= 2 && t.ring >= this.currentOuterRing) {
                return false;
            }
            return true;
        });
        const list = candidates.length > 0
            ? candidates
            : this.tiles.filter((t) => t.state === 'intact');
        if (list.length === 0) return { x: this.cx, y: this.cy };
        const chosen = list[Math.floor(Math.random() * list.length)];
        return {
            x: chosen.x + (Math.random() - 0.5) * 14,
            y: chosen.y + (Math.random() - 0.5) * 14
        };
    }

    getSpawnPoints(count) {
        const points = [];
        const spawnRingRadius = Math.min(2.35, this.maxRing - 1.2) * this.hexRadius * SQRT3 * 0.9;
        for (let i = 0; i < count; i++) {
            const angle = (Math.PI * 2 * i) / count - Math.PI / 2;
            points.push({
                x: this.cx + Math.cos(angle) * spawnRingRadius,
                y: this.cy + Math.sin(angle) * spawnRingRadius,
                angle: angle + Math.PI // Face inward toward center
            });
        }
        return points;
    }

    traceHexPath(ctx, cx, cy, r) {
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
            const ang = (Math.PI / 180) * (60 * i - 30);
            const vx = cx + r * Math.cos(ang);
            const vy = cy + r * Math.sin(ang);
            if (i === 0) ctx.moveTo(vx, vy);
            else ctx.lineTo(vx, vy);
        }
        ctx.closePath();
    }

    drawWater(ctx, width, height) {
        // Deep calm matte water (#1e3a5f)
        ctx.fillStyle = '#1e3a5f';
        ctx.fillRect(0, 0, width, height);

        // Subtle geometric water bands / tabletop ripples (zero neon glow)
        ctx.save();
        ctx.strokeStyle = 'rgba(232, 241, 245, 0.08)';
        ctx.lineWidth = 2;
        const maxWaveR = 520;
        for (let i = 0; i < 5; i++) {
            const phase = ((this.waterTime * 28 + i * (maxWaveR / 5)) % maxWaveR);
            const r = 130 + phase;
            const alpha = Math.max(0, 1 - phase / maxWaveR) * 0.12;
            ctx.strokeStyle = `rgba(186, 230, 253, ${alpha.toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(this.cx, this.cy, r, 0, Math.PI * 2);
            ctx.stroke();
        }

        // Subtle wave dashes across water corners
        ctx.strokeStyle = 'rgba(147, 197, 253, 0.12)';
        ctx.lineWidth = 2.2;
        ctx.lineCap = 'round';
        for (let row = 0; row < 9; row++) {
            const y = 44 + row * 78;
            const shift = Math.sin(this.waterTime * 1.1 + row) * 14;
            for (let col = 0; col < 10; col++) {
                const x = 52 + col * 134 + (row % 2) * 60 + shift;
                ctx.beginPath();
                ctx.moveTo(x - 12, y);
                ctx.quadraticCurveTo(x, y - 4, x + 12, y);
                ctx.stroke();
            }
        }
        ctx.restore();
    }

    drawTileCracks(ctx, cx, cy, r, seed, isWarning) {
        ctx.save();
        ctx.strokeStyle = isWarning ? '#ef4444' : '#11141b';
        ctx.lineWidth = isWarning ? 2.4 : 1.5;
        ctx.globalAlpha = isWarning ? 0.92 : 0.22;
        ctx.lineCap = 'round';

        const baseAngle = ((seed % 360) * Math.PI) / 180;
        const branches = isWarning ? 3 : 1;
        for (let b = 0; b < branches; b++) {
            const a = baseAngle + b * 2.09;
            const x1 = cx + Math.cos(a) * r * 0.12;
            const y1 = cy + Math.sin(a) * r * 0.12;
            const x2 = cx + Math.cos(a + 0.25) * r * 0.52;
            const y2 = cy + Math.sin(a + 0.25) * r * 0.52;
            const x3 = cx + Math.cos(a - 0.1) * r * 0.86;
            const y3 = cy + Math.sin(a - 0.1) * r * 0.86;
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.lineTo(x3, y3);
            ctx.stroke();
        }
        ctx.restore();
    }

    draw(ctx, width, height) {
        this.drawWater(ctx, width, height);

        // Sort tiles top-to-bottom so 3D ice cliff underside overlaps cleanly
        const visible = this.tiles.filter((t) => t.state !== 'sunk');
        visible.sort((a, b) => a.y - b.y);

        // Pass 1: Dark water shadow & 3D ice cliff underside
        for (const tile of visible) {
            const scale = tile.state === 'sinking' ? Math.max(0.05, 1 - tile.sinkProgress) : 1;
            const shakeX = tile.state === 'warning' ? Math.sin(this.waterTime * 48 + tile.seed) * 2.6 : 0;
            const shakeY = tile.state === 'warning' ? Math.cos(this.waterTime * 42 + tile.seed) * 2.2 : 0;
            const sinkY = tile.state === 'sinking' ? tile.sinkProgress * 18 : 0;
            const tx = tile.x + shakeX;
            const ty = tile.y + shakeY + sinkY;
            const r = this.hexRadius * scale;

            ctx.save();
            if (tile.state === 'sinking') {
                ctx.globalAlpha = Math.max(0, 1 - tile.sinkProgress);
            }

            // Soft drop shadow in water
            this.traceHexPath(ctx, tx, ty + 14 * scale, r + 1.5);
            ctx.fillStyle = 'rgba(11, 22, 38, 0.52)';
            ctx.fill();

            // Thick 3D ice cliff rim
            this.traceHexPath(ctx, tx, ty + 8 * scale, r);
            ctx.fillStyle = tile.state === 'warning' ? '#b91c1c' : '#8fb3c9';
            ctx.fill();
            ctx.strokeStyle = '#11141b';
            ctx.lineWidth = 2.8;
            ctx.stroke();
            ctx.restore();
        }

        // Pass 2: Top matte ice hex faces & crisp ink borders
        for (const tile of visible) {
            const scale = tile.state === 'sinking' ? Math.max(0.05, 1 - tile.sinkProgress) : 1;
            const shakeX = tile.state === 'warning' ? Math.sin(this.waterTime * 48 + tile.seed) * 2.6 : 0;
            const shakeY = tile.state === 'warning' ? Math.cos(this.waterTime * 42 + tile.seed) * 2.2 : 0;
            const sinkY = tile.state === 'sinking' ? tile.sinkProgress * 18 : 0;
            const tx = tile.x + shakeX;
            const ty = tile.y + shakeY + sinkY;
            const r = this.hexRadius * scale;

            ctx.save();
            if (tile.state === 'sinking') {
                ctx.globalAlpha = Math.max(0, 1 - tile.sinkProgress);
            }

            this.traceHexPath(ctx, tx, ty, r);
            if (tile.state === 'warning') {
                const pulse = Math.sin(this.waterTime * 18) > 0;
                ctx.fillStyle = pulse ? '#fee2e2' : '#fecaca';
            } else if (tile.ring === 0) {
                // Center core highlight
                ctx.fillStyle = '#fef3c7';
            } else {
                ctx.fillStyle = tile.shade;
            }
            ctx.fill();

            // Inner bevel highlight
            this.traceHexPath(ctx, tx, ty - 1, r * 0.86);
            ctx.strokeStyle = tile.state === 'warning' ? 'rgba(239, 68, 68, 0.35)' : 'rgba(255, 255, 255, 0.65)';
            ctx.lineWidth = 1.5;
            ctx.stroke();

            // Crisp ink outline
            this.traceHexPath(ctx, tx, ty, r);
            ctx.strokeStyle = tile.state === 'warning' ? '#991b1b' : '#11141b';
            ctx.lineWidth = tile.ring === this.currentOuterRing ? 3.2 : 2.2;
            ctx.stroke();

            // Ink cracks (subtle on intact outer tiles, bright red on warning tiles)
            if (tile.state === 'warning') {
                this.drawTileCracks(ctx, tx, ty, r, tile.seed, true);
            } else if (tile.seed % 3 === 0 || tile.ring === this.currentOuterRing) {
                this.drawTileCracks(ctx, tx, ty, r, tile.seed, false);
            }

            ctx.restore();
        }

        // Center Sumo Dohyo ring emblem on ring 0
        ctx.save();
        ctx.strokeStyle = 'rgba(17, 20, 27, 0.25)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(this.cx, this.cy, this.hexRadius * 0.56, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
    }
}
