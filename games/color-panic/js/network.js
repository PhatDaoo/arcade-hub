// Color Panic — Host Network Manager (PeerJS 1..6 Slots + BroadcastChannel Local Fallback + kickSlot)

import { PLAYER_COLORS, KEYBOARD_PRESETS } from './player.js';
import { getLang, t } from './i18n.js';

export class HostNetworkManager {
    constructor(callbacks = {}) {
        this.onSlotsChanged = callbacks.onSlotsChanged || (() => {});
        this.getSlotConfigs = callbacks.getSlotConfigs || (() => []);
        this.onJoystick = callbacks.onJoystick || (() => {});
        this.onAction = callbacks.onAction || (() => {});

        this.peer = null;
        this.hostId = 'local-' + Math.random().toString(36).slice(2, 8);
        this.connections = new Map(); // clientId -> { type: 'peer'|'bc', send(data), peer }
        this.playerMap = {}; // clientId -> slotNum (1..6)
        this.channels = [];
        this.controllerUrl = '';
    }

    init() {
        this.openLocalChannel(this.hostId);
        this.updateHostLink(this.hostId, false);
        this.updateLobbyUI();

        if (typeof window.Peer === 'undefined') {
            return;
        }

        try {
            this.peer = new window.Peer();
        } catch (err) {
            console.warn('PeerJS init failed, using BroadcastChannel fallback:', err);
            return;
        }

        this.peer.on('open', (id) => {
            this.hostId = id;
            this.openLocalChannel(id);
            this.updateHostLink(id, true);
            this.updateLobbyUI();
        });

        this.peer.on('connection', (conn) => {
            this.handlePeerConnection(conn);
        });

        this.peer.on('error', (err) => {
            console.warn('PeerJS Host error (local BroadcastChannel still active):', err);
        });
    }

    openLocalChannel(roomId) {
        if (typeof window.BroadcastChannel === 'undefined') return;
        const chName = `color-panic-local-${roomId}`;
        if (this.channels.some((c) => c.name === chName)) return;

        const ch = new window.BroadcastChannel(chName);
        ch.onmessage = (ev) => {
            const msg = ev.data;
            if (!msg || typeof msg !== 'object' || msg._from !== 'client' || !msg._clientId) return;
            const clientId = `bc:${msg._clientId}`;

            if (!this.connections.has(clientId)) {
                this.connections.set(clientId, {
                    type: 'bc',
                    peer: clientId,
                    send: (payload) => {
                        ch.postMessage({ _from: 'host', _target: msg._clientId, payload });
                    }
                });
            }

            if (msg.payload?.type === 'hello') {
                this.connections.get(clientId).send({
                    type: 'playersUpdate',
                    taken: this.getTakenSlots(),
                    meta: this.getSlotMetaList(),
                    lang: getLang()
                });
                return;
            }

            if (msg.payload?.type === 'bye') {
                this.releaseConnectionSlot(clientId);
                this.connections.delete(clientId);
                return;
            }

            this.handleClientMessage(clientId, msg.payload);
        };
        this.channels.push(ch);
    }

    updateHostLink(roomId, hasPeer) {
        const basePath = window.location.pathname.replace(/index\.html$/, '');
        const baseOrigin = window.location.origin + (basePath.endsWith('/') ? basePath : basePath + '/');
        this.controllerUrl = `${baseOrigin}controller.html?host=${encodeURIComponent(roomId)}&lang=${encodeURIComponent(getLang())}`;

        const noteEl = document.getElementById('lobby-note');
        if (noteEl) {
            noteEl.innerHTML = `${t('scanOrOpen')} <a href="${this.controllerUrl}" target="_blank" rel="noopener">${t('openControllerTab')}</a>`;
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
                colorDark: '#11141b',
                colorLight: '#ffffff',
                correctLevel: window.QRCode.CorrectLevel.L
            });
        } else if (noteEl && !hasPeer) {
            noteEl.innerHTML = `${t('localFallbackReady')}: <a href="${this.controllerUrl}" target="_blank" rel="noopener">${t('openControllerTab')}</a>`;
        }
    }

    handlePeerConnection(conn) {
        const clientId = `peer:${conn.peer}`;
        this.connections.set(clientId, {
            type: 'peer',
            peer: clientId,
            send: (payload) => {
                if (conn && conn.open) conn.send(payload);
            }
        });

        conn.on('open', () => {
            conn.send({
                type: 'playersUpdate',
                taken: this.getTakenSlots(),
                meta: this.getSlotMetaList(),
                lang: getLang()
            });
        });

        conn.on('data', (data) => {
            this.handleClientMessage(clientId, data);
        });

        const handleDisconnect = () => {
            this.releaseConnectionSlot(clientId);
            this.connections.delete(clientId);
        };

        conn.on('close', handleDisconnect);
        conn.on('error', handleDisconnect);
    }

    handleClientMessage(clientId, data) {
        if (!data || typeof data !== 'object') return;
        const conn = this.connections.get(clientId);

        if (data.type === 'requestPlayer') {
            const slotNum = Number(data.slot ?? data.num);
            if (slotNum < 1 || slotNum > 6) return;

            const taken = this.getTakenSlots();
            const currentSlot = this.playerMap[clientId];

            if (taken.includes(slotNum) && currentSlot !== slotNum) {
                if (conn) {
                    conn.send({
                        type: 'requestPlayerResponse',
                        success: false,
                        message: t('ctrlSlotTaken', { n: slotNum })
                    });
                }
                return;
            }

            if (currentSlot && currentSlot !== slotNum) {
                this.onJoystick(currentSlot, 0, 0);
            }

            this.playerMap[clientId] = slotNum;

            const configs = this.getSlotConfigs();
            const slotCfg = configs.find((s) => s.slot === slotNum);
            if (slotCfg) {
                slotCfg.type = 'human';
                slotCfg.phoneConnected = true;
                if (slotCfg.name.startsWith('Bot ')) {
                    slotCfg.name = `Player ${slotNum}`;
                }
            }

            const colorHex = slotCfg ? PLAYER_COLORS[slotCfg.colorIndex].hex : '#0ea5e9';
            if (conn) {
                conn.send({
                    type: 'requestPlayerResponse',
                    success: true,
                    slot: slotNum,
                    name: slotCfg ? slotCfg.name : `Player ${slotNum}`,
                    color: colorHex,
                    lang: getLang()
                });
            }

            this.broadcastPlayersUpdate();
            this.updateLobbyUI();
            this.onSlotsChanged();
        } else if (data.type === 'leaveSlot') {
            this.releaseConnectionSlot(clientId);
        } else if (data.type === 'joystickVector') {
            const slotNum = this.playerMap[clientId];
            if (slotNum) {
                const vx = Math.max(-1, Math.min(1, Number(data.vx) || 0));
                const vy = Math.max(-1, Math.min(1, Number(data.vy) || 0));
                this.onJoystick(slotNum, vx, vy);
            }
        } else if (data.type === 'action') {
            const slotNum = this.playerMap[clientId];
            if (slotNum && data.btn === 'shove') {
                this.onAction(slotNum, 'shove', Boolean(data.pressed));
            }
        }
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
            color: PLAYER_COLORS[c.colorIndex]?.hex || '#0ea5e9'
        }));
    }

    broadcast(data) {
        for (const conn of this.connections.values()) {
            try {
                conn.send(data);
            } catch (_) {}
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
        for (const [clientId, assignedSlot] of Object.entries(this.playerMap)) {
            if (assignedSlot === slotNum) {
                const conn = this.connections.get(clientId);
                if (conn) {
                    try {
                        conn.send(data);
                    } catch (_) {}
                }
            }
        }
    }

    sendPlayerState(slotNum, state) {
        this.sendToSlot(slotNum, {
            type: 'playerState',
            alive: state.alive,
            targetColor: state.targetColor,
            targetShape: state.targetShape,
            targetLabel: state.targetLabel,
            shoveCdPct: state.shoveCdPct,
            score: state.score,
            lang: getLang()
        });
    }

    sendHapticToSlot(slotNum, pattern = [40, 30, 80]) {
        this.sendToSlot(slotNum, {
            type: 'haptic',
            pattern
        });
    }

    broadcastHaptic(pattern = [50]) {
        this.broadcast({
            type: 'haptic',
            pattern
        });
    }

    kickSlot(slotNum) {
        for (const [clientId, assignedSlot] of Object.entries(this.playerMap)) {
            if (assignedSlot === slotNum) {
                const conn = this.connections.get(clientId);
                if (conn) {
                    try {
                        conn.send({ type: 'slotKicked' });
                    } catch (_) {}
                }
                this.releaseConnectionSlot(clientId);
            }
        }
    }

    releaseConnectionSlot(clientId) {
        const slotNum = this.playerMap[clientId];
        if (slotNum) {
            delete this.playerMap[clientId];
            this.onJoystick(slotNum, 0, 0);

            const configs = this.getSlotConfigs();
            const slotCfg = configs.find((s) => s.slot === slotNum);
            if (slotCfg) {
                slotCfg.phoneConnected = false;
            }

            this.broadcastPlayersUpdate();
            this.updateLobbyUI();
            this.onSlotsChanged();
        }
    }

    refreshLangUI() {
        this.updateHostLink(this.hostId, Boolean(this.peer && this.peer.open));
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
            const colorHex = cfg ? PLAYER_COLORS[cfg.colorIndex].hex : '#0ea5e9';
            const kb = KEYBOARD_PRESETS[i]?.label || 'Phone';

            if (takenSlots.includes(i)) {
                chipEl.classList.add('connected');
                chipEl.innerHTML = `<span class="lobby-dot" style="background:${colorHex}"></span><strong>P${i}</strong> <span class="lobby-kb">${t('phoneBadge')}</span>`;
                miniList.push(`P${i}`);
            } else {
                chipEl.classList.remove('connected');
                chipEl.innerHTML = `<span class="lobby-dot"></span><strong>P${i}</strong> <span class="lobby-kb">${kb}</span>`;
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
