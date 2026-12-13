// Host WebRTC (PeerJS 1.5.1) Manager + Same-Browser BroadcastChannel Fallback
// Supports 1..6 Slots, kickSlot, and exact Crown Keep WebRTC protocol

import { getLang, t } from './i18n.js';
import { PLAYER_COLORS } from './player.js';

export class HostNetworkManager {
    constructor(callbacks = {}) {
        this.onSlotsChanged = callbacks.onSlotsChanged || (() => {});
        this.getSlotConfigs = callbacks.getSlotConfigs || (() => []);
        this.onJoystickVector = callbacks.onJoystickVector || (() => {});
        this.onPlayerAction = callbacks.onPlayerAction || (() => {});
        this.onSlotReconnected = callbacks.onSlotReconnected || (() => {});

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

        const fallbackTimer = setTimeout(() => {
            if (!this._peerReady) {
                this.activateHostId('local-room', true);
            }
        }, 2600);

        if (typeof window.Peer === 'undefined') {
            clearTimeout(fallbackTimer);
            this.activateHostId('local-room', true);
            return;
        }

        try {
            this.peer = new window.Peer();
        } catch (_) {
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

        if (typeof window.BroadcastChannel !== 'undefined') {
            if (this.localChannel) {
                try { this.localChannel.close(); } catch (_) {}
            }
            this.localChannel = new window.BroadcastChannel(`crown-keep-${id}`);
            this.localChannel.onmessage = (ev) => {
                const msg = ev.data;
                if (!msg || msg.to !== 'host' || !msg.from) return;
                this.handleLocalMessage(msg.from, msg.payload);
            };
        }

        const basePath = window.location.pathname.replace(/index\.html$/, '');
        const baseOrigin = window.location.origin + (basePath.endsWith('/') ? basePath : basePath + '/');
        const langParam = encodeURIComponent(getLang());
        const controllerUrl = `${baseOrigin}controller.html?host=${encodeURIComponent(id)}&lang=${langParam}`;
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
            color: PLAYER_COLORS[(c.slot - 1) % PLAYER_COLORS.length]
        }));
    }

    sendToPeer(peerId, data) {
        const conn = this.connections.find((c) => c.peer === peerId);
        if (conn && conn.open) {
            conn.send(data);
            return;
        }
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

    sendToSlot(slotNum, data) {
        for (const [peerId, assignedSlot] of Object.entries(this.playerMap)) {
            if (assignedSlot === slotNum) {
                this.sendToPeer(peerId, data);
            }
        }
    }

    sendPlayerState(slotNum, { hasCrown, overtime, dashCdPct, score, rank }) {
        this.sendToSlot(slotNum, {
            type: 'playerState',
            hasCrown: Boolean(hasCrown),
            overtime: Boolean(overtime),
            dashCdPct: Number(dashCdPct) || 0,
            score: Math.floor(score || 0),
            rank: Number(rank) || 1,
            lang: getLang()
        });
    }

    sendHapticToSlot(slotNum, pattern = [40, 30, 80]) {
        this.sendToSlot(slotNum, {
            type: 'haptic',
            pattern
        });
    }

    kickSlot(slotNum) {
        const targetPeers = Object.entries(this.playerMap)
            .filter(([, s]) => s === slotNum)
            .map(([peerId]) => peerId);

        for (const peerId of targetPeers) {
            this.sendToPeer(peerId, { type: 'slotKicked' });
            this.releaseConnectionSlot(peerId);
        }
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
        this.localPeers.add(peerId);
        this.handleIncomingData(peerId, data);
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

            if (currentSlotOfThisPeer && currentSlotOfThisPeer !== slotNum) {
                this.onJoystickVector(currentSlotOfThisPeer, 0, 0);
            }

            this.playerMap[peerId] = slotNum;

            const configs = this.getSlotConfigs();
            const slotCfg = configs.find((s) => s.slot === slotNum);
            if (slotCfg && slotCfg.type !== 'human') {
                slotCfg.type = 'human';
                if (slotCfg.name.startsWith('Bot ')) {
                    slotCfg.name = `Player ${slotNum}`;
                }
            }

            const colorHex = PLAYER_COLORS[(slotNum - 1) % PLAYER_COLORS.length];
            this.sendToPeer(peerId, {
                type: 'requestPlayerResponse',
                success: true,
                slot: slotNum,
                name: slotCfg ? slotCfg.name : `Player ${slotNum}`,
                color: colorHex,
                lang: getLang()
            });

            this.broadcastPlayersUpdate();
            this.updateLobbyUI();
            this.onSlotsChanged();
            this.onSlotReconnected(slotNum);
        } else if (data.type === 'leaveSlot') {
            this.releaseConnectionSlot(peerId);
        } else if (data.type === 'joystickVector') {
            const slotNum = this.playerMap[peerId];
            if (slotNum) {
                const vx = Math.max(-1, Math.min(1, Number(data.vx) || 0));
                const vy = Math.max(-1, Math.min(1, Number(data.vy) || 0));
                this.onJoystickVector(slotNum, vx, vy);
            }
        } else if (data.type === 'action') {
            const slotNum = this.playerMap[peerId];
            if (slotNum && data.btn) {
                this.onPlayerAction(slotNum, String(data.btn), Boolean(data.pressed));
            }
        }
    }

    releaseConnectionSlot(peerId) {
        const slotNum = this.playerMap[peerId];
        if (!slotNum) return;
        delete this.playerMap[peerId];
        this.onJoystickVector(slotNum, 0, 0);
        this.broadcastPlayersUpdate();
        this.updateLobbyUI();
        this.onSlotsChanged();
    }

    updateLobbyUI() {
        const taken = this.getTakenSlots();
        for (let i = 1; i <= 6; i++) {
            const chip = document.getElementById(`lobby-slot-${i}`);
            if (!chip) continue;
            const connected = taken.includes(i);
            const col = PLAYER_COLORS[(i - 1) % PLAYER_COLORS.length];
            chip.classList.toggle('connected', connected);
            chip.innerHTML = `<span class="lobby-dot" style="background:${connected ? col : '#4b5568'}"></span>P${i}`;
        }

        const miniEl = document.getElementById('mini-lobby-status');
        if (miniEl) {
            if (taken.length === 0) {
                miniEl.textContent = t('lobbyWaiting');
            } else {
                const list = [...taken].sort((a, b) => a - b).map((s) => `P${s}`).join(', ');
                miniEl.textContent = `${t('lobbyConnected')} ${list}`;
            }
        }
    }
}
