// Host WebRTC (PeerJS) Manager & Floating QR Lobby for Curve Clash (1..8 Slots)

import { inputManager, KEYBOARD_PRESETS } from './input.js';
import { ARCADE_COLORS } from './player.js';

export class HostNetworkManager {
    constructor(callbacks = {}) {
        this.onSlotsChanged = callbacks.onSlotsChanged || (() => {});
        this.getSlotConfigs = callbacks.getSlotConfigs || (() => []);

        this.peer = null;
        this.hostId = null;
        this.connections = [];
        this.playerMap = {}; // peerId -> slotNum (1..8)
    }

    init() {
        const noteEl = document.getElementById('lobby-note');
        if (typeof window.Peer === 'undefined') {
            if (noteEl) noteEl.textContent = 'PeerJS not loaded (offline mode)';
            return;
        }

        try {
            this.peer = new window.Peer();
        } catch (err) {
            if (noteEl) noteEl.textContent = 'WebRTC init failed';
            return;
        }

        this.peer.on('open', (id) => {
            this.hostId = id;
            const basePath = window.location.pathname.replace(/index\.html$/, '');
            const baseOrigin = window.location.origin + (basePath.endsWith('/') ? basePath : basePath + '/');
            const controllerUrl = `${baseOrigin}controller.html?host=${encodeURIComponent(id)}`;

            if (noteEl) {
                noteEl.innerHTML = `Scan QR or <a href="${controllerUrl}" target="_blank" rel="noopener">open controller tab</a>`;
            }

            const qrContainer = document.getElementById('qr-container');
            const qrCodeEl = document.getElementById('qrcode');
            if (qrContainer && qrCodeEl && typeof window.QRCode !== 'undefined') {
                qrContainer.style.display = 'flex';
                qrCodeEl.innerHTML = '';
                new window.QRCode(qrCodeEl, {
                    text: controllerUrl,
                    width: 100,
                    height: 100,
                    colorDark: '#000000',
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
            if (noteEl) {
                noteEl.textContent = `P2P Error: ${err.type || 'connection'}`;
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
            color: ARCADE_COLORS[c.colorIndex]?.hex || '#0ea5e9'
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

    sendToSlot(slotNum, data) {
        for (const conn of this.connections) {
            if (conn && conn.open && this.playerMap[conn.peer] === slotNum) {
                conn.send(data);
            }
        }
    }

    sendPlayerState(slotNum, state) {
        this.sendToSlot(slotNum, {
            type: 'playerState',
            alive: state.alive,
            score: state.score,
            reversed: state.reversed,
            effects: state.effects
        });
    }

    sendHapticToSlot(slotNum, pattern = [40, 30, 80]) {
        this.sendToSlot(slotNum, {
            type: 'haptic',
            pattern
        });
    }

    kickSlot(slotNum) {
        for (const conn of this.connections) {
            if (conn && this.playerMap[conn.peer] === slotNum) {
                if (conn.open) conn.send({ type: 'slotKicked' });
                this.releaseConnectionSlot(conn.peer);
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
                const slotNum = Number(data.slot ?? data.num);
                if (slotNum < 1 || slotNum > 8) return;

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

                const colorHex = slotCfg ? ARCADE_COLORS[slotCfg.colorIndex].hex : '#0ea5e9';
                conn.send({
                    type: 'requestPlayerResponse',
                    success: true,
                    slot: slotNum,
                    name: slotCfg ? slotCfg.name : `Player ${slotNum}`,
                    color: colorHex
                });

                this.broadcastPlayersUpdate();
                this.updateLobbyUI();
                this.onSlotsChanged();
            } else if (data.type === 'leaveSlot') {
                this.releaseConnectionSlot(conn.peer);
            } else if (data.type === 'steer') {
                const slotNum = this.playerMap[conn.peer];
                if (slotNum) {
                    inputManager.setPhoneSteer(slotNum, Number(data.dir) || 0);
                }
            }
        });

        const handleDisconnect = () => {
            this.releaseConnectionSlot(conn.peer);
            this.connections = this.connections.filter((c) => c.peer !== conn.peer);
        };

        conn.on('close', handleDisconnect);
        conn.on('error', handleDisconnect);
    }

    releaseConnectionSlot(peerId) {
        const slotNum = this.playerMap[peerId];
        if (slotNum) {
            delete this.playerMap[peerId];
            inputManager.resetPhoneSlot(slotNum);
            inputManager.phoneState[slotNum].connected = false;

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

        for (let i = 1; i <= 8; i++) {
            const chipEl = document.getElementById(`lobby-slot-${i}`);
            if (!chipEl) continue;
            const cfg = configs.find((c) => c.slot === i);
            const colorHex = cfg ? ARCADE_COLORS[cfg.colorIndex].hex : '#0ea5e9';
            const kb = KEYBOARD_PRESETS[i]?.label || 'Phone';

            if (takenSlots.includes(i)) {
                chipEl.classList.add('connected');
                chipEl.innerHTML = `<span class="lobby-dot" style="background:${colorHex}"></span><strong>P${i}</strong> <span class="lobby-kb">PHONE</span>`;
                miniList.push(`P${i}`);
            } else {
                chipEl.classList.remove('connected');
                chipEl.innerHTML = `<span class="lobby-dot"></span><strong>P${i}</strong> <span class="lobby-kb">${kb}</span>`;
            }
        }

        const miniStatusEl = document.getElementById('mini-lobby-status');
        if (miniStatusEl) {
            if (miniList.length > 0) {
                miniStatusEl.innerHTML = `Connected: <span style="color:#4ade80">${miniList.join(', ')}</span>`;
            } else {
                miniStatusEl.textContent = 'Waiting for phones (QR)';
            }
        }
    }
}
