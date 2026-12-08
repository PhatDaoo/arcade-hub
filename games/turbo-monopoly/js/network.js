// Host WebRTC (PeerJS) Manager & Floating QR Lobby for Turbo Monopoly (1..6 Slots)

import { PLAYER_COLORS } from './board-data.js';
import { getLang, t } from './i18n.js';

export class HostNetworkManager {
    constructor(callbacks = {}) {
        this.onSlotsChanged = callbacks.onSlotsChanged || (() => {});
        this.getSlotConfigs = callbacks.getSlotConfigs || (() => []);
        this.onPhoneAction = callbacks.onPhoneAction || (() => {});
        this.onSlotJoined = callbacks.onSlotJoined || (() => {});

        this.peer = null;
        this.hostId = null;
        this.connections = [];
        this.playerMap = {}; // peerId -> slotNum (1..6)
    }

    init() {
        const noteEl = document.getElementById('lobby-note');
        if (typeof window.Peer === 'undefined') {
            if (noteEl) noteEl.textContent = 'PeerJS chưa tải được (chế độ chơi trên TV)';
            return;
        }

        try {
            this.peer = new window.Peer();
        } catch (err) {
            if (noteEl) noteEl.textContent = 'Không khởi tạo được WebRTC';
            return;
        }

        this.peer.on('open', (id) => {
            this.hostId = id;
            const basePath = window.location.pathname.replace(/index\.html$/, '');
            const baseOrigin = window.location.origin + (basePath.endsWith('/') ? basePath : basePath + '/');
            this.controllerUrl = `${baseOrigin}controller.html?host=${encodeURIComponent(id)}`;

            if (noteEl) {
                noteEl.innerHTML = t('lobbyNoteReady', this.controllerUrl);
            }

            const qrContainer = document.getElementById('qr-container');
            const qrCodeEl = document.getElementById('qrcode');
            if (qrContainer && qrCodeEl && typeof window.QRCode !== 'undefined') {
                qrContainer.style.display = 'flex';
                qrCodeEl.innerHTML = '';
                new window.QRCode(qrCodeEl, {
                    text: this.controllerUrl,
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
                noteEl.textContent = `Lỗi P2P: ${err.type || 'kết nối'}`;
            }
        });
    }

    getTakenSlots() {
        return Object.values(this.playerMap);
    }

    isSlotPhoneConnected(slotNum) {
        return this.getTakenSlots().includes(slotNum);
    }

    getSlotMetaList() {
        const configs = this.getSlotConfigs();
        return configs.map((c) => ({
            slot: c.slot,
            name: c.name,
            type: c.type,
            color: PLAYER_COLORS[c.colorIndex]?.hex || '#0ea5e9'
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

    sendHapticToSlot(slotNum, pattern = [40, 30, 80]) {
        this.sendToSlot(slotNum, { type: 'haptic', pattern });
    }

    handleNewConnection(conn) {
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
            if (!data || typeof data !== 'object') return;

            if (data.type === 'requestPlayer') {
                const slotNum = Number(data.slot ?? data.num);
                if (slotNum < 1 || slotNum > 6) return;

                const taken = this.getTakenSlots();
                const currentSlotOfThisPeer = this.playerMap[conn.peer];

                if (taken.includes(slotNum) && currentSlotOfThisPeer !== slotNum) {
                    conn.send({
                        type: 'requestPlayerResponse',
                        success: false,
                        message: `Vị trí P${slotNum} đã có người chọn!`
                    });
                    return;
                }

                this.playerMap[conn.peer] = slotNum;

                const configs = this.getSlotConfigs();
                const slotCfg = configs.find((s) => s.slot === slotNum);
                if (slotCfg && slotCfg.type !== 'human') {
                    slotCfg.type = 'human';
                    if (slotCfg.name.startsWith('Bot ')) {
                        slotCfg.name = `Người chơi ${slotNum}`;
                    }
                }
                if (data.playerName && typeof data.playerName === 'string' && data.playerName.trim()) {
                    if (slotCfg) slotCfg.name = data.playerName.trim().slice(0, 16);
                }

                const colorHex = slotCfg ? PLAYER_COLORS[slotCfg.colorIndex].hex : '#0ea5e9';
                conn.send({
                    type: 'requestPlayerResponse',
                    success: true,
                    slot: slotNum,
                    name: slotCfg ? slotCfg.name : `Người chơi ${slotNum}`,
                    color: colorHex
                });

                this.broadcastPlayersUpdate();
                this.updateLobbyUI();
                this.onSlotsChanged();
                this.onSlotJoined(slotNum);
            } else if (data.type === 'leaveSlot') {
                this.releaseConnectionSlot(conn.peer);
            } else {
                const slotNum = this.playerMap[conn.peer];
                if (slotNum) {
                    this.onPhoneAction(slotNum, data);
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
            const colorHex = cfg ? PLAYER_COLORS[cfg.colorIndex].hex : '#0ea5e9';

            if (takenSlots.includes(i)) {
                chipEl.classList.add('connected');
                chipEl.innerHTML = `<span class="lobby-dot" style="background:${colorHex}"></span><strong>P${i}</strong> <span class="lobby-kb">${t('lobbyPhoneTag')}</span>`;
                miniList.push(`P${i}`);
            } else {
                chipEl.classList.remove('connected');
                const tag = cfg ? (cfg.type === 'bot' ? 'BOT' : cfg.type === 'off' ? t('lobbyOffTag') : t('lobbyTvTag')) : t('lobbyTvTag');
                chipEl.innerHTML = `<span class="lobby-dot"></span><strong>P${i}</strong> <span class="lobby-kb">${tag}</span>`;
            }
        }

        const noteEl = document.getElementById('lobby-note');
        if (noteEl && this.controllerUrl) {
            noteEl.innerHTML = t('lobbyNoteReady', this.controllerUrl);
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
