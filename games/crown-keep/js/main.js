// Crown Keep — Main Game Loop, Setup UI, 60fps Arena Engine, 2x Overtime & Scoreboard

import { getLang, setLang, t } from './i18n.js';
import { sound } from './sound.js';
import { ParticleSystem } from './particles.js';
import {
    ARENA_WIDTH,
    ARENA_HEIGHT,
    createMapInstance,
    updateMapEffects,
    checkPlayerBumpers,
    checkPlayerBoostPads,
    drawArenaMap
} from './maps.js';
import { Crown } from './crown.js';
import { Player, PLAYER_COLORS } from './player.js';
import { updateBotAI } from './ai.js';
import { HostNetworkManager } from './network.js';

const SCORE_RATE_NORMAL = 10;   // +10 pts/sec
const SCORE_RATE_OVERTIME = 20; // +20 pts/sec in final 10s
const OVERTIME_WINDOW_SEC = 10;

// ==================== APPLICATION STATE ====================
const slotConfigs = [
    { slot: 1, name: 'Player 1', type: 'human' },
    { slot: 2, name: 'Bot 2', type: 'bot' },
    { slot: 3, name: 'Bot 3', type: 'bot' },
    { slot: 4, name: 'Bot 4', type: 'bot' },
    { slot: 5, name: 'Bot 5', type: 'off' },
    { slot: 6, name: 'Bot 6', type: 'off' }
];

const phoneInputs = {};
for (let i = 1; i <= 6; i++) {
    phoneInputs[i] = { vx: 0, vy: 0 };
}

const pressedKeys = new Set();

const state = {
    screen: 'setup', // 'setup' | 'game'
    phase: 'idle',   // 'idle' | 'countdown' | 'playing' | 'ended'
    mapId: 'bumper',
    modeId: '60s',   // '60s' | '90s' | 'target500' | 'target800'
    map: null,
    players: [],
    crown: new Crown(),
    particles: new ParticleSystem(),

    timeRemaining: 60,
    elapsedTime: 0,
    targetScore: 0,
    overtime: false,
    countdownTimer: 0,
    lastCountdownInt: 4,

    scoreTickTimer: 0,
    sparkleTimer: 0,
    phoneSyncTimer: 0,
    hudSyncTimer: 0,
    toastTimer: 0,
    shakeTimer: 0,
    shakeIntensity: 0
};

// ==================== DOM REFERENCES ====================
const setupScreen = document.getElementById('setup-screen');
const gameScreen = document.getElementById('game-screen');
const lobbyEl = document.getElementById('lobby');
const toggleLobbyBtn = document.getElementById('toggle-lobby-btn');

const mapSelect = document.getElementById('map-select');
const modeSelect = document.getElementById('mode-select');
const slotsGrid = document.getElementById('slots-grid');
const setupWarning = document.getElementById('setup-warning');
const btnAddBot = document.getElementById('btn-add-bot');
const btnResetSlots = document.getElementById('btn-reset-slots');
const btnStartMatch = document.getElementById('btn-start-match');

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

const hudMapPill = document.getElementById('hud-map-pill');
const hudTimer = document.getElementById('hud-timer');
const hudKingPill = document.getElementById('hud-king-pill');
const hudOvertimePill = document.getElementById('hud-overtime-pill');
const scoreboardStrip = document.getElementById('scoreboard-strip');

const arenaOverlay = document.getElementById('arena-overlay');
const overlayBig = document.getElementById('overlay-big');
const overlaySub = document.getElementById('overlay-sub');
const eventToast = document.getElementById('event-toast');

const resultModal = document.getElementById('result-modal');
const resultTitle = document.getElementById('result-title');
const resultSub = document.getElementById('result-sub');
const resultStandings = document.getElementById('result-standings');
const btnRematch = document.getElementById('btn-rematch');
const btnResultSetup = document.getElementById('btn-result-setup');

const btnMute = document.getElementById('btn-mute');
const btnBackSetup = document.getElementById('btn-back-setup');

// ==================== NETWORK MANAGER ====================
const network = new HostNetworkManager({
    getSlotConfigs: () => slotConfigs,
    onSlotsChanged: () => renderSlotsGrid(),
    onJoystickVector: (slotNum, vx, vy) => {
        phoneInputs[slotNum].vx = vx;
        phoneInputs[slotNum].vy = vy;
    },
    onPlayerAction: (slotNum, btn, pressed) => {
        if (btn === 'dash' && pressed && state.phase === 'playing') {
            const p = state.players.find((pl) => pl.slot === slotNum && !pl.isBot);
            if (p) p.dashRequested = true;
        }
    },
    onSlotReconnected: (slotNum) => {
        if (state.screen === 'game') {
            syncSinglePhoneState(slotNum);
        }
    }
});

// ==================== I18N & LANGUAGE SWITCH ====================
function applyTranslations() {
    const lang = getLang();
    document.querySelectorAll('.lang-switch').forEach((sw) => {
        sw.setAttribute('data-lang', lang);
        const inp = sw.querySelector('.lang-toggle-input');
        if (inp) inp.checked = lang === 'en';
    });

    document.querySelectorAll('[data-i18n]').forEach((el) => {
        const key = el.getAttribute('data-i18n');
        if (key) el.textContent = t(key);
    });

    const rulesCoreEl = document.getElementById('rules-core');
    const rulesOvertimeEl = document.getElementById('rules-overtime');
    if (rulesCoreEl) rulesCoreEl.innerHTML = t('rulesCore');
    if (rulesOvertimeEl) rulesOvertimeEl.innerHTML = t('rulesOvertime');

    if (toggleLobbyBtn) {
        toggleLobbyBtn.textContent = lobbyEl.classList.contains('minimized') ? t('lobbyShow') : t('lobbyHide');
    }
    if (btnMute) {
        btnMute.textContent = sound.muted ? t('soundOff') : t('soundOn');
    }

    network.refreshLobbyNote();
    network.updateLobbyUI();
    renderSlotsGrid();
    updateGameTopBar();
}

function initLanguageSwitches() {
    document.querySelectorAll('.lang-switch .lang-toggle-input').forEach((inp) => {
        inp.addEventListener('change', () => {
            const nextLang = inp.checked ? 'en' : 'vi';
            setLang(nextLang);
            applyTranslations();
            network.broadcastPlayersUpdate();
            if (state.screen === 'game') {
                syncAllPhoneStates();
            }
        });
    });
}

// ==================== SETUP UI ====================
function renderSlotsGrid() {
    if (!slotsGrid) return;
    slotsGrid.innerHTML = '';

    for (const cfg of slotConfigs) {
        const color = PLAYER_COLORS[(cfg.slot - 1) % PLAYER_COLORS.length];
        const connected = network.isSlotConnected(cfg.slot);

        const card = document.createElement('div');
        card.className = `slot-card${cfg.type === 'off' ? ' slot-off' : ''}`;
        card.style.borderTopColor = color;

        let badgeClass = 'badge-off';
        let badgeText = t('badgeOff');
        if (connected) {
            badgeClass = 'badge-phone';
            badgeText = t('badgePhone');
        } else if (cfg.type === 'human') {
            badgeClass = 'badge-human';
            badgeText = t('badgeHuman');
        } else if (cfg.type === 'bot') {
            badgeClass = 'badge-bot';
            badgeText = t('badgeBot');
        }

        const kbHint = cfg.slot === 1
            ? t('kbHintP1')
            : cfg.slot === 2
                ? t('kbHintP2')
                : t('kbHintPhone');

        card.innerHTML = `
            <div class="slot-card-top">
                <div class="slot-id-wrap">
                    <span class="slot-color-dot" style="background:${color}"></span>
                    <span class="slot-id">P${cfg.slot}</span>
                </div>
                <div class="slot-top-right">
                    ${connected ? `<button class="slot-kick-btn" data-kick="${cfg.slot}" type="button">${t('kickBtn')}</button>` : ''}
                    <span class="slot-badge ${badgeClass}">${badgeText}</span>
                </div>
            </div>
            <input class="slot-name-input" type="text" maxlength="14" value="${escapeHtml(cfg.name)}" data-slot-name="${cfg.slot}" />
            <div class="slot-type-row">
                <button class="slot-type-btn${cfg.type === 'human' ? ' active' : ''}" data-slot="${cfg.slot}" data-type="human" type="button">${t('typeHuman')}</button>
                <button class="slot-type-btn${cfg.type === 'bot' ? ' active' : ''}" data-slot="${cfg.slot}" data-type="bot" type="button">${t('typeBot')}</button>
                <button class="slot-type-btn${cfg.type === 'off' ? ' active' : ''}" data-slot="${cfg.slot}" data-type="off" type="button">${t('typeOff')}</button>
            </div>
            <div class="slot-hint">${cfg.type === 'human' && !connected ? kbHint : (connected ? 'WebRTC / Phone OK' : '&nbsp;')}</div>
        `;
        slotsGrid.appendChild(card);
    }

    // Bind name inputs
    slotsGrid.querySelectorAll('[data-slot-name]').forEach((inp) => {
        inp.addEventListener('input', () => {
            const s = Number(inp.getAttribute('data-slot-name'));
            const cfg = slotConfigs.find((c) => c.slot === s);
            if (cfg) {
                cfg.name = inp.value.trim() || `Player ${s}`;
                network.broadcastPlayersUpdate();
            }
        });
    });

    // Bind type buttons
    slotsGrid.querySelectorAll('.slot-type-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            const s = Number(btn.getAttribute('data-slot'));
            const newType = btn.getAttribute('data-type');
            const cfg = slotConfigs.find((c) => c.slot === s);
            if (!cfg) return;
            cfg.type = newType;
            if (newType === 'bot' && cfg.name.startsWith('Player ')) {
                cfg.name = `Bot ${s}`;
            } else if (newType === 'human' && cfg.name.startsWith('Bot ')) {
                cfg.name = `Player ${s}`;
            }
            setupWarning.textContent = '';
            renderSlotsGrid();
            network.broadcastPlayersUpdate();
        });
    });

    // Bind kick buttons
    slotsGrid.querySelectorAll('[data-kick]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const s = Number(btn.getAttribute('data-kick'));
            network.kickSlot(s);
        });
    });
}

function escapeHtml(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function addBotSlot() {
    const offSlot = slotConfigs.find((c) => c.type === 'off');
    if (!offSlot) return;
    offSlot.type = 'bot';
    offSlot.name = `Bot ${offSlot.slot}`;
    setupWarning.textContent = '';
    renderSlotsGrid();
    network.broadcastPlayersUpdate();
}

function resetSlots() {
    const defaults = [
        { type: 'human', name: 'Player 1' },
        { type: 'bot', name: 'Bot 2' },
        { type: 'bot', name: 'Bot 3' },
        { type: 'bot', name: 'Bot 4' },
        { type: 'off', name: 'Bot 5' },
        { type: 'off', name: 'Bot 6' }
    ];
    for (let i = 0; i < slotConfigs.length; i++) {
        const connected = network.isSlotConnected(slotConfigs[i].slot);
        slotConfigs[i].type = connected ? 'human' : defaults[i].type;
        slotConfigs[i].name = connected ? `Player ${slotConfigs[i].slot}` : defaults[i].name;
    }
    setupWarning.textContent = '';
    renderSlotsGrid();
    network.broadcastPlayersUpdate();
}

// ==================== MATCH LIFECYCLE ====================
function startMatch() {
    const activeSlots = slotConfigs.filter((c) => c.type !== 'off');
    if (activeSlots.length < 2) {
        setupWarning.textContent = t('warnMinPlayers');
        return;
    }
    setupWarning.textContent = '';
    sound.ensureContext();

    state.mapId = mapSelect.value || 'bumper';
    state.modeId = modeSelect.value || '60s';
    state.map = createMapInstance(state.mapId);
    state.particles.clear();

    // Configure duration or target score
    if (state.modeId === '60s') {
        state.timeRemaining = 60;
        state.targetScore = 0;
    } else if (state.modeId === '90s') {
        state.timeRemaining = 90;
        state.targetScore = 0;
    } else if (state.modeId === 'target500') {
        state.timeRemaining = 0;
        state.targetScore = 500;
    } else {
        state.timeRemaining = 0;
        state.targetScore = 800;
    }

    state.elapsedTime = 0;
    state.overtime = false;
    state.scoreTickTimer = 0;
    state.sparkleTimer = 0;
    state.phoneSyncTimer = 0;
    state.hudSyncTimer = 0;
    state.shakeTimer = 0;

    // Spawn players at map spawn points
    state.players = activeSlots.map((cfg, idx) => {
        const sp = state.map.spawns[idx % state.map.spawns.length];
        const p = new Player({
            slot: cfg.slot,
            name: cfg.name,
            color: PLAYER_COLORS[(cfg.slot - 1) % PLAYER_COLORS.length],
            isBot: cfg.type === 'bot',
            x: sp.x,
            y: sp.y
        });
        // Face toward center Crown
        const ang = Math.atan2(state.map.crownSpawn.y - sp.y, state.map.crownSpawn.x - sp.x);
        p.facingX = Math.cos(ang);
        p.facingY = Math.sin(ang);
        return p;
    });

    state.crown.reset(state.map.crownSpawn.x, state.map.crownSpawn.y);

    // Switch screens
    state.screen = 'game';
    state.phase = 'countdown';
    state.countdownTimer = 2.6;
    state.lastCountdownInt = 4;

    setupScreen.classList.remove('active');
    gameScreen.classList.add('active');
    resultModal.classList.add('hidden');
    lobbyEl.classList.add('minimized');
    toggleLobbyBtn.textContent = t('lobbyShow');

    arenaOverlay.classList.remove('hidden');
    overlayBig.textContent = '3';
    overlaySub.textContent = t('overlayGetReady');

    updateGameTopBar();
    renderScoreboardStrip();
    syncAllPhoneStates();
}

function backToSetup() {
    state.screen = 'setup';
    state.phase = 'idle';
    state.overtime = false;

    gameScreen.classList.remove('active');
    setupScreen.classList.add('active');
    arenaOverlay.classList.add('hidden');
    resultModal.classList.add('hidden');
    lobbyEl.classList.remove('minimized');
    toggleLobbyBtn.textContent = t('lobbyHide');

    syncAllPhoneStates();
}

function endMatch() {
    state.phase = 'ended';
    sound.playVictory();
    syncAllPhoneStates();

    const sorted = getSortedPlayers();
    const topScore = Math.floor(sorted[0].score);
    const winners = sorted.filter((p) => Math.floor(p.score) === topScore);

    if (winners.length > 1) {
        resultTitle.textContent = t('winDrawTitle');
        resultSub.textContent = t('winDrawSub', { score: topScore });
    } else {
        const w = winners[0];
        resultTitle.textContent = t('winTitle', { name: w.name.toUpperCase() });
        resultSub.textContent = t('winSubScore', {
            score: topScore,
            sec: w.crownTime.toFixed(1),
            steals: w.steals
        });
    }

    resultStandings.innerHTML = sorted.map((p, idx) => `
        <div class="standing-row${idx === 0 ? ' standing-winner' : ''}">
            <div class="standing-left">
                <span class="standing-rank">#${idx + 1}</span>
                <span class="slot-color-dot" style="background:${p.color}"></span>
                <span class="standing-name">P${p.slot} ${escapeHtml(p.name)}</span>
                ${p.isBot ? '<span class="standing-bot-tag">BOT</span>' : ''}
            </div>
            <div class="standing-right">
                <span class="standing-meta">${t('statCrownTime')}: ${p.crownTime.toFixed(1)}s &bull; ${t('statSteals')}: ${p.steals}</span>
                <span class="standing-score">${Math.floor(p.score)} ${t('statPoints')}</span>
            </div>
        </div>
    `).join('');

    resultModal.classList.remove('hidden');
}

// ==================== INPUT HANDLING (KEYBOARD + PHONE) ====================
window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
    pressedKeys.add(e.code);

    if (e.code === 'Escape' && state.screen === 'game') {
        backToSetup();
        return;
    }
    if (e.code === 'KeyR' && state.screen === 'game' && state.phase === 'ended') {
        startMatch();
        return;
    }

    if (state.phase === 'playing') {
        if (e.code === 'Space' || e.code === 'ShiftLeft') {
            e.preventDefault();
            const p1 = state.players.find((p) => p.slot === 1 && !p.isBot);
            if (p1) p1.dashRequested = true;
        }
        if (e.code === 'Enter' || e.code === 'ShiftRight' || e.code === 'KeyM') {
            e.preventDefault();
            const p2 = state.players.find((p) => p.slot === 2 && !p.isBot);
            if (p2) p2.dashRequested = true;
        }
    }
});

window.addEventListener('keyup', (e) => {
    pressedKeys.delete(e.code);
});

function applyHumanInputs() {
    for (const p of state.players) {
        if (p.isBot) continue;

        let vx = phoneInputs[p.slot]?.vx || 0;
        let vy = phoneInputs[p.slot]?.vy || 0;

        // Keyboard fallback for P1 (WASD) & P2 (Arrows)
        if (p.slot === 1 && Math.hypot(vx, vy) < 0.08) {
            let kx = 0;
            let ky = 0;
            if (pressedKeys.has('KeyA')) kx -= 1;
            if (pressedKeys.has('KeyD')) kx += 1;
            if (pressedKeys.has('KeyW')) ky -= 1;
            if (pressedKeys.has('KeyS')) ky += 1;
            const len = Math.hypot(kx, ky);
            if (len > 0) {
                vx = kx / len;
                vy = ky / len;
            }
        } else if (p.slot === 2 && Math.hypot(vx, vy) < 0.08) {
            let kx = 0;
            let ky = 0;
            if (pressedKeys.has('ArrowLeft')) kx -= 1;
            if (pressedKeys.has('ArrowRight')) kx += 1;
            if (pressedKeys.has('ArrowUp')) ky -= 1;
            if (pressedKeys.has('ArrowDown')) ky += 1;
            const len = Math.hypot(kx, ky);
            if (len > 0) {
                vx = kx / len;
                vy = ky / len;
            }
        }

        p.inputX = vx;
        p.inputY = vy;
    }
}

// ==================== GAMEPLAY SIMULATION ====================
function showToast(msg, isOvertime = false) {
    eventToast.textContent = msg;
    eventToast.classList.toggle('toast-overtime', isOvertime);
    eventToast.classList.add('show');
    state.toastTimer = isOvertime ? 3.2 : 1.9;
}

function triggerShake(intensity = 6, duration = 0.16) {
    state.shakeIntensity = Math.max(state.shakeIntensity, intensity);
    state.shakeTimer = Math.max(state.shakeTimer, duration);
}

function getSortedPlayers() {
    return [...state.players].sort((a, b) => b.score - a.score || b.crownTime - a.crownTime || a.slot - b.slot);
}

function syncAllPhoneStates() {
    const sorted = getSortedPlayers();
    const rankMap = new Map();
    sorted.forEach((p, idx) => rankMap.set(p.slot, idx + 1));

    for (let slot = 1; slot <= 6; slot++) {
        if (!network.isSlotConnected(slot)) continue;
        const p = state.players.find((pl) => pl.slot === slot);
        network.sendPlayerState(slot, {
            hasCrown: p ? p.hasCrown : false,
            overtime: state.overtime,
            dashCdPct: p ? p.getDashCdPct() : 0,
            score: p ? p.score : 0,
            rank: rankMap.get(slot) || 1
        });
    }
}

function syncSinglePhoneState(slot) {
    if (!network.isSlotConnected(slot)) return;
    const sorted = getSortedPlayers();
    const idx = sorted.findIndex((p) => p.slot === slot);
    const p = state.players.find((pl) => pl.slot === slot);
    network.sendPlayerState(slot, {
        hasCrown: p ? p.hasCrown : false,
        overtime: state.overtime,
        dashCdPct: p ? p.getDashCdPct() : 0,
        score: p ? p.score : 0,
        rank: idx >= 0 ? idx + 1 : 1
    });
}

function updateSimulation(dt) {
    state.elapsedTime += dt;

    if (state.toastTimer > 0) {
        state.toastTimer = Math.max(0, state.toastTimer - dt);
        if (state.toastTimer === 0) eventToast.classList.remove('show');
    }

    if (state.shakeTimer > 0) {
        state.shakeTimer = Math.max(0, state.shakeTimer - dt);
        if (state.shakeTimer === 0) state.shakeIntensity = 0;
    }

    // Countdown phase
    if (state.phase === 'countdown') {
        state.countdownTimer -= dt;
        const countInt = Math.ceil(state.countdownTimer);
        if (countInt !== state.lastCountdownInt && countInt >= 1 && countInt <= 3) {
            state.lastCountdownInt = countInt;
            overlayBig.textContent = String(countInt);
            sound.playCountdown(false);
        }
        if (state.countdownTimer <= 0) {
            state.phase = 'playing';
            overlayBig.textContent = t('overlayGo');
            sound.playCountdown(true);
            setTimeout(() => {
                if (state.phase === 'playing') arenaOverlay.classList.add('hidden');
            }, 420);
        }
        state.particles.update(dt);
        return;
    }

    if (state.phase !== 'playing') {
        state.particles.update(dt);
        return;
    }

    // Match timer / Target Score check
    if (state.targetScore === 0) {
        state.timeRemaining = Math.max(0, state.timeRemaining - dt);
        if (!state.overtime && state.timeRemaining <= OVERTIME_WINDOW_SEC && state.timeRemaining > 0) {
            activateOvertime();
        }
        if (state.timeRemaining <= 0) {
            endMatch();
            return;
        }
    } else {
        const leader = getSortedPlayers()[0];
        if (!state.overtime && leader && leader.score >= state.targetScore * 0.8) {
            activateOvertime();
        }
        if (leader && leader.score >= state.targetScore) {
            leader.score = state.targetScore;
            endMatch();
            return;
        }
    }

    // Update inputs (Human + Bot AI)
    applyHumanInputs();
    for (const p of state.players) {
        if (p.isBot) {
            updateBotAI(p, state.players, state.crown, state.map, dt);
        }
    }

    // Update players & map toys (Bumpers, Boost Pads)
    updateMapEffects(state.map, dt);
    for (const p of state.players) {
        p.update(dt, state.map, state.particles, () => {
            sound.playDash();
        });

        checkPlayerBumpers(p, state.map, (pl, bumper) => {
            sound.playBumper();
            state.particles.spawnBumperBurst(bumper.x, bumper.y, bumper.r);
            state.particles.spawnFloatingText(pl.x, pl.y - 26, t('floatBump'), '#ffffff', '#ef4444');
            triggerShake(4, 0.1);
            network.sendHapticToSlot(pl.slot, [30]);
        });

        checkPlayerBoostPads(p, state.map, (pl) => {
            sound.playBoost();
            state.particles.spawnFloatingText(pl.x, pl.y - 26, t('floatBoost'), '#062010', '#22c55e');
            network.sendHapticToSlot(pl.slot, [22]);
        });
    }

    // Player-vs-Player collisions & Crown Stealing
    resolvePlayerCollisionsAndSteals();

    // Update Crown & Ground Pickup
    state.crown.update(dt, state.players, state.map);
    resolveCrownPickup();

    // Sync hasCrown flag & Award Points (+10/s or +20/s in 2x Overtime)
    const rate = state.overtime ? SCORE_RATE_OVERTIME : SCORE_RATE_NORMAL;
    let king = null;
    for (const p of state.players) {
        p.hasCrown = state.crown.state === 'carried' && state.crown.holderSlot === p.slot;
        if (p.hasCrown) king = p;
    }

    if (king) {
        king.score += rate * dt;
        king.crownTime += dt;

        state.scoreTickTimer += dt;
        if (state.scoreTickTimer >= 0.5) {
            state.scoreTickTimer -= 0.5;
            sound.playScoreTick(state.overtime);
        }

        state.sparkleTimer += dt;
        if (state.sparkleTimer >= 0.14) {
            state.sparkleTimer = 0;
            state.particles.spawnCrownSparkle(king.x, king.y, state.overtime);
        }
    } else {
        state.scoreTickTimer = 0;
    }

    state.particles.update(dt);

    // Periodic HUD & Phone state sync
    state.hudSyncTimer += dt;
    if (state.hudSyncTimer >= 0.1) {
        state.hudSyncTimer = 0;
        updateGameTopBar();
        renderScoreboardStrip();
    }

    state.phoneSyncTimer += dt;
    if (state.phoneSyncTimer >= 0.09) {
        state.phoneSyncTimer = 0;
        syncAllPhoneStates();
    }
}

function activateOvertime() {
    state.overtime = true;
    sound.playOvertimeAlert();
    triggerShake(8, 0.25);
    showToast(t('toastOvertime'), true);
    state.particles.spawnFloatingText(ARENA_WIDTH / 2, ARENA_HEIGHT / 2 - 40, t('floatOvertime'), '#ffffff', '#ef4444');
    syncAllPhoneStates();
}

function resolvePlayerCollisionsAndSteals() {
    const n = state.players.length;
    for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
            const a = state.players[i];
            const b = state.players[j];
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const dist = Math.hypot(dx, dy);
            const minDist = a.radius + b.radius;

            if (dist < minDist) {
                const nx = dist > 0.001 ? dx / dist : 1;
                const ny = dist > 0.001 ? dy / dist : 0;
                const overlap = (minDist - dist) * 0.52;

                a.x -= nx * overlap;
                a.y -= ny * overlap;
                b.x += nx * overlap;
                b.y += ny * overlap;

                // Dash bump impulse between non-king players too
                if (a.isDashing() && !b.isDashing()) {
                    b.knockVx += nx * 240;
                    b.knockVy += ny * 240;
                } else if (b.isDashing() && !a.isDashing()) {
                    a.knockVx -= nx * 240;
                    a.knockVy -= ny * 240;
                }

                // Crown steal check
                if (state.crown.canBeStolen()) {
                    let king = null;
                    let challenger = null;
                    let dirToKingX = 0;
                    let dirToKingY = 0;

                    if (state.crown.holderSlot === a.slot) {
                        king = a;
                        challenger = b;
                        dirToKingX = -nx;
                        dirToKingY = -ny;
                    } else if (state.crown.holderSlot === b.slot) {
                        king = b;
                        challenger = a;
                        dirToKingX = nx;
                        dirToKingY = ny;
                    }

                    if (king && challenger) {
                        handleCrownTackle(challenger, king, dirToKingX, dirToKingY);
                    }
                }
            }
        }
    }
}

function handleCrownTackle(challenger, king, dirToKingX, dirToKingY) {
    // Dash clash (both dashing!) knocks the Crown loose ~70px for a wild scramble
    if (challenger.isDashing() && king.isDashing()) {
        state.crown.knockLoose(king.x, king.y, dirToKingX, dirToKingY, king.slot);
        king.hasCrown = false;
        king.hitFlash = 0.2;
        challenger.hitFlash = 0.16;

        king.knockVx = dirToKingX * 360;
        king.knockVy = dirToKingY * 360;
        challenger.knockVx = -dirToKingX * 260;
        challenger.knockVy = -dirToKingY * 260;

        sound.playCrownKnock();
        triggerShake(7, 0.2);
        state.particles.spawnStealBurst(king.x, king.y, challenger.color);
        state.particles.spawnFloatingText(king.x, king.y - 30, t('floatKnocked'), '#11141b', '#fbbf24');
        showToast(t('toastCrownKnocked', { name: challenger.name }));
        network.sendHapticToSlot(king.slot, [90, 40, 90]);
        network.sendHapticToSlot(challenger.slot, [45, 25, 45]);
        syncAllPhoneStates();
        return;
    }

    // Direct Steal (with 0.6s immunity on new King)
    state.crown.assignTo(challenger);
    king.hasCrown = false;
    challenger.hasCrown = true;
    challenger.steals += 1;
    king.hitFlash = 0.22;

    const pushPower = challenger.isDashing() ? 390 : 210;
    king.knockVx = dirToKingX * pushPower;
    king.knockVy = dirToKingY * pushPower;
    challenger.dashTimer = 0;

    sound.playCrownSteal();
    triggerShake(challenger.isDashing() ? 7 : 4, 0.16);
    state.particles.spawnStealBurst(challenger.x, challenger.y, challenger.color);
    state.particles.spawnFloatingText(challenger.x, challenger.y - 32, t('floatSteal'), '#11141b', '#f59e0b');
    showToast(t('toastCrownStolen', { name: challenger.name }));

    network.sendHapticToSlot(challenger.slot, [40, 25, 70]);
    network.sendHapticToSlot(king.slot, [100, 45, 100]);
    syncAllPhoneStates();
}

function resolveCrownPickup() {
    if (state.crown.state === 'carried') return;

    for (const p of state.players) {
        if (!state.crown.canPlayerPickUp(p.slot)) continue;
        const dist = Math.hypot(p.x - state.crown.x, p.y - state.crown.y);
        if (dist <= p.radius + state.crown.radius + 6) {
            state.crown.assignTo(p);
            p.hasCrown = true;
            sound.playCrownPickup();
            state.particles.spawnStealBurst(p.x, p.y, p.color);
            showToast(t('toastCrownClaimed', { name: p.name }));
            network.sendHapticToSlot(p.slot, [35, 25, 65]);
            syncAllPhoneStates();
            return;
        }
    }
}

// ==================== HUD & RENDERING ====================
function formatTimer(sec) {
    const clamped = Math.max(0, Math.ceil(sec));
    const m = Math.floor(clamped / 60);
    const s = clamped % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
}

function updateGameTopBar() {
    if (state.screen !== 'game') return;

    if (hudMapPill && state.map) {
        hudMapPill.textContent = t(state.map.nameKey).toUpperCase();
    }

    if (hudTimer) {
        if (state.targetScore > 0) {
            hudTimer.textContent = t('hudTarget', { pts: state.targetScore });
            hudTimer.classList.toggle('pill-danger', state.overtime);
        } else {
            hudTimer.textContent = formatTimer(state.timeRemaining);
            hudTimer.classList.toggle('pill-danger', state.overtime);
        }
    }

    if (hudOvertimePill) {
        hudOvertimePill.classList.toggle('hidden', !state.overtime);
        hudOvertimePill.textContent = t('hudOvertime');
    }

    if (hudKingPill) {
        const king = state.players.find((p) => p.hasCrown);
        if (king) {
            hudKingPill.textContent = t('hudKing', { name: `P${king.slot} ${king.name}` });
            hudKingPill.classList.add('pill-king');
        } else {
            hudKingPill.textContent = t('hudCrownFree');
            hudKingPill.classList.remove('pill-king');
        }
    }
}

function renderScoreboardStrip() {
    if (!scoreboardStrip || state.players.length === 0) return;
    const sorted = getSortedPlayers();
    scoreboardStrip.innerHTML = sorted.map((p, idx) => `
        <div class="score-chip${p.hasCrown ? ' is-king' : ''}" style="border-top-color:${p.color}">
            <span class="score-rank">#${idx + 1}</span>
            <span class="slot-color-dot" style="background:${p.color}"></span>
            <span class="score-name">P${p.slot} ${escapeHtml(p.name)}</span>
            <span class="score-val">${Math.floor(p.score)}</span>
        </div>
    `).join('');
}

function renderArena() {
    if (state.screen !== 'game' || !state.map) return;

    ctx.save();
    if (state.shakeTimer > 0 && state.shakeIntensity > 0) {
        const ox = (Math.random() - 0.5) * 2 * state.shakeIntensity;
        const oy = (Math.random() - 0.5) * 2 * state.shakeIntensity;
        ctx.translate(ox, oy);
    }

    drawArenaMap(ctx, state.map, state.elapsedTime, state.overtime);

    // Draw Crown when on ground or flying
    state.crown.draw(ctx, state.overtime);

    // Draw players sorted by Y so top-down overlap looks clean (King drawn last on top)
    const drawOrder = [...state.players].sort((a, b) => {
        if (a.hasCrown !== b.hasCrown) return a.hasCrown ? 1 : -1;
        return a.y - b.y;
    });
    for (const p of drawOrder) {
        p.draw(ctx, state.crown, state.overtime, state.elapsedTime);
    }

    // Particles & floating texts on top
    state.particles.draw(ctx);

    ctx.restore();
}

// ==================== MAIN 60FPS LOOP ====================
let lastTimestamp = performance.now();

function gameLoop(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTimestamp) / 1000));
    lastTimestamp = now;

    if (state.screen === 'game') {
        updateSimulation(dt);
        renderArena();
    }

    requestAnimationFrame(gameLoop);
}

// ==================== BOOTSTRAP & EVENTS ====================
function bindUIEvents() {
    toggleLobbyBtn.addEventListener('click', () => {
        lobbyEl.classList.toggle('minimized');
        toggleLobbyBtn.textContent = lobbyEl.classList.contains('minimized') ? t('lobbyShow') : t('lobbyHide');
    });

    btnAddBot.addEventListener('click', addBotSlot);
    btnResetSlots.addEventListener('click', resetSlots);
    btnStartMatch.addEventListener('click', startMatch);

    btnRematch.addEventListener('click', startMatch);
    btnResultSetup.addEventListener('click', backToSetup);
    btnBackSetup.addEventListener('click', backToSetup);

    btnMute.addEventListener('click', () => {
        sound.toggleMute();
        btnMute.textContent = sound.muted ? t('soundOff') : t('soundOn');
    });
}

function init() {
    initLanguageSwitches();
    bindUIEvents();
    applyTranslations();
    network.init();
    requestAnimationFrame(gameLoop);
}

init();
