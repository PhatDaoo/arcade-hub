// PeerJS Host Manager (1..6 Slots) + PC Keyboard Input Manager for Chain Buddies

import { PLAYER_PALETTE } from './entities.js';

export const KEYBOARD_PRESETS = {
    1: { left: 'KeyA', right: 'KeyD', jump: 'KeyW', emote: 'KeyS', label: 'WASD' },
    2: { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', emote: 'ArrowDown', label: 'ARROWS' },
    3: { left: 'KeyJ', right: 'KeyL', jump: 'KeyI', emote: 'KeyK', label: 'IJKL' },
    4: { left: 'KeyF', right: 'KeyH', jump: 'KeyT', emote: 'KeyG', label: 'TFGH' },
    5: { left: null, right: null, jump: null, emote: null, label: 'PHONE' },
    6: { left: null, right: null, jump: null, emote: null, label: 'PHONE' }
};

export class HostNetworkManager {
    constructor(callbacks = {}) {
        this.onSlotsChanged = callbacks.onSlotsChanged || (() => {});
        this.onEmote = callbacks.onEmote || (() => {});
        this.onResetRequested = callbacks.onResetRequested || (() => {});

        this.peer = null;
        this.hostId = null;
        this.connections = [];
        this.playerMap = {}; // peerId -> slotNum (1..6)

        this.keysDown = new Set();
        this.phoneState = {};
        for (let i = 1; i <= 6; i++) {
            this.phoneState[i] = { connected: false, left: false, right: false, jump: false };
        }

        this._bindKeyboard();
    }

    _bindKeyboard() {
        window.addEventListener('keydown', (e) => {
            if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
            if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
                e.preventDefault();
            }

            const wasDown = this.keysDown.has(e.code);
            this.keysDown.add(e.code);

            if (!wasDown) {
                if (e.code === 'KeyR') {
                    this.onResetRequested();
                    return;
                }
                for (let slot = 1; slot <= 4; slot++) {
                    if (KEYBOARD_PRESETS[slot].emote === e.code) {
                        this.onEmote(slot, 'alert');
                    }
                }
            }
        });

        window.addEventListener('keyup', (e) => {
            this.keysDown.delete(e.code);
        });

        window.addEventListener('blur', () => {
            this.keysDown.clear();
        });
    }

    getInput(slot) {
        const kb = KEYBOARD_PRESETS[slot] || {};
        const ph = this.phoneState[slot] || { left: false, right: false, jump: false };
        return {
            left: Boolean(ph.left || (kb.left && this.keysDown.has(kb.left))),
            right: Boolean(ph.right || (kb.right && this.keysDown.has(kb.right))),
            jump: Boolean(ph.jump || (kb.jump && this.keysDown.has(kb.jump)))
        };
    }

    init() {
        const noteEl = document.getElementById('lobby-note');
        if (typeof window.Peer === 'undefined') {
            if (noteEl) noteEl.textContent = 'PeerJS offline — use PC keyboard (WASD, Arrows, IJKL, TFGH)';
            this.updateLobbyUI();
            return;
        }

        try {
            this.peer = new window.Peer();
        } catch {
            if (noteEl) noteEl.textContent = 'WebRTC init failed — keyboard play ready';
            this.updateLobbyUI();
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
                    width: 98,
                    height: 98,
                    colorDark: '#11141b',
                    colorLight: '#ffffff',
                    correctLevel: window.QRCode.CorrectLevel.L
                });
            }

            this.updateLobbyUI();
        });

        this.peer.on('connection', (conn) => {
            this._handleConnection(conn);
        });

        this.peer.on('error', (err) => {
            console.warn('PeerJS Host error:', err);
            if (noteEl) {
                noteEl.textContent = `P2P offline (${err.type || 'network'}) — keyboard ready`;
            }
        });

        this.updateLobbyUI();
    }

    getTakenSlots() {
        return Object.values(this.playerMap);
    }

    getSlotMetaList() {
        return PLAYER_PALETTE.map((p) => ({
            slot: p.slot,
            name: `Player ${p.slot}`,
            color: p.color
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

    broadcastLevelState(levelName, ropeEnabled, hasKey) {
        this.broadcast({
            type: 'levelState',
            levelName,
            ropeEnabled,
            hasKey
        });
    }

    sendHaptic(slotNum, pattern = [40, 25, 60]) {
        if (slotNum === null || slotNum === undefined) {
            this.broadcast({ type: 'haptic', pattern });
            return;
        }
        for (const conn of this.connections) {
            if (conn && conn.open && this.playerMap[conn.peer] === slotNum) {
                conn.send({ type: 'haptic', pattern });
            }
        }
    }

    _handleConnection(conn) {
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
                if (slotNum < 1 || slotNum > 6) return;

                const taken = this.getTakenSlots();
                const currentSlot = this.playerMap[conn.peer];
                if (taken.includes(slotNum) && currentSlot !== slotNum) {
                    conn.send({
                        type: 'requestPlayerResponse',
                        success: false,
                        message: `Slot P${slotNum} is already taken`
                    });
                    return;
                }

                if (currentSlot && currentSlot !== slotNum) {
                    this.phoneState[currentSlot] = { connected: false, left: false, right: false, jump: false };
                }

                this.playerMap[conn.peer] = slotNum;
                this.phoneState[slotNum] = { connected: true, left: false, right: false, jump: false };

                const pal = PLAYER_PALETTE[slotNum - 1];
                conn.send({
                    type: 'requestPlayerResponse',
                    success: true,
                    slot: slotNum,
                    name: `Player ${slotNum}`,
                    color: pal.color
                });

                this.broadcastPlayersUpdate();
                this.updateLobbyUI();
                this.onSlotsChanged(this.getTakenSlots());
            } else if (data.type === 'leaveSlot') {
                this._releasePeer(conn.peer);
            } else if (data.type === 'input') {
                const slotNum = this.playerMap[conn.peer];
                if (slotNum && this.phoneState[slotNum]) {
                    this.phoneState[slotNum].left = Boolean(data.left);
                    this.phoneState[slotNum].right = Boolean(data.right);
                    this.phoneState[slotNum].jump = Boolean(data.jump);
                }
            } else if (data.type === 'emote') {
                const slotNum = this.playerMap[conn.peer];
                if (slotNum) {
                    this.onEmote(slotNum, data.icon || 'alert');
                }
            }
        });

        const onDisconnect = () => {
            this._releasePeer(conn.peer);
            this.connections = this.connections.filter((c) => c.peer !== conn.peer);
        };

        conn.on('close', onDisconnect);
        conn.on('error', onDisconnect);
    }

    _releasePeer(peerId) {
        const slotNum = this.playerMap[peerId];
        if (slotNum) {
            delete this.playerMap[peerId];
            this.phoneState[slotNum] = { connected: false, left: false, right: false, jump: false };
            this.broadcastPlayersUpdate();
            this.updateLobbyUI();
            this.onSlotsChanged(this.getTakenSlots());
        }
    }

    updateLobbyUI() {
        const takenSlots = this.getTakenSlots();
        const miniList = [];

        for (let i = 1; i <= 6; i++) {
            const chipEl = document.getElementById(`lobby-slot-${i}`);
            if (!chipEl) continue;
            const pal = PLAYER_PALETTE[i - 1];
            const kb = KEYBOARD_PRESETS[i]?.label || 'PHONE';

            if (takenSlots.includes(i)) {
                chipEl.classList.add('connected');
                chipEl.innerHTML = `<span class="lobby-dot" style="background:${pal.color}"></span><strong>P${i}</strong> <span class="lobby-kb">PHONE</span>`;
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
