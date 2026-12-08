// Turbo Monopoly — HTML5 Canvas 2D Board, Pawns, Houses, Dice, Blind Auction & Money FX Renderer
// Tabletop Arcade Party Theme: Matte surface #f2efe6, crisp ink outlines #11141b, Arial font, zero neon glow.

import { BOARD_TILES, BOARD_SIZE, getGroupColor, getTileById } from './board-data.js';
import { STATES } from './state-machine.js';
import { t } from './i18n.js';

const INK = '#11141b';
const BOARD_BG = '#f2efe6';
const TILE_BG = '#faf8f2';
const CORNER_BG = '#e8e2d0';
const FONT = 'Arial, Helvetica, sans-serif';

export class BoardRenderer {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.size = 760;
        this.cellSize = 95;
        this.moneyFx = [];
        this.time = 0;
    }

    resize(containerWidth, containerHeight) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const side = Math.max(460, Math.floor(Math.min(containerWidth, containerHeight) - 8));
        this.size = side;
        this.cellSize = side / 8;
        this.canvas.style.width = `${side}px`;
        this.canvas.style.height = `${side}px`;
        this.canvas.width = Math.floor(side * dpr);
        this.canvas.height = Math.floor(side * dpr);
        this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    spawnMoneyFx({ fromTile = 0, text = '', color = '#22c55e' }) {
        const pos = this.getTileCenter(fromTile);
        this.moneyFx.push({
            x: pos.x,
            y: pos.y,
            vy: -42,
            text,
            color,
            life: 1.7,
            maxLife: 1.7
        });
    }

    getTileRect(tileId) {
        const tile = getTileById(tileId);
        const cs = this.cellSize;
        return {
            x: tile.gridCol * cs,
            y: tile.gridRow * cs,
            w: cs,
            h: cs
        };
    }

    getTileCenter(tileId) {
        const r = this.getTileRect(tileId);
        return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
    }

    getInterpolatedPos(visualPos) {
        const idx0 = Math.floor(visualPos) % BOARD_SIZE;
        const idx1 = (idx0 + 1) % BOARD_SIZE;
        const frac = visualPos - Math.floor(visualPos);
        const c0 = this.getTileCenter(idx0);
        const c1 = this.getTileCenter(idx1);
        return {
            x: c0.x + (c1.x - c0.x) * frac,
            y: c0.y + (c1.y - c0.y) * frac
        };
    }

    render(engine, dt) {
        this.time += dt;
        const ctx = this.ctx;
        const s = this.size;
        const cs = this.cellSize;

        // 1. Base matte tabletop surface
        ctx.fillStyle = BOARD_BG;
        ctx.fillRect(0, 0, s, s);

        // Subtle tactile paper dot pattern in center
        ctx.fillStyle = 'rgba(17, 20, 27, 0.04)';
        for (let gx = cs + 18; gx < s - cs; gx += 26) {
            for (let gy = cs + 18; gy < s - cs; gy += 26) {
                ctx.beginPath();
                ctx.arc(gx, gy, 1.3, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        // 2. Draw all 28 perimeter tiles
        for (const tile of BOARD_TILES) {
            this.drawTile(ctx, tile, engine);
        }

        // Inner crisp ink frame
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        ctx.strokeRect(cs, cs, cs * 6, cs * 6);

        // 3. Center Stage (6x6 interior)
        this.drawCenterStage(ctx, engine);

        // 4. Player Pawns
        this.drawPawns(ctx, engine);

        // 5. Floating Money Particles
        this.updateAndDrawMoneyFx(ctx, dt);
    }

    drawTile(ctx, tile, engine) {
        const r = this.getTileRect(tile.id);
        const st = engine.tileStates[tile.id];
        const isHighlighted = engine.activeTile && engine.activeTile.id === tile.id;

        ctx.fillStyle = tile.side === 'corner' ? CORNER_BG : TILE_BG;
        ctx.fillRect(r.x, r.y, r.w, r.h);

        if (isHighlighted) {
            ctx.fillStyle = 'rgba(245, 158, 11, 0.22)';
            ctx.fillRect(r.x, r.y, r.w, r.h);
        }

        if (tile.type === 'property') {
            const bandH = Math.max(14, r.h * 0.23);
            ctx.fillStyle = getGroupColor(tile.group);
            ctx.fillRect(r.x + 1, r.y + 1, r.w - 2, bandH);
            ctx.strokeStyle = INK;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(r.x, r.y + bandH);
            ctx.lineTo(r.x + r.w, r.y + bandH);
            ctx.stroke();

            if (st && st.houses > 0) {
                this.drawHouses(ctx, r.x, r.y + 1, r.w, bandH, st.houses);
            }

            if (st && st.owner) {
                const owner = engine.playersBySlot[st.owner];
                if (owner) {
                    const ribH = Math.max(9, r.h * 0.13);
                    ctx.fillStyle = owner.color;
                    ctx.fillRect(r.x + 2, r.y + r.h - ribH - 2, r.w - 4, ribH);
                    ctx.strokeStyle = INK;
                    ctx.lineWidth = 1.2;
                    ctx.strokeRect(r.x + 2, r.y + r.h - ribH - 2, r.w - 4, ribH);
                    ctx.fillStyle = '#ffffff';
                    ctx.font = `bold ${Math.max(8, Math.floor(r.w * 0.105))}px ${FONT}`;
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillText(`P${owner.slot}`, r.x + r.w / 2, r.y + r.h - ribH / 2 - 1.5);
                }
            }

            ctx.fillStyle = INK;
            ctx.font = `bold ${Math.max(9, Math.floor(r.w * 0.125))}px ${FONT}`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            this.drawFittedText(ctx, tile.shortName, r.x + r.w / 2, r.y + bandH + (r.h - bandH) * 0.32, r.w - 10);

            ctx.fillStyle = '#475569';
            ctx.font = `bold ${Math.max(9, Math.floor(r.w * 0.12))}px ${FONT}`;
            ctx.fillText(`$${tile.price}`, r.x + r.w / 2, r.y + bandH + (r.h - bandH) * 0.62);

            if (st && st.mortgaged) {
                ctx.fillStyle = 'rgba(17, 20, 27, 0.25)';
                ctx.fillRect(r.x + 2, r.y + bandH, r.w - 4, r.h - bandH - 2);
                ctx.fillStyle = '#ef4444';
                ctx.font = `bold ${Math.max(8, Math.floor(r.w * 0.105))}px ${FONT}`;
                this.drawFittedText(ctx, t('tileMortgaged'), r.x + r.w / 2, r.y + r.h * 0.62, r.w - 10);
            }

            if (st && st.frozenRounds > 0) {
                ctx.fillStyle = 'rgba(14, 165, 233, 0.28)';
                ctx.fillRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4);
                ctx.strokeStyle = '#0284c7';
                ctx.lineWidth = 2.5;
                ctx.strokeRect(r.x + 3, r.y + 3, r.w - 6, r.h - 6);
                ctx.fillStyle = '#0369a1';
                ctx.font = `bold ${Math.max(8, Math.floor(r.w * 0.105))}px ${FONT}`;
                this.drawFittedText(ctx, t('tileFrozen', st.frozenRounds), r.x + r.w / 2, r.y + r.h * 0.78, r.w - 10);
            }
        } else {
            this.drawSpecialTileIcon(ctx, tile, r, engine);
        }

        ctx.strokeStyle = isHighlighted ? '#f59e0b' : INK;
        ctx.lineWidth = isHighlighted ? 3 : 1.8;
        ctx.strokeRect(r.x, r.y, r.w, r.h);
    }

    drawHouses(ctx, x, y, w, h, count) {
        if (count >= 5) {
            const hw = Math.min(20, w * 0.28);
            const hh = h - 4;
            const hx = x + (w - hw) / 2;
            const hy = y + 2;
            ctx.fillStyle = '#ef4444';
            ctx.strokeStyle = INK;
            ctx.lineWidth = 1.5;
            ctx.fillRect(hx, hy, hw, hh);
            ctx.strokeRect(hx, hy, hw, hh);
            ctx.fillStyle = '#fef08a';
            ctx.font = `bold ${Math.max(8, Math.floor(hh * 0.72))}px ${FONT}`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('H', hx + hw / 2, hy + hh / 2 + 0.5);
            return;
        }
        const size = Math.min(11, h - 4, (w - 14) / 4);
        const gap = 3;
        const totalW = count * size + (count - 1) * gap;
        const startX = x + (w - totalW) / 2;
        const cy = y + (h - size) / 2;
        for (let i = 0; i < count; i++) {
            const hx = startX + i * (size + gap);
            ctx.fillStyle = '#22c55e';
            ctx.strokeStyle = INK;
            ctx.lineWidth = 1.3;
            ctx.beginPath();
            ctx.moveTo(hx + size / 2, cy - 1);
            ctx.lineTo(hx + size, cy + size * 0.42);
            ctx.lineTo(hx + size, cy + size);
            ctx.lineTo(hx, cy + size);
            ctx.lineTo(hx, cy + size * 0.42);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
        }
    }

    getLocalizedSpecialTile(tile, engine) {
        switch (tile.type) {
            case 'go': return { label: t('tileGo'), sub: '+$200' };
            case 'jail': return { label: t('tileJail'), sub: t('tileJailSub') };
            case 'free_parking': return { label: t('tileFreeParking'), sub: `$${engine.freeParkingPool}` };
            case 'go_to_jail': return { label: t('tileGoToJail'), sub: t('tileGoToJailSub') };
            case 'chance': return { label: t('tileChance'), sub: t('tileDrawSub') };
            case 'chest': return { label: t('tileChest'), sub: t('tileDrawSub') };
            case 'tax': return { label: tile.id === 25 ? t('tileTaxLux') : t('tileTaxIncome'), sub: `-$${tile.amount}` };
            default: return { label: tile.shortName, sub: tile.sub || '' };
        }
    }

    drawSpecialTileIcon(ctx, tile, r, engine) {
        const cx = r.x + r.w / 2;
        const cy = r.y + r.h * 0.42;
        const rad = Math.min(r.w, r.h) * 0.2;

        ctx.save();
        if (tile.type === 'go') {
            ctx.fillStyle = '#22c55e';
            ctx.strokeStyle = INK;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(cx, cy, rad, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.moveTo(cx + rad * 0.45, cy);
            ctx.lineTo(cx - rad * 0.25, cy - rad * 0.45);
            ctx.lineTo(cx - rad * 0.25, cy + rad * 0.45);
            ctx.closePath();
            ctx.fill();
        } else if (tile.type === 'jail') {
            const bw = rad * 1.7;
            ctx.fillStyle = '#cbd5e1';
            ctx.strokeStyle = INK;
            ctx.lineWidth = 2;
            ctx.fillRect(cx - bw / 2, cy - bw / 2, bw, bw);
            ctx.strokeRect(cx - bw / 2, cy - bw / 2, bw, bw);
            for (let i = 1; i <= 3; i++) {
                const bx = cx - bw / 2 + (bw / 4) * i;
                ctx.beginPath();
                ctx.moveTo(bx, cy - bw / 2);
                ctx.lineTo(bx, cy + bw / 2);
                ctx.stroke();
            }
        } else if (tile.type === 'free_parking') {
            ctx.fillStyle = '#f59e0b';
            ctx.strokeStyle = INK;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(cx, cy, rad, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = INK;
            ctx.font = `bold ${Math.floor(rad * 1.1)}px ${FONT}`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('$', cx, cy + 1);
        } else if (tile.type === 'go_to_jail') {
            ctx.fillStyle = '#ef4444';
            ctx.strokeStyle = INK;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(cx, cy, rad, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.moveTo(cx - rad * 0.4, cy - rad * 0.4);
            ctx.lineTo(cx + rad * 0.4, cy + rad * 0.4);
            ctx.moveTo(cx + rad * 0.4, cy - rad * 0.4);
            ctx.lineTo(cx - rad * 0.4, cy + rad * 0.4);
            ctx.stroke();
        } else if (tile.type === 'chance') {
            ctx.fillStyle = '#f59e0b';
            ctx.strokeStyle = INK;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(cx, cy - rad);
            ctx.lineTo(cx + rad, cy);
            ctx.lineTo(cx, cy + rad);
            ctx.lineTo(cx - rad, cy);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = INK;
            ctx.font = `bold ${Math.floor(rad * 1.15)}px ${FONT}`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('?', cx, cy + 1);
        } else if (tile.type === 'chest') {
            const bw = rad * 1.7;
            const bh = rad * 1.3;
            ctx.fillStyle = '#0ea5e9';
            ctx.strokeStyle = INK;
            ctx.lineWidth = 2;
            ctx.fillRect(cx - bw / 2, cy - bh / 2, bw, bh);
            ctx.strokeRect(cx - bw / 2, cy - bh / 2, bw, bh);
            ctx.fillStyle = '#fde047';
            ctx.fillRect(cx - 4, cy - 3, 8, 6);
            ctx.strokeRect(cx - 4, cy - 3, 8, 6);
        } else if (tile.type === 'tax') {
            ctx.fillStyle = '#ef4444';
            ctx.strokeStyle = INK;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(cx - rad, cy - rad * 0.75, rad * 2, rad * 1.5, 5);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#ffffff';
            ctx.font = `bold ${Math.floor(rad * 0.85)}px ${FONT}`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('%', cx, cy + 1);
        }
        ctx.restore();

        const loc = this.getLocalizedSpecialTile(tile, engine);
        ctx.fillStyle = INK;
        ctx.font = `bold ${Math.max(8.5, Math.floor(r.w * 0.11))}px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        this.drawFittedText(ctx, loc.label, cx, r.y + r.h * 0.74, r.w - 10);

        ctx.fillStyle = tile.type === 'tax' ? '#dc2626' : tile.type === 'go' ? '#15803d' : '#475569';
        ctx.font = `bold ${Math.max(8, Math.floor(r.w * 0.105))}px ${FONT}`;
        this.drawFittedText(ctx, loc.sub, cx, r.y + r.h * 0.88, r.w - 10);
    }

    drawCenterStage(ctx, engine) {
        const cs = this.cellSize;
        const x = cs + 14;
        const y = cs + 14;
        const w = cs * 6 - 28;
        const h = cs * 6 - 28;
        const cx = x + w / 2;

        const cur = engine.getCurrentPlayer();
        if (cur) {
            const barH = 44;
            ctx.fillStyle = '#272c38';
            ctx.strokeStyle = INK;
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.roundRect(x, y, w, barH, 10);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = cur.color;
            ctx.beginPath();
            ctx.arc(x + 22, y + barH / 2, 10, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = '#f4f6fa';
            ctx.font = `bold 15px ${FONT}`;
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            this.drawFittedText(ctx, `${t('stageTurn')} ${cur.name}`, x + 40, y + barH / 2, w - 122);

            const sec = Math.ceil(engine.state === STATES.BLIND_AUCTION ? engine.auction.timer : engine.stateTimer);
            if (sec > 0 && engine.state !== STATES.MOVING && engine.state !== STATES.ROLLING) {
                ctx.fillStyle = sec <= 5 ? '#ef4444' : '#f59e0b';
                ctx.beginPath();
                ctx.roundRect(x + w - 72, y + 8, 62, 28, 7);
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = INK;
                ctx.font = `bold 14px ${FONT}`;
                ctx.textAlign = 'center';
                ctx.fillText(`${sec}s`, x + w - 41, y + 22);
            }
        }

        const bodyY = y + 54;
        const bodyH = h - 96;

        if (engine.state === STATES.BLIND_AUCTION && engine.auction.active) {
            this.drawAuctionStage(ctx, engine, x, bodyY, w, bodyH);
        } else if (engine.state === STATES.CARD_EFFECT && engine.activeCard) {
            this.drawCardStage(ctx, engine.activeCard, x, bodyY, w, bodyH);
        } else if (engine.state === STATES.BUY_DECISION && engine.activeTile) {
            this.drawPropertyOfferStage(ctx, engine.activeTile, cur, x, bodyY, w, bodyH);
        } else if (engine.state === STATES.PAY_RENT && engine.pendingRent) {
            this.drawRentPromptStage(ctx, engine, x, bodyY, w, bodyH);
        } else {
            this.drawDefaultDiceStage(ctx, engine, x, bodyY, w, bodyH);
        }

        // Bottom Free Parking Pool & Banner strip
        const footY = y + h - 34;
        ctx.fillStyle = '#e8e2d0';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(x, footY, w, 34, 8);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = INK;
        ctx.font = `bold 12px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const footerMsg = engine.bannerTimer > 0 && engine.bannerMessage
            ? engine.bannerMessage
            : t('stageFooter', engine.freeParkingPool, engine.round, engine.maxRounds);
        this.drawFittedText(ctx, footerMsg, cx, footY + 17, w - 20);
    }

    drawDefaultDiceStage(ctx, engine, x, y, w, h) {
        const cx = x + w / 2;
        const cy = y + h / 2;

        ctx.fillStyle = 'rgba(17, 20, 27, 0.14)';
        ctx.font = `bold ${Math.floor(w * 0.08)}px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        this.drawFittedText(ctx, 'TURBO MONOPOLY', cx, y + 26, w - 20);

        const rolling = engine.state === STATES.ROLLING;
        const d1 = rolling ? 1 + Math.floor((this.time * 22) % 6) : engine.dice[0];
        const d2 = rolling ? 1 + Math.floor((this.time * 27 + 2) % 6) : engine.dice[1];
        const dieSize = Math.min(72, w * 0.19);
        const shakeX = rolling ? Math.sin(this.time * 55) * 6 : 0;
        const shakeY = rolling ? Math.cos(this.time * 48) * 5 : 0;

        this.drawDie(ctx, cx - dieSize - 12 + shakeX, cy - dieSize / 2 + shakeY, dieSize, d1);
        this.drawDie(ctx, cx + 12 - shakeX, cy - dieSize / 2 - shakeY, dieSize, d2);

        ctx.fillStyle = INK;
        ctx.font = `bold 14px ${FONT}`;
        ctx.textAlign = 'center';
        const statusText = rolling
            ? t('stageRolling')
            : engine.state === STATES.TURN_START
                ? t('stagePromptRoll')
                : engine.state === STATES.TURN_MANAGE
                    ? t('stagePromptManage')
                    : t('stageSum', engine.dice[0] + engine.dice[1], engine.dice[0] === engine.dice[1]);
        this.drawFittedText(ctx, statusText, cx, cy + dieSize / 2 + 28, w - 24);
    }

    drawDie(ctx, x, y, size, value) {
        ctx.save();
        ctx.fillStyle = '#cbd5e1';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(x, y + 5, size, size, 12);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.roundRect(x, y, size, size, 12);
        ctx.fill();
        ctx.stroke();

        const p = size * 0.24;
        const c = size * 0.5;
        const coords = {
            1: [[c, c]],
            2: [[p, p], [size - p, size - p]],
            3: [[p, p], [c, c], [size - p, size - p]],
            4: [[p, p], [size - p, p], [p, size - p], [size - p, size - p]],
            5: [[p, p], [size - p, p], [c, c], [p, size - p], [size - p, size - p]],
            6: [[p, p], [size - p, p], [p, c], [size - p, c], [p, size - p], [size - p, size - p]]
        };
        ctx.fillStyle = value === 1 || value === 4 ? '#ef4444' : INK;
        const r = size * 0.095;
        for (const [px, py] of coords[value] || coords[1]) {
            ctx.beginPath();
            ctx.arc(x + px, y + py, r, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }

    drawPropertyOfferStage(ctx, tile, player, x, y, w, h) {
        const cardW = Math.min(340, w - 16);
        const cardH = Math.min(230, h - 10);
        const cx = x + (w - cardW) / 2;
        const cy = y + (h - cardH) / 2;
        const innerMaxW = cardW - 28;

        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(cx, cy, cardW, cardH, 14);
        ctx.fill();
        ctx.stroke();

        // Color header
        ctx.fillStyle = getGroupColor(tile.group);
        ctx.beginPath();
        ctx.roundRect(cx + 2, cy + 2, cardW - 4, 46, [11, 11, 0, 0]);
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy + 48);
        ctx.lineTo(cx + cardW, cy + 48);
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = `bold 18px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        this.drawFittedText(ctx, tile.name.toUpperCase(), cx + cardW / 2, cy + 25, innerMaxW);

        ctx.fillStyle = INK;
        ctx.font = `bold 24px ${FONT}`;
        this.drawFittedText(ctx, t('stageBuyPrice', tile.price), cx + cardW / 2, cy + 82, innerMaxW);

        ctx.fillStyle = '#475569';
        ctx.font = `bold 12.5px ${FONT}`;
        this.drawFittedText(ctx, t('stageRentLine', tile.rent[0], tile.rent[1], tile.rent[5]), cx + cardW / 2, cy + 116, innerMaxW);
        this.drawFittedText(ctx, t('stageHouseCost', tile.houseCost), cx + cardW / 2, cy + 140, innerMaxW);

        ctx.fillStyle = '#b45309';
        ctx.font = `bold 12.5px ${FONT}`;
        this.drawWrappedText(ctx, t('stageBuyHint', player?.name || ''), cx + cardW / 2, cy + 176, innerMaxW, 17);
    }

    drawCardStage(ctx, card, x, y, w, h) {
        const cardW = Math.min(340, w - 16);
        const cardH = Math.min(205, h - 14);
        const cx = x + (w - cardW) / 2;
        const cy = y + (h - cardH) / 2;
        const innerMaxW = cardW - 28;
        const isChance = card.deck === 'CƠ HỘI';

        ctx.fillStyle = isChance ? '#fef3c7' : '#e0f2fe';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(cx, cy, cardW, cardH, 14);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = isChance ? '#f59e0b' : '#0ea5e9';
        ctx.beginPath();
        ctx.roundRect(cx + 2, cy + 2, cardW - 4, 40, [11, 11, 0, 0]);
        ctx.fill();

        ctx.fillStyle = INK;
        ctx.font = `bold 14px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        this.drawFittedText(ctx, t('stageCardTitle', card.deck), cx + cardW / 2, cy + 22, innerMaxW);

        ctx.font = `bold 18px ${FONT}`;
        this.drawFittedText(ctx, card.title, cx + cardW / 2, cy + 78, innerMaxW);

        ctx.fillStyle = '#334155';
        ctx.font = `bold 13px ${FONT}`;
        this.drawWrappedText(ctx, card.desc, cx + cardW / 2, cy + 118, innerMaxW, 19);
    }

    drawRentPromptStage(ctx, engine, x, y, w, h) {
        const pr = engine.pendingRent;
        const payer = engine.playersBySlot[pr.payerSlot];
        const owner = engine.playersBySlot[pr.ownerSlot];
        const cardW = Math.min(340, w - 16);
        const cardH = Math.min(195, h - 14);
        const cx = x + (w - cardW) / 2;
        const cy = y + (h - cardH) / 2;
        const innerMaxW = cardW - 28;

        ctx.fillStyle = '#fee2e2';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(cx, cy, cardW, cardH, 14);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#dc2626';
        ctx.font = `bold 15px ${FONT}`;
        ctx.textAlign = 'center';
        this.drawFittedText(ctx, t('stageRentTitle'), cx + cardW / 2, cy + 32, innerMaxW);

        ctx.fillStyle = INK;
        ctx.font = `bold 28px ${FONT}`;
        ctx.fillText(`$${pr.amount}`, cx + cardW / 2, cy + 74);

        ctx.font = `bold 13px ${FONT}`;
        this.drawFittedText(ctx, `${payer?.name} → ${owner?.name} (${pr.tile.name})`, cx + cardW / 2, cy + 112, innerMaxW);
        ctx.fillStyle = '#15803d';
        ctx.font = `bold 12px ${FONT}`;
        this.drawWrappedText(ctx, t('stageRentWait', Math.ceil(engine.stateTimer)), cx + cardW / 2, cy + 144, innerMaxW, 16);
    }

    drawAuctionStage(ctx, engine, x, y, w, h) {
        const snap = engine.auction.getPublicSnapshot();
        if (!snap) return;

        ctx.fillStyle = '#272c38';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(x + 4, y + 2, w - 8, h - 6, 14);
        ctx.fill();
        ctx.stroke();

        const cx = x + w / 2;
        ctx.fillStyle = '#f59e0b';
        ctx.font = `bold 14px ${FONT}`;
        ctx.textAlign = 'center';
        this.drawFittedText(
            ctx,
            snap.phase === 'bidding' ? t('stageAucBidding') : t('stageAucReveal'),
            cx,
            y + 24,
            w - 28
        );

        ctx.fillStyle = '#ffffff';
        ctx.font = `bold 15px ${FONT}`;
        this.drawFittedText(ctx, t('stageAucSub', snap.tile.name, snap.tile.price, snap.minBid), cx, y + 48, w - 28);

        const slots = snap.eligibleSlots;
        const cols = slots.length <= 3 ? slots.length : 3;
        const rows = Math.ceil(slots.length / cols);
        const pad = 10;
        const gridY = y + 66;
        const gridH = h - 82;
        const boxW = (w - 24 - (cols - 1) * pad) / cols;
        const boxH = Math.min(72, (gridH - (rows - 1) * 8) / rows);

        slots.forEach((slot, idx) => {
            const p = engine.playersBySlot[slot];
            if (!p) return;
            const col = idx % cols;
            const row = Math.floor(idx / cols);
            const bx = x + 12 + col * (boxW + pad);
            const by = gridY + row * (boxH + 8);
            const locked = snap.submittedSlots.includes(slot);
            const entry = snap.result ? snap.result.entries.find((e) => e.slot === slot) : null;
            const isWinner = snap.result && snap.result.winnerSlot === slot;

            ctx.fillStyle = isWinner ? '#3f3414' : '#303746';
            ctx.strokeStyle = isWinner ? '#f59e0b' : INK;
            ctx.lineWidth = isWinner ? 3 : 2;
            ctx.beginPath();
            ctx.roundRect(bx, by, boxW, boxH, 9);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = p.color;
            ctx.fillRect(bx + 2, by + 2, boxW - 4, 6);

            ctx.fillStyle = '#ffffff';
            ctx.font = `bold 12px ${FONT}`;
            ctx.textAlign = 'center';
            this.drawFittedText(ctx, p.name, bx + boxW / 2, by + 24, boxW - 12);

            if (snap.phase === 'bidding') {
                ctx.fillStyle = locked ? '#4ade80' : '#9aa4b8';
                ctx.font = `bold 11.5px ${FONT}`;
                this.drawFittedText(ctx, locked ? t('stageAucLocked') : t('stageAucThinking'), bx + boxW / 2, by + 48, boxW - 12);
            } else {
                const amt = entry && entry.amount ? `$${entry.amount}` : t('stageAucPass');
                ctx.fillStyle = isWinner ? '#fbbf24' : entry && entry.amount ? '#ffffff' : '#94a3b8';
                ctx.font = `bold ${isWinner ? 16 : 13.5}px ${FONT}`;
                this.drawFittedText(ctx, amt, bx + boxW / 2, by + 49, boxW - 12);
            }
        });
    }

    drawPawns(ctx, engine) {
        const active = engine.players.filter((p) => !p.bankrupt);
        const cur = engine.getCurrentPlayer();

        active.forEach((p, idx) => {
            const pos = this.getInterpolatedPos(p.visualPos);
            const angle = (idx / Math.max(1, active.length)) * Math.PI * 2;
            const spread = this.cellSize * 0.22;
            const px = pos.x + Math.cos(angle) * spread;
            const py = pos.y + Math.sin(angle) * spread + 4;
            const isCurrent = cur && cur.slot === p.slot;
            const r = Math.max(10, this.cellSize * 0.14);

            if (isCurrent) {
                const pulse = 3 + Math.sin(this.time * 7) * 2;
                ctx.strokeStyle = '#f59e0b';
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.arc(px, py, r + pulse, 0, Math.PI * 2);
                ctx.stroke();
            }

            ctx.fillStyle = 'rgba(17, 20, 27, 0.35)';
            ctx.beginPath();
            ctx.ellipse(px, py + r * 0.85, r * 0.9, r * 0.42, 0, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = p.color;
            ctx.strokeStyle = INK;
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.arc(px, py, r, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = 'rgba(255,255,255,0.45)';
            ctx.beginPath();
            ctx.arc(px - r * 0.3, py - r * 0.3, r * 0.25, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#ffffff';
            ctx.font = `bold ${Math.max(9, Math.floor(r * 0.95))}px ${FONT}`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(`P${p.slot}`, px, py + 0.5);
        });
    }

    updateAndDrawMoneyFx(ctx, dt) {
        for (let i = this.moneyFx.length - 1; i >= 0; i--) {
            const fx = this.moneyFx[i];
            fx.life -= dt;
            fx.y += fx.vy * dt;
            if (fx.life <= 0) {
                this.moneyFx.splice(i, 1);
                continue;
            }
            const alpha = Math.min(1, fx.life / 0.5);
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.font = `bold 14px ${FONT}`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            const tw = ctx.measureText(fx.text).width + 16;
            ctx.fillStyle = '#1e222b';
            ctx.strokeStyle = INK;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(fx.x - tw / 2, fx.y - 13, tw, 26, 7);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = fx.color;
            ctx.fillText(fx.text, fx.x, fx.y + 0.5);
            ctx.restore();
        }
    }

    drawFittedText(ctx, text, x, y, maxW) {
        ctx.fillText(text, x, y, maxW);
    }

    drawWrappedText(ctx, text, cx, startY, maxW, lineH) {
        const words = String(text).split(' ');
        const lines = [];
        let line = '';
        for (const word of words) {
            const test = line ? `${line} ${word}` : word;
            if (ctx.measureText(test).width > maxW && line) {
                lines.push(line);
                line = word;
            } else {
                line = test;
            }
        }
        if (line) lines.push(line);
        lines.forEach((l, i) => {
            ctx.fillText(l, cx, startY + i * lineH, maxW);
        });
    }
}
