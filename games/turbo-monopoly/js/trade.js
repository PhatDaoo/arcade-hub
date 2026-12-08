// Turbo Monopoly — Player-to-Player Trade Manager

import { getTileById } from './board-data.js';

let tradeUid = 1;

export class TradeManager {
    constructor() {
        this.pendingTrade = null;
    }

    createProposal(fromPlayer, toPlayer, payload, tileStates) {
        if (!fromPlayer || !toPlayer || fromPlayer.slot === toPlayer.slot) {
            return { ok: false, error: 'Người nhận giao dịch không hợp lệ.' };
        }
        if (fromPlayer.bankrupt || toPlayer.bankrupt) {
            return { ok: false, error: 'Không thể giao dịch với người đã phá sản.' };
        }

        const offerCash = Math.max(0, Math.floor(Number(payload.offerCash) || 0));
        const requestCash = Math.max(0, Math.floor(Number(payload.requestCash) || 0));
        const offerTileIds = Array.isArray(payload.offerTileIds) ? payload.offerTileIds.map(Number) : [];
        const requestTileIds = Array.isArray(payload.requestTileIds) ? payload.requestTileIds.map(Number) : [];

        if (offerCash > fromPlayer.cash) {
            return { ok: false, error: 'Bạn không đủ tiền mặt để đề nghị.' };
        }
        if (requestCash > toPlayer.cash) {
            return { ok: false, error: 'Đối phương không đủ tiền mặt.' };
        }
        if (offerCash === 0 && requestCash === 0 && offerTileIds.length === 0 && requestTileIds.length === 0) {
            return { ok: false, error: 'Đề nghị giao dịch đang trống.' };
        }

        // Validate ownership and no houses on traded properties
        for (const tid of offerTileIds) {
            const st = tileStates[tid];
            if (!st || st.owner !== fromPlayer.slot) {
                return { ok: false, error: 'Bạn không sở hữu ô đất đã chọn.' };
            }
            if (st.houses > 0) {
                return { ok: false, error: 'Hãy bán nhà trước khi giao dịch ô đất.' };
            }
        }
        for (const tid of requestTileIds) {
            const st = tileStates[tid];
            if (!st || st.owner !== toPlayer.slot) {
                return { ok: false, error: 'Đối phương không sở hữu ô đất đã chọn.' };
            }
            if (st.houses > 0) {
                return { ok: false, error: 'Không thể giao dịch ô đất đang có nhà.' };
            }
        }

        this.pendingTrade = {
            id: `tr_${tradeUid++}`,
            fromSlot: fromPlayer.slot,
            fromName: fromPlayer.name,
            toSlot: toPlayer.slot,
            toName: toPlayer.name,
            offerCash,
            requestCash,
            offerTileIds,
            requestTileIds,
            offerTileNames: offerTileIds.map((id) => getTileById(id)?.name || `#${id}`),
            requestTileNames: requestTileIds.map((id) => getTileById(id)?.name || `#${id}`),
            createdAt: Date.now()
        };

        return { ok: true, trade: this.pendingTrade };
    }

    evaluateForBot(trade) {
        // Bot accepts if incoming value >= 95% of outgoing value
        const incomingVal = trade.offerCash + trade.offerTileIds.reduce((s, id) => s + (getTileById(id)?.price || 0), 0);
        const outgoingVal = trade.requestCash + trade.requestTileIds.reduce((s, id) => s + (getTileById(id)?.price || 0), 0);
        return incomingVal >= outgoingVal * 0.95;
    }

    executePending(playersBySlot, tileStates) {
        const tr = this.pendingTrade;
        if (!tr) return { ok: false, error: 'Không có giao dịch chờ duyệt.' };

        const fromP = playersBySlot[tr.fromSlot];
        const toP = playersBySlot[tr.toSlot];
        if (!fromP || !toP || fromP.bankrupt || toP.bankrupt) {
            this.pendingTrade = null;
            return { ok: false, error: 'Người chơi không còn hợp lệ.' };
        }
        if (fromP.cash < tr.offerCash || toP.cash < tr.requestCash) {
            this.pendingTrade = null;
            return { ok: false, error: 'Tiền mặt đã thay đổi, giao dịch bị hủy.' };
        }

        // Re-validate ownership and ensure no houses were built while trade was pending
        for (const tid of tr.offerTileIds) {
            const st = tileStates[tid];
            if (!st || st.owner !== fromP.slot || st.houses > 0) {
                this.pendingTrade = null;
                return { ok: false, error: 'Tài sản đề nghị đã thay đổi, giao dịch bị hủy.' };
            }
        }
        for (const tid of tr.requestTileIds) {
            const st = tileStates[tid];
            if (!st || st.owner !== toP.slot || st.houses > 0) {
                this.pendingTrade = null;
                return { ok: false, error: 'Tài sản yêu cầu đã thay đổi, giao dịch bị hủy.' };
            }
        }

        // Transfer cash
        fromP.cash = fromP.cash - tr.offerCash + tr.requestCash;
        toP.cash = toP.cash - tr.requestCash + tr.offerCash;

        // Transfer tiles
        for (const tid of tr.offerTileIds) {
            if (tileStates[tid] && tileStates[tid].owner === fromP.slot) {
                tileStates[tid].owner = toP.slot;
            }
        }
        for (const tid of tr.requestTileIds) {
            if (tileStates[tid] && tileStates[tid].owner === toP.slot) {
                tileStates[tid].owner = fromP.slot;
            }
        }

        const completed = tr;
        this.pendingTrade = null;
        return { ok: true, trade: completed };
    }

    clear() {
        const prev = this.pendingTrade;
        this.pendingTrade = null;
        return prev;
    }
}
