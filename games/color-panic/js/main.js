// Color Panic — Main 60fps Game Loop, 6-Slot Setup & State Machine (ANNOUNCE -> DROP -> RESTORE -> RESULT)

import { COLOR_PALETTE, getLang, setLang, onLangChange, t, getColorLabel, getShapeLabel } from './i18n.js';
import { GameBoard, getShapeSvgMarkup } from './board.js';
import { Player, PLAYER_COLORS, KEYBOARD_PRESETS, resolvePlayerCollisions } from './player.js';
import { BotAI } from './ai.js';
import { ParticleSystem } from './particles.js';
import { sound } from './sound.js';
import { HostNetworkManager } from './network.js';

const ANNOUNCE_START_SEC = 3.2;
const ANNOUNCE_MIN_SEC = 1.35;
const WARNING_SHAKE_SEC = 0.6;
const DROP_DURATION_SEC = 1.4;
const RESTORE_DURATION_SEC = 1.1;
const RESULT_PAUSE_SEC = 2.4;

// ==================== STATE ====================
const slotConfigs = [
    { slot: 1, name: 'Player 1', type: 'human', colorIndex: 0, phoneConnected: false },
    { slot: 2, name: 'Player 2', type: 'human', colorIndex: 1, phoneConnected: false },
    { slot: 3, name: 'Bot 3', type: 'bot', colorIndex: 2, phoneConnected: false },
    { slot: 4, name: 'Bot 4', type: 'bot', colorIndex: 3, phoneConnected: false },
    { slot: 5, name: 'Bot 5', type: 'bot', colorIndex: 4, phoneConnected: false },
    { slot: 6, name: 'Bot 6', type: 'bot', colorIndex: 5, phoneConnected: false }
];

const phoneInputs = {};
for (let i = 1; i <= 6; i++) {
    phoneInputs[i] = { vx: 0, vy: 0, shoveQueued: false };
}

const keysDown = new Set();

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const board = new GameBoard(canvas.width, canvas.height);
const particles = new ParticleSystem();
const botAI = new BotAI();

const game = {
    screen: 'setup', // 'setup' | 'game'
    phase: 'IDLE',   // 'IDLE' | 'COUNTDOWN' | 'ANNOUNCE' | 'DROP' | 'RESTORE' | 'RESULT' | 'VICTORY'
    roundNumber: 1,
    turnNumber: 1,
    targetScore: 3,
    trapEnabled: true,
    trapActive: false,
    displayedTextColorIdx: 0,
    safeTileCount: 6,
    phaseTimer: 0,
    phaseDuration: 3.2,
    countdownValue: 3,
    lastWarnTick: 0,
    players: [],
    lastFrameTime: 0,
    stateSyncAccum: 0,
    scoreboardAccum: 0
};

// ==================== NETWORK MANAGER ====================
const network = new HostNetworkManager({
    getSlotConfigs: () => slotConfigs,
    onSlotsChanged: () => {
        renderSlotsGrid();
        updateSetupValidation();
    },
    onJoystick: (slotNum, vx, vy) => {
        if (phoneInputs[slotNum]) {
            phoneInputs[slotNum].vx = vx;
            phoneInputs[slotNum].vy = vy;
        }
    },
    onAction: (slotNum, btn, pressed) => {
        if (btn === 'shove' && pressed && phoneInputs[slotNum]) {
            phoneInputs[slotNum].shoveQueued = true;
        }
    }
});

// ==================== KEYBOARD INPUT ====================
window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
    keysDown.add(e.code);

    if (e.code === 'Escape' && game.screen === 'game') {
        goToSetupScreen();
        return;
    }

    if (game.screen === 'game' && (game.phase === 'ANNOUNCE' || game.phase === 'DROP' || game.phase === 'RESTORE')) {
        for (const p of game.players) {
            if (p.type !== 'human' || !p.alive || p.falling) continue;
            const preset = KEYBOARD_PRESETS[p.slot];
            if (preset && preset.shove.includes(e.code)) {
                e.preventDefault();
                p.shoveRequested = true;
            }
        }
    }
});

window.addEventListener('keyup', (e) => {
    keysDown.delete(e.code);
});

function applyHumanInputs() {
    for (const p of game.players) {
        if (p.type !== 'human' || !p.alive || p.falling) continue;

        let vx = 0;
        let vy = 0;

        // Keyboard
        const preset = KEYBOARD_PRESETS[p.slot];
        if (preset && preset.up) {
            if (keysDown.has(preset.left)) vx -= 1;
            if (keysDown.has(preset.right)) vx += 1;
            if (keysDown.has(preset.up)) vy -= 1;
            if (keysDown.has(preset.down)) vy += 1;
        }

        // Phone joystick overrides when tilted
        const pi = phoneInputs[p.slot];
        if (pi) {
            if (Math.hypot(pi.vx, pi.vy) > 0.08) {
                vx = pi.vx;
                vy = pi.vy;
            }
            if (pi.shoveQueued) {
                p.shoveRequested = true;
                pi.shoveQueued = false;
            }
        }

        const mag = Math.hypot(vx, vy);
        if (mag > 1) {
            vx /= mag;
            vy /= mag;
        }
        p.inputVx = vx;
        p.inputVy = vy;
    }
}

// ==================== BILINGUAL UI SYNC ====================
function applyStaticTranslations() {
    const lang = getLang();
    document.documentElement.lang = lang;

    // Sync both switches
    for (const [swId, inId] of [
        ['setup-lang-switch', 'setup-lang-input'],
        ['game-lang-switch', 'game-lang-input']
    ]) {
        const sw = document.getElementById(swId);
        const inp = document.getElementById(inId);
        if (sw) sw.dataset.lang = lang;
        if (inp) inp.checked = lang === 'en';
    }

    const setText = (id, text) => {
        const el = document.getElementById(id);
        if (el) el.textContent = text;
    };

    setText('lobby-title-text', t('lobbyTitle'));
    setText('qr-label', t('scanToJoin'));
    const lobbyEl = document.getElementById('lobby');
    const toggleBtn = document.getElementById('toggle-lobby-btn');
    if (toggleBtn && lobbyEl) {
        toggleBtn.textContent = lobbyEl.classList.contains('minimized') ? t('show') : t('hide');
    }

    setText('brand-sub', t('subtitle'));
    setText('lbl-win-rounds', t('winRounds'));
    setText('lbl-trap-mode', t('trapMode'));
    setText('btn-add-bots-text', t('addBot'));
    setText('btn-reset-slots-text', t('reset'));
    setText('btn-start-text', t('startMatch'));
    setText('btn-back-setup-text', t('setupEsc'));
    setText('scoreboard-title-text', t('scoreboardTitle'));
    setText('btn-rematch-text', t('playAgain'));
    setText('btn-victory-setup', t('backToSetup'));
    setText('trap-pill', t('trapHint'));

    const hintEl = document.getElementById('scoreboard-hint');
    if (hintEl) hintEl.innerHTML = t('scoreboardHint');

    const muteBtn = document.getElementById('btn-mute');
    if (muteBtn) muteBtn.textContent = sound.muted ? t('soundOff') : t('soundOn');

    // Update target score dropdown option labels
    const sel = document.getElementById('target-score-select');
    if (sel && sel.options.length >= 4) {
        sel.options[0].textContent = t('rounds3');
        sel.options[1].textContent = t('rounds5');
        sel.options[2].textContent = t('rounds7');
        sel.options[3].textContent = t('endless');
    }

    renderSlotsGrid();
    updateSetupValidation();
    updateGameHudText();
    updateTargetBanner();
    renderScoreboard();
    network.refreshLangUI();
}

// ==================== SETUP SCREEN RENDERING ====================
function renderSlotsGrid() {
    const grid = document.getElementById('slots-grid');
    if (!grid) return;
    grid.innerHTML = '';

    for (const cfg of slotConfigs) {
        const color = PLAYER_COLORS[cfg.colorIndex];
        const card = document.createElement('div');
        card.className = `slot-card ${cfg.type === 'off' ? 'off' : ''}`;
        card.style.borderTopColor = color.hex;

        const phoneConnected = network.isSlotConnected(cfg.slot);
        const kbLabel = KEYBOARD_PRESETS[cfg.slot]?.label || 'Phone';
        const controlHint = phoneConnected
            ? t('phoneBadge')
            : cfg.type === 'bot'
                ? t('botLabel')
                : cfg.type === 'off'
                    ? t('offLabel')
                    : `${t('keysLabel')}: ${kbLabel}`;

        card.innerHTML = `
            <div class="slot-top">
                <div class="slot-badge">
                    <span class="slot-swatch" style="background:${color.hex}"></span>
                    <span>P${cfg.slot}</span>
                </div>
                ${phoneConnected
                    ? `<div style="display:flex;gap:5px;align-items:center;">
                        <span class="slot-phone-tag">${t('phoneBadge')}</span>
                        <button class="slot-kick-btn" type="button" data-kick="${cfg.slot}">${t('kickPhone')}</button>
                       </div>`
                    : ''}
            </div>
            <input class="slot-name-input" type="text" maxlength="14" value="${cfg.name}" data-name-slot="${cfg.slot}" ${cfg.type === 'off' ? 'disabled' : ''} />
            <div class="slot-type-row">
                <button type="button" class="type-btn ${cfg.type === 'off' ? 'active' : ''}" data-slot="${cfg.slot}" data-type="off">${t('slotOff')}</button>
                <button type="button" class="type-btn human ${cfg.type === 'human' ? 'active' : ''}" data-slot="${cfg.slot}" data-type="human">${t('slotHuman')}</button>
                <button type="button" class="type-btn bot ${cfg.type === 'bot' ? 'active' : ''}" data-slot="${cfg.slot}" data-type="bot">${t('slotBot')}</button>
            </div>
            <div class="slot-meta">
                <span>${controlHint}</span>
                <div class="color-dots">
                    ${PLAYER_COLORS.map((c, idx) => `
                        <button type="button" class="color-dot-btn ${cfg.colorIndex === idx ? 'selected' : ''}"
                            style="background:${c.hex}" data-color-slot="${cfg.slot}" data-color-idx="${idx}"
                            aria-label="${c.name}"></button>
                    `).join('')}
                </div>
            </div>
        `;

        grid.appendChild(card);
    }

    // Bind events
    grid.querySelectorAll('.type-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            const slotNum = Number(btn.dataset.slot);
            const nextType = btn.dataset.type;
            const cfg = slotConfigs.find((s) => s.slot === slotNum);
            if (!cfg) return;
            cfg.type = nextType;
            if (nextType === 'bot' && cfg.name.startsWith('Player ')) {
                cfg.name = `Bot ${slotNum}`;
            } else if (nextType === 'human' && cfg.name.startsWith('Bot ')) {
                cfg.name = `Player ${slotNum}`;
            }
            if (nextType !== 'human' && network.isSlotConnected(slotNum)) {
                network.kickSlot(slotNum);
            }
            renderSlotsGrid();
            updateSetupValidation();
            network.broadcastPlayersUpdate();
        });
    });

    grid.querySelectorAll('.slot-name-input').forEach((inp) => {
        inp.addEventListener('input', () => {
            const slotNum = Number(inp.dataset.nameSlot);
            const cfg = slotConfigs.find((s) => s.slot === slotNum);
            if (cfg) {
                cfg.name = inp.value.trim() || `Player ${slotNum}`;
                network.broadcastPlayersUpdate();
            }
        });
    });

    grid.querySelectorAll('.color-dot-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            const slotNum = Number(btn.dataset.colorSlot);
            const colorIdx = Number(btn.dataset.colorIdx);
            const cfg = slotConfigs.find((s) => s.slot === slotNum);
            if (cfg) {
                cfg.colorIndex = colorIdx;
                renderSlotsGrid();
                network.updateLobbyUI();
                network.broadcastPlayersUpdate();
            }
        });
    });

    grid.querySelectorAll('.slot-kick-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            network.kickSlot(Number(btn.dataset.kick));
        });
    });
}

function getActiveSlotConfigs() {
    return slotConfigs.filter((s) => s.type !== 'off');
}

function updateSetupValidation() {
    const active = getActiveSlotConfigs();
    const warnEl = document.getElementById('setup-warning');
    const startBtn = document.getElementById('btn-start-match');
    const targetVal = Number(document.getElementById('target-score-select')?.value ?? 3);

    if (active.length < 2) {
        if (warnEl) {
            warnEl.textContent = t('needPlayers');
            warnEl.classList.add('error');
        }
        if (startBtn) startBtn.disabled = true;
    } else {
        if (warnEl) {
            warnEl.classList.remove('error');
            warnEl.textContent = targetVal > 0
                ? t('readySummary', { n: active.length, t: targetVal })
                : t('readyEndless', { n: active.length });
        }
        if (startBtn) startBtn.disabled = false;
    }
}

// ==================== GAME FLOW & STATE MACHINE ====================
function getAnnounceDuration(turnNumber) {
    // Smoothly decreases from 3.2s on turn 1 down to 1.35s on turn 8+
    const tNorm = Math.min(1, Math.max(0, (turnNumber - 1) / 7));
    return Number((ANNOUNCE_START_SEC - (ANNOUNCE_START_SEC - ANNOUNCE_MIN_SEC) * tNorm).toFixed(2));
}

function startMatch() {
    const active = getActiveSlotConfigs();
    if (active.length < 2) return;

    sound.ensureContext();
    game.targetScore = Number(document.getElementById('target-score-select')?.value ?? 3);
    game.trapEnabled = Boolean(document.getElementById('trap-mode-toggle')?.checked);
    game.roundNumber = 1;

    const spawns = board.getSpawnPoints(active.length);
    game.players = active.map((cfg, idx) => new Player({
        slot: cfg.slot,
        name: cfg.name,
        type: cfg.type,
        colorIndex: cfg.colorIndex,
        x: spawns[idx].x,
        y: spawns[idx].y
    }));

    document.getElementById('setup-screen').classList.remove('active');
    document.getElementById('game-screen').classList.add('active');
    document.getElementById('victory-modal').classList.add('hidden');
    game.screen = 'game';

    // Minimize lobby automatically during match so top bar is unobstructed
    const lobbyEl = document.getElementById('lobby');
    if (lobbyEl && !lobbyEl.classList.contains('minimized')) {
        lobbyEl.classList.add('minimized');
        const toggleBtn = document.getElementById('toggle-lobby-btn');
        if (toggleBtn) toggleBtn.textContent = t('show');
    }

    startRound();
}

function goToSetupScreen() {
    game.screen = 'setup';
    game.phase = 'IDLE';
    particles.clear();
    document.getElementById('game-screen').classList.remove('active');
    document.getElementById('setup-screen').classList.add('active');
    document.getElementById('victory-modal').classList.add('hidden');
    document.getElementById('arena-overlay').classList.add('hidden');
    renderSlotsGrid();
    updateSetupValidation();
}

function startRound() {
    particles.clear();
    game.turnNumber = 1;
    game.trapActive = false;

    const spawns = board.getSpawnPoints(game.players.length);
    game.players.forEach((p, idx) => {
        p.resetForRound(spawns[idx].x, spawns[idx].y);
    });

    const firstColor = Math.floor(Math.random() * COLOR_PALETTE.length);
    game.safeTileCount = board.generateGrid(1, firstColor);
    game.displayedTextColorIdx = firstColor;

    game.phase = 'COUNTDOWN';
    game.countdownValue = 3;
    game.phaseDuration = 2.4;
    game.phaseTimer = 2.4;

    showOverlay('3', t('countdownSub'));
    sound.countdownTick(false);
    updateGameHudText();
    updateTargetBanner();
    renderScoreboard();
    syncAllPhones();
}

function beginAnnouncePhase() {
    game.phase = 'ANNOUNCE';
    game.phaseDuration = getAnnounceDuration(game.turnNumber);
    game.phaseTimer = game.phaseDuration;
    game.lastWarnTick = 0;

    const targetIdx = board.targetColorIndex;
    // Trap text activates on turn 6+ when enabled
    if (game.trapEnabled && game.turnNumber >= 6) {
        game.trapActive = true;
        const decoyChoices = [];
        for (let i = 0; i < COLOR_PALETTE.length; i++) {
            if (i !== targetIdx) decoyChoices.push(i);
        }
        game.displayedTextColorIdx = decoyChoices[Math.floor(Math.random() * decoyChoices.length)];
    } else {
        game.trapActive = false;
        game.displayedTextColorIdx = targetIdx;
    }

    hideOverlay();
    board.finishRestore();
    botAI.resetForTurn(game.players, game.turnNumber);
    sound.announceColor(game.trapActive);

    const targetCard = document.getElementById('target-card');
    if (targetCard) {
        targetCard.classList.add('pulse');
        setTimeout(() => targetCard.classList.remove('pulse'), 180);
    }

    updateGameHudText();
    updateTargetBanner();
    syncAllPhones();
}

function beginDropPhase() {
    game.phase = 'DROP';
    game.phaseDuration = DROP_DURATION_SEC;
    game.phaseTimer = DROP_DURATION_SEC;

    board.triggerDrop(particles);
    sound.floorDrop();
    network.broadcastHaptic([60, 30, 60]);
    updateTargetBanner();
    syncAllPhones();
}

function beginRestorePhase() {
    game.phase = 'RESTORE';
    game.phaseDuration = RESTORE_DURATION_SEC;
    game.phaseTimer = RESTORE_DURATION_SEC;

    game.turnNumber += 1;
    // Choose next color (prefer different from previous color)
    const prevIdx = board.targetColorIndex;
    const candidates = [];
    for (let i = 0; i < COLOR_PALETTE.length; i++) {
        if (i !== prevIdx) candidates.push(i);
    }
    const nextColorIdx = candidates[Math.floor(Math.random() * candidates.length)];
    const protectedIndices = new Set();
    for (const p of game.players) {
        if (p.alive && !p.falling) {
            const tile = board.getTileAt(p.x, p.y);
            if (tile) protectedIndices.add(tile.index);
        }
    }
    game.safeTileCount = board.startRestore(game.turnNumber, nextColorIdx, protectedIndices);
    game.trapActive = false;
    game.displayedTextColorIdx = nextColorIdx;

    sound.floorRestore();
    updateGameHudText();
    updateTargetBanner();
    syncAllPhones();
}

function checkRoundCompletion() {
    const aliveList = game.players.filter((p) => p.alive && !p.falling);
    const stillFalling = game.players.some((p) => p.falling && p.alive);

    if (aliveList.length > 1 || stillFalling) return false;

    // Round ended!
    game.phase = 'RESULT';
    game.phaseDuration = RESULT_PAUSE_SEC;
    game.phaseTimer = RESULT_PAUSE_SEC;

    if (aliveList.length === 1) {
        const winner = aliveList[0];
        winner.score += 1;
        showOverlay(t('roundWinner', { name: winner.name }), t('nextRoundHint'));
        sound.roundWin();

        if (game.targetScore > 0 && winner.score >= game.targetScore) {
            showVictoryModal(winner);
            return true;
        }
    } else {
        showOverlay(t('roundDraw'), t('nextRoundHint'));
    }

    renderScoreboard();
    syncAllPhones();
    return true;
}

function showVictoryModal(winner) {
    game.phase = 'VICTORY';
    hideOverlay();
    sound.matchWin();

    const modal = document.getElementById('victory-modal');
    const titleEl = document.getElementById('victory-title');
    const subEl = document.getElementById('victory-sub');
    const listEl = document.getElementById('victory-standings');

    if (titleEl) titleEl.textContent = t('matchWinner', { name: winner.name });
    if (subEl) subEl.textContent = t('matchWinnerSub');

    if (listEl) {
        const sorted = [...game.players].sort((a, b) => b.score - a.score);
        listEl.innerHTML = sorted.map((p, idx) => `
            <div class="standing-row" style="border-left-color:${p.color.hex}">
                <span>#${idx + 1} ${p.name}</span>
                <span>${p.score} ${t('ptsShort')}</span>
            </div>
        `).join('');
    }

    if (modal) modal.classList.remove('hidden');
    renderScoreboard();
    syncAllPhones();
}

// ==================== HUD & OVERLAY HELPERS ====================
function showOverlay(bigText, subText) {
    const overlay = document.getElementById('arena-overlay');
    const bigEl = document.getElementById('overlay-big');
    const subEl = document.getElementById('overlay-sub');
    if (bigEl) bigEl.textContent = bigText;
    if (subEl) subEl.textContent = subText;
    if (overlay) overlay.classList.remove('hidden');
}

function hideOverlay() {
    const overlay = document.getElementById('arena-overlay');
    if (overlay) overlay.classList.add('hidden');
}

function updateGameHudText() {
    const roundPill = document.getElementById('round-pill');
    const turnPill = document.getElementById('turn-pill');
    const targetPill = document.getElementById('target-pill');

    if (roundPill) roundPill.textContent = t('roundLabel', { n: game.roundNumber });
    if (turnPill) turnPill.textContent = t('turnLabel', { n: game.turnNumber });
    if (targetPill) {
        targetPill.textContent = game.targetScore > 0
            ? t('targetPts', { n: game.targetScore })
            : t('endlessMode');
    }
}

function updateTargetBanner() {
    const card = document.getElementById('target-card');
    const shapeBox = document.getElementById('target-shape-box');
    const colorNameEl = document.getElementById('target-color-name');
    const shapeSubEl = document.getElementById('target-shape-sub');
    const phaseEl = document.getElementById('phase-status');
    const trapPill = document.getElementById('trap-pill');
    const safePill = document.getElementById('safe-tiles-pill');

    const targetCol = board.getTargetColor();
    const labelCol = COLOR_PALETTE[game.displayedTextColorIdx] || targetCol;

    const showTarget = game.phase === 'ANNOUNCE' || game.phase === 'DROP';

    if (card) {
        card.style.background = showTarget ? targetCol.hex : '#303746';
    }
    if (shapeBox) {
        shapeBox.innerHTML = showTarget ? getShapeSvgMarkup(targetCol.shape, targetCol.hex) : '';
    }
    if (colorNameEl) {
        colorNameEl.textContent = showTarget ? getColorLabel(labelCol) : '---';
    }
    if (shapeSubEl) {
        shapeSubEl.textContent = showTarget ? getShapeLabel(targetCol) : t('phaseReady');
    }

    if (phaseEl) {
        if (game.phase === 'ANNOUNCE') phaseEl.textContent = t('phaseAnnounce');
        else if (game.phase === 'DROP') phaseEl.textContent = t('phaseDrop');
        else if (game.phase === 'RESTORE') phaseEl.textContent = t('phaseRestore');
        else phaseEl.textContent = t('phaseReady');
    }

    if (trapPill) {
        trapPill.classList.toggle('visible', showTarget && game.trapActive);
    }
    if (safePill) {
        safePill.textContent = t('safeTilesCount', {
            a: board.getActiveTileCount(),
            n: game.safeTileCount
        });
    }
}

function updateTimerBar() {
    const fill = document.getElementById('timer-fill');
    const secEl = document.getElementById('timer-seconds');
    if (!fill || !secEl) return;

    const ratio = game.phaseDuration > 0 ? Math.max(0, Math.min(1, game.phaseTimer / game.phaseDuration)) : 0;
    fill.style.width = `${(ratio * 100).toFixed(1)}%`;

    fill.classList.remove('warn', 'danger');
    if (game.phase === 'DROP') {
        fill.classList.add('danger');
    } else if (game.phase === 'ANNOUNCE' && game.phaseTimer <= WARNING_SHAKE_SEC) {
        fill.classList.add('danger');
    } else if (game.phase === 'ANNOUNCE' && ratio < 0.45) {
        fill.classList.add('warn');
    }

    secEl.textContent = `${Math.max(0, game.phaseTimer).toFixed(1)}s`;
}

function renderScoreboard() {
    const listEl = document.getElementById('scoreboard-list');
    const aliveEl = document.getElementById('alive-counter');
    if (!listEl) return;

    const aliveCount = game.players.filter((p) => p.alive && !p.falling).length;
    if (aliveEl) {
        aliveEl.textContent = t('aliveCount', { a: aliveCount, t: game.players.length });
    }

    const sorted = [...game.players].sort((a, b) => b.score - a.score || a.slot - b.slot);
    const maxScore = game.targetScore > 0 ? game.targetScore : Math.max(1, ...sorted.map((p) => p.score));

    listEl.innerHTML = sorted.map((p) => {
        const pct = Math.min(100, Math.round((p.score / maxScore) * 100));
        const cdPct = p.getShoveCooldownPct();
        const shoveReady = cdPct <= 0.01;
        return `
            <div class="score-row ${p.alive && !p.falling ? '' : 'dead'}" style="border-left-color:${p.color.hex}">
                <div class="score-row-top">
                    <div class="score-name-wrap">
                        <span class="score-status-dot ${p.alive && !p.falling ? '' : 'dead'}" style="background:${p.color.hex}"></span>
                        <span class="score-name">${p.name}</span>
                    </div>
                    <span class="score-pts">${p.score}</span>
                </div>
                <div class="score-bar-track">
                    <div class="score-bar-fill" style="width:${pct}%;background:${p.color.hex}"></div>
                </div>
                <div class="score-cd-row">
                    <span>P${p.slot}</span>
                    <span class="shove-mini-pill ${shoveReady ? '' : 'cooling'}">
                        ${shoveReady ? 'SHOVE' : `${p.shoveCooldown.toFixed(1)}s`}
                    </span>
                </div>
            </div>
        `;
    }).join('');
}

function syncAllPhones() {
    const targetCol = board.getTargetColor();
    const labelCol = COLOR_PALETTE[game.displayedTextColorIdx] || targetCol;
    const showTarget = game.phase === 'ANNOUNCE' || game.phase === 'DROP';

    for (const p of game.players) {
        if (p.type !== 'human') continue;
        network.sendPlayerState(p.slot, {
            alive: p.alive && !p.falling,
            targetColor: showTarget ? targetCol.hex : null,
            targetShape: showTarget ? targetCol.shape : null,
            targetLabel: showTarget ? getColorLabel(labelCol) : t('ctrlWaiting'),
            shoveCdPct: Number(p.getShoveCooldownPct().toFixed(2)),
            score: p.score
        });
    }
}

// ==================== UPDATE & RENDER LOOP (60fps) ====================
function update(dt) {
    if (game.screen !== 'game') return;

    board.update(dt, game.phase);
    particles.update(dt);

    if (game.phase === 'COUNTDOWN') {
        game.phaseTimer -= dt;
        const nextNum = Math.ceil(game.phaseTimer / 0.8);
        if (nextNum !== game.countdownValue && nextNum > 0) {
            game.countdownValue = nextNum;
            showOverlay(String(nextNum), t('countdownSub'));
            sound.countdownTick(false);
        }
        if (game.phaseTimer <= 0) {
            sound.countdownTick(true);
            beginAnnouncePhase();
        }
        updateTimerBar();
        return;
    }

    if (game.phase === 'RESULT') {
        game.phaseTimer -= dt;
        if (game.phaseTimer <= 0) {
            game.roundNumber += 1;
            startRound();
        }
        return;
    }

    if (game.phase === 'VICTORY' || game.phase === 'IDLE') return;

    // Active play phases: ANNOUNCE, DROP, RESTORE
    game.phaseTimer -= dt;

    // Inputs (human + AI)
    applyHumanInputs();
    for (const p of game.players) {
        if (p.type === 'bot') {
            botAI.updateBot(p, dt, board, game.players, game.phase, game.phaseTimer);
        }
    }

    // Process SHOVE requests
    for (const p of game.players) {
        if (p.shoveRequested) {
            p.shoveRequested = false;
            p.tryShove(game.players, particles, sound, (victim, attacker) => {
                particles.spawnFloatingText(victim.x, victim.y - 22, t('shoveText'), '#f59e0b');
                network.sendHapticToSlot(victim.slot, [90, 40, 90]);
                network.sendHapticToSlot(attacker.slot, [35]);
            });
        }
    }

    // Update players & resolve soft body collisions
    for (const p of game.players) {
        p.update(dt, board, true);
    }
    resolvePlayerCollisions(game.players, board);

    // Phase-specific logic
    if (game.phase === 'ANNOUNCE') {
        // Players shoved or walking onto permanently eroded outer lava holes fall immediately
        for (const p of game.players) {
            if (p.alive && !p.falling && board.isPositionEroded(p.x, p.y)) {
                p.triggerFall(particles, sound, t('fallText'));
                network.sendHapticToSlot(p.slot, [120, 50, 160]);
            }
        }
        if (checkRoundCompletion()) return;

        if (game.phaseTimer <= WARNING_SHAKE_SEC) {
            board.setWarningShake(true);
            const tickBucket = Math.ceil(game.phaseTimer * 5);
            if (tickBucket !== game.lastWarnTick && game.phaseTimer > 0) {
                game.lastWarnTick = tickBucket;
                sound.warningTick();
            }
        }
        if (game.phaseTimer <= 0) {
            beginDropPhase();
        }
    } else if (game.phase === 'DROP') {
        // Any player standing on a collapsed tile (or shoved off a safe tile!) falls
        for (const p of game.players) {
            if (p.alive && !p.falling && !board.isPositionSafe(p.x, p.y)) {
                p.triggerFall(particles, sound, t('fallText'));
                network.sendHapticToSlot(p.slot, [120, 50, 160]);
            }
        }

        if (checkRoundCompletion()) return;

        if (game.phaseTimer <= 0) {
            if (!checkRoundCompletion()) {
                beginRestorePhase();
            }
        }
    } else if (game.phase === 'RESTORE') {
        if (game.phaseTimer <= 0) {
            beginAnnouncePhase();
        }
    }

    updateTimerBar();

    // Periodic UI & phone state sync
    game.scoreboardAccum += dt;
    if (game.scoreboardAccum >= 0.12) {
        game.scoreboardAccum = 0;
        renderScoreboard();
    }

    game.stateSyncAccum += dt;
    if (game.stateSyncAccum >= 0.14) {
        game.stateSyncAccum = 0;
        syncAllPhones();
    }
}

function render() {
    if (game.screen !== 'game') return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    board.draw(ctx, game.phase);

    // Draw falling players beneath standing players
    const ordered = [...game.players].sort((a, b) => Number(b.falling) - Number(a.falling));
    for (const p of ordered) {
        p.draw(ctx);
    }

    particles.draw(ctx);
}

function loop(now) {
    if (!game.lastFrameTime) game.lastFrameTime = now;
    const dt = Math.min(0.05, (now - game.lastFrameTime) / 1000);
    game.lastFrameTime = now;

    update(dt);
    render();
    requestAnimationFrame(loop);
}

// ==================== UI EVENT BINDINGS ====================
function bindUI() {
    // Lobby collapse toggle
    const lobbyEl = document.getElementById('lobby');
    const toggleBtn = document.getElementById('toggle-lobby-btn');
    if (toggleBtn && lobbyEl) {
        toggleBtn.addEventListener('click', () => {
            lobbyEl.classList.toggle('minimized');
            toggleBtn.textContent = lobbyEl.classList.contains('minimized') ? t('show') : t('hide');
        });
    }

    // Bilingual VI/EN switches
    for (const inId of ['setup-lang-input', 'game-lang-input']) {
        const inp = document.getElementById(inId);
        if (inp) {
            inp.addEventListener('change', () => {
                setLang(inp.checked ? 'en' : 'vi');
            });
        }
    }
    onLangChange(() => applyStaticTranslations());

    // Setup controls
    document.getElementById('target-score-select')?.addEventListener('change', updateSetupValidation);

    document.getElementById('btn-add-bots')?.addEventListener('click', () => {
        const offSlot = slotConfigs.find((s) => s.type === 'off');
        if (offSlot) {
            offSlot.type = 'bot';
            offSlot.name = `Bot ${offSlot.slot}`;
            renderSlotsGrid();
            updateSetupValidation();
            network.broadcastPlayersUpdate();
        }
    });

    document.getElementById('btn-reset-slots')?.addEventListener('click', () => {
        slotConfigs.forEach((s, idx) => {
            if (idx < 2) {
                s.type = 'human';
                s.name = `Player ${s.slot}`;
            } else {
                s.type = 'bot';
                s.name = `Bot ${s.slot}`;
            }
            s.colorIndex = idx;
        });
        renderSlotsGrid();
        updateSetupValidation();
        network.updateLobbyUI();
        network.broadcastPlayersUpdate();
    });

    document.getElementById('btn-start-match')?.addEventListener('click', startMatch);

    // Game top bar buttons
    document.getElementById('btn-mute')?.addEventListener('click', () => {
        sound.setMuted(!sound.muted);
        const btn = document.getElementById('btn-mute');
        if (btn) btn.textContent = sound.muted ? t('soundOff') : t('soundOn');
    });

    document.getElementById('btn-back-setup')?.addEventListener('click', goToSetupScreen);
    document.getElementById('btn-victory-setup')?.addEventListener('click', goToSetupScreen);
    document.getElementById('btn-rematch')?.addEventListener('click', startMatch);
}

// ==================== BOOT ====================
bindUI();
network.init();
applyStaticTranslations();
requestAnimationFrame(loop);
