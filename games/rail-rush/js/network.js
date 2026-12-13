// Rail Rush — Host Network Manager (PeerJS 1.5.1 + BroadcastChannel local fallback, Slots 1..6)

import { ARCADE_COLORS } from './player.js';
import { getLang, t } from './i18n.js';

export const LOCAL_CHANNEL_NAME = 'rail-rush-local-v1';

export const KEYBOARD_LABELS = {
    1: 'WASD + SPACE',
    2: 'ARROWS + ENTER',
    3: 'IJKL + U',
    4: 'PHONE',
    5: 'PHONE',
    6: 'PHONE'
};

export class HostNetworkManager {
    constructor(callbacks = {}) {
        this.onSlotsChanged = callbacks.onSlotsChanged || (() => {});
        this.getSlotConfigs = callbacks.getSlotConfigs || (() => []);

        this.peer = null;
        this.hostId = null;
        this.controllerUrl = null;
        this.isOfflineFallback = false;

        this.connections = new Map(); // peerId -> { transport: 'peer'|'local', conn }
        this.playerMap = {}; // peerId -> slotNum (1..6)
        this.localChannel = null;

        // Per-slot phone input state (1..6)
        this.phoneState = {};
        for (let s = 1; s <= 6; s++) {
            this.phoneState[s] = {
                connected: false,
                vx: 0,
                vy: 0,
                shoveDown: false,
                shoveQueued: false
            };
        }
    }

    init() {
        this._initLocalChannel();

        const noteEl = document.getElementById('lobby-note');
        if (noteEl) noteEl.textContent = t('startingHost');

        if (typeof window.Peer === 'undefined') {
            this._activateLocalFallback();
            return;
        }

        // Fallback timer if PeerJS broker is unreachable on local/offline network
        const fallbackTimer = setTimeout(() => {
            if (!this.hostId) {
                this._activateLocalFallback();
            }
        }, 3200);

        try {
            this.peer = new window.Peer();
        } catch (err) {
            clearTimeout(fallbackTimer);
            this._activateLocalFallback();
            return;
        }

        this.peer.on('open', (id) => {
            clearTimeout(fallbackTimer);
            this.isOfflineFallback = false;
            this._setHostReady(id);
        });

        this.peer.on('connection', (conn) => {
            this._handlePeerConnection(conn);
        });

        this.peer.on('error', (err) => {
            console.warn('PeerJS Host error:', err);
            if (!this.hostId) {
                clearTimeout(fallbackTimer);
                this._activateLocalFallback();
            }
        });
    }

    _initLocalChannel() {
        if (typeof window.BroadcastChannel === 'undefined') return;
        try {
            this.localChannel = new window.BroadcastChannel(LOCAL_CHANNEL_NAME);
            this.localChannel.onmessage = (ev) => {
                const msg = ev.data;
                if (!msg || typeof msg !== 'object') return;
                if (msg.to !== 'host') return;
                if (this.hostId && msg.hostId && msg.hostId !== this.hostId) return;

                const peerId = msg.from;
                if (!peerId) return;

                if (msg.type === 'localJoin') {
                    this.connections.set(peerId, { transport: 'local', conn: null });
                    this._sendToPeer(peerId, {
                        type: 'playersUpdate',
                        taken: this.getTakenSlots(),
                        meta: this.getSlotMetaList(),
                        lang: getLang()
                    });
                    return;
                }
                if (msg.type === 'localLeave') {
                    this.releaseConnectionSlot(peerId);
                    this.connections.delete(peerId);
                    return;
                }
                if (!this.connections.has(peerId)) {
                    this.connections.set(peerId, { transport: 'local', conn: null });
                }
                this._handleIncomingData(peerId, msg.payload);
            };
        } catch (_) {
            this.localChannel = null;
        }
    }

    _activateLocalFallback() {
        if (this.hostId) return;
        this.isOfflineFallback = true;
        const localId = `local-${Math.random().toString(36).slice(2, 8)}`;
        this._setHostReady(localId);
    }

    _setHostReady(id) {
        this.hostId = id;
        const basePath = window.location.pathname.replace(/index\.html$/, '');
        const baseOrigin = window.location.origin + (basePath.endsWith('/') ? basePath : basePath + '/');
        this.controllerUrl = `${baseOrigin}controller.html?host=${encodeURIComponent(id)}&lang=${encodeURIComponent(getLang())}`;

        this._renderLobbyLinkAndQR();
        this.updateLobbyUI();
    }

    _renderLobbyLinkAndQR() {
        if (!this.hostId) return;
        const basePath = window.location.pathname.replace(/index\.html$/, '');
        const baseOrigin = window.location.origin + (basePath.endsWith('/') ? basePath : basePath + '/');
        this.controllerUrl = `${baseOrigin}controller.html?host=${encodeURIComponent(this.hostId)}&lang=${encodeURIComponent(getLang())}`;

        const noteEl = document.getElementById('lobby-note');
        if (noteEl) {
            const key = this.isOfflineFallback ? 'offlineLocal' : 'scanOrOpen';
            noteEl.innerHTML = t(key, { url: this.controllerUrl });
        }

        const qrContainer = document.getElementById('qr-container');
        const qrCodeEl = document.getElementById('qrcode');
        if (qrContainer && qrCodeEl && typeof window.QRCode !== 'undefined') {
            qrContainer.style.display = 'flex';
            qrCodeEl.innerHTML = '';
            new window.QRCode(qrCodeEl, {
                text: this.controllerUrl,
                width: 96,
                height: 96,
                colorDark: '#000000',
                colorLight: '#ffffff',
                correctLevel: window.QRCode.CorrectLevel.L
            });
        }
    }

    _handlePeerConnection(conn) {
        const peerId = conn.peer;
        this.connections.set(peerId, { transport: 'peer', conn });

        conn.on('open', () => {
            this._sendToPeer(peerId, {
                type: 'playersUpdate',
                taken: this.getTakenSlots(),
                meta: this.getSlotMetaList(),
                lang: getLang()
            });
        });

        conn.on('data', (data) => {
            this._handleIncomingData(peerId, data);
        });

        const handleDisconnect = () => {
            this.releaseConnectionSlot(peerId);
            this.connections.delete(peerId);
        };

        conn.on('close', handleDisconnect);
        conn.on('error', handleDisconnect);
    }

    _sendToPeer(peerId, data) {
        const entry = this.connections.get(peerId);
        if (!entry) return;
        if (entry.transport === 'peer' && entry.conn && entry.conn.open) {
            entry.conn.send(data);
        } else if (entry.transport === 'local' && this.localChannel) {
            this.localChannel.postMessage({
                to: peerId,
                from: 'host',
                hostId: this.hostId,
                payload: data
            });
        }
    }

    broadcast(data) {
        for (const peerId of this.connections.keys()) {
            this._sendToPeer(peerId, data);
        }
    }

    getTakenSlots() {
        return Object.values(this.playerMap);
    }

    getSlotMetaList() {
        const configs = this.getSlotConfigs();
        return configs.map((c) => ({
            slot: c.slot,
            name: c.name,
            color: ARCADE_COLORS[c.colorIndex % ARCADE_COLORS.length]?.hex || '#0ea5e9'
        }));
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
        for (const [peerId, slot] of Object.entries(this.playerMap)) {
            if (slot === slotNum) {
                this._sendToPeer(peerId, data);
            }
        }
    }

    sendPlayerState(slotNum, state) {
        this.sendToSlot(slotNum, {
            type: 'playerState',
            alive: Boolean(state.alive),
            phase: state.phase,
            inAlcove: Boolean(state.inAlcove),
            shoveCdPct: Number(state.shoveCdPct) || 0,
            score: Number(state.score) || 0,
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
        for (const [peerId, slot] of Object.entries(this.playerMap)) {
            if (slot === slotNum) {
                this._sendToPeer(peerId, { type: 'slotKicked' });
                this.releaseConnectionSlot(peerId);
            }
        }
    }

    isSlotPhoneConnected(slotNum) {
        return Boolean(this.phoneState[slotNum]?.connected);
    }

    consumeShove(slotNum) {
        const st = this.phoneState[slotNum];
        if (!st || !st.shoveQueued) return false;
        st.shoveQueued = false;
        return true;
    }

    getPhoneVector(slotNum) {
        const st = this.phoneState[slotNum];
        if (!st || !st.connected) return { vx: 0, vy: 0 };
        return { vx: st.vx, vy: st.vy };
    }

    resetPhoneSlot(slotNum) {
        const st = this.phoneState[slotNum];
        if (!st) return;
        st.vx = 0;
        st.vy = 0;
        st.shoveDown = false;
        st.shoveQueued = false;
    }

    _handleIncomingData(peerId, data) {
        if (!data || typeof data !== 'object') return;

        if (data.type === 'requestPlayer') {
            const slotNum = Number(data.slot ?? data.num);
            if (slotNum < 1 || slotNum > 6) return;

            const taken = this.getTakenSlots();
            const currentSlot = this.playerMap[peerId];

            if (taken.includes(slotNum) && currentSlot !== slotNum) {
                this._sendToPeer(peerId, {
                    type: 'requestPlayerResponse',
                    success: false,
                    message: `P${slotNum} ${t('ctrlTaken')}`
                });
                return;
            }

            if (currentSlot && currentSlot !== slotNum) {
                this.resetPhoneSlot(currentSlot);
                this.phoneState[currentSlot].connected = false;
            }

            this.playerMap[peerId] = slotNum;
            this.phoneState[slotNum].connected = true;
            this.resetPhoneSlot(slotNum);

            const configs = this.getSlotConfigs();
            const slotCfg = configs.find((s) => s.slot === slotNum);
            if (slotCfg && slotCfg.type !== 'human') {
                slotCfg.type = 'human';
                if (slotCfg.name.startsWith('Bot ')) {
                    slotCfg.name = `Player ${slotNum}`;
                }
            }

            const colorHex = slotCfg
                ? ARCADE_COLORS[slotCfg.colorIndex % ARCADE_COLORS.length].hex
                : '#0ea5e9';

            this._sendToPeer(peerId, {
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
            this.releaseConnectionSlot(peerId);
        } else if (data.type === 'joystickVector') {
            const slotNum = this.playerMap[peerId];
            if (slotNum && this.phoneState[slotNum]) {
                const vx = Math.max(-1, Math.min(1, Number(data.vx) || 0));
                const vy = Math.max(-1, Math.min(1, Number(data.vy) || 0));
                this.phoneState[slotNum].vx = vx;
                this.phoneState[slotNum].vy = vy;
            }
        } else if (data.type === 'action') {
            const slotNum = this.playerMap[peerId];
            if (slotNum && this.phoneState[slotNum] && data.btn === 'shove') {
                const pressed = Boolean(data.pressed);
                if (pressed && !this.phoneState[slotNum].shoveDown) {
                    this.phoneState[slotNum].shoveQueued = true;
                }
                this.phoneState[slotNum].shoveDown = pressed;
            }
        }
    }

    releaseConnectionSlot(peerId) {
        const slotNum = this.playerMap[peerId];
        if (slotNum) {
            delete this.playerMap[peerId];
            this.resetPhoneSlot(slotNum);
            this.phoneState[slotNum].connected = false;

            this.broadcastPlayersUpdate();
            this.updateLobbyUI();
            this.onSlotsChanged();
        }
    }

    refreshLanguage() {
        this._renderLobbyLinkAndQR();
        this.updateLobbyUI();
        this.broadcastPlayersUpdate();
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
            const colorHex = cfg ? ARCADE_COLORS[cfg.colorIndex % ARCADE_COLORS.length].hex : '#0ea5e9';
            const kb = KEYBOARD_LABELS[i] || t('phoneTag');

            if (takenSlots.includes(i)) {
                chipEl.classList.add('connected');
                chipEl.innerHTML = `<span class="lobby-dot" style="background:${colorHex}"></span><strong>P${i}</strong> <span class="lobby-kb">${t('phoneTag')}</span>`;
                miniList.push(`P${i}`);
            } else {
                chipEl.classList.remove('connected');
                chipEl.innerHTML = `<span class="lobby-dot"></span><strong>P${i}</strong> <span class="lobby-kb">${kb}</span>`;
            }
        }

        const miniStatusEl = document.getElementById('mini-lobby-status');
        if (miniStatusEl) {
            if (miniList.length > 0) {
                miniStatusEl.innerHTML = `${t('connectedPrefix')} <span style="color:#4ade80">${miniList.join(', ')}</span>`;
            } else {
                miniStatusEl.textContent = t('waitingPhones');
            }
        }
    }
}
