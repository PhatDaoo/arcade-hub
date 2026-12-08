// Turbo Monopoly — Main Coordinator (Setup, Game Loop, Host UI, PeerJS Sync & Podium)

import { PLAYER_COLORS, DEFAULT_MAX_ROUNDS, DEFAULT_MAX_MINUTES } from './board-data.js';
import { HostNetworkManager } from './network.js';
import { MonopolyGameEngine, STATES } from './state-machine.js';
import { BoardRenderer } from './renderer.js';
import { SoundEngine } from './sound.js';
import { getLang, setLang, t } from './i18n.js';

const slotConfigs = [
    { slot: 1, name: 'Người chơi 1', type: 'human', colorIndex: 0 },
    { slot: 2, name: 'Người chơi 2', type: 'human', colorIndex: 1 },
    { slot: 3, name: 'Bot Tỷ Phú 3', type: 'bot',   colorIndex: 2 },
    { slot: 4, name: 'Bot Tỷ Phú 4', type: 'off',   colorIndex: 3 },
    { slot: 5, name: 'Bot Tỷ Phú 5', type: 'off',   colorIndex: 4 },
    { slot: 6, name: 'Bot Tỷ Phú 6', type: 'off',   colorIndex: 5 }
];

const sound = new SoundEngine();
let renderer = null;
let engine = null;
let network = null;
let lastFrameTime = performance.now();
let feedItems = [];

// DOM refs
const lobbyEl = document.getElementById('lobby');
const toggleLobbyBtn = document.getElementById('toggle-lobby-btn');
const setupScreen = document.getElementById('setup-screen');
const gameScreen = document.getElementById('game-screen');
const slotsGridEl = document.getElementById('slots-grid');
const setupWarningEl = document.getElementById('setup-warning');
const roundSelectEl = document.getElementById('max-rounds-select');
const timeSelectEl = document.getElementById('max-minutes-select');
const boardWrapEl = document.getElementById('board-stage-wrap');
const boardCanvas = document.getElementById('board-canvas');
const roundPillEl = document.getElementById('round-pill');
const clockPillEl = document.getElementById('clock-pill');
const leaderboardEl = document.getElementById('leaderboard-list');
const hostControlsEl = document.getElementById('host-controls-body');
const feedListEl = document.getElementById('feed-list');
const gameoverModalEl = document.getElementById('gameover-modal');
const gameoverReasonEl = document.getElementById('gameover-reason');
const podiumListEl = document.getElementById('podium-list');

function init() {
    renderer = new BoardRenderer(boardCanvas);

    engine = new MonopolyGameEngine({
        onLog: addFeedItem,
        onSound: (name) => sound.play(name),
        onMoneyFx: (fx) => renderer.spawnMoneyFx(fx),
        onSyncPhones: syncAllConnectedPhones,
        onAuctionStart: (payload) => {
            network.broadcast({ type: 'auctionStart', ...payload });
        },
        onHaptic: (slot, pattern) => network.sendHapticToSlot(slot, pattern),
        onGameOver: showGameOverModal
    });

    network = new HostNetworkManager({
        getSlotConfigs: () => slotConfigs,
        onSlotsChanged: () => {
            renderSetupSlots();
            network.updateLobbyUI();
        },
        onSlotJoined: (slot) => {
            // Immediately sync state if game is already running and let phone take over bot slot
            if (engine.state !== STATES.LOBBY) {
                const engP = engine.playersBySlot[slot];
                const cfg = slotConfigs.find((c) => c.slot === slot);
                if (engP && engP.type === 'bot') {
                    engP.type = 'human';
                    if (cfg && cfg.name) engP.name = cfg.name;
                    addFeedItem(`${engP.name} (điện thoại) đã tiếp quản lượt!`, 'accent');
                }
                network.sendToSlot(slot, engine.buildPlayerSyncPayload(slot));
                renderSidePanel();
            }
        },
        onPhoneAction: (slot, data) => {
            engine.handlePhoneAction(slot, data);
            renderSidePanel();
        }
    });
    network.init();

    bindUIEvents();
    applyLanguageUI();
    renderSetupSlots();
    handleResize();
    window.addEventListener('resize', handleResize);
    requestAnimationFrame(gameLoop);
}

function bindUIEvents() {
    toggleLobbyBtn.addEventListener('click', () => {
        lobbyEl.classList.toggle('minimized');
        toggleLobbyBtn.textContent = lobbyEl.classList.contains('minimized') ? t('lobbyShow') : t('lobbyHide');
    });

    // Language toggle switches (Setup + Game bar stay in sync without DOM rebuild flicker)
    document.querySelectorAll('.lang-toggle-input').forEach((input) => {
        input.addEventListener('change', (e) => {
            const nextLang = e.target.checked ? 'en' : 'vi';
            setLang(nextLang);
            applyLanguageUI();
            if (network) {
                network.broadcast({ type: 'setLang', lang: nextLang });
                network.updateLobbyUI();
            }
            updateSetupSlotsLanguageInPlace();
            renderSidePanel();
        });
    });

    document.getElementById('btn-add-bot').addEventListener('click', () => {
        const offSlot = slotConfigs.find((s) => s.type === 'off');
        if (offSlot) {
            offSlot.type = 'bot';
            offSlot.name = t('defaultBot', offSlot.slot);
            renderSetupSlots();
            network.broadcastPlayersUpdate();
            network.updateLobbyUI();
        }
    });

    document.getElementById('btn-reset-slots').addEventListener('click', () => {
        slotConfigs.forEach((s, idx) => {
            const hasPhone = network.isSlotPhoneConnected(s.slot);
            if (hasPhone) {
                s.type = 'human';
            } else if (idx < 2) {
                s.type = 'human';
                s.name = t('defaultPlayer', s.slot);
            } else if (idx === 2) {
                s.type = 'bot';
                s.name = t('defaultBot', s.slot);
            } else {
                s.type = 'off';
                s.name = t('defaultBot', s.slot);
            }
        });
        renderSetupSlots();
        network.broadcastPlayersUpdate();
        network.updateLobbyUI();
    });

    document.getElementById('btn-start-match').addEventListener('click', startMatch);

    document.getElementById('btn-mute').addEventListener('click', (e) => {
        sound.setMuted(!sound.muted);
        e.currentTarget.textContent = sound.muted ? t('soundOff') : t('soundOn');
    });

    document.getElementById('btn-end-early').addEventListener('click', () => {
        if (engine.state !== STATES.LOBBY && engine.state !== STATES.GAME_OVER) {
            engine.endGame(t('earlyEndReason'));
        }
    });

    document.getElementById('btn-back-setup').addEventListener('click', backToSetup);
    document.getElementById('btn-play-again').addEventListener('click', () => {
        gameoverModalEl.classList.remove('open');
        startMatch();
    });
    document.getElementById('btn-modal-setup').addEventListener('click', () => {
        gameoverModalEl.classList.remove('open');
        backToSetup();
    });

    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && gameScreen.classList.contains('active')) {
            backToSetup();
        }
    });
}

function applyLanguageUI() {
    const isEn = getLang() === 'en';
    document.documentElement.lang = getLang();

    document.querySelectorAll('.lang-switch').forEach((sw) => {
        sw.classList.toggle('is-en', isEn);
        const cb = sw.querySelector('.lang-toggle-input');
        if (cb) cb.checked = isEn;
        sw.querySelector('.lang-vi')?.classList.toggle('active', !isEn);
        sw.querySelector('.lang-en')?.classList.toggle('active', isEn);
    });

    const setTxt = (id, text) => {
        const el = document.getElementById(id);
        if (el) el.textContent = text;
    };

    setTxt('lobby-title-text', t('lobbyTitle'));
    toggleLobbyBtn.textContent = lobbyEl.classList.contains('minimized') ? t('lobbyShow') : t('lobbyHide');
    setTxt('qr-label', t('lobbyScanQr'));
    setTxt('brand-sub', t('brandSub'));
    setTxt('opt-rounds-label', t('optRounds'));
    setTxt('opt-time-label', t('optTime'));
    setTxt('btn-add-bot-text', t('btnAddBot'));
    setTxt('btn-reset-text', t('btnReset'));
    setTxt('btn-start-text', t('btnStart'));
    setTxt('btn-mute', sound.muted ? t('soundOff') : t('soundOn'));
    setTxt('btn-end-early', t('btnEndEarly'));
    setTxt('btn-back-setup-text', t('btnSetup'));
    setTxt('panel-lb-title', t('panelLeaderboard'));
    setTxt('panel-hc-title', t('panelQuickCtrl'));
    setTxt('panel-feed-title', t('panelFeed'));
    setTxt('gameover-title', t('gameOverTitle'));
    setTxt('btn-play-again', t('btnPlayAgain'));
    setTxt('btn-modal-setup', t('btnBackSetup'));

    if (roundSelectEl && roundSelectEl.options.length === 3) {
        roundSelectEl.options[0].textContent = t('roundOpt12');
        roundSelectEl.options[1].textContent = t('roundOpt20');
        roundSelectEl.options[2].textContent = t('roundOpt30');
    }
    if (timeSelectEl && timeSelectEl.options.length === 3) {
        timeSelectEl.options[0].textContent = t('minOpt15');
        timeSelectEl.options[1].textContent = t('minOpt20');
        timeSelectEl.options[2].textContent = t('minOpt30');
    }
}

function updateSetupSlotsLanguageInPlace() {
    const activeCount = slotConfigs.filter((s) => s.type !== 'off').length;
    setupWarningEl.textContent = activeCount < 2 ? t('warnMinPlayers') : '';

    const cards = slotsGridEl.querySelectorAll('.slot-card');
    cards.forEach((card, idx) => {
        const cfg = slotConfigs[idx];
        if (!cfg) return;
        const phoneOnline = network.isSlotPhoneConnected(cfg.slot);
        const pill = card.querySelector('.slot-phone-pill');
        if (pill) pill.textContent = phoneOnline ? t('phoneOnline') : t('phoneOffline');
        const btnHuman = card.querySelector('[data-type="human"]');
        const btnBot = card.querySelector('[data-type="bot"]');
        const btnOff = card.querySelector('[data-type="off"]');
        if (btnHuman) btnHuman.textContent = t('typeHuman');
        if (btnBot) btnBot.textContent = t('typeBot');
        if (btnOff) btnOff.textContent = t('typeOff');
    });
}

function renderSetupSlots() {
    slotsGridEl.innerHTML = '';
    const activeCount = slotConfigs.filter((s) => s.type !== 'off').length;
    setupWarningEl.textContent = activeCount < 2 ? t('warnMinPlayers') : '';

    for (const cfg of slotConfigs) {
        const color = PLAYER_COLORS[cfg.colorIndex];
        const phoneOnline = network.isSlotPhoneConnected(cfg.slot);

        const card = document.createElement('div');
        card.className = `slot-card ${cfg.type === 'off' ? 'is-off' : ''}`;
        card.style.borderTopColor = color.hex;

        card.innerHTML = `
            <div class="slot-card-top">
                <span class="slot-badge" style="background:${color.hex}">P${cfg.slot} • ${color.name}</span>
                <span class="slot-phone-pill ${phoneOnline ? 'online' : ''}">${phoneOnline ? t('phoneOnline') : t('phoneOffline')}</span>
            </div>
            <input class="slot-name-input" type="text" maxlength="16" value="${escapeHtml(cfg.name)}" ${cfg.type === 'off' ? 'disabled' : ''} />
            <div class="slot-type-row">
                <button type="button" class="slot-type-btn ${cfg.type === 'human' ? 'active' : ''}" data-type="human">${t('typeHuman')}</button>
                <button type="button" class="slot-type-btn ${cfg.type === 'bot' ? 'active-bot' : ''}" data-type="bot">${t('typeBot')}</button>
                <button type="button" class="slot-type-btn ${cfg.type === 'off' ? 'active-off' : ''}" data-type="off">${t('typeOff')}</button>
            </div>
        `;

        const inputEl = card.querySelector('.slot-name-input');
        inputEl.addEventListener('input', (e) => {
            cfg.name = e.target.value || t('defaultPlayer', cfg.slot);
            network.broadcastPlayersUpdate();
        });

        card.querySelectorAll('.slot-type-btn').forEach((btn) => {
            btn.addEventListener('click', () => {
                const newType = btn.dataset.type;
                cfg.type = newType;
                if (newType === 'bot' && (cfg.name.startsWith('Người chơi') || cfg.name.startsWith('Player'))) {
                    cfg.name = t('defaultBot', cfg.slot);
                } else if (newType === 'human' && (cfg.name.startsWith('Bot ') || cfg.name.startsWith('Tycoon Bot'))) {
                    cfg.name = t('defaultPlayer', cfg.slot);
                }
                renderSetupSlots();
                network.broadcastPlayersUpdate();
                network.updateLobbyUI();
            });
        });

        slotsGridEl.appendChild(card);
    }
}

function startMatch() {
    const activeCount = slotConfigs.filter((s) => s.type !== 'off').length;
    if (activeCount < 2) {
        setupWarningEl.textContent = 'Cần tối thiểu 2 người chơi để bắt đầu!';
        return;
    }

    feedItems = [];
    feedListEl.innerHTML = '';
    gameoverModalEl.classList.remove('open');

    setupScreen.classList.remove('active');
    gameScreen.classList.add('active');
    lobbyEl.classList.add('minimized');
    toggleLobbyBtn.textContent = t('lobbyShow');

    const maxRounds = Number(roundSelectEl.value) || DEFAULT_MAX_ROUNDS;
    const maxMinutes = Number(timeSelectEl.value) || DEFAULT_MAX_MINUTES;

    handleResize();
    engine.startMatch(slotConfigs, { maxRounds, maxMinutes });
    renderSidePanel();
}

function backToSetup() {
    engine.state = STATES.LOBBY;
    gameoverModalEl.classList.remove('open');
    gameScreen.classList.remove('active');
    setupScreen.classList.add('active');
    lobbyEl.classList.remove('minimized');
    toggleLobbyBtn.textContent = t('lobbyHide');
    syncAllConnectedPhones();
    renderSetupSlots();
}

function syncAllConnectedPhones() {
    if (!network || !engine) return;
    for (const slot of network.getTakenSlots()) {
        network.sendToSlot(slot, engine.buildPlayerSyncPayload(slot));
    }
}

function addFeedItem(text, tone = 'info') {
    feedItems.unshift({ text, tone, time: formatClock(engine ? engine.elapsedSec : 0) });
    if (feedItems.length > 40) feedItems.pop();
    if (!feedListEl) return;
    feedListEl.innerHTML = feedItems
        .map((it) => `<div class="feed-item ${it.tone}">[${it.time}] ${escapeHtml(it.text)}</div>`)
        .join('');
}

function renderSidePanel() {
    if (!engine || engine.state === STATES.LOBBY) return;

    roundPillEl.textContent = t('roundPill', engine.round, engine.maxRounds);
    const remainSec = Math.max(0, Math.ceil(engine.maxMinutes * 60 - engine.elapsedSec));
    clockPillEl.textContent = t('clockPill', formatClock(remainSec));

    const cur = engine.getCurrentPlayer();
    const rankings = engine.getRankings();
    leaderboardEl.innerHTML = rankings
        .map((r, idx) => {
            const p = r.player;
            const propsCount = engine.getPlayerProperties(p.slot).length;
            const isCur = cur && cur.slot === p.slot && !p.bankrupt;
            return `
                <div class="lb-row ${isCur ? 'active-turn' : ''} ${p.bankrupt ? 'bankrupt' : ''}" style="border-left-color:${p.color}">
                    <div class="lb-rank">#${idx + 1}</div>
                    <div class="lb-info">
                        <div class="lb-name-line">
                            <span>${escapeHtml(p.name)}</span>
                            ${isCur ? `<span class="lb-tag turn-tag">${t('tagTurn')}</span>` : ''}
                            ${p.inJail ? `<span class="lb-tag jail-tag">${t('tagJail')}</span>` : ''}
                            ${p.type === 'bot' ? '<span class="lb-tag">BOT</span>' : ''}
                        </div>
                        <div class="lb-meta">${t('lbMeta', propsCount, p.secretCards.length)}</div>
                    </div>
                    <div class="lb-money">
                        <div class="lb-cash">$${p.cash}</div>
                        <div class="lb-worth">${t('lbWorth', r.worth.total)}</div>
                    </div>
                </div>
            `;
        })
        .join('');

    renderHostQuickControls(cur);
}

let lastHostControlsSig = '';

function renderHostQuickControls(cur) {
    if (!cur || !hostControlsEl) return;
    const st = engine.state;
    const sec = Math.ceil(st === STATES.BLIND_AUCTION ? engine.auction.timer : engine.stateTimer);
    const snap = st === STATES.BLIND_AUCTION ? engine.auction.getPublicSnapshot() : null;
    const sig = [
        st,
        cur.slot,
        cur.type,
        cur.inJail ? 1 : 0,
        cur.cash >= 100 ? 1 : 0,
        engine.activeTile ? engine.activeTile.id : -1,
        engine.pendingRent ? engine.pendingRent.amount : -1,
        engine.rolledDoublesThisTurn ? 1 : 0,
        snap?.tile?.id ?? -1,
        getLang()
    ].join('|');

    if (sig === lastHostControlsSig) {
        const timerSpan = document.getElementById('hc-timer-sec');
        if (timerSpan) timerSpan.textContent = `${sec}s`;
        return;
    }
    lastHostControlsSig = sig;

    if (st === STATES.BLIND_AUCTION) {
        hostControlsEl.innerHTML = `
            <div class="host-turn-hint">
                <span>${t('hcAuctionLabel')} ${escapeHtml(snap?.tile?.name || '')}</span>
                <span id="hc-timer-sec">${sec}s</span>
            </div>
            <div class="host-btn-row">
                <button class="btn btn-secondary" id="hc-pass-all" type="button">${t('hcPassAll')}</button>
            </div>
        `;
        const passBtn = document.getElementById('hc-pass-all');
        if (passBtn) {
            passBtn.onclick = () => {
                const liveSnap = engine.auction.getPublicSnapshot();
                if (!liveSnap) return;
                for (const s of liveSnap.eligibleSlots) {
                    const p = engine.playersBySlot[s];
                    if (p && p.type === 'bot') continue;
                    if (!engine.auction.hasSubmitted(s) && !network.isSlotPhoneConnected(s)) {
                        engine.handleAuctionBid(s, null);
                    }
                }
            };
        }
        return;
    }

    if (cur.type === 'bot') {
        hostControlsEl.innerHTML = `
            <div class="host-turn-hint">
                <span>${escapeHtml(cur.name)} ${t('hcBotThinking')}</span>
                <span>BOT</span>
            </div>
        `;
        return;
    }

    let buttonsHtml = '';
    if (st === STATES.TURN_START) {
        buttonsHtml = `
            <button class="btn btn-primary" id="hc-roll" type="button">${t('hcRoll')}</button>
            ${cur.inJail && cur.cash >= 100 ? `<button class="btn btn-blue" id="hc-bail" type="button">${t('hcBail')}</button>` : ''}
        `;
    } else if (st === STATES.BUY_DECISION && engine.activeTile) {
        buttonsHtml = `
            <button class="btn btn-start" id="hc-buy" type="button">${t('hcBuy', engine.activeTile.price)}</button>
            <button class="btn btn-primary" id="hc-auction" type="button">${t('hcAuction')}</button>
        `;
    } else if (st === STATES.PAY_RENT && engine.pendingRent) {
        buttonsHtml = `
            <button class="btn btn-danger" id="hc-payrent" type="button">${t('hcPayRent', engine.pendingRent.amount)}</button>
        `;
    } else if (st === STATES.TURN_MANAGE) {
        buttonsHtml = `
            <button class="btn btn-blue" id="hc-endturn" type="button">${engine.rolledDoublesThisTurn ? t('hcRollAgain') : t('hcEndTurn')}</button>
        `;
    } else {
        buttonsHtml = `<div style="font-size:12px;color:#9aa4b8;font-weight:700;">${t('hcProcessing')}</div>`;
    }

    hostControlsEl.innerHTML = `
        <div class="host-turn-hint">
            <span>${t('hcSupport')} <strong>${escapeHtml(cur.name)}</strong></span>
            <span id="hc-timer-sec">${sec}s</span>
        </div>
        <div class="host-btn-row">${buttonsHtml}</div>
    `;

    const bind = (id, fn) => {
        const el = document.getElementById(id);
        if (el) el.onclick = () => { fn(); renderSidePanel(); };
    };
    bind('hc-roll', () => engine.triggerRollDice(cur.slot, false));
    bind('hc-bail', () => engine.handlePayJailBail(cur.slot));
    bind('hc-buy', () => engine.handleBuyDecision(cur.slot, 'buy'));
    bind('hc-auction', () => engine.handleBuyDecision(cur.slot, 'auction'));
    bind('hc-payrent', () => engine.finalizePendingRent());
    bind('hc-endturn', () => engine.handleEndTurn(cur.slot));
}

function showGameOverModal(rankings, reason) {
    gameoverReasonEl.textContent = reason;
    podiumListEl.innerHTML = rankings
        .map((r, idx) => `
            <div class="podium-row ${idx === 0 ? 'winner' : ''}" style="border-left-color:${r.player.color}">
                <div class="podium-left">
                    <span class="podium-pos">#${idx + 1}</span>
                    <div>
                        <div class="podium-name">${escapeHtml(r.player.name)}</div>
                        <div class="podium-breakdown">${t('gameOverBreakdown', r.worth.cash, r.worth.landValue, r.worth.houseValue)}</div>
                    </div>
                </div>
                <div class="podium-total">$${r.worth.total}</div>
            </div>
        `)
        .join('');
    gameoverModalEl.classList.add('open');
}

let uiRefreshAccum = 0;
function gameLoop(now) {
    const dt = Math.min(0.05, (now - lastFrameTime) / 1000);
    lastFrameTime = now;

    if (engine.state !== STATES.LOBBY) {
        engine.update(dt);
        renderer.render(engine, dt);
        uiRefreshAccum += dt;
        if (uiRefreshAccum >= 0.25) {
            uiRefreshAccum = 0;
            renderSidePanel();
        }
    }

    requestAnimationFrame(gameLoop);
}

function handleResize() {
    if (!boardWrapEl || !renderer) return;
    const rect = boardWrapEl.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
        renderer.resize(rect.width, rect.height);
    }
}

function formatClock(totalSec) {
    const m = Math.floor(totalSec / 60);
    const s = Math.floor(totalSec % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function escapeHtml(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

init();
