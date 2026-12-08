// Host WebRTC (PeerJS 1.5.1) Manager + Same-Browser BroadcastChannel Fallback
// Supports 1..6 Slots with strict per-slot private messaging (sendToSlot)

import { getLang, t } from './i18n.js';

export const SLOT_COLORS = [
    '#0ea5e9', // P1 Sky Blue
    '#f59e0b', // P2 Amber
    '#22c55e', // P3 Emerald
    '#ef4444', // P4 Crimson
    '#a855f7', // P5 Violet
    '#ec4899'  // P6 Rose
];

export class HostNetworkManager {
    constructor(callbacks = {}) {
        this.onSlotsChanged = callbacks.onSlotsChanged || (() => {});
        this.getSlotConfigs = callbacks.getSlotConfigs || (() => []);
        this.onJoystickVector = callbacks.onJoystickVector || (() => {});
        this.onTaskHold = callbacks.onTaskHold || (() => {});
        this.onPlayerAction = callbacks.onPlayerAction || (() => {});
        this.onSniperDelta = callbacks.onSniperDelta || (() => {});
        this.onSniperAction = callbacks.onSniperAction || (() => {});
        this.onSlotReconnected = callbacks.onSlotReconnected || (() => {});
        this.isMatchRunning = callbacks.isMatchRunning || (() => false);

        this.peer = null;
        this.hostId = null;
        this.connections = []; // PeerJS DataConnections
        this.localChannel = null;
        this.localPeers = new Set(); // virtual peerIds connected via BroadcastChannel
        this.playerMap = {}; // peerId -> slotNum (1..6)
        this._peerReady = false;
        this._controllerUrl = null;
        this._isLocalOnly = false;
    }

    init() {
        const noteEl = document.getElementById('lobby-note');

        // Start a local fallback timer so even offline / firewalled environments still get a working local link
        const fallbackTimer = setTimeout(() => {
            if (!this._peerReady) {
                this.activateHostId('local-room', true);
            }
        }, 2800);

        if (typeof window.Peer === 'undefined') {
            clearTimeout(fallbackTimer);
            this.activateHostId('local-room', true);
            return;
        }

        try {
            this.peer = new window.Peer();
        } catch (err) {
            clearTimeout(fallbackTimer);
            this.activateHostId('local-room', true);
            return;
        }

        this.peer.on('open', (id) => {
            clearTimeout(fallbackTimer);
            this._peerReady = true;
            this.activateHostId(id, false);
        });

        this.peer.on('connection', (conn) => {
            this.handlePeerConnection(conn);
        });

        this.peer.on('error', (err) => {
            console.warn('PeerJS Host warning:', err);
            if (!this._peerReady) {
                clearTimeout(fallbackTimer);
                this.activateHostId('local-room', true);
            } else if (noteEl) {
                noteEl.textContent = `P2P Warning: ${err.type || 'connection'}`;
            }
        });
    }

    activateHostId(id, isLocalOnly) {
        if (this.hostId === id) return;
        this.hostId = id;

        // Open same-origin BroadcastChannel as instant local transport alongside PeerJS
        if (typeof window.BroadcastChannel !== 'undefined') {
            if (this.localChannel) {
                try { this.localChannel.close(); } catch (_) {}
            }
            this.localChannel = new window.BroadcastChannel(`hidden-crowd-${id}`);
            this.localChannel.onmessage = (ev) => {
                const msg = ev.data;
                if (!msg || msg.to !== 'host' || !msg.from) return;
                this.handleLocalMessage(msg.from, msg.payload);
            };
        }

        const basePath = window.location.pathname.replace(/index\.html$/, '');
        const baseOrigin = window.location.origin + (basePath.endsWith('/') ? basePath : basePath + '/');
        const controllerUrl = `${baseOrigin}controller.html?host=${encodeURIComponent(id)}`;
        this._controllerUrl = controllerUrl;
        this._isLocalOnly = isLocalOnly;

        this.refreshLobbyNote();

        const qrContainer = document.getElementById('qr-container');
        const qrCodeEl = document.getElementById('qrcode');
        if (qrContainer && qrCodeEl && typeof window.QRCode !== 'undefined') {
            qrContainer.style.display = 'flex';
            qrCodeEl.innerHTML = '';
            new window.QRCode(qrCodeEl, {
                text: controllerUrl,
                width: 96,
                height: 96,
                colorDark: '#000000',
                colorLight: '#ffffff',
                correctLevel: window.QRCode.CorrectLevel.L
            });
        }

        this.updateLobbyUI();
    }

    refreshLobbyNote() {
        const noteEl = document.getElementById('lobby-note');
        if (!noteEl) return;
        if (!this._controllerUrl) {
            noteEl.textContent = t('lobbyStarting');
            return;
        }
        const modeTag = this._isLocalOnly ? t('lobbyLocalTag') : '';
        noteEl.innerHTML = `${t('lobbyScanOr')} <a href="${this._controllerUrl}" target="_blank" rel="noopener">${t('lobbyOpenTab')}</a>${modeTag}`;
    }

    broadcastLangUpdate(lang = getLang()) {
        this.broadcast({ type: 'langUpdate', lang });
    }

    getTakenSlots() {
        return Object.values(this.playerMap);
    }

    isSlotConnected(slotNum) {
        return this.getTakenSlots().includes(slotNum);
    }

    getSlotMetaList() {
        const configs = this.getSlotConfigs();
        return configs.map((c) => ({
            slot: c.slot,
            name: c.name,
            color: SLOT_COLORS[(c.slot - 1) % SLOT_COLORS.length]
        }));
    }

    sendToPeer(peerId, data) {
        // PeerJS connection
        const conn = this.connections.find((c) => c.peer === peerId);
        if (conn && conn.open) {
            conn.send(data);
            return;
        }
        // BroadcastChannel local peer
        if (this.localChannel && this.localPeers.has(peerId)) {
            this.localChannel.postMessage({ from: 'host', to: peerId, payload: data });
        }
    }

    broadcast(data) {
        for (const conn of this.connections) {
            if (conn && conn.open) {
                conn.send(data);
            }
        }
        if (this.localChannel) {
            for (const peerId of this.localPeers) {
                this.localChannel.postMessage({ from: 'host', to: peerId, payload: data });
            }
        }
    }

    broadcastPlayersUpdate() {
        this.broadcast({
            type: 'playersUpdate',
            taken: this.getTakenSlots(),
            meta: this.getSlotMetaList(),
            lang: getLang()
        });
    }

    /**
     * Strictly delivers secret payload ONLY to the controller assigned to `slotNum`.
     */
    sendToSlot(slotNum, data) {
        for (const [peerId, assignedSlot] of Object.entries(this.playerMap)) {
            if (assignedSlot === slotNum) {
                this.sendToPeer(peerId, data);
            }
        }
    }

    sendHapticToSlot(slotNum, pattern = [40, 30, 80]) {
        this.sendToSlot(slotNum, {
            type: 'haptic',
            pattern
        });
    }

    handlePeerConnection(conn) {
        this.connections.push(conn);

        conn.on('open', () => {
            conn.send({
                type: 'playersUpdate',
                taken: this.getTakenSlots(),
                meta: this.getSlotMetaList(),
                lang: getLang()
            });
        });

        conn.on('data', (data) => {
            this.handleIncomingData(conn.peer, data);
        });

        const handleDisconnect = () => {
            this.releaseConnectionSlot(conn.peer);
            this.connections = this.connections.filter((c) => c.peer !== conn.peer);
        };

        conn.on('close', handleDisconnect);
        conn.on('error', handleDisconnect);
    }

    handleLocalMessage(peerId, data) {
        if (!data || typeof data !== 'object') return;
        if (data.type === 'localHello') {
            this.localPeers.add(peerId);
            this.sendToPeer(peerId, {
                type: 'playersUpdate',
                taken: this.getTakenSlots(),
                meta: this.getSlotMetaList(),
                lang: getLang()
            });
            return;
        }
        if (data.type === 'localBye') {
            this.releaseConnectionSlot(peerId);
            this.localPeers.delete(peerId);
            return;
        }
        if (!this.localPeers.has(peerId)) {
            this.localPeers.add(peerId);
        }
        this.handleIncomingData(peerId, data);
    }

    kickSlot(slotNum) {
        for (const [peerId, s] of Object.entries(this.playerMap)) {
            if (s === slotNum) {
                this.sendToPeer(peerId, { type: 'slotKicked' });
                this.releaseConnectionSlot(peerId);
            }
        }
    }

    handleIncomingData(peerId, data) {
        if (!data || typeof data !== 'object') return;

        if (data.type === 'requestPlayer') {
            const slotNum = Number(data.slot ?? data.num);
            if (slotNum < 1 || slotNum > 6) return;

            const taken = this.getTakenSlots();
            const currentSlotOfThisPeer = this.playerMap[peerId];

            if (taken.includes(slotNum) && currentSlotOfThisPeer !== slotNum) {
                this.sendToPeer(peerId, {
                    type: 'requestPlayerResponse',
                    success: false,
                    message: t('ctrlSlotTakenAlert', { slot: slotNum })
                });
                return;
            }

            const configs = this.getSlotConfigs();
            const slotCfg = configs.find((s) => s.slot === slotNum);
            if (this.isMatchRunning() && (!slotCfg || slotCfg.type !== 'human')) {
                this.sendToPeer(peerId, {
                    type: 'requestPlayerResponse',
                    success: false,
                    message: 'Slot này không khả dụng khi trận đang diễn ra!'
                });
                return;
            }

            if (currentSlotOfThisPeer && currentSlotOfThisPeer !== slotNum) {
                this.onJoystickVector(currentSlotOfThisPeer, 0, 0);
                this.onTaskHold(currentSlotOfThisPeer, false);
            }

            this.playerMap[peerId] = slotNum;

            if (slotCfg && slotCfg.type !== 'human') {
                slotCfg.type = 'human';
                if (slotCfg.name.startsWith('Bot ')) {
                    slotCfg.name = `Player ${slotNum}`;
                }
            }

            const colorHex = SLOT_COLORS[(slotNum - 1) % SLOT_COLORS.length];
            this.sendToPeer(peerId, {
                type: 'requestPlayerResponse',
                success: true,
                slot: slotNum,
                name: slotCfg ? slotCfg.name : `Player ${slotNum}`,
                color: colorHex
            });

            this.broadcastPlayersUpdate();
            this.updateLobbyUI();
            this.onSlotsChanged();
            this.onSlotReconnected(slotNum);
            return;
        }

        if (data.type === 'leaveSlot') {
            this.releaseConnectionSlot(peerId);
            return;
        }

        const slotNum = this.playerMap[peerId];
        if (!slotNum) return;

        if (data.type === 'joystickVector') {
            const vx = Math.max(-1, Math.min(1, Number(data.vx) || 0));
            const vy = Math.max(-1, Math.min(1, Number(data.vy) || 0));
            this.onJoystickVector(slotNum, vx, vy);
        } else if (data.type === 'taskHold') {
            this.onTaskHold(slotNum, !!data.holding);
        } else if (data.type === 'action') {
            if (data.action === 'strike' || data.action === 'smoke') {
                this.onPlayerAction(slotNum, data.action);
            } else if (data.type === 'action' && (data.kind === 'strike' || data.kind === 'smoke')) {
                this.onPlayerAction(slotNum, data.kind);
            } else if (typeof data.value === 'string') {
                this.onPlayerAction(slotNum, data.value);
            }
        } else if (data.type === 'sniperDelta') {
            const dx = Number(data.dx) || 0;
            const dy = Number(data.dy) || 0;
            this.onSniperDelta(slotNum, dx, dy);
        } else if (data.type === 'sniperAction') {
            const act = data.action || data.kind || data.value;
            if (act === 'shoot' || act === 'mark' || act === 'zoom') {
                this.onSniperAction(slotNum, act);
            }
        }
    }

    releaseConnectionSlot(peerId) {
        const slotNum = this.playerMap[peerId];
        if (slotNum) {
            delete this.playerMap[peerId];
            this.onJoystickVector(slotNum, 0, 0);
            this.onTaskHold(slotNum, false);
            this.broadcastPlayersUpdate();
            this.updateLobbyUI();
            this.onSlotsChanged();
        }
    }

    updateLobbyUI() {
        if (typeof document === 'undefined') return;
        const takenSlots = this.getTakenSlots();
        const miniList = [];

        for (let i = 1; i <= 6; i++) {
            const chipEl = document.getElementById(`lobby-slot-${i}`);
            if (!chipEl) continue;
            const colorHex = SLOT_COLORS[(i - 1) % SLOT_COLORS.length];
            if (takenSlots.includes(i)) {
                chipEl.classList.add('connected');
                chipEl.innerHTML = `<span class="lobby-dot" style="background:${colorHex}"></span><strong>P${i}</strong> <span class="lobby-kb">PHONE</span>`;
                miniList.push(`P${i}`);
            } else {
                chipEl.classList.remove('connected');
                chipEl.innerHTML = `<span class="lobby-dot"></span><strong>P${i}</strong> <span class="lobby-kb">OPEN</span>`;
            }
        }

        const miniStatusEl = document.getElementById('mini-lobby-status');
        if (miniStatusEl) {
            if (miniList.length > 0) {
                miniStatusEl.innerHTML = `${t('lobbyConnected')} <span style="color:#4ade80">${miniList.join(', ')}</span>`;
            } else {
                miniStatusEl.textContent = t('lobbyWaiting');
            }
        }
    }
}
