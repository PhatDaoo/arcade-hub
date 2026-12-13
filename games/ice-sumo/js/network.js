// Ice Sumo — Host Network Manager (PeerJS 1.5.1 + BroadcastChannel Local Fallback + kickSlot, 1..6 Slots)

import { ARCADE_COLORS } from './player.js';
import { getLang, t } from './i18n.js';

export const KEYBOARD_HINTS = {
    1: 'WASD + Space',
    2: 'Arrows + Enter',
    3: 'Phone / Bot',
    4: 'Phone / Bot',
    5: 'Phone / Bot',
    6: 'Phone / Bot'
};

export class HostNetworkManager {
    constructor(callbacks = {}) {
        this.onSlotsChanged = callbacks.onSlotsChanged || (() => {});
        this.getSlotConfigs = callbacks.getSlotConfigs || (() => []);

        this.peer = null;
        this.hostId = `icesumo-${Math.random().toString(36).slice(2, 8)}`;
        this.peerReady = false;

        // Unified client map: clientId -> { id, transport: 'peer'|'bc', conn?, send(data) }
        this.clients = new Map();
        // clientId -> slotNum (1..6)
        this.playerMap = {};

        // Live phone inputs per slot (1..6)
        this.phoneInput = {};
        for (let i = 1; i <= 6; i++) {
            this.phoneInput[i] = { connected: false, vx: 0, vy: 0, chargeHeld: false };
        }

        this.bc = null;
        this.controllerUrl = '';
    }

    init() {
        this.setupControllerUrlAndQR();
        this.initBroadcastChannel();
        this.initPeerJS();
        this.updateLobbyUI();
    }

    buildControllerUrl(id) {
        const basePath = window.location.pathname.replace(/index\.html$/, '');
        const baseOrigin = window.location.origin + (basePath.endsWith('/') ? basePath : basePath + '/');
        return `${baseOrigin}controller.html?host=${encodeURIComponent(id)}&lang=${encodeURIComponent(getLang())}`;
    }

    setupControllerUrlAndQR() {
        this.controllerUrl = this.buildControllerUrl(this.hostId);
        this.refreshLobbyNote();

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

    refreshLobbyNote() {
        const noteEl = document.getElementById('lobby-note');
        if (!noteEl) return;
        this.controllerUrl = this.buildControllerUrl(this.hostId);
        const prefix = this.peerReady ? t('scanOrOpen') : t('localFallbackNote');
        noteEl.innerHTML = `${prefix} <a href="${this.controllerUrl}" target="_blank" rel="noopener">${t('openControllerTab')}</a>`;
    }

    initBroadcastChannel() {
        if (typeof window.BroadcastChannel === 'undefined') return;
        try {
            this.bc = new window.BroadcastChannel(`ice-sumo-${this.hostId}`);
            this.bc.onmessage = (ev) => {
                const msg = ev.data;
                if (!msg || typeof msg !== 'object' || msg.dir !== 'c2h') return;
                const clientId = String(msg.clientId || '');
                if (!clientId) return;

                if (msg.payload?.type === 'bcHello') {
                    this.registerBCClient(clientId);
                    return;
                }
                if (msg.payload?.type === 'bcBye') {
                    this.handleClientDisconnect(clientId);
                    return;
                }
                if (!this.clients.has(clientId)) {
                    this.registerBCClient(clientId);
                }
                this.handleClientMessage(clientId, msg.payload);
            };
        } catch (err) {
            console.warn('BroadcastChannel init failed:', err);
        }
    }

    registerBCClient(clientId) {
        const client = {
            id: clientId,
            transport: 'bc',
            send: (data) => {
                if (this.bc) {
                    this.bc.postMessage({ dir: 'h2c', targetId: clientId, payload: data });
                }
            }
        };
        this.clients.set(clientId, client);
        client.send({
            type: 'playersUpdate',
            taken: this.getTakenSlots(),
            meta: this.getSlotMetaList(),
            lang: getLang()
        });
    }

    initPeerJS() {
        if (typeof window.Peer === 'undefined') {
            this.peerReady = false;
            this.refreshLobbyNote();
            return;
        }
        try {
            this.peer = new window.Peer(this.hostId);
        } catch (err) {
            console.warn('PeerJS init failed, using BroadcastChannel fallback:', err);
            this.peerReady = false;
            this.refreshLobbyNote();
            return;
        }

        this.peer.on('open', (id) => {
            this.hostId = id;
            this.peerReady = true;
            this.setupControllerUrlAndQR();
            this.updateLobbyUI();
        });

        this.peer.on('connection', (conn) => {
            this.handleNewPeerConnection(conn);
        });

        this.peer.on('error', (err) => {
            console.warn('PeerJS Host error (BroadcastChannel fallback active):', err);
            this.peerReady = false;
            this.refreshLobbyNote();
        });
    }

    handleNewPeerConnection(conn) {
        const clientId = `peer:${conn.peer}`;
        const client = {
            id: clientId,
            transport: 'peer',
            conn,
            send: (data) => {
                if (conn && conn.open) {
                    conn.send(data);
                }
            }
        };
        this.clients.set(clientId, client);

        conn.on('open', () => {
            client.send({
                type: 'playersUpdate',
                taken: this.getTakenSlots(),
                meta: this.getSlotMetaList(),
                lang: getLang()
            });
        });

        conn.on('data', (data) => {
            this.handleClientMessage(clientId, data);
        });

        const onDrop = () => this.handleClientDisconnect(clientId);
        conn.on('close', onDrop);
        conn.on('error', onDrop);
    }

    handleClientDisconnect(clientId) {
        this.releaseClientSlot(clientId);
        this.clients.delete(clientId);
    }

    handleClientMessage(clientId, data) {
        if (!data || typeof data !== 'object') return;
        const client = this.clients.get(clientId);
        if (!client) return;

        if (data.type === 'requestPlayer') {
            const slotNum = Number(data.slot ?? data.num);
            if (slotNum < 1 || slotNum > 6) return;

            const taken = this.getTakenSlots();
            const currentSlot = this.playerMap[clientId];

            if (taken.includes(slotNum) && currentSlot !== slotNum) {
                client.send({
                    type: 'requestPlayerResponse',
                    success: false,
                    message: `Slot P${slotNum} is already taken!`
                });
                return;
            }

            if (currentSlot && currentSlot !== slotNum) {
                this.resetPhoneInput(currentSlot);
                this.phoneInput[currentSlot].connected = false;
            }

            this.playerMap[clientId] = slotNum;
            this.phoneInput[slotNum].connected = true;
            this.resetPhoneInput(slotNum);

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
            if (slotNum && this.phoneInput[slotNum] && data.btn === 'charge') {
                this.phoneInput[slotNum].chargeHeld = Boolean(data.pressed);
            }
        }
    }

    resetPhoneInput(slotNum) {
        if (!this.phoneInput[slotNum]) return;
        this.phoneInput[slotNum].vx = 0;
        this.phoneInput[slotNum].vy = 0;
        this.phoneInput[slotNum].chargeHeld = false;
    }

    releaseClientSlot(clientId) {
        const slotNum = this.playerMap[clientId];
        if (slotNum) {
            delete this.playerMap[clientId];
            this.resetPhoneInput(slotNum);
            this.phoneInput[slotNum].connected = false;
            this.broadcastPlayersUpdate();
            this.updateLobbyUI();
            this.onSlotsChanged();
        }
    }

    kickSlot(slotNum) {
        for (const [clientId, assignedSlot] of Object.entries(this.playerMap)) {
            if (assignedSlot === slotNum) {
                const client = this.clients.get(clientId);
                if (client) {
                    client.send({ type: 'slotKicked' });
                }
                this.releaseClientSlot(clientId);
            }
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
            color: ARCADE_COLORS[c.colorIndex]?.hex || '#0ea5e9'
        }));
    }

    broadcast(data) {
        for (const client of this.clients.values()) {
            client.send(data);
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
                const client = this.clients.get(clientId);
                if (client) client.send(data);
            }
        }
    }

    sendPlayerState(slotNum, state) {
        this.sendToSlot(slotNum, {
            type: 'playerState',
            alive: state.alive,
            chargePct: state.chargePct,
            cooldownPct: state.cooldownPct,
            buff: state.buff,
            score: state.score,
            lang: getLang()
        });
    }

    sendHapticToSlot(slotNum, pattern = [40, 25, 60]) {
        this.sendToSlot(slotNum, {
            type: 'haptic',
            pattern
        });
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
            const kb = KEYBOARD_HINTS[i] || 'Phone';

            if (takenSlots.includes(i)) {
                chipEl.classList.add('connected');
                chipEl.innerHTML = `<span class="lobby-dot" style="background:${colorHex}"></span><strong>P${i}</strong> <span class="lobby-kb">${t('phoneTag')}</span><button type="button" class="lobby-kick-btn" data-kick="${i}" title="${t('kickBtn')}">x</button>`;
                const kickBtn = chipEl.querySelector('[data-kick]');
                if (kickBtn) {
                    kickBtn.addEventListener('click', (e) => {
                        e.stopPropagation();
                        this.kickSlot(i);
                    });
                }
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
