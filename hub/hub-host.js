// Tabletop Arcade Hub — Host Manager (One-QR PeerJS + BroadcastChannel + Same-Origin Game Peer Bridge + Hub Remote)

import { CATEGORIES, GAMES_CATALOG } from './games-catalog.js';
import { drawGameThumbnail } from './hub-cards.js';
import { getHubLang, setHubLang, ht } from './i18n.js';

const LOCAL_CHANNEL_NAME = 'tabletop-arcade-hub-local';

const state = {
    category: 'all',
    focusedIndex: 0,
    activeGame: null,
    activeGameControllerUrl: null,
    activeGameIsExtra: false,
    hubPeerId: null,
    leaderPeerId: null,
    phones: new Map(), // peerId -> { id, name, transport, conn }
    bridgePollId: null
};

let hubPeer = null;
let localChannel = null;

// DOM refs
const hubScreen = document.getElementById('hub-screen');
const stageScreen = document.getElementById('stage-screen');
const filterBar = document.getElementById('filter-bar');
const gamesGrid = document.getElementById('games-grid');
const qrEl = document.getElementById('hub-qrcode');
const qrStatusEl = document.getElementById('hub-qr-status');
const phonesListEl = document.getElementById('phones-list');
const phoneCountBadge = document.getElementById('phone-count-badge');

const stageGameNameEl = document.getElementById('stage-game-name');
const stageBridgePill = document.getElementById('stage-bridge-pill');
const stagePhonesPill = document.getElementById('stage-phones-pill');
const gameIframe = document.getElementById('game-iframe');

// ==================== HELPERS ====================
function escapeHtml(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function getFilteredGames() {
    if (state.category === 'all') return GAMES_CATALOG;
    return GAMES_CATALOG.filter((g) => g.category === state.category);
}

function buildHubControllerUrl(hubId) {
    const url = new URL('./controller.html', window.location.href);
    url.searchParams.set('hub', hubId);
    return url.toString();
}

function sendToPhone(phone, payload) {
    if (!phone) return;
    if (phone.transport === 'peer' && phone.conn && phone.conn.open) {
        phone.conn.send(payload);
    } else if (phone.transport === 'local' && localChannel) {
        localChannel.postMessage({ to: phone.id, from: 'hub', payload });
    }
}

function broadcastToPhones(payload) {
    for (const phone of state.phones.values()) {
        sendToPhone(phone, payload);
    }
}

function broadcastHubState() {
    const lang = getHubLang();
    const list = getFilteredGames();
    const focused = list[state.focusedIndex] || list[0] || null;
    const leaderPhone = state.leaderPeerId ? state.phones.get(state.leaderPeerId) : null;
    const leaderName = leaderPhone ? leaderPhone.name : '';

    for (const phone of state.phones.values()) {
        sendToPhone(phone, {
            type: 'HUB_STATE',
            lang,
            isLeader: phone.id === state.leaderPeerId,
            leaderName,
            inGame: Boolean(state.activeGame),
            activeGameTitle: state.activeGame ? state.activeGame.title : null,
            focusedGame: focused ? { id: focused.id, title: focused.title, subtitle: focused.subtitle[lang] || focused.subtitle.vi, players: focused.players } : null,
            phoneCount: state.phones.size
        });
    }
}

function applyHubLanguage() {
    const lang = getHubLang();
    document.documentElement.lang = lang;
    const sw = document.getElementById('hub-lang-switch');
    const inp = document.getElementById('hub-lang-input');
    if (sw) sw.dataset.lang = lang;
    if (inp) inp.checked = lang === 'en';

    const setText = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
    setText('brand-sub', ht('brandSub'));
    setText('txt-fullscreen', ht('fullscreen'));
    setText('txt-stage-fullscreen', ht('fullscreen'));
    setText('txt-room-title', ht('roomTitle'));
    setText('txt-qr-caption', ht('qrCaption'));
    setText('txt-connected-heading', ht('connectedHeading'));
    setText('txt-back-hub', ht('backToHub'));
    setText('txt-reload', ht('reload'));
    const tipEl = document.getElementById('txt-remote-tip');
    if (tipEl) tipEl.innerHTML = ht('remoteTip');

    if (state.hubPeerId) {
        qrStatusEl.innerHTML = ht('qrReady', escapeHtml(buildHubControllerUrl(state.hubPeerId)));
    } else {
        qrStatusEl.textContent = ht('qrInit');
    }

    renderFilters();
    renderGamesGrid();
    renderPhonesList();
    broadcastHubState();
}

// ==================== UI RENDERING ====================
function renderFilters() {
    filterBar.innerHTML = '';
    for (const cat of CATEGORIES) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `filter-pill ${state.category === cat.id ? 'active' : ''}`;
        btn.textContent = ht(cat.key);
        btn.addEventListener('click', () => {
            state.category = cat.id;
            state.focusedIndex = 0;
            renderFilters();
            renderGamesGrid();
            broadcastHubState();
        });
        filterBar.appendChild(btn);
    }
}

function renderGamesGrid() {
    const list = getFilteredGames();
    if (state.focusedIndex >= list.length) state.focusedIndex = Math.max(0, list.length - 1);

    gamesGrid.innerHTML = '';
    list.forEach((game, idx) => {
        const card = document.createElement('article');
        card.className = `game-card ${idx === state.focusedIndex ? 'focused' : ''}`;
        card.dataset.index = String(idx);

        const thumbWrap = document.createElement('div');
        thumbWrap.className = 'card-thumb-wrap';
        const canvas = document.createElement('canvas');
        canvas.className = 'card-thumb';
        drawGameThumbnail(canvas, game.id);
        thumbWrap.appendChild(canvas);

        const badge = document.createElement('span');
        badge.className = 'players-badge';
        badge.textContent = game.players;
        thumbWrap.appendChild(badge);

        const lang = getHubLang();
        const subText = game.subtitle[lang] || game.subtitle.vi;
        const tagText = game.tagline[lang] || game.tagline.vi;
        const extraText = game.extraLabel ? (game.extraLabel[lang] || game.extraLabel.vi) : '';

        const body = document.createElement('div');
        body.className = 'card-body';
        body.innerHTML = `
            <div class="card-title-row">
                <span class="card-title">${escapeHtml(game.title)}</span>
                <span class="card-sub" style="color:${game.accent}">${escapeHtml(subText)}</span>
            </div>
            <p class="card-desc">${escapeHtml(tagText)}</p>
            <div class="card-actions">
                <button type="button" class="tbtn tbtn-green btn-play-game">${ht('btnPlay')}</button>
                ${game.extraUrl ? `<button type="button" class="tbtn tbtn-blue btn-extra-game">${escapeHtml(extraText)}</button>` : ''}
            </div>
        `;

        card.appendChild(thumbWrap);
        card.appendChild(body);

        card.addEventListener('click', (e) => {
            if (e.target.closest('.btn-extra-game')) {
                launchGame(game, true);
                return;
            }
            if (e.target.closest('.btn-play-game')) {
                launchGame(game, false);
                return;
            }
            state.focusedIndex = idx;
            updateFocusHighlight();
            broadcastHubState();
        });

        card.addEventListener('dblclick', () => launchGame(game, false));
        gamesGrid.appendChild(card);
    });
}

function updateFocusHighlight() {
    const cards = gamesGrid.querySelectorAll('.game-card');
    cards.forEach((card, idx) => {
        const isFocused = idx === state.focusedIndex;
        card.classList.toggle('focused', isFocused);
        if (isFocused) {
            card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
    });
}

function renderPhonesList() {
    const count = state.phones.size;
    phoneCountBadge.textContent = ht('phoneCount', count);
    stagePhonesPill.textContent = ht('stagePhones', count);

    if (count === 0) {
        phonesListEl.innerHTML = `<div class="empty-phones-hint">${ht('emptyPhones')}</div>`;
        return;
    }

    phonesListEl.innerHTML = '';
    let idx = 1;
    for (const phone of state.phones.values()) {
        const isLeader = phone.id === state.leaderPeerId;
        const row = document.createElement('div');
        row.className = `phone-chip ${isLeader ? 'is-vip' : ''}`;
        row.title = isLeader ? 'Chủ phòng (VIP Remote)' : 'Bấm để chuyển quyền Chủ phòng (VIP)';
        row.style.cursor = 'pointer';
        row.innerHTML = `
            <div class="phone-chip-left">
                <span class="phone-dot"></span>
                <span>${escapeHtml(phone.name || `Điện thoại ${idx}`)}</span>
            </div>
            ${isLeader ? '<span class="vip-badge">VIP</span>' : `<span style="font-size:11px;color:#9aa4b8;">#${idx}</span>`}
        `;
        row.addEventListener('click', () => {
            if (state.leaderPeerId !== phone.id) {
                state.leaderPeerId = phone.id;
                renderPhonesList();
                broadcastHubState();
            }
        });
        phonesListEl.appendChild(row);
        idx++;
    }
}

// ==================== GAME LAUNCH & SAME-ORIGIN PEER BRIDGE ====================
function stopBridgePoll() {
    if (state.bridgePollId) {
        clearInterval(state.bridgePollId);
        state.bridgePollId = null;
    }
}

function extractControllerUrlFromIframe(game) {
    try {
        const doc = gameIframe.contentDocument;
        if (!doc) return null;

        // Auto-minimize duplicate QR lobby inside embedded game once detected
        const innerLobby = doc.getElementById('lobby');
        if (innerLobby && !innerLobby.dataset.hubMinimized) {
            innerLobby.classList.add('minimized');
            innerLobby.dataset.hubMinimized = '1';
        }

        // Method 1: Anchor link with controller.html?host=
        const anchor = doc.querySelector('a[href*="controller.html?host="]');
        if (anchor && anchor.href) {
            return anchor.href;
        }

        // Method 2: QRCode.js sets title attribute on #qrcode container
        const qrNode = doc.getElementById('qrcode');
        if (qrNode && qrNode.title && qrNode.title.includes('controller.html?host=')) {
            return qrNode.title;
        }
    } catch (_) {
        // Ignore transient iframe load states
    }
    return null;
}

function launchGame(game, useExtra = false) {
    stopBridgePoll();
    state.activeGame = game;
    state.activeGameIsExtra = useExtra;
    state.activeGameControllerUrl = null;

    hubScreen.classList.remove('active');
    stageScreen.classList.add('active');
    const lang = getHubLang();
    const extraText = game.extraLabel ? (game.extraLabel[lang] || game.extraLabel.vi) : '';
    stageGameNameEl.textContent = useExtra ? `${game.title} — ${extraText}` : game.title;
    stageBridgePill.className = 'stage-pill';
    stageBridgePill.textContent = useExtra ? ht('bridgeEditor') : ht('bridgeWait');

    const targetUrl = new URL(useExtra && game.extraUrl ? game.extraUrl : game.entryUrl, window.location.href);
    targetUrl.searchParams.set('hubMode', '1');
    targetUrl.searchParams.set('lang', lang);
    gameIframe.src = targetUrl.toString();

    broadcastHubState();
    if (useExtra) return;

    let attempts = 0;
    state.bridgePollId = setInterval(() => {
        attempts++;
        const ctrlUrl = extractControllerUrlFromIframe(game);
        if (ctrlUrl) {
            stopBridgePoll();
            state.activeGameControllerUrl = ctrlUrl;
            stageBridgePill.className = 'stage-pill ready';
            stageBridgePill.textContent = ht('bridgeReady');
            broadcastToPhones({
                type: 'LAUNCH_GAME',
                gameId: game.id,
                title: game.title,
                controllerUrl: ctrlUrl
            });
            return;
        }
        if (attempts > 120) {
            stopBridgePoll();
            stageBridgePill.textContent = ht('bridgeOffline');
        }
    }, 150);
}

function returnToHub() {
    stopBridgePoll();
    state.activeGame = null;
    state.activeGameIsExtra = false;
    state.activeGameControllerUrl = null;
    gameIframe.src = 'about:blank';

    stageScreen.classList.remove('active');
    hubScreen.classList.add('active');

    broadcastToPhones({ type: 'RETURN_TO_HUB' });
    broadcastHubState();
}

// ==================== REMOTE NAVIGATION (PHONE D-PAD & KEYBOARD) ====================
function handleHubNavigation(dir) {
    if (state.activeGame) {
        if (dir === 'back') returnToHub();
        return;
    }
    const list = getFilteredGames();
    if (list.length === 0) return;

    const cols = Math.max(1, Math.floor(gamesGrid.clientWidth / 280));
    if (dir === 'right') state.focusedIndex = (state.focusedIndex + 1) % list.length;
    else if (dir === 'left') state.focusedIndex = (state.focusedIndex - 1 + list.length) % list.length;
    else if (dir === 'down') state.focusedIndex = Math.min(list.length - 1, state.focusedIndex + cols);
    else if (dir === 'up') state.focusedIndex = Math.max(0, state.focusedIndex - cols);
    else if (dir === 'select') {
        launchGame(list[state.focusedIndex], false);
        return;
    }

    updateFocusHighlight();
    broadcastHubState();
}

// ==================== HUB NETWORK (PEERJS + LOCAL BROADCASTCHANNEL) ====================
function registerPhone(peerId, name, transport, conn = null) {
    const phone = {
        id: peerId,
        name: name || `Điện thoại ${state.phones.size + 1}`,
        transport,
        conn
    };
    state.phones.set(peerId, phone);
    if (!state.leaderPeerId || !state.phones.has(state.leaderPeerId)) {
        state.leaderPeerId = peerId;
    }
    renderPhonesList();
    broadcastHubState();

    // If a game is already running with a ready controller URL, send it immediately!
    if (state.activeGame && state.activeGameControllerUrl) {
        sendToPhone(phone, {
            type: 'LAUNCH_GAME',
            gameId: state.activeGame.id,
            title: state.activeGame.title,
            controllerUrl: state.activeGameControllerUrl
        });
    }
}

function unregisterPhone(peerId) {
    if (state.phones.delete(peerId)) {
        if (state.leaderPeerId === peerId) {
            const next = state.phones.keys().next();
            state.leaderPeerId = next.done ? null : next.value;
        }
        renderPhonesList();
        broadcastHubState();
    }
}

function handlePhoneMessage(peerId, data) {
    if (!data || typeof data !== 'object') return;
    if (data.type === 'HUB_HELLO') {
        const existing = state.phones.get(peerId);
        if (existing) {
            existing.name = String(data.name || '').trim().slice(0, 16) || existing.name;
            renderPhonesList();
            broadcastHubState();
        }
    } else if (data.type === 'HUB_NAV') {
        // Only the VIP Room Leader can navigate / launch / exit games from phone remote
        if (peerId === state.leaderPeerId) {
            handleHubNavigation(data.dir);
        }
    } else if (data.type === 'HUB_REQUEST_SYNC') {
        const phone = state.phones.get(peerId);
        if (phone && state.activeGame && state.activeGameControllerUrl) {
            sendToPhone(phone, {
                type: 'LAUNCH_GAME',
                gameId: state.activeGame.id,
                title: state.activeGame.title,
                controllerUrl: state.activeGameControllerUrl
            });
        } else {
            broadcastHubState();
        }
    }
}

function renderHubQr(hubId) {
    const controllerUrl = buildHubControllerUrl(hubId);
    qrEl.innerHTML = '';
    if (typeof window.QRCode !== 'undefined') {
        new window.QRCode(qrEl, {
            text: controllerUrl,
            width: 146,
            height: 146,
            colorDark: '#11141b',
            colorLight: '#ffffff',
            correctLevel: window.QRCode.CorrectLevel.L
        });
    }
    qrStatusEl.innerHTML = ht('qrReady', escapeHtml(controllerUrl));
}

function initHubNetwork() {
    // Local BroadcastChannel for instant same-browser testing
    if (typeof window.BroadcastChannel !== 'undefined') {
        localChannel = new BroadcastChannel(LOCAL_CHANNEL_NAME);
        localChannel.onmessage = (e) => {
            const msg = e.data;
            if (!msg || msg.to !== 'hub') return;
            if (msg.payload?.type === 'LOCAL_JOIN') {
                registerPhone(msg.from, msg.payload.name, 'local');
            } else if (msg.payload?.type === 'LOCAL_LEAVE') {
                unregisterPhone(msg.from);
            } else {
                handlePhoneMessage(msg.from, msg.payload);
            }
        };
    }

    if (typeof window.Peer === 'undefined') {
        state.hubPeerId = 'local-hub';
        renderHubQr('local-hub');
        return;
    }

    try {
        hubPeer = new window.Peer();
    } catch (_) {
        state.hubPeerId = 'local-hub';
        renderHubQr('local-hub');
        return;
    }

    hubPeer.on('open', (id) => {
        state.hubPeerId = id;
        renderHubQr(id);
    });

    hubPeer.on('connection', (conn) => {
        conn.on('open', () => {
            registerPhone(conn.peer, `Điện thoại ${state.phones.size + 1}`, 'peer', conn);
        });
        conn.on('data', (data) => handlePhoneMessage(conn.peer, data));
        conn.on('close', () => unregisterPhone(conn.peer));
        conn.on('error', () => unregisterPhone(conn.peer));
    });

    hubPeer.on('error', () => {
        if (!state.hubPeerId) {
            state.hubPeerId = 'local-hub';
            renderHubQr('local-hub');
        }
    });
}

// ==================== GLOBAL EVENTS & BOOT ====================
function toggleFullscreen() {
    if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
        document.exitFullscreen?.().catch(() => {});
    }
}

function bindDoubleClickGuard(btnId, labelElId, getDefaultLabel, getConfirmLabel, onConfirm) {
    const btn = document.getElementById(btnId);
    const labelEl = document.getElementById(labelElId);
    if (!btn) return;
    let armed = false;
    let timerId = null;
    const disarm = () => {
        armed = false;
        if (timerId) { clearTimeout(timerId); timerId = null; }
        btn.classList.remove('confirm-armed');
        if (labelEl) labelEl.textContent = getDefaultLabel();
    };
    btn.addEventListener('click', () => {
        if (!armed) {
            armed = true;
            btn.classList.add('confirm-armed');
            if (labelEl) labelEl.textContent = getConfirmLabel();
            timerId = setTimeout(disarm, 2200);
        } else {
            disarm();
            onConfirm();
        }
    });
}

document.getElementById('btn-fullscreen').addEventListener('click', toggleFullscreen);
document.getElementById('btn-stage-fullscreen').addEventListener('click', toggleFullscreen);
bindDoubleClickGuard(
    'btn-back-hub',
    'txt-back-hub',
    () => ht('backToHub'),
    () => (getHubLang() === 'en' ? 'Click again?' : 'Nhấn lại?'),
    returnToHub
);
bindDoubleClickGuard(
    'btn-reload-game',
    'txt-reload',
    () => ht('reload'),
    () => (getHubLang() === 'en' ? 'Reload?' : 'Tải lại?'),
    () => {
        if (state.activeGame) launchGame(state.activeGame, state.activeGameIsExtra);
    }
);

window.addEventListener('keydown', (e) => {
    if (state.activeGame) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); handleHubNavigation('right'); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); handleHubNavigation('left'); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); handleHubNavigation('down'); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); handleHubNavigation('up'); }
    else if (e.key === 'Enter') { e.preventDefault(); handleHubNavigation('select'); }
});

const hubLangInput = document.getElementById('hub-lang-input');
if (hubLangInput) {
    hubLangInput.addEventListener('change', () => {
        setHubLang(hubLangInput.checked ? 'en' : 'vi');
        applyHubLanguage();
    });
}

applyHubLanguage();
initHubNetwork();
