// PeerJS Host Manager (1..6 Slots) & QR Code Lobby for Bomber Clash

import { inputManager, KEYBOARD_PRESETS } from './input.js';
import { PLAYER_COLORS } from './player.js';

export class HostNetworkManager {
    constructor(callbacks = {}) {
        this.onSlotsChanged = callbacks.onSlotsChanged || (() => {});
        this.getSlotConfigs = callbacks.getSlotConfigs || (() => []);

        this.peer = null;
        this.hostId = null;
        this.connections = [];
        this.playerMap = {}; // peerId -> slotNum (1..6)
    }

    init() {
        const connectInfoEl = document.getElementById('lobby-note');
        if (typeof window.Peer === 'undefined') {
            if (connectInfoEl) {
                connectInfoEl.innerText = 'PeerJS not loaded (local keyboard / AI mode)';
            }
            this.updateLobbyUI();
            return;
        }

        try {
            this.peer = new window.Peer();
        } catch (err) {
            if (connectInfoEl) {
                connectInfoEl.innerText = 'WebRTC init failed (offline mode)';
            }
            this.updateLobbyUI();
            return;
        }

        this.peer.on('open', (id) => {
            this.hostId = id;
            const basePath = window.location.pathname.replace(/index\.html$/, '');
            const baseOrigin = window.location.origin + (basePath.endsWith('/') ? basePath : basePath + '/');
            const controllerUrl = `${baseOrigin}controller.html?host=${encodeURIComponent(id)}`;

            if (connectInfoEl) {
                connectInfoEl.innerHTML = `Scan QR or <a href="${controllerUrl}" target="_blank">open controller tab</a>`;
            }

            const qrContainer = document.getElementById('qr-container');
            const qrCodeEl = document.getElementById('qrcode');
            if (qrContainer && qrCodeEl && typeof window.QRCode !== 'undefined') {
                qrContainer.style.display = 'flex';
                qrCodeEl.innerHTML = '';
                new window.QRCode(qrCodeEl, {
                    text: controllerUrl,
                    width: 92,
                    height: 92,
                    colorDark: '#11141b',
                    colorLight: '#ffffff',
                    correctLevel: window.QRCode.CorrectLevel.L
                });
            }

            this.updateLobbyUI();
        });

        this.peer.on('connection', (conn) => {
            this.handleNewConnection(conn);
        });

        this.peer.on('error', (err) => {
            console.warn('PeerJS Host error:', err);
            if (connectInfoEl) {
                connectInfoEl.innerText = `P2P Notice: ${err.type || 'connection'}`;
            }
        });
    }

    getTakenSlots() {
        return Object.values(this.playerMap);
    }

    getSlotMetaList() {
        const configs = this.getSlotConfigs();
        return configs.map((c) => ({
            slot: c.slot,
            name: c.name,
            color: (PLAYER_COLORS[c.colorIndex] || PLAYER_COLORS[0]).fill
        }));
    }

    broadcast(data) {
        for (const conn of this.connections) {
            if (conn && conn.open) {
                conn.send(data);
            }
        }
    }

    broadcastPlayersUpdate() {
        this.broadcast({
            type: 'playersUpdate',
            taken: this.getTakenSlots(),
            meta: this.getSlotMetaList()
        });
    }

    sendStatsToSlot(slotNum, stats) {
        for (const conn of this.connections) {
            if (conn && conn.open && this.playerMap[conn.peer] === slotNum) {
                conn.send({
                    type: 'statsUpdate',
                    ...stats
                });
            }
        }
    }

    sendHapticToSlot(slotNum, pattern = [40, 30, 80]) {
        for (const conn of this.connections) {
            if (conn && conn.open && this.playerMap[conn.peer] === slotNum) {
                conn.send({ type: 'haptic', pattern });
            }
        }
    }

    handleNewConnection(conn) {
        this.connections.push(conn);

        conn.on('open', () => {
            conn.send({
                type: 'playersUpdate',
                taken: this.getTakenSlots(),
                meta: this.getSlotMetaList()
            });
        });

        conn.on('data', (data) => {
            if (!data || typeof data !== 'object') return;

            if (data.type === 'requestPlayer') {
                const slotNum = Number(data.num);
                if (slotNum < 1 || slotNum > 6) return;

                const taken = this.getTakenSlots();
                const currentSlotOfThisPeer = this.playerMap[conn.peer];

                if (taken.includes(slotNum) && currentSlotOfThisPeer !== slotNum) {
                    conn.send({
                        type: 'requestPlayerResponse',
                        success: false,
                        message: `Slot P${slotNum} is already taken!`
                    });
                    return;
                }

                if (currentSlotOfThisPeer && currentSlotOfThisPeer !== slotNum) {
                    inputManager.resetPhoneSlot(currentSlotOfThisPeer);
                    inputManager.phoneState[currentSlotOfThisPeer].connected = false;
                }

                this.playerMap[conn.peer] = slotNum;
                inputManager.phoneState[slotNum].connected = true;
                inputManager.resetPhoneSlot(slotNum);

                const configs = this.getSlotConfigs();
                const slotCfg = configs.find((s) => s.slot === slotNum);
                if (slotCfg && slotCfg.type !== 'human') {
                    slotCfg.type = 'human';
                    if (slotCfg.name.startsWith('Bot ')) {
                        slotCfg.name = `Player ${slotNum}`;
                    }
                }

                const colorFill = slotCfg ? (PLAYER_COLORS[slotCfg.colorIndex] || PLAYER_COLORS[0]).fill : '#0ea5e9';
                conn.send({
                    type: 'requestPlayerResponse',
                    success: true,
                    num: slotNum,
                    name: slotCfg ? slotCfg.name : `Player ${slotNum}`,
                    color: colorFill
                });

                this.broadcastPlayersUpdate();
                this.updateLobbyUI();
                this.onSlotsChanged();
            } else if (data.type === 'leaveSlot') {
                this.releaseConnectionSlot(conn.peer);
            } else if (data.type === 'move') {
                const slotNum = this.playerMap[conn.peer];
                if (slotNum) {
                    inputManager.setPhoneMove(slotNum, data.dir);
                }
            } else if (data.type === 'action') {
                const slotNum = this.playerMap[conn.peer];
                if (slotNum) {
                    inputManager.setPhoneAction(slotNum, data.btn, !!data.pressed);
                }
            }
        });

        conn.on('close', () => {
            this.releaseConnectionSlot(conn.peer);
            this.connections = this.connections.filter((c) => c !== conn);
        });

        conn.on('error', () => {
            this.releaseConnectionSlot(conn.peer);
        });
    }

    releaseConnectionSlot(peerId) {
        const slotNum = this.playerMap[peerId];
        if (!slotNum) return;
        delete this.playerMap[peerId];
        inputManager.resetPhoneSlot(slotNum);
        inputManager.phoneState[slotNum].connected = false;
        this.broadcastPlayersUpdate();
        this.updateLobbyUI();
        this.onSlotsChanged();
    }

    updateLobbyUI() {
        const taken = this.getTakenSlots();
        const configs = this.getSlotConfigs();

        for (let slot = 1; slot <= 6; slot++) {
            const chip = document.getElementById(`lobby-slot-${slot}`);
            if (!chip) continue;
            const isPhone = taken.includes(slot);
            const cfg = configs.find((c) => c.slot === slot);
            const col = cfg ? (PLAYER_COLORS[cfg.colorIndex] || PLAYER_COLORS[0]).fill : '#64748b';
            const kbHint = KEYBOARD_PRESETS[slot] ? `P${slot}` : `P${slot}`;

            chip.classList.toggle('connected', isPhone);
            chip.innerHTML = `<span class="lobby-dot" style="background:${isPhone ? col : '#4b5568'}"></span>${kbHint}: ${isPhone ? 'Phone' : 'Open'}`;
        }

        const mini = document.getElementById('mini-lobby-status');
        if (mini) {
            mini.textContent =
                taken.length > 0
                    ? `${taken.length} Phone${taken.length > 1 ? 's' : ''} Connected`
                    : 'Waiting for phones (QR)';
        }
    }
}
