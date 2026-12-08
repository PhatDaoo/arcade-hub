// Turbo Monopoly — Core State Machine, Speed-Monopoly Rules, Bot AI & Private Phone Sync

import {
    BOARD_TILES,
    BOARD_SIZE,
    COLOR_GROUPS,
    PLAYER_COLORS,
    STARTING_CASH,
    PASS_GO_REWARD,
    JAIL_TILE_ID,
    JAIL_BAIL,
    getTileById,
    getGroupColor,
    ownsFullGroup,
    calculateTileRent,
    getMortgageValue,
    getUnmortgageCost
} from './board-data.js';
import { createRandomSecretCard, drawRandomCard } from './cards.js';
import { BlindAuctionManager } from './auction.js';
import { TradeManager } from './trade.js';

export const STATES = {
    LOBBY: 'LOBBY',
    TURN_START: 'TURN_START',
    ROLLING: 'ROLLING',
    MOVING: 'MOVING',
    RESOLVE_TILE: 'RESOLVE_TILE',
    BUY_DECISION: 'BUY_DECISION',
    BLIND_AUCTION: 'BLIND_AUCTION',
    PAY_RENT: 'PAY_RENT',
    CARD_EFFECT: 'CARD_EFFECT',
    TURN_MANAGE: 'TURN_MANAGE',
    NEXT_TURN: 'NEXT_TURN',
    GAME_OVER: 'GAME_OVER'
};

export const TURN_TIMER_SEC = 25;
export const RENT_PROMPT_SEC = 6;
export const MAX_SECRET_CARDS = 3;

export class MonopolyGameEngine {
    constructor(callbacks = {}) {
        this.onLog = callbacks.onLog || (() => {});
        this.onSound = callbacks.onSound || (() => {});
        this.onMoneyFx = callbacks.onMoneyFx || (() => {});
        this.onSyncPhones = callbacks.onSyncPhones || (() => {});
        this.onAuctionStart = callbacks.onAuctionStart || (() => {});
        this.onHaptic = callbacks.onHaptic || (() => {});
        this.onGameOver = callbacks.onGameOver || (() => {});

        this.state = STATES.LOBBY;
        this.players = [];
        this.playersBySlot = {};
        this.tileStates = {};
        this.freeParkingPool = 200;

        this.currentPlayerIdx = 0;
        this.round = 1;
        this.maxRounds = 20;
        this.maxMinutes = 20;
        this.elapsedSec = 0;

        this.stateTimer = 0;
        this.dice = [1, 1];
        this.diceRollingAnim = 0;
        this.doublesCount = 0;
        this.rolledDoublesThisTurn = false;

        this.moveStepsLeft = 0;
        this.moveStepTimer = 0;

        this.activeTile = null;
        this.activeCard = null;
        this.pendingRent = null; // { payerSlot, ownerSlot, tile, amount, cardUsed }
        this.bannerMessage = '';
        this.bannerTimer = 0;

        this.auction = new BlindAuctionManager();
        this.trade = new TradeManager();

        this.botThinkTimer = 0;
        this.lastSyncSec = -1;
    }

    startMatch(slotConfigs, options = {}) {
        this.maxRounds = Number(options.maxRounds) || 20;
        this.maxMinutes = Number(options.maxMinutes) || 20;
        this.elapsedSec = 0;
        this.round = 1;
        this.freeParkingPool = 200;
        this.currentPlayerIdx = 0;
        this.doublesCount = 0;
        this.rolledDoublesThisTurn = false;
        this.activeTile = null;
        this.activeCard = null;
        this.pendingRent = null;
        this.auction.reset();
        this.trade.clear();

        // Reset tile states
        this.tileStates = {};
        for (const t of BOARD_TILES) {
            if (t.type === 'property') {
                this.tileStates[t.id] = {
                    owner: null,
                    houses: 0, // 0..4 houses, 5 = hotel
                    mortgaged: false,
                    frozenRounds: 0
                };
            }
        }

        // Create active players
        this.players = [];
        this.playersBySlot = {};
        for (const cfg of slotConfigs) {
            if (cfg.type === 'off') continue;
            const colorObj = PLAYER_COLORS[cfg.colorIndex] || PLAYER_COLORS[0];
            const player = {
                slot: cfg.slot,
                name: cfg.name,
                type: cfg.type, // 'human' | 'bot'
                color: colorObj.hex,
                darkColor: colorObj.dark,
                cash: STARTING_CASH,
                position: 0,
                visualPos: 0,
                inJail: false,
                jailTurns: 0,
                bankrupt: false,
                secretCards: [createRandomSecretCard()]
            };
            this.players.push(player);
            this.playersBySlot[player.slot] = player;
        }

        this.onLog(`Trận đấu bắt đầu! ${this.players.length} tỷ phú xuất phát với $${STARTING_CASH} và 1 Thẻ Quyền Năng Mật.`, 'accent');
        this.enterState(STATES.TURN_START);
        this.syncAllPhones(true);
    }

    getCurrentPlayer() {
        return this.players[this.currentPlayerIdx] || null;
    }

    getActivePlayers() {
        return this.players.filter((p) => !p.bankrupt);
    }

    calculateNetWorth(player) {
        if (!player || player.bankrupt) {
            return { cash: 0, landValue: 0, houseValue: 0, total: 0 };
        }
        let landValue = 0;
        let houseValue = 0;
        for (const t of BOARD_TILES) {
            if (t.type !== 'property') continue;
            const st = this.tileStates[t.id];
            if (st && st.owner === player.slot) {
                landValue += st.mortgaged ? getMortgageValue(t) : t.price;
                houseValue += (st.houses || 0) * t.houseCost;
            }
        }
        return {
            cash: player.cash,
            landValue,
            houseValue,
            total: player.cash + landValue + houseValue
        };
    }

    getRankings() {
        return [...this.players]
            .map((p) => ({ player: p, worth: this.calculateNetWorth(p) }))
            .sort((a, b) => {
                if (a.player.bankrupt !== b.player.bankrupt) return a.player.bankrupt ? 1 : -1;
                return b.worth.total - a.worth.total;
            });
    }

    getPlayerProperties(slot) {
        const list = [];
        for (const t of BOARD_TILES) {
            if (t.type !== 'property') continue;
            const st = this.tileStates[t.id];
            if (st && st.owner === slot) {
                list.push({
                    id: t.id,
                    name: t.name,
                    group: t.group,
                    groupColor: getGroupColor(t.group),
                    price: t.price,
                    houseCost: t.houseCost,
                    houses: st.houses,
                    mortgaged: st.mortgaged,
                    frozenRounds: st.frozenRounds,
                    rent: calculateTileRent(t, st, this.tileStates),
                    canBuild: !st.mortgaged && st.houses < 5 && ownsFullGroup(this.tileStates, slot, t.group),
                    mortgageValue: getMortgageValue(t),
                    unmortgageCost: getUnmortgageCost(t)
                });
            }
        }
        return list;
    }

    setBanner(text, duration = 2.6) {
        this.bannerMessage = text;
        this.bannerTimer = duration;
    }

    enterState(newState) {
        this.state = newState;
        const p = this.getCurrentPlayer();

        if (newState === STATES.TURN_START) {
            this.stateTimer = TURN_TIMER_SEC;
            this.activeTile = null;
            this.activeCard = null;
            this.pendingRent = null;
            this.rolledDoublesThisTurn = false;
            this.botThinkTimer = 0.85;
            if (p) {
                this.onHaptic(p.slot, [50, 40, 90]);
                this.setBanner(`Lượt của ${p.name}${p.inJail ? ' (Đang ở Tù)' : ''}`, 2.4);
            }
            this.syncAllPhones(true);
        } else if (newState === STATES.ROLLING) {
            this.diceRollingAnim = 1.15;
            this.stateTimer = 1.15;
            this.onSound('dice');
            this.syncAllPhones(true);
        } else if (newState === STATES.MOVING) {
            this.moveStepTimer = 0.17;
            this.syncAllPhones(true);
        } else if (newState === STATES.BUY_DECISION) {
            this.stateTimer = TURN_TIMER_SEC;
            this.botThinkTimer = 1.0;
            if (p) this.onHaptic(p.slot, [40, 30, 40]);
            this.syncAllPhones(true);
        } else if (newState === STATES.BLIND_AUCTION) {
            this.auction.start(this.activeTile, this.players);
            this.onSound('auctionStart');
            this.onLog(`ĐẤU GIÁ KÍN mở cho ${this.activeTile.name} (Giá khởi điểm $${this.auction.minBid})!`, 'accent');
            this.onAuctionStart({
                tile: {
                    id: this.activeTile.id,
                    name: this.activeTile.name,
                    price: this.activeTile.price,
                    groupColor: getGroupColor(this.activeTile.group),
                    rent: this.activeTile.rent
                },
                minBid: this.auction.minBid,
                durationSec: 10
            });
            for (const pl of this.getActivePlayers()) {
                this.onHaptic(pl.slot, [80, 40, 80]);
            }
            this.syncAllPhones(true);
        } else if (newState === STATES.PAY_RENT) {
            this.stateTimer = RENT_PROMPT_SEC;
            this.botThinkTimer = 0.9;
            if (this.pendingRent) {
                this.onHaptic(this.pendingRent.payerSlot, [100, 50, 100]);
            }
            this.syncAllPhones(true);
        } else if (newState === STATES.CARD_EFFECT) {
            this.stateTimer = 2.6;
            this.syncAllPhones(true);
        } else if (newState === STATES.TURN_MANAGE) {
            this.stateTimer = TURN_TIMER_SEC;
            this.botThinkTimer = 0.9;
            this.syncAllPhones(true);
        } else if (newState === STATES.NEXT_TURN) {
            this.advanceTurn();
        } else if (newState === STATES.GAME_OVER) {
            this.onSound('victory');
            this.syncAllPhones(true);
            this.onGameOver(this.getRankings(), this.gameOverReason || 'Hết trận đấu');
        }
    }

    update(dt) {
        if (this.state === STATES.LOBBY || this.state === STATES.GAME_OVER) return;

        // Match clock
        this.elapsedSec += dt;
        if (this.elapsedSec >= this.maxMinutes * 60) {
            this.endGame(`Hết thời gian ${this.maxMinutes} phút!`);
            return;
        }

        if (this.bannerTimer > 0) {
            this.bannerTimer = Math.max(0, this.bannerTimer - dt);
        }

        // Smooth visual token interpolation
        for (const p of this.players) {
            if (p.bankrupt) continue;
            let diff = p.position - p.visualPos;
            if (diff < -BOARD_SIZE / 2) diff += BOARD_SIZE;
            if (diff > BOARD_SIZE / 2) diff -= BOARD_SIZE;
            if (Math.abs(diff) < 0.03) {
                p.visualPos = p.position;
            } else {
                p.visualPos = (p.visualPos + diff * Math.min(1, dt * 16) + BOARD_SIZE) % BOARD_SIZE;
            }
        }

        const p = this.getCurrentPlayer();

        // State updates
        if (this.state === STATES.TURN_START) {
            this.stateTimer = Math.max(0, this.stateTimer - dt);
            if (p && p.type === 'bot') {
                this.botThinkTimer -= dt;
                if (this.botThinkTimer <= 0) {
                    this.handleBotTurnStart(p);
                }
            } else if (this.stateTimer <= 0 && p) {
                this.onLog(`Hết giờ! Tự động tung xúc xắc cho ${p.name}.`, 'info');
                this.triggerRollDice(p.slot, false);
            }
        } else if (this.state === STATES.ROLLING) {
            this.diceRollingAnim = Math.max(0, this.diceRollingAnim - dt);
            this.stateTimer = this.diceRollingAnim;
            if (this.diceRollingAnim <= 0) {
                this.finishDiceRoll();
            }
        } else if (this.state === STATES.MOVING) {
            this.moveStepTimer -= dt;
            if (this.moveStepTimer <= 0) {
                this.stepMovePlayer();
            }
        } else if (this.state === STATES.BUY_DECISION) {
            this.stateTimer = Math.max(0, this.stateTimer - dt);
            if (p && p.type === 'bot') {
                this.botThinkTimer -= dt;
                if (this.botThinkTimer <= 0) {
                    const wantBuy = p.cash >= this.activeTile.price + 120 || (p.cash >= this.activeTile.price && Math.random() < 0.72);
                    this.handleBuyDecision(p.slot, wantBuy ? 'buy' : 'auction');
                }
            } else if (this.stateTimer <= 0 && p) {
                this.onLog(`Hết giờ quyết định! Đưa ${this.activeTile.name} ra Đấu Giá Kín.`, 'info');
                this.handleBuyDecision(p.slot, 'auction');
            }
        } else if (this.state === STATES.BLIND_AUCTION) {
            const ev = this.auction.update(dt, this.playersBySlot);
            if (ev && ev.event === 'reveal') {
                this.onSound('reveal');
                const res = ev.result;
                if (res.winnerSlot) {
                    const winner = this.playersBySlot[res.winnerSlot];
                    this.onLog(
                        `LẬT GIÁ: ${winner.name} thắng ${res.tile.name} với giá $${res.winningBid}${res.isTieBreak ? ' (thắng hòa nhờ chốt nhanh hơn)' : ''}!`,
                        'good'
                    );
                } else {
                    this.onLog(`LẬT GIÁ: Không ai đặt giá cho ${res.tile.name}.`, 'info');
                }
                this.syncAllPhones(true);
            } else if (ev && ev.event === 'finished') {
                this.applyAuctionResult(ev.result);
            }
        } else if (this.state === STATES.PAY_RENT) {
            this.stateTimer = Math.max(0, this.stateTimer - dt);
            const payer = this.pendingRent ? this.playersBySlot[this.pendingRent.payerSlot] : null;
            if (payer && payer.type === 'bot') {
                this.botThinkTimer -= dt;
                if (this.botThinkTimer <= 0) {
                    const rfCard = payer.secretCards.find((c) => c.type === 'rent_free');
                    if (rfCard && this.pendingRent.amount >= 40) {
                        this.handleUseSecretCard(payer.slot, { cardId: rfCard.id });
                    } else {
                        this.finalizePendingRent();
                    }
                }
            } else if (this.stateTimer <= 0) {
                this.finalizePendingRent();
            }
        } else if (this.state === STATES.CARD_EFFECT) {
            this.stateTimer = Math.max(0, this.stateTimer - dt);
            if (this.stateTimer <= 0) {
                this.applyActiveCardEffect();
            }
        } else if (this.state === STATES.TURN_MANAGE) {
            this.stateTimer = Math.max(0, this.stateTimer - dt);
            if (p && p.type === 'bot') {
                this.botThinkTimer -= dt;
                if (this.botThinkTimer <= 0) {
                    this.handleBotManage(p);
                }
            } else if (this.stateTimer <= 0 && p) {
                this.handleEndTurn(p.slot);
            }
        }

        // Auto-expire stale pending trades after 25 seconds
        if (this.trade.pendingTrade && Date.now() - this.trade.pendingTrade.createdAt >= 25000) {
            const expired = this.trade.clear();
            this.onLog(`Giao dịch giữa ${expired.fromName} và ${expired.toName} đã hết hạn.`, 'info');
            this.syncAllPhones(true);
        }

        // Sync phone timers once per second (including Blind Auction countdown)
        const activeTimer = this.state === STATES.BLIND_AUCTION ? this.auction.timer : this.stateTimer;
        const wholeSec = Math.ceil(activeTimer);
        if (wholeSec !== this.lastSyncSec) {
            this.lastSyncSec = wholeSec;
            this.syncAllPhones(false);
        }
    }

    // ==================== ACTIONS FROM PHONES OR HOST ====================
    handlePhoneAction(slot, data) {
        if (!data || !data.type) return;
        switch (data.type) {
            case 'rollDice':
                this.triggerRollDice(slot, data.method || (data.viaShake ? 'shake' : 'tap'));
                break;
            case 'payJailBail':
                this.handlePayJailBail(slot);
                break;
            case 'buyDecision':
                this.handleBuyDecision(slot, data.action);
                break;
            case 'auctionBid':
                this.handleAuctionBid(slot, data.amount);
                break;
            case 'payRentNow':
                if (this.state === STATES.PAY_RENT && this.pendingRent && this.pendingRent.payerSlot === slot) {
                    this.finalizePendingRent();
                }
                break;
            case 'assetAction':
                this.handleAssetAction(slot, data);
                break;
            case 'useSecretCard':
                this.handleUseSecretCard(slot, data);
                break;
            case 'tradeAction':
                this.handleTradeAction(slot, data);
                break;
            case 'endTurn':
                this.handleEndTurn(slot);
                break;
            default:
                break;
        }
    }

    triggerRollDice(slot, method = 'tap') {
        const p = this.getCurrentPlayer();
        if (!p || p.slot !== slot || this.state !== STATES.TURN_START) return;

        this.dice = [
            1 + Math.floor(Math.random() * 6),
            1 + Math.floor(Math.random() * 6)
        ];
        const verb = method === 'shake'
            ? 'lắc điện thoại tung xúc xắc...'
            : method === 'swipe'
                ? 'vuốt tung xúc xắc...'
                : 'tung xúc xắc...';
        this.onLog(`${p.name} ${verb}`, 'info');
        this.enterState(STATES.ROLLING);
    }

    handlePayJailBail(slot) {
        const p = this.getCurrentPlayer();
        if (!p || p.slot !== slot || this.state !== STATES.TURN_START || !p.inJail) return;
        if (p.cash < JAIL_BAIL) return;

        p.cash -= JAIL_BAIL;
        this.freeParkingPool += JAIL_BAIL;
        p.inJail = false;
        p.jailTurns = 0;
        this.onSound('cashOut');
        this.onMoneyFx({ fromTile: JAIL_TILE_ID, amount: -JAIL_BAIL, color: p.color, text: `-$${JAIL_BAIL} Bảo lãnh` });
        this.onLog(`${p.name} đóng $${JAIL_BAIL} bảo lãnh ra tù!`, 'accent');
        this.syncAllPhones(true);
    }

    finishDiceRoll() {
        const p = this.getCurrentPlayer();
        if (!p) return;
        const [d1, d2] = this.dice;
        const total = d1 + d2;
        const isDoubles = d1 === d2;

        if (p.inJail) {
            if (isDoubles) {
                p.inJail = false;
                p.jailTurns = 0;
                this.onLog(`${p.name} tung đôi [${d1}-${d2}] thoát tù thành công!`, 'good');
                this.moveStepsLeft = total;
                this.enterState(STATES.MOVING);
            } else {
                p.jailTurns++;
                if (p.jailTurns >= 3) {
                    this.onLog(`${p.name} hết 3 lượt tù, buộc đóng $${JAIL_BAIL} và đi tiếp ${total} bước.`, 'bad');
                    this.chargePlayer(p, JAIL_BAIL, null, 'Tiền bảo lãnh');
                    if (this.state === STATES.GAME_OVER) return;
                    p.inJail = false;
                    p.jailTurns = 0;
                    if (!p.bankrupt) {
                        this.moveStepsLeft = total;
                        this.enterState(STATES.MOVING);
                    } else {
                        this.enterState(STATES.NEXT_TURN);
                    }
                } else {
                    this.onLog(`${p.name} tung [${d1}-${d2}], vẫn ở trong tù (lượt ${p.jailTurns}/3).`, 'info');
                    this.enterState(STATES.TURN_MANAGE);
                }
            }
            return;
        }

        if (isDoubles) {
            this.doublesCount++;
            this.rolledDoublesThisTurn = true;
            if (this.doublesCount >= 3) {
                this.onLog(`${p.name} tung đôi 3 lần liên tiếp! Bị đưa thẳng VÀO TÙ!`, 'bad');
                this.sendToJail(p);
                this.rolledDoublesThisTurn = false;
                this.enterState(STATES.TURN_MANAGE);
                return;
            }
            this.onLog(`${p.name} tung ĐÔI [${d1}-${d2}] = ${total} bước (được thêm lượt)!`, 'accent');
        } else {
            this.rolledDoublesThisTurn = false;
            this.onLog(`${p.name} tung [${d1}-${d2}] = ${total} bước.`, 'info');
        }

        this.moveStepsLeft = total;
        this.enterState(STATES.MOVING);
    }

    stepMovePlayer() {
        const p = this.getCurrentPlayer();
        if (!p) return;

        p.position = (p.position + 1) % BOARD_SIZE;
        this.moveStepsLeft--;
        this.moveStepTimer = 0.16;
        this.onSound('step');

        if (p.position === 0) {
            p.cash += PASS_GO_REWARD;
            this.onSound('cashIn');
            this.onMoneyFx({ fromTile: 0, amount: PASS_GO_REWARD, color: '#22c55e', text: `+$${PASS_GO_REWARD}` });
            this.onLog(`${p.name} qua ô BẮT ĐẦU, nhận +$${PASS_GO_REWARD}!`, 'good');
        }

        if (this.moveStepsLeft <= 0) {
            this.resolveLandedTile(p);
        }
    }

    resolveLandedTile(p) {
        const tile = getTileById(p.position);
        this.activeTile = tile;
        this.state = STATES.RESOLVE_TILE;

        if (tile.type === 'go') {
            this.setBanner(`${p.name} dừng ngay ô BẮT ĐẦU!`, 2.0);
            this.enterState(STATES.TURN_MANAGE);
            return;
        }

        if (tile.type === 'jail') {
            this.setBanner(`${p.name} ghé Thăm Tù.`, 1.8);
            this.enterState(STATES.TURN_MANAGE);
            return;
        }

        if (tile.type === 'go_to_jail') {
            this.onSound('jail');
            this.onLog(`${p.name} bị bắt VÀO TÙ!`, 'bad');
            this.sendToJail(p);
            this.rolledDoublesThisTurn = false;
            this.enterState(STATES.TURN_MANAGE);
            return;
        }

        if (tile.type === 'free_parking') {
            const reward = this.freeParkingPool;
            if (reward > 0) {
                p.cash += reward;
                this.freeParkingPool = 100; // Base refill for fast party fun
                this.onSound('cashIn');
                this.onMoneyFx({ fromTile: tile.id, amount: reward, color: '#f59e0b', text: `+$${reward} QUỸ!` });
                this.onLog(`${p.name} hốt trọn QUỸ THƯỞNG $${reward}!`, 'good');
                this.setBanner(`${p.name} nhận QUỸ THƯỞNG $${reward}!`, 2.6);
            }
            this.enterState(STATES.TURN_MANAGE);
            return;
        }

        if (tile.type === 'tax') {
            this.onSound('cashOut');
            this.freeParkingPool += tile.amount;
            this.onLog(`${p.name} đóng ${tile.name} $${tile.amount} vào Quỹ Thưởng.`, 'bad');
            this.chargePlayer(p, tile.amount, null, tile.name);
            if (this.state === STATES.GAME_OVER) return;
            this.enterState(p.bankrupt ? STATES.NEXT_TURN : STATES.TURN_MANAGE);
            return;
        }

        if (tile.type === 'chance' || tile.type === 'chest') {
            this.activeCard = drawRandomCard(tile.type);
            this.onSound('card');
            this.onLog(`${p.name} rút thẻ ${this.activeCard.deck}: ${this.activeCard.title}!`, 'accent');
            this.enterState(STATES.CARD_EFFECT);
            return;
        }

        if (tile.type === 'property') {
            const st = this.tileStates[tile.id];
            if (!st.owner) {
                // Unowned property -> Buy or Blind Auction
                if (p.cash >= tile.price) {
                    this.enterState(STATES.BUY_DECISION);
                } else {
                    this.onLog(`${p.name} không đủ $${tile.price} mua ${tile.name} → Mở Đấu Giá Kín!`, 'accent');
                    this.enterState(STATES.BLIND_AUCTION);
                }
            } else if (st.owner === p.slot) {
                this.setBanner(`${p.name} về thăm đất nhà (${tile.name}).`, 1.8);
                this.enterState(STATES.TURN_MANAGE);
            } else if (st.mortgaged) {
                this.onLog(`${tile.name} đang bị thế chấp — miễn tiền thuê!`, 'info');
                this.enterState(STATES.TURN_MANAGE);
            } else if (st.frozenRounds > 0) {
                this.onLog(`${tile.name} đang bị ĐÓNG BĂNG — miễn tiền thuê!`, 'info');
                this.setBanner(`${tile.name} đang ĐÓNG BĂNG!`, 2.0);
                this.enterState(STATES.TURN_MANAGE);
            } else {
                const owner = this.playersBySlot[st.owner];
                const rent = calculateTileRent(tile, st, this.tileStates);
                this.pendingRent = {
                    payerSlot: p.slot,
                    ownerSlot: owner.slot,
                    tile,
                    amount: rent
                };

                const hasRentFree = p.secretCards.some((c) => c.type === 'rent_free');
                if (hasRentFree) {
                    this.onLog(`${p.name} giẫm vào ${tile.name} của ${owner.name} ($${rent}) — có 6s dùng Thẻ Miễn Tiền Thuê!`, 'accent');
                    this.enterState(STATES.PAY_RENT);
                } else {
                    this.finalizePendingRent();
                }
            }
        }
    }

    handleBuyDecision(slot, action) {
        const p = this.getCurrentPlayer();
        if (!p || p.slot !== slot || this.state !== STATES.BUY_DECISION || !this.activeTile) return;

        if (action === 'buy' && p.cash >= this.activeTile.price) {
            p.cash -= this.activeTile.price;
            this.tileStates[this.activeTile.id].owner = p.slot;
            this.onSound('buy');
            this.onMoneyFx({ fromTile: this.activeTile.id, amount: -this.activeTile.price, color: p.color, text: `MUA $${this.activeTile.price}` });
            this.onLog(`${p.name} mua thành công ${this.activeTile.name} với giá $${this.activeTile.price}!`, 'good');
            this.enterState(STATES.TURN_MANAGE);
        } else {
            this.enterState(STATES.BLIND_AUCTION);
        }
    }

    handleAuctionBid(slot, amount) {
        if (this.state !== STATES.BLIND_AUCTION) return;
        const p = this.playersBySlot[slot];
        if (!p || p.bankrupt) return;
        if (this.auction.submitBid(slot, amount, p.cash)) {
            this.onSound('bidLock');
            this.syncAllPhones(true);
        }
    }

    applyAuctionResult(result) {
        if (result && result.winnerSlot && result.winningBid > 0) {
            const winner = this.playersBySlot[result.winnerSlot];
            if (winner && !winner.bankrupt && winner.cash >= result.winningBid) {
                winner.cash -= result.winningBid;
                this.tileStates[result.tile.id].owner = winner.slot;
                this.onSound('buy');
                this.onMoneyFx({
                    fromTile: result.tile.id,
                    amount: -result.winningBid,
                    color: winner.color,
                    text: `ĐẤU GIÁ $${result.winningBid}`
                });
            }
        }
        this.enterState(STATES.TURN_MANAGE);
    }

    finalizePendingRent() {
        if (!this.pendingRent) {
            this.enterState(STATES.TURN_MANAGE);
            return;
        }
        const { payerSlot, ownerSlot, tile, amount } = this.pendingRent;
        const payer = this.playersBySlot[payerSlot];
        const owner = this.playersBySlot[ownerSlot];
        this.pendingRent = null;

        if (payer && owner && !payer.bankrupt && !owner.bankrupt) {
            this.onSound('cashOut');
            this.onLog(`${payer.name} trả $${amount} tiền thuê ${tile.name} cho ${owner.name}.`, 'bad');
            this.chargePlayer(payer, amount, owner, `Tiền thuê ${tile.name}`);
            this.onHaptic(payer.slot, [120, 40, 120]);
            this.onHaptic(owner.slot, [40, 30, 60]);
        }
        if (this.state === STATES.GAME_OVER) return;
        this.enterState(payer && payer.bankrupt ? STATES.NEXT_TURN : STATES.TURN_MANAGE);
    }

    applyActiveCardEffect() {
        const p = this.getCurrentPlayer();
        const card = this.activeCard;
        this.activeCard = null;
        if (!p || !card) {
            this.enterState(STATES.TURN_MANAGE);
            return;
        }

        if (card.effect === 'cash') {
            p.cash += card.amount;
            this.onSound('cashIn');
            this.onMoneyFx({ fromTile: p.position, amount: card.amount, color: '#22c55e', text: `+$${card.amount}` });
            this.enterState(STATES.TURN_MANAGE);
        } else if (card.effect === 'tax') {
            this.freeParkingPool += card.amount;
            this.onSound('cashOut');
            this.chargePlayer(p, card.amount, null, card.title);
            if (this.state === STATES.GAME_OVER) return;
            this.enterState(p.bankrupt ? STATES.NEXT_TURN : STATES.TURN_MANAGE);
        } else if (card.effect === 'grant_secret') {
            this.grantSecretCard(p);
            this.enterState(STATES.TURN_MANAGE);
        } else if (card.effect === 'grant_secret_cash') {
            p.cash += card.amount;
            this.grantSecretCard(p);
            this.onSound('cashIn');
            this.enterState(STATES.TURN_MANAGE);
        } else if (card.effect === 'collect_each') {
            let totalGot = 0;
            for (const other of this.getActivePlayers()) {
                if (other.slot === p.slot) continue;
                const pay = Math.min(other.cash, card.amount);
                other.cash -= pay;
                p.cash += pay;
                totalGot += pay;
            }
            this.onSound('cashIn');
            this.onMoneyFx({ fromTile: p.position, amount: totalGot, color: '#22c55e', text: `+$${totalGot}` });
            this.enterState(STATES.TURN_MANAGE);
        } else if (card.effect === 'house_tax') {
            let houses = 0;
            for (const t of BOARD_TILES) {
                const st = this.tileStates[t.id];
                if (st && st.owner === p.slot) houses += st.houses || 0;
            }
            const fee = houses * card.perHouse;
            if (fee > 0) {
                this.freeParkingPool += fee;
                this.onSound('cashOut');
                this.chargePlayer(p, fee, null, card.title);
                if (this.state === STATES.GAME_OVER) return;
            }
            this.enterState(p.bankrupt ? STATES.NEXT_TURN : STATES.TURN_MANAGE);
        } else if (card.effect === 'go_to_jail') {
            this.onSound('jail');
            this.sendToJail(p);
            this.rolledDoublesThisTurn = false;
            this.enterState(STATES.TURN_MANAGE);
        } else if (card.effect === 'move_rel') {
            this.moveStepsLeft = card.steps;
            this.enterState(STATES.MOVING);
        } else if (card.effect === 'move_to') {
            const steps = (card.targetTile - p.position + BOARD_SIZE) % BOARD_SIZE;
            if (steps === 0) {
                this.resolveLandedTile(p);
            } else {
                this.moveStepsLeft = steps;
                this.enterState(STATES.MOVING);
            }
        } else {
            this.enterState(STATES.TURN_MANAGE);
        }
    }

    grantSecretCard(player) {
        if (player.secretCards.length >= MAX_SECRET_CARDS) {
            player.cash += 80;
            this.onLog(`${player.name} đã cầm tối đa 3 thẻ mật → quy đổi +$80!`, 'good');
            return;
        }
        const sc = createRandomSecretCard();
        player.secretCards.push(sc);
        this.onSound('card');
        this.onLog(`${player.name} nhận thêm 1 Thẻ Quyền Năng Mật (đang giữ ${player.secretCards.length} thẻ).`, 'accent');
        this.onHaptic(player.slot, [40, 30, 70]);
    }

    // ==================== SECRET CARDS ====================
    handleUseSecretCard(slot, data) {
        const player = this.playersBySlot[slot];
        if (!player || player.bankrupt) return;
        const idx = player.secretCards.findIndex((c) => c.id === data.cardId);
        if (idx === -1) return;
        const card = player.secretCards[idx];

        // 1. Miễn tiền thuê (only during PAY_RENT)
        if (card.type === 'rent_free') {
            if (this.state !== STATES.PAY_RENT || !this.pendingRent || this.pendingRent.payerSlot !== slot) return;
            player.secretCards.splice(idx, 1);
            const saved = this.pendingRent.amount;
            const tileName = this.pendingRent.tile.name;
            this.pendingRent = null;
            this.onSound('power');
            this.onLog(`THẺ MẬT: ${player.name} kích hoạt MIỄN TIỀN THUÊ tại ${tileName} (tiết kiệm $${saved})!`, 'good');
            this.setBanner(`${player.name} dùng MIỄN TIỀN THUÊ!`, 2.4);
            this.enterState(STATES.TURN_MANAGE);
            return;
        }

        // Other secret cards can be used during TURN_START or TURN_MANAGE by active player
        const cur = this.getCurrentPlayer();
        if (!cur || cur.slot !== slot) return;
        if (this.state !== STATES.TURN_START && this.state !== STATES.TURN_MANAGE) return;

        if (card.type === 'swap_pos') {
            const target = this.playersBySlot[Number(data.targetSlot)];
            if (!target || target.bankrupt || target.slot === slot || player.inJail || target.inJail) return;
            player.secretCards.splice(idx, 1);
            const tmpPos = player.position;
            player.position = target.position;
            player.visualPos = target.position;
            target.position = tmpPos;
            target.visualPos = tmpPos;
            this.onSound('power');
            this.onLog(`THẺ MẬT: ${player.name} dùng ĐỔI CHỖ hoán đổi vị trí với ${target.name}!`, 'accent');
            this.setBanner(`${player.name} ĐỔI CHỖ với ${target.name}!`, 2.4);
            this.syncAllPhones(true);
            return;
        }

        if (card.type === 'freeze_tile') {
            const tid = Number(data.targetTileId);
            const st = this.tileStates[tid];
            const tile = getTileById(tid);
            if (!st || !st.owner || st.owner === slot) return;
            player.secretCards.splice(idx, 1);
            st.frozenRounds = 2;
            this.onSound('power');
            this.onLog(`THẺ MẬT: ${player.name} ĐÓNG BĂNG ô ${tile.name} trong 2 vòng!`, 'accent');
            this.setBanner(`${tile.name} bị ĐÓNG BĂNG 2 vòng!`, 2.4);
            this.syncAllPhones(true);
            return;
        }

        if (card.type === 'light_heist') {
            const others = this.getActivePlayers().filter((o) => o.slot !== slot);
            if (others.length === 0) return;
            others.sort((a, b) => b.cash - a.cash);
            const richest = others[0];
            const steal = Math.max(10, Math.floor(richest.cash * 0.1));
            const actual = Math.min(richest.cash, steal);
            player.secretCards.splice(idx, 1);
            richest.cash -= actual;
            player.cash += actual;
            this.onSound('power');
            this.onMoneyFx({ fromTile: richest.position, amount: actual, color: '#f59e0b', text: `CƯỚP +$${actual}` });
            this.onLog(`THẺ MẬT: ${player.name} dùng CƯỚP NHẸ lấy $${actual} (10%) từ ${richest.name}!`, 'accent');
            this.setBanner(`${player.name} CƯỚP NHẸ $${actual} từ ${richest.name}!`, 2.6);
            this.onHaptic(richest.slot, [120, 40, 120]);
            this.syncAllPhones(true);
        }
    }

    // ==================== ASSETS (BUILD / MORTGAGE) ====================
    handleAssetAction(slot, data) {
        if (this.state === STATES.LOBBY || this.state === STATES.GAME_OVER || this.state === STATES.BLIND_AUCTION) return;
        const player = this.playersBySlot[slot];
        if (!player || player.bankrupt) return;
        const tid = Number(data.tileId);
        const tile = getTileById(tid);
        const st = this.tileStates[tid];
        if (!tile || tile.type !== 'property' || !st || st.owner !== slot) return;

        if (data.action === 'build') {
            if (st.mortgaged || st.houses >= 5) return;
            if (!ownsFullGroup(this.tileStates, slot, tile.group)) return;
            if (player.cash < tile.houseCost) return;
            player.cash -= tile.houseCost;
            st.houses++;
            this.onSound('build');
            this.onMoneyFx({ fromTile: tid, amount: -tile.houseCost, color: player.color, text: st.houses === 5 ? 'KHÁCH SẠN!' : '+1 NHÀ' });
            this.onLog(`${player.name} xây ${st.houses === 5 ? 'Khách Sạn' : `Nhà cấp ${st.houses}`} tại ${tile.name} (-$${tile.houseCost}).`, 'good');
            this.syncAllPhones(true);
        } else if (data.action === 'sell_house') {
            if (st.houses <= 0) return;
            const refund = Math.floor(tile.houseCost / 2);
            st.houses--;
            player.cash += refund;
            this.onSound('cashIn');
            this.onLog(`${player.name} bán 1 nhà tại ${tile.name} (+$${refund}).`, 'info');
            this.syncAllPhones(true);
        } else if (data.action === 'mortgage') {
            if (st.mortgaged || st.houses > 0) return;
            const val = getMortgageValue(tile);
            st.mortgaged = true;
            player.cash += val;
            this.onSound('cashIn');
            this.onLog(`${player.name} thế chấp ${tile.name} nhận +$${val}.`, 'info');
            this.syncAllPhones(true);
        } else if (data.action === 'unmortgage') {
            if (!st.mortgaged) return;
            const cost = getUnmortgageCost(tile);
            if (player.cash < cost) return;
            player.cash -= cost;
            st.mortgaged = false;
            this.onSound('buy');
            this.onLog(`${player.name} chuộc lại ${tile.name} (-$${cost}).`, 'good');
            this.syncAllPhones(true);
        }
    }

    // ==================== TRADE ====================
    handleTradeAction(slot, data) {
        if (this.state === STATES.LOBBY || this.state === STATES.GAME_OVER || this.state === STATES.BLIND_AUCTION) return;
        const actionType = data.subType || data.action;
        if (actionType === 'propose') {
            if (this.trade.pendingTrade) return;
            const fromP = this.playersBySlot[slot];
            const toP = this.playersBySlot[Number(data.payload?.toSlot)];
            const res = this.trade.createProposal(fromP, toP, data.payload || {}, this.tileStates);
            if (!res.ok) return;

            this.onLog(`GIAO DỊCH: ${fromP.name} gửi đề nghị trao đổi cho ${toP.name}.`, 'info');
            if (toP.type === 'bot') {
                const accept = this.trade.evaluateForBot(res.trade);
                if (accept) {
                    const exec = this.trade.executePending(this.playersBySlot, this.tileStates);
                    if (exec.ok) {
                        this.onSound('buy');
                        this.onLog(`GIAO DỊCH THÀNH CÔNG giữa ${fromP.name} và ${toP.name}!`, 'good');
                    }
                } else {
                    this.trade.clear();
                    this.onLog(`${toP.name} từ chối giao dịch của ${fromP.name}.`, 'info');
                }
            } else {
                this.onHaptic(toP.slot, [60, 40, 60]);
            }
            this.syncAllPhones(true);
        } else if (actionType === 'accept') {
            const tr = this.trade.pendingTrade;
            if (!tr || tr.toSlot !== slot) return;
            const exec = this.trade.executePending(this.playersBySlot, this.tileStates);
            if (exec.ok) {
                this.onSound('buy');
                this.onMoneyFx({ fromTile: 0, amount: 0, color: '#22c55e', text: 'GIAO DỊCH XONG!' });
                this.onLog(`GIAO DỊCH THÀNH CÔNG giữa ${exec.trade.fromName} và ${exec.trade.toName}!`, 'good');
            }
            this.syncAllPhones(true);
        } else if (actionType === 'decline') {
            const tr = this.trade.pendingTrade;
            if (!tr || (tr.toSlot !== slot && tr.fromSlot !== slot)) return;
            this.trade.clear();
            this.onLog(`Giao dịch giữa ${tr.fromName} và ${tr.toName} đã bị từ chối.`, 'info');
            this.syncAllPhones(true);
        }
    }

    handleEndTurn(slot) {
        const p = this.getCurrentPlayer();
        if (!p || p.slot !== slot || this.state !== STATES.TURN_MANAGE) return;

        if (this.rolledDoublesThisTurn && !p.inJail && !p.bankrupt) {
            this.onLog(`${p.name} được tung thêm lượt nhờ xúc xắc ĐÔI!`, 'accent');
            this.enterState(STATES.TURN_START);
            return;
        }
        this.enterState(STATES.NEXT_TURN);
    }

    // ==================== CHARGE & BANKRUPTCY ====================
    chargePlayer(player, amount, creditor = null, reason = '') {
        if (amount <= 0) return;
        player.cash -= amount;

        // Auto-sell houses then auto-mortgage if cash < 0
        if (player.cash < 0) {
            this.autoLiquidate(player);
        }

        if (player.cash < 0) {
            // Bankrupt!
            const remainingPay = Math.max(0, amount + player.cash);
            if (creditor) {
                creditor.cash += remainingPay;
            }
            this.declareBankruptcy(player, creditor);
        } else if (creditor) {
            creditor.cash += amount;
            this.onMoneyFx({ fromTile: player.position, amount, color: '#ef4444', text: `-$${amount}` });
        } else {
            this.onMoneyFx({ fromTile: player.position, amount: -amount, color: '#ef4444', text: `-$${amount} ${reason}`.trim() });
        }
    }

    autoLiquidate(player) {
        // 1. Sell houses first (50% value)
        let soldAny = true;
        while (player.cash < 0 && soldAny) {
            soldAny = false;
            for (const t of BOARD_TILES) {
                const st = this.tileStates[t.id];
                if (st && st.owner === player.slot && st.houses > 0) {
                    st.houses--;
                    const refund = Math.floor(t.houseCost / 2);
                    player.cash += refund;
                    this.onLog(`${player.name} tự động bán nhà tại ${t.name} (+$${refund}) để trả nợ.`, 'bad');
                    soldAny = true;
                    if (player.cash >= 0) break;
                }
            }
        }
        // 2. Auto-mortgage unmortgaged properties
        for (const t of BOARD_TILES) {
            if (player.cash >= 0) break;
            const st = this.tileStates[t.id];
            if (st && st.owner === player.slot && !st.mortgaged) {
                st.mortgaged = true;
                const val = getMortgageValue(t);
                player.cash += val;
                this.onLog(`${player.name} tự động thế chấp ${t.name} (+$${val}) để trả nợ.`, 'bad');
            }
        }
    }

    declareBankruptcy(player, creditor = null) {
        player.bankrupt = true;
        player.cash = 0;
        player.secretCards = [];
        if (
            this.trade.pendingTrade &&
            (this.trade.pendingTrade.fromSlot === player.slot || this.trade.pendingTrade.toSlot === player.slot)
        ) {
            this.trade.clear();
        }
        for (const t of BOARD_TILES) {
            const st = this.tileStates[t.id];
            if (st && st.owner === player.slot) {
                if (creditor && !creditor.bankrupt) {
                    st.owner = creditor.slot;
                    st.houses = 0;
                } else {
                    st.owner = null;
                    st.houses = 0;
                    st.mortgaged = false;
                    st.frozenRounds = 0;
                }
            }
        }
        this.onSound('bankrupt');
        this.onLog(`PHÁ SẢN! ${player.name} đã rời cuộc chơi!`, 'bad');
        this.setBanner(`${player.name} PHÁ SẢN!`, 3.0);

        const alive = this.getActivePlayers();
        if (alive.length <= 1) {
            this.endGame(alive.length === 1 ? `${alive[0].name} là tỷ phú cuối cùng trụ lại!` : 'Tất cả đã phá sản!');
        }
    }

    sendToJail(player) {
        player.position = JAIL_TILE_ID;
        player.visualPos = JAIL_TILE_ID;
        player.inJail = true;
        player.jailTurns = 0;
        this.doublesCount = 0;
    }

    advanceTurn() {
        const alive = this.getActivePlayers();
        if (alive.length <= 1) {
            this.endGame(alive.length === 1 ? `${alive[0].name} chiến thắng tuyệt đối!` : 'Kết thúc trận đấu');
            return;
        }

        this.doublesCount = 0;
        this.rolledDoublesThisTurn = false;

        let attempts = 0;
        let wrapped = false;
        do {
            this.currentPlayerIdx = (this.currentPlayerIdx + 1) % this.players.length;
            if (this.currentPlayerIdx === 0) wrapped = true;
            attempts++;
        } while (this.players[this.currentPlayerIdx].bankrupt && attempts <= this.players.length);

        if (wrapped) {
            this.round++;
            // Decrement frozen tile counters each full round
            for (const key of Object.keys(this.tileStates)) {
                if (this.tileStates[key].frozenRounds > 0) {
                    this.tileStates[key].frozenRounds--;
                }
            }
            if (this.round > this.maxRounds) {
                this.endGame(`Hoàn thành đủ ${this.maxRounds} vòng đấu tốc độ!`);
                return;
            }
            this.onLog(`--- VÒNG ${this.round} / ${this.maxRounds} ---`, 'accent');
        }

        this.enterState(STATES.TURN_START);
    }

    endGame(reason) {
        this.gameOverReason = reason;
        this.enterState(STATES.GAME_OVER);
    }

    // ==================== BOT AI ====================
    handleBotTurnStart(bot) {
        if (bot.inJail && bot.cash >= JAIL_BAIL + 200) {
            this.handlePayJailBail(bot.slot);
        }
        // Bot occasionally uses light_heist or freeze_tile
        const heist = bot.secretCards.find((c) => c.type === 'light_heist');
        if (heist && Math.random() < 0.5) {
            this.handleUseSecretCard(bot.slot, { cardId: heist.id });
        }
        this.triggerRollDice(bot.slot, false);
    }

    handleBotManage(bot) {
        // Build houses if owning full group and rich enough
        const props = this.getPlayerProperties(bot.slot);
        for (const pr of props) {
            if (pr.canBuild && bot.cash >= pr.houseCost + 250) {
                this.handleAssetAction(bot.slot, { action: 'build', tileId: pr.id });
                break;
            }
        }
        // Unmortgage if rich
        for (const pr of props) {
            if (pr.mortgaged && bot.cash >= pr.unmortgageCost + 300) {
                this.handleAssetAction(bot.slot, { action: 'unmortgage', tileId: pr.id });
                break;
            }
        }
        this.handleEndTurn(bot.slot);
    }

    // ==================== PHONE SYNC PAYLOAD BUILDER ====================
    buildPlayerSyncPayload(slot) {
        const player = this.playersBySlot[slot];
        if (this.state === STATES.LOBBY || !player) {
            return {
                type: 'syncPlayer',
                view: 'LOBBY',
                cash: STARTING_CASH,
                properties: [],
                secretCards: [],
                inJail: false,
                timerSec: 0,
                context: { state: this.state }
            };
        }

        const cur = this.getCurrentPlayer();
        const isMyTurn = cur && cur.slot === slot;
        let view = 'WAIT';

        if (this.state === STATES.GAME_OVER) {
            view = 'GAME_OVER';
        } else if (player.bankrupt) {
            view = 'BANKRUPT';
        } else if (this.state === STATES.BLIND_AUCTION) {
            view = 'BLIND_AUCTION';
        } else if (this.state === STATES.PAY_RENT && this.pendingRent && this.pendingRent.payerSlot === slot) {
            view = 'PAY_RENT_PROMPT';
        } else if (isMyTurn && this.state === STATES.TURN_START) {
            view = 'MY_TURN_ROLL';
        } else if (isMyTurn && this.state === STATES.ROLLING) {
            view = 'MY_TURN_ROLLING';
        } else if (isMyTurn && this.state === STATES.BUY_DECISION) {
            view = 'BUY_OR_AUCTION';
        } else if (isMyTurn && this.state === STATES.TURN_MANAGE) {
            view = 'TURN_MANAGE';
        }

        // Build list of other players & enemy properties for Trade / Secret Card targeting
        const otherPlayers = this.players
            .filter((o) => o.slot !== slot && !o.bankrupt)
            .map((o) => ({
                slot: o.slot,
                name: o.name,
                color: o.color,
                cash: o.cash,
                properties: this.getPlayerProperties(o.slot).map((pr) => ({
                    id: pr.id,
                    name: pr.name,
                    groupColor: pr.groupColor,
                    houses: pr.houses,
                    price: pr.price
                }))
            }));

        const incomingTrade = this.trade.pendingTrade && this.trade.pendingTrade.toSlot === slot
            ? this.trade.pendingTrade
            : null;
        const outgoingTrade = this.trade.pendingTrade && this.trade.pendingTrade.fromSlot === slot
            ? this.trade.pendingTrade
            : null;

        return {
            type: 'syncPlayer',
            view,
            cash: player.cash,
            properties: this.getPlayerProperties(slot),
            secretCards: player.secretCards,
            inJail: player.inJail,
            jailBail: JAIL_BAIL,
            timerSec: Math.ceil(this.state === STATES.BLIND_AUCTION ? this.auction.timer : this.stateTimer),
            context: {
                state: this.state,
                isMyTurn,
                currentTurnName: cur ? cur.name : '',
                currentTurnColor: cur ? cur.color : '#f59e0b',
                round: this.round,
                maxRounds: this.maxRounds,
                dice: [...this.dice],
                rolledDoubles: this.rolledDoublesThisTurn,
                tile: this.activeTile ? {
                    id: this.activeTile.id,
                    name: this.activeTile.name,
                    price: this.activeTile.price,
                    houseCost: this.activeTile.houseCost,
                    rent: this.activeTile.rent,
                    groupColor: getGroupColor(this.activeTile.group)
                } : null,
                auction: this.auction.getPublicSnapshot(),
                hasBidAuction: this.auction.hasSubmitted(slot),
                pendingRent: this.pendingRent && this.pendingRent.payerSlot === slot ? {
                    tileName: this.pendingRent.tile.name,
                    ownerName: this.playersBySlot[this.pendingRent.ownerSlot]?.name || '',
                    amount: this.pendingRent.amount,
                    rentFreeCard: player.secretCards.find((c) => c.type === 'rent_free') || null
                } : null,
                incomingTrade,
                outgoingTrade,
                otherPlayers,
                rankings: this.state === STATES.GAME_OVER
                    ? this.getRankings().map((r, i) => ({
                        rank: i + 1,
                        name: r.player.name,
                        total: r.worth.total,
                        isMe: r.player.slot === slot
                    }))
                    : null
            }
        };
    }

    syncAllPhones(force = false) {
        this.onSyncPhones(force);
    }
}
