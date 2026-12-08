// Turbo Monopoly — Blind Auction Manager (10s secret bids, simultaneous TV reveal)

export const AUCTION_DURATION_SEC = 10;
export const AUCTION_REVEAL_SEC = 3.4;

export class BlindAuctionManager {
    constructor() {
        this.active = false;
        this.phase = 'idle'; // 'bidding' | 'reveal'
        this.tile = null;
        this.minBid = 20;
        this.timer = 0;
        this.bids = {}; // slot -> { amount: number | null, lockedAt: number }
        this.eligibleSlots = [];
        this.result = null;
        this.seq = 0;
    }

    start(tile, players) {
        this.active = true;
        this.phase = 'bidding';
        this.tile = tile;
        this.minBid = Math.max(20, Math.floor((tile.price || 60) * 0.25));
        this.timer = AUCTION_DURATION_SEC;
        this.bids = {};
        this.result = null;
        this.seq = 0;
        this.eligibleSlots = players.filter((p) => !p.bankrupt).map((p) => p.slot);

        // Schedule bot bids automatically with slight random delay
        for (const p of players) {
            if (!p.bankrupt && p.type === 'bot') {
                const maxWilling = Math.min(
                    p.cash - 100,
                    Math.floor((tile.price || 100) * (0.7 + Math.random() * 0.55))
                );
                let bidAmount = null;
                if (maxWilling >= this.minBid) {
                    bidAmount = Math.max(this.minBid, Math.floor(maxWilling / 10) * 10);
                }
                const delay = 1.2 + Math.random() * 3.8;
                this.bids[p.slot] = {
                    pendingBot: true,
                    botDelay: delay,
                    botAmount: bidAmount
                };
            }
        }
    }

    submitBid(slot, amount, playerCash) {
        if (!this.active || this.phase !== 'bidding') return false;
        if (!this.eligibleSlots.includes(slot)) return false;

        let cleanAmount = null;
        if (amount !== null && amount !== undefined && Number(amount) > 0) {
            const num = Math.floor(Number(amount));
            if (num >= this.minBid && num <= playerCash) {
                cleanAmount = num;
            } else if (num > playerCash && playerCash >= this.minBid) {
                cleanAmount = playerCash;
            }
        }

        this.bids[slot] = {
            amount: cleanAmount,
            locked: true,
            lockedAt: ++this.seq
        };
        return true;
    }

    hasSubmitted(slot) {
        const entry = this.bids[slot];
        return Boolean(entry && entry.locked);
    }

    allSubmitted() {
        return this.eligibleSlots.every((slot) => this.hasSubmitted(slot));
    }

    update(dt, playersBySlot) {
        if (!this.active) return null;

        if (this.phase === 'bidding') {
            // Process pending bot bids
            for (const slot of this.eligibleSlots) {
                const entry = this.bids[slot];
                if (entry && entry.pendingBot) {
                    entry.botDelay -= dt;
                    if (entry.botDelay <= 0) {
                        const p = playersBySlot[slot];
                        this.submitBid(slot, entry.botAmount, p ? p.cash : 0);
                    }
                }
            }

            this.timer = Math.max(0, this.timer - dt);
            if (this.timer <= 0 || this.allSubmitted()) {
                this.resolveReveal();
                return { event: 'reveal', result: this.result };
            }
        } else if (this.phase === 'reveal') {
            this.timer = Math.max(0, this.timer - dt);
            if (this.timer <= 0) {
                const finalResult = this.result;
                this.reset();
                return { event: 'finished', result: finalResult };
            }
        }

        return null;
    }

    resolveReveal() {
        this.phase = 'reveal';
        this.timer = AUCTION_REVEAL_SEC;

        const entries = this.eligibleSlots.map((slot) => {
            const b = this.bids[slot];
            const amt = b && b.locked && b.amount ? b.amount : null;
            return {
                slot,
                amount: amt,
                lockedAt: b && b.locked ? b.lockedAt : 9999
            };
        });

        const valid = entries.filter((e) => e.amount !== null && e.amount >= this.minBid);
        valid.sort((a, b) => {
            if (b.amount !== a.amount) return b.amount - a.amount;
            return a.lockedAt - b.lockedAt; // Earliest lock wins ties!
        });

        const winner = valid.length > 0 ? valid[0] : null;
        const isTieBreak = valid.length > 1 && valid[0].amount === valid[1].amount;

        this.result = {
            tile: this.tile,
            winnerSlot: winner ? winner.slot : null,
            winningBid: winner ? winner.amount : 0,
            isTieBreak,
            entries
        };
    }

    getPublicSnapshot() {
        if (!this.active) return null;
        return {
            phase: this.phase,
            tile: this.tile,
            minBid: this.minBid,
            timer: Math.ceil(this.timer),
            eligibleSlots: this.eligibleSlots,
            submittedSlots: this.eligibleSlots.filter((s) => this.hasSubmitted(s)),
            result: this.phase === 'reveal' ? this.result : null
        };
    }

    reset() {
        this.active = false;
        this.phase = 'idle';
        this.tile = null;
        this.bids = {};
        this.eligibleSlots = [];
        this.result = null;
    }
}
