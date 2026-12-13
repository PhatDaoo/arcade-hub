// Laser Freeze — PeerJS Host Manager (1..6 Slots) + BroadcastChannel Local Fallback + kickSlot

import { ARCADE_COLORS } from './player.js';
import { getLang, t } from './i18n.js';

export const KEYBOARD_LABELS = {
    1: 'kbP1',
    2: 'kbP2'
};

export class HostNetworkManager {
    constructor(callbacks = {}) {
        this.onSlotsChanged = callbacks.onSlotsChanged || (() => {});
        this.onJoystick = callbacks.onJoystick || (() => {});
        this.onAction = callbacks.onAction || (() => {});
        this.getSlotConfigs = callbacks.getSlotConfigs || (() => []);

        this.peer = null;
        this.hostId = null;
        this.localFallbackId = 'lf-' + Math.random().toString(36).slice(2, 8);
        this.connections = new Map(); // peerId -> adapter { peer, open, send(data), close() }
        this.playerMap = {};          // peerId -> slotNum (1..6)
        this.phoneConnected = {};     // slotNum -> boolean
        this.bcChannels = new Map();  // channelName -> BroadcastChannel

        for (let i = 1; i <= 6; i++) {
            this.phoneConnected[i] = false;
        }
    }

    init() {
        // 1. Immediately start local BroadcastChannel fallback so local tabs work without waiting
        this._openBroadcastChannel(this.localFallbackId);
        this._renderHostLink(this.localFallbackId, true);

        // 2. Also initialize PeerJS 1.5.1 for real phone WebRTC connections
        if (typeof window.Peer === 'undefined') {
            this.updateLobbyUI();
            return;
        }

        try {
            this.peer = new window.Peer();
        } catch (err) {
            console.warn('PeerJS init failed, using local BroadcastChannel fallback:', err);
            this.updateLobbyUI();
            return;
        }

        this.peer.on('open', (id) => {
            this.hostId = id;
            this._openBroadcastChannel(id);
            this._renderHostLink(id, false);
            this.updateLobbyUI();
        });

        this.peer.on('connection', (conn) => {
            this._attachPeerConnection(conn);
        });

        this.peer.on('error', (err) => {
            console.warn('PeerJS Host error (local BroadcastChannel still active):', err);
            this.updateLobbyUI();
        });
    }

    _openBroadcastChannel(roomId) {
        if (typeof window.BroadcastChannel === 'undefined') return;
        const name = `laser-freeze-rtc-${roomId}`;
        if (this.bcChannels.has(name)) return;

        const ch = new window.BroadcastChannel(name);
        ch.onmessage = (ev) => {
            const msg = ev.data;
            if (!msg || !msg._bc || msg.to !== 'host' || !msg.from) return;

            const clientId = msg.from;
            if (msg.payload?.type === 'bcDisconnect') {
                this._handleDisconnect(clientId);
                return;
            }

            let adapter = this.connections.get(clientId);
            if (!adapter) {
                adapter = {
                    peer: clientId,
                    open: true,
                    isLocal: true,
                    send: (data) => {
                        try {
                            ch.postMessage({ _bc: true, from: 'host', to: clientId, payload: data });
                        } catch (_) {}
                    },
                    close: () => {
                        adapter.open = false;
                    }
                };
                this.connections.set(clientId, adapter);
            }

            if (msg.payload?.type === 'bcHello') {
                adapter.send({
                    type: 'playersUpdate',
                    taken: this.getTakenSlots(),
                    meta: this.getSlotMetaList(),
                    lang: getLang()
                });
                return;
            }

            this._handleIncomingData(adapter, msg.payload);
        };
        this.bcChannels.set(name, ch);
    }

    _getControllerUrl(roomId) {
        const basePath = window.location.pathname.replace(/index\.html$/, '');
        const baseOrigin = window.location.origin + (basePath.endsWith('/') ? basePath : basePath + '/');
        return `${baseOrigin}controller.html?host=${encodeURIComponent(roomId)}&lang=${encodeURIComponent(getLang())}`;
    }

    _renderHostLink(roomId, isLocalOnly) {
        this._activeRoomId = roomId;
        this._isLocalOnly = isLocalOnly;
        const controllerUrl = this._getControllerUrl(roomId);

        const noteEl = document.getElementById('lobby-note');
        if (noteEl) {
            const prefix = isLocalOnly ? t('localFallbackReady') : t('scanOrOpen');
            noteEl.innerHTML = `${prefix} <a href="${controllerUrl}" target="_blank" rel="noopener">${t('openControllerTab')}</a>`;
        }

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
    }

    refreshLocalizedUI() {
        if (this._activeRoomId) {
            this._renderHostLink(this._activeRoomId, this._isLocalOnly);
        }
        this.updateLobbyUI();
        this.broadcastPlayersUpdate();
    }

    _attachPeerConnection(conn) {
        const adapter = {
            peer: conn.peer,
            get open() { return conn.open; },
            send: (data) => { if (conn.open) conn.send(data); },
            close: () => { try { conn.close(); } catch (_) {} }
        };
        this.connections.set(conn.peer, adapter);

        conn.on('open', () => {
            adapter.send({
                type: 'playersUpdate',
                taken: this.getTakenSlots(),
                meta: this.getSlotMetaList(),
                lang: getLang()
            });
        });

        conn.on('data', (data) => {
            this._handleIncomingData(adapter, data);
        });

        const onDrop = () => this._handleDisconnect(conn.peer);
        conn.on('close', onDrop);
        conn.on('error', onDrop);
    }

    _handleIncomingData(adapter, data) {
        if (!data || typeof data !== 'object') return;

        if (data.type === 'requestPlayer') {
            const slotNum = Number(data.slot ?? data.num);
            if (slotNum < 1 || slotNum > 6) return;

            const taken = this.getTakenSlots();
            const currentSlot = this.playerMap[adapter.peer];

            if (taken.includes(slotNum) && currentSlot !== slotNum) {
                adapter.send({
                    type: 'requestPlayerResponse',
                    success: false,
                    message: `P${slotNum} ${t('ctrlSlotTaken')}`
                });
                return;
            }

            if (currentSlot && currentSlot !== slotNum) {
                this.phoneConnected[currentSlot] = false;
                this.onJoystick(currentSlot, 0, 0);
            }

            this.playerMap[adapter.peer] = slotNum;
            this.phoneConnected[slotNum] = true;
            this.onJoystick(slotNum, 0, 0);

            const configs = this.getSlotConfigs();
            const slotCfg = configs.find((s) => s.slot === slotNum);
            if (slotCfg && slotCfg.type !== 'human') {
                slotCfg.type = 'human';
                if (slotCfg.name.startsWith('Bot ')) {
                    slotCfg.name = `Player ${slotNum}`;
                }
            }

            const colorHex = slotCfg ? ARCADE_COLORS[slotCfg.colorIndex].hex : '#0ea5e9';
            adapter.send({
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
        } else if (data.type === 'leaveSlot') {
            this.releaseConnectionSlot(adapter.peer);
        } else if (data.type === 'joystickVector') {
            const slotNum = this.playerMap[adapter.peer];
            if (slotNum) {
                const vx = Math.max(-1, Math.min(1, Number(data.vx) || 0));
                const vy = Math.max(-1, Math.min(1, Number(data.vy) || 0));
                this.onJoystick(slotNum, vx, vy);
            }
        } else if (data.type === 'action') {
            const slotNum = this.playerMap[adapter.peer];
            if (slotNum && data.btn === 'push') {
                this.onAction(slotNum, 'push', Boolean(data.pressed));
            }
        }
    }

    _handleDisconnect(peerId) {
        this.releaseConnectionSlot(peerId);
        this.connections.delete(peerId);
    }

    getTakenSlots() {
        return Object.values(this.playerMap);
    }

    isPhoneConnected(slotNum) {
        return Boolean(this.phoneConnected[slotNum]);
    }

    getSlotMetaList() {
        const configs = this.getSlotConfigs();
        return configs.map((c) => ({
            slot: c.slot,
            name: c.name,
            color: ARCADE_COLORS[c.colorIndex]?.hex || '#0ea5e9'
        }));
    }

    broadcast(data) {
        for (const conn of this.connections.values()) {
            if (conn && conn.open) {
                conn.send(data);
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
        for (const conn of this.connections.values()) {
            if (conn && conn.open && this.playerMap[conn.peer] === slotNum) {
                conn.send(data);
            }
        }
    }

    sendPlayerState(slotNum, state) {
        this.sendToSlot(slotNum, {
            type: 'playerState',
            alive: Boolean(state.alive),
            finished: Boolean(state.finished),
            light: state.light || 'green',
            pushCdPct: state.pushCdPct ?? 100,
            progressPct: state.progressPct ?? 0,
            score: state.score ?? 0,
            lang: getLang()
        });
    }

    sendHapticToSlot(slotNum, pattern = [40, 30, 80]) {
        this.sendToSlot(slotNum, {
            type: 'haptic',
            pattern
        });
    }

    broadcastHaptic(pattern = [35]) {
        this.broadcast({
            type: 'haptic',
            pattern
        });
    }

    kickSlot(slotNum) {
        for (const [peerId, s] of Object.entries(this.playerMap)) {
            if (s === slotNum) {
                const conn = this.connections.get(peerId);
                if (conn && conn.open) {
                    conn.send({ type: 'slotKicked' });
                }
                this.releaseConnectionSlot(peerId);
            }
        }
    }

    releaseConnectionSlot(peerId) {
        const slotNum = this.playerMap[peerId];
        if (slotNum) {
            delete this.playerMap[peerId];
            this.phoneConnected[slotNum] = false;
            this.onJoystick(slotNum, 0, 0);

            this.broadcastPlayersUpdate();
            this.updateLobbyUI();
            this.onSlotsChanged();
        }
    }

    updateLobbyUI() {
        if (typeof document === 'undefined') return;
        const takenSlots = this.getTakenSlots();
        const configs = this.getSlotConfigs();
        const miniList = [];

        for (let i = 1; i <= 6; i++) {
            const chipEl = document.getElementById(`lobby-slot-${i}`);
            if (!chipEl) continue;
            const cfg = configs.find((c) => c.slot === i);
            const colorHex = cfg ? ARCADE_COLORS[cfg.colorIndex].hex : '#0ea5e9';
            const kbText = KEYBOARD_LABELS[i] ? t(KEYBOARD_LABELS[i]) : t('kbPhoneOnly');

            if (takenSlots.includes(i)) {
                chipEl.classList.add('connected');
                chipEl.innerHTML = `
                    <span class="lobby-chip-left">
                        <span class="lobby-dot" style="background:${colorHex}"></span>
                        <strong>P${i}</strong>
                        <span class="lobby-kb">${t('phoneBadge')}</span>
                    </span>
                    <button type="button" class="lobby-kick-btn" data-kick="${i}" title="${t('kickTitle')}">X</button>
                `;
                const kickBtn = chipEl.querySelector('.lobby-kick-btn');
                if (kickBtn) {
                    kickBtn.addEventListener('click', (e) => {
                        e.stopPropagation();
                        this.kickSlot(i);
                    });
                }
                miniList.push(`P${i}`);
            } else {
                chipEl.classList.remove('connected');
                chipEl.innerHTML = `
                    <span class="lobby-chip-left">
                        <span class="lobby-dot"></span>
                        <strong>P${i}</strong>
                        <span class="lobby-kb">${kbText}</span>
                    </span>
                `;
            }
        }

        const miniStatusEl = document.getElementById('mini-lobby-status');
        if (miniStatusEl) {
            if (miniList.length > 0) {
                miniStatusEl.innerHTML = `${t('connectedPhones')} <span style="color:#4ade80">${miniList.join(', ')}</span>`;
            } else {
                miniStatusEl.textContent = t('waitingPhones');
            }
        }
    }
}
