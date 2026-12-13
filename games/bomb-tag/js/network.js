// Bomb Tag — Host WebRTC (PeerJS 1..6 Slots) + BroadcastChannel Local Fallback + KickSlot

import { ARCADE_COLORS, KEYBOARD_PRESETS } from './player.js';
import { getLang, t } from './i18n.js';

const LOCAL_CHANNEL_NAME = 'bomb-tag-local';

export class HostNetworkManager {
    constructor(callbacks = {}) {
        this.onSlotsChanged = callbacks.onSlotsChanged || (() => {});
        this.getSlotConfigs = callbacks.getSlotConfigs || (() => []);

        this.peer = null;
        this.hostId = null;
        this.bc = null;

        // Unified peer map: clientId -> { send(data), isLocal, open }
        this.clients = new Map();
        this.playerMap = {}; // clientId -> slotNum (1..6)

        // Live phone inputs per slot (1..6)
        this.phoneInput = {};
        for (let i = 1; i <= 6; i++) {
            this.phoneInput[i] = {
                connected: false,
                vx: 0,
                vy: 0,
                dashPressed: false,
                dashQueued: false
            };
        }

        this.controllerUrl = './controller.html?local=1';
    }

    init() {
        this.initBroadcastChannel();
        this.initPeerJS();
        this.updateLobbyUI();
    }

    initBroadcastChannel() {
        if (typeof window.BroadcastChannel === 'undefined') return;
        try {
            this.bc = new window.BroadcastChannel(LOCAL_CHANNEL_NAME);
            this.bc.onmessage = (ev) => {
                const msg = ev.data;
                if (!msg || msg.to !== 'host' || !msg.from || !msg.payload) return;
                const clientId = `local:${msg.from}`;

                if (!this.clients.has(clientId)) {
                    this.clients.set(clientId, {
                        id: clientId,
                        isLocal: true,
                        open: true,
                        send: (data) => {
                            try {
                                this.bc.postMessage({ from: 'host', to: msg.from, payload: data });
                            } catch (_) {}
                        }
                    });
                }

                const client = this.clients.get(clientId);
                if (msg.payload.type === 'localHello') {
                    client.send(this.buildPlayersUpdatePayload());
                    return;
                }
                if (msg.payload.type === 'localBye') {
                    this.handleClientDisconnect(clientId);
                    return;
                }
                this.handleClientData(clientId, client, msg.payload);
            };
        } catch (err) {
            console.warn('BroadcastChannel init failed:', err);
        }
    }

    initPeerJS() {
        const noteEl = document.getElementById('lobby-note');
        const basePath = window.location.pathname.replace(/index\.html$/, '');
        const baseOrigin = window.location.origin + (basePath.endsWith('/') ? basePath : basePath + '/');
        const langParam = encodeURIComponent(getLang());

        this.controllerUrl = `${baseOrigin}controller.html?local=1&lang=${langParam}`;

        if (typeof window.Peer === 'undefined') {
            if (noteEl) {
                noteEl.innerHTML = t('lobbyScanOrOpen', { url: this.controllerUrl });
            }
            return;
        }

        try {
            this.peer = new window.Peer();
        } catch (err) {
            if (noteEl) {
                noteEl.innerHTML = t('lobbyScanOrOpen', { url: this.controllerUrl });
            }
            return;
        }

        this.peer.on('open', (id) => {
            this.hostId = id;
            this.refreshControllerUrlAndQR();
            this.updateLobbyUI();
        });

        this.peer.on('connection', (conn) => {
            const clientId = `peer:${conn.peer}`;
            const client = {
                id: clientId,
                isLocal: false,
                get open() {
                    return Boolean(conn && conn.open);
                },
                send: (data) => {
                    if (conn && conn.open) conn.send(data);
                }
            };
            this.clients.set(clientId, client);

            conn.on('open', () => {
                client.send(this.buildPlayersUpdatePayload());
            });

            conn.on('data', (data) => {
                this.handleClientData(clientId, client, data);
            });

            const onDrop = () => this.handleClientDisconnect(clientId);
            conn.on('close', onDrop);
            conn.on('error', onDrop);
        });

        this.peer.on('error', (err) => {
            console.warn('PeerJS Host error:', err);
            this.refreshControllerUrlAndQR();
        });
    }

    refreshControllerUrlAndQR() {
        const noteEl = document.getElementById('lobby-note');
        const basePath = window.location.pathname.replace(/index\.html$/, '');
        const baseOrigin = window.location.origin + (basePath.endsWith('/') ? basePath : basePath + '/');
        const langParam = encodeURIComponent(getLang());

        if (this.hostId) {
            this.controllerUrl = `${baseOrigin}controller.html?host=${encodeURIComponent(this.hostId)}&lang=${langParam}`;
        } else {
            this.controllerUrl = `${baseOrigin}controller.html?local=1&lang=${langParam}`;
        }

        if (noteEl) {
            noteEl.innerHTML = t('lobbyScanOrOpen', { url: this.controllerUrl });
        }

        const qrContainer = document.getElementById('qr-container');
        const qrCodeEl = document.getElementById('qrcode');
        if (this.hostId && qrContainer && qrCodeEl && typeof window.QRCode !== 'undefined') {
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

    getTakenSlots() {
        return Object.values(this.playerMap);
    }

    isPhoneConnected(slotNum) {
        return Boolean(this.phoneInput[slotNum]?.connected);
    }

    getPhoneInput(slotNum) {
        return this.phoneInput[slotNum] || { connected: false, vx: 0, vy: 0, dashPressed: false, dashQueued: false };
    }

    consumePhoneDash(slotNum) {
        const st = this.phoneInput[slotNum];
        if (!st) return false;
        const triggered = st.dashQueued || st.dashPressed;
        st.dashQueued = false;
        return triggered;
    }

    resetPhoneSlot(slotNum) {
        const st = this.phoneInput[slotNum];
        if (!st) return;
        st.vx = 0;
        st.vy = 0;
        st.dashPressed = false;
        st.dashQueued = false;
    }

    getSlotMetaList() {
        const configs = this.getSlotConfigs();
        return configs.map((c) => ({
            slot: c.slot,
            name: c.name,
            color: ARCADE_COLORS[c.colorIndex]?.hex || '#0ea5e9'
        }));
    }

    buildPlayersUpdatePayload() {
        return {
            type: 'playersUpdate',
            taken: this.getTakenSlots(),
            meta: this.getSlotMetaList(),
            lang: getLang()
        };
    }

    broadcast(data) {
        for (const client of this.clients.values()) {
            if (client.open) client.send(data);
        }
    }

    broadcastPlayersUpdate() {
        this.broadcast(this.buildPlayersUpdatePayload());
    }

    sendToSlot(slotNum, data) {
        for (const [clientId, assignedSlot] of Object.entries(this.playerMap)) {
            if (assignedSlot === slotNum) {
                const client = this.clients.get(clientId);
                if (client && client.open) client.send(data);
            }
        }
    }

    sendPlayerState(slotNum, state) {
        this.sendToSlot(slotNum, {
            type: 'playerState',
            alive: Boolean(state.alive),
            hasBomb: Boolean(state.hasBomb),
            urgent: Boolean(state.urgent),
            dashCdPct: Number(state.dashCdPct || 0),
            score: Number(state.score || 0),
            lang: getLang()
        });
    }

    sendHapticToSlot(slotNum, pattern = [50, 40, 50]) {
        this.sendToSlot(slotNum, {
            type: 'haptic',
            pattern
        });
    }

    kickSlot(slotNum) {
        const targets = [];
        for (const [clientId, assignedSlot] of Object.entries(this.playerMap)) {
            if (assignedSlot === slotNum) targets.push(clientId);
        }
        for (const clientId of targets) {
            const client = this.clients.get(clientId);
            if (client && client.open) {
                client.send({ type: 'slotKicked' });
            }
            this.releaseClientSlot(clientId);
        }
    }

    handleClientData(clientId, client, data) {
        if (!data || typeof data !== 'object') return;

        if (data.type === 'requestPlayer') {
            const slotNum = Number(data.slot ?? data.num);
            if (slotNum < 1 || slotNum > 6) return;

            const taken = this.getTakenSlots();
            const currentSlot = this.playerMap[clientId];

            if (taken.includes(slotNum) && currentSlot !== slotNum) {
                client.send({
                    type: 'requestPlayerResponse',
                    success: false,
                    message: `Slot P${slotNum} is already taken`
                });
                return;
            }

            if (currentSlot && currentSlot !== slotNum) {
                this.resetPhoneSlot(currentSlot);
                this.phoneInput[currentSlot].connected = false;
            }

            this.playerMap[clientId] = slotNum;
            this.phoneInput[slotNum].connected = true;
            this.resetPhoneSlot(slotNum);

            const configs = this.getSlotConfigs();
            const slotCfg = configs.find((s) => s.slot === slotNum);
            if (slotCfg && slotCfg.type !== 'human') {
                slotCfg.type = 'human';
                if (slotCfg.name.startsWith('Bot ')) {
                    slotCfg.name = `Player ${slotNum}`;
                }
            }

            const colorHex = slotCfg ? ARCADE_COLORS[slotCfg.colorIndex].hex : '#0ea5e9';
            client.send({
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
            this.releaseClientSlot(clientId);
        } else if (data.type === 'joystickVector') {
            const slotNum = this.playerMap[clientId];
            if (slotNum && this.phoneInput[slotNum]) {
                const vx = Math.max(-1, Math.min(1, Number(data.vx) || 0));
                const vy = Math.max(-1, Math.min(1, Number(data.vy) || 0));
                this.phoneInput[slotNum].vx = vx;
                this.phoneInput[slotNum].vy = vy;
            }
        } else if (data.type === 'action') {
            const slotNum = this.playerMap[clientId];
            if (slotNum && this.phoneInput[slotNum] && data.btn === 'dash') {
                const pressed = Boolean(data.pressed);
                if (pressed && !this.phoneInput[slotNum].dashPressed) {
                    this.phoneInput[slotNum].dashQueued = true;
                }
                this.phoneInput[slotNum].dashPressed = pressed;
            }
        }
    }

    handleClientDisconnect(clientId) {
        this.releaseClientSlot(clientId);
        this.clients.delete(clientId);
    }

    releaseClientSlot(clientId) {
        const slotNum = this.playerMap[clientId];
        if (slotNum) {
            delete this.playerMap[clientId];
            this.resetPhoneSlot(slotNum);
            this.phoneInput[slotNum].connected = false;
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
            const kb = KEYBOARD_PRESETS[i]?.label || 'Phone';

            if (takenSlots.includes(i)) {
                chipEl.classList.add('connected');
                chipEl.innerHTML = `<span class="lobby-dot" style="background:${colorHex}"></span><strong>P${i}</strong> <span class="lobby-kb">${t('devicePhone')}</span>`;
                miniList.push(`P${i}`);
            } else {
                chipEl.classList.remove('connected');
                chipEl.innerHTML = `<span class="lobby-dot"></span><strong>P${i}</strong> <span class="lobby-kb">${kb}</span>`;
            }
        }

        const miniStatusEl = document.getElementById('mini-lobby-status');
        if (miniStatusEl) {
            miniStatusEl.textContent = miniList.length
                ? t('lobbyConnectedCount', { list: miniList.join(', ') })
                : t('lobbyWaiting');
        }
    }
}
