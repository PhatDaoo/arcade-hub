// Rail Rush — Main 60fps Loop, State Machine (ROAM -> SCRAMBLE -> TRAIN_IMPACT -> RESULT), Setup & Scoreboard

import { getLang, setLang, onLangChange, t } from './i18n.js';
import { sound } from './sound.js';
import { ParticleSystem } from './particles.js';
import {
    TunnelArena,
    ARENA_W,
    ARENA_H,
    WALL_LEFT,
    WALL_RIGHT,
    TRACK_CENTER_Y
} from './tunnel.js';
import {
    Player,
    ARCADE_COLORS,
    resolvePlayerInteractions,
    STUN_DURATION
} from './player.js';
import { BotController } from './ai.js';
import { HostNetworkManager, KEYBOARD_LABELS } from './network.js';

// ==================== KEYBOARD INPUT (P1, P2, P3 LOCAL) ====================
const keysDown = new Set();
const kbShoveQueued = { 1: false, 2: false, 3: false };

const KB_SHOVE_CODES = {
    Space: 1,
    KeyF: 1,
    Enter: 2,
    Slash: 2,
    KeyU: 3,
    KeyO: 3
};

window.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'SELECT') return;

    if (e.code === 'Escape' && gameState.screen === 'game') {
        backToSetup();
        return;
    }

    if (KB_SHOVE_CODES[e.code]) {
        const slot = KB_SHOVE_CODES[e.code];
        if (!keysDown.has(e.code)) {
            kbShoveQueued[slot] = true;
        }
        e.preventDefault();
    }

    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
    }
    keysDown.add(e.code);
    sound.unlock();
});

window.addEventListener('keyup', (e) => {
    keysDown.delete(e.code);
});

function getKeyboardVector(slot) {
    let vx = 0;
    let vy = 0;
    if (slot === 1) {
        if (keysDown.has('KeyA')) vx -= 1;
        if (keysDown.has('KeyD')) vx += 1;
        if (keysDown.has('KeyW')) vy -= 1;
        if (keysDown.has('KeyS')) vy += 1;
    } else if (slot === 2) {
        if (keysDown.has('ArrowLeft')) vx -= 1;
        if (keysDown.has('ArrowRight')) vx += 1;
        if (keysDown.has('ArrowUp')) vy -= 1;
        if (keysDown.has('ArrowDown')) vy += 1;
    } else if (slot === 3) {
        if (keysDown.has('KeyJ')) vx -= 1;
        if (keysDown.has('KeyL')) vx += 1;
        if (keysDown.has('KeyI')) vy -= 1;
        if (keysDown.has('KeyK')) vy += 1;
    }
    const m = Math.hypot(vx, vy);
    if (m > 1) {
        vx /= m;
        vy /= m;
    }
    return { vx, vy };
}

// ==================== SLOT CONFIGS (1..6) ====================
function createDefaultSlots() {
    return [
        { slot: 1, name: 'Player 1', type: 'human', colorIndex: 0 },
        { slot: 2, name: 'Player 2', type: 'human', colorIndex: 1 },
        { slot: 3, name: 'Bot 3', type: 'ai', colorIndex: 2 },
        { slot: 4, name: 'Bot 4', type: 'ai', colorIndex: 3 },
        { slot: 5, name: 'Bot 5', type: 'off', colorIndex: 4 },
        { slot: 6, name: 'Bot 6', type: 'off', colorIndex: 5 }
    ];
}

let slotConfigs = createDefaultSlots();

// ==================== GAME STATE ====================
const tunnel = new TunnelArena();
const particles = new ParticleSystem();
const botAI = new BotController();

const gameState = {
    screen: 'setup', // 'setup' | 'game'
    phase: 'roam', // 'roam' | 'scramble' | 'train' | 'result' | 'victory'
    round: 1,
    wave: 1,
    winScore: 10, // 0 = endless
    chaosEnabled: true,

    phaseTimer: 0,
    phaseDuration: 4.0,
    fakeSlammed: false,
    lastTickSec: -1,
    shakeTime: 0,
    shakeIntensity: 0,
    stateSyncAccum: 0,

    players: [],
    winner: null
};

const network = new HostNetworkManager({
    getSlotConfigs: () => slotConfigs,
    onSlotsChanged: () => {
        renderSetupSlots();
        updateSetupFooter();
    }
});

// ==================== DOM REFS ====================
const setupScreen = document.getElementById('setup-screen');
const gameScreen = document.getElementById('game-screen');
const slotsGridEl = document.getElementById('slots-grid');
const setupWarningEl = document.getElementById('setup-warning');
const winScoreSelect = document.getElementById('win-score-select');
const chaosToggle = document.getElementById('chaos-toggle');

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

const roundPillEl = document.getElementById('round-pill');
const targetPillEl = document.getElementById('target-pill');
const phasePillEl = document.getElementById('phase-pill');
const chaosBadgesEl = document.getElementById('chaos-badges');
const aliveCounterEl = document.getElementById('alive-counter');
const scoreboardListEl = document.getElementById('scoreboard-list');
const arenaOverlayEl = document.getElementById('arena-overlay');
const overlayBigEl = document.getElementById('overlay-big');
const overlaySubEl = document.getElementById('overlay-sub');
const eventToastEl = document.getElementById('event-toast');
const victoryModalEl = document.getElementById('victory-modal');
const victoryTitleEl = document.getElementById('victory-title');
const victorySubEl = document.getElementById('victory-sub');
const victoryStandingsEl = document.getElementById('victory-standings');

let toastTimerId = null;

function showToast(msg, tone = 'amber') {
    if (!eventToastEl) return;
    eventToastEl.textContent = msg;
    eventToastEl.className = `event-toast show tone-${tone}`;
    if (toastTimerId) clearTimeout(toastTimerId);
    toastTimerId = setTimeout(() => {
        eventToastEl.classList.remove('show');
    }, 1700);
}

function showOverlay(big, sub, autoHideMs = 0) {
    if (!arenaOverlayEl) return;
    overlayBigEl.textContent = big;
    overlaySubEl.textContent = sub;
    arenaOverlayEl.classList.remove('hidden');
    if (autoHideMs > 0) {
        const token = Symbol();
        arenaOverlayEl._token = token;
        setTimeout(() => {
            if (arenaOverlayEl._token === token) {
                arenaOverlayEl.classList.add('hidden');
            }
        }, autoHideMs);
    } else {
        arenaOverlayEl._token = null;
    }
}

function hideOverlay() {
    if (!arenaOverlayEl) return;
    arenaOverlayEl._token = null;
    arenaOverlayEl.classList.add('hidden');
}

// ==================== BILINGUAL UI SYNC ====================
function applyStaticTranslations() {
    const lang = getLang();
    document.documentElement.lang = lang;

    // Sync all lang switches
    document.querySelectorAll('.lang-switch').forEach((sw) => {
        sw.dataset.lang = lang;
        const inp = sw.querySelector('input');
        if (inp) inp.checked = lang === 'en';
    });

    const setText = (id, key, vars) => {
        const el = document.getElementById(id);
        if (el) el.textContent = t(key, vars);
    };

    setText('txt-lobby-title', 'lobbyTitle');
    setText('txt-qr-label', 'scanToJoin');
    const lobbyEl = document.getElementById('lobby');
    const toggleBtn = document.getElementById('toggle-lobby-btn');
    if (toggleBtn && lobbyEl) {
        toggleBtn.textContent = lobbyEl.classList.contains('minimized') ? t('show') : t('hide');
    }

    setText('txt-brand-sub', 'brandSub');
    setText('txt-win-score-label', 'winScore');
    setText('opt-pts-5', 'pts5');
    setText('opt-pts-10', 'pts10');
    setText('opt-pts-15', 'pts15');
    setText('opt-endless', 'endless');
    setText('txt-chaos-label', 'chaosModifiers');
    setText('txt-add-bot', 'addBot');
    setText('txt-reset-slots', 'reset');
    setText('txt-start-match', 'startMatch');

    setText('txt-scoreboard-title', 'scoreboardTitle');
    setText('txt-setup-esc', 'setupEsc');
    setText('txt-play-again', 'playAgain');
    setText('txt-player-setup', 'playerSetup');

    const hintEl = document.getElementById('txt-scoreboard-hint');
    if (hintEl) hintEl.innerHTML = t('scoreboardHint');

    const muteBtn = document.getElementById('btn-mute');
    if (muteBtn) muteBtn.textContent = sound.muted ? t('soundOff') : t('soundOn');

    renderSetupSlots();
    updateSetupFooter();
    updateHudPills();
    renderScoreboard();
    network.refreshLanguage();
}

// ==================== SETUP SCREEN RENDERING ====================
function renderSetupSlots() {
    if (!slotsGridEl) return;
    slotsGridEl.innerHTML = '';

    for (const cfg of slotConfigs) {
        const colorHex = ARCADE_COLORS[cfg.colorIndex % ARCADE_COLORS.length].hex;
        const phoneLinked = network.isSlotPhoneConnected(cfg.slot);

        const card = document.createElement('div');
        card.className = `slot-card ${cfg.type === 'off' ? 'is-off' : ''}`;
        card.style.borderTopColor = colorHex;

        const kbText = KEYBOARD_LABELS[cfg.slot] || t('phoneTag');
        let subInfo = kbText;
        if (phoneLinked) subInfo = t('phoneConnected');
        else if (cfg.type === 'ai') subInfo = t('botReady');

        card.innerHTML = `
            <div class="slot-card-top">
                <span class="slot-badge" style="background:${colorHex}">P${cfg.slot}</span>
                <input class="slot-name-input" type="text" maxlength="14" value="${escapeAttr(cfg.name)}" aria-label="Player ${cfg.slot} Name" />
                <button class="slot-color-btn" type="button" title="Color" style="background:${colorHex}"></button>
            </div>
            <div class="slot-type-row">
                <button class="type-btn ${cfg.type === 'human' ? 'active' : ''}" data-type="human" type="button">${t('slotHuman')}</button>
                <button class="type-btn ${cfg.type === 'ai' ? 'active' : ''}" data-type="ai" type="button">${t('slotAi')}</button>
                <button class="type-btn ${cfg.type === 'off' ? 'active' : ''}" data-type="off" type="button">${t('slotOff')}</button>
            </div>
            <div class="slot-card-foot">
                <span class="slot-ctrl-tag ${phoneLinked ? 'phone-live' : ''}">${subInfo}</span>
                ${phoneLinked ? `<button class="kick-btn" type="button">${t('kickPhone')}</button>` : ''}
            </div>
        `;

        const nameInput = card.querySelector('.slot-name-input');
        nameInput.addEventListener('input', (e) => {
            cfg.name = e.target.value.trim() || `Player ${cfg.slot}`;
            network.broadcastPlayersUpdate();
        });

        const colorBtn = card.querySelector('.slot-color-btn');
        colorBtn.addEventListener('click', () => {
            cfg.colorIndex = (cfg.colorIndex + 1) % ARCADE_COLORS.length;
            renderSetupSlots();
            network.broadcastPlayersUpdate();
            network.updateLobbyUI();
        });

        card.querySelectorAll('.type-btn').forEach((btn) => {
            btn.addEventListener('click', () => {
                const nextType = btn.dataset.type;
                cfg.type = nextType;
                if (nextType === 'ai' && cfg.name.startsWith('Player ')) {
                    cfg.name = `Bot ${cfg.slot}`;
                } else if (nextType === 'human' && cfg.name.startsWith('Bot ')) {
                    cfg.name = `Player ${cfg.slot}`;
                }
                if (nextType !== 'human' && phoneLinked) {
                    network.kickSlot(cfg.slot);
                }
                renderSetupSlots();
                updateSetupFooter();
                network.broadcastPlayersUpdate();
            });
        });

        const kickBtn = card.querySelector('.kick-btn');
        if (kickBtn) {
            kickBtn.addEventListener('click', () => {
                network.kickSlot(cfg.slot);
                renderSetupSlots();
                updateSetupFooter();
            });
        }

        slotsGridEl.appendChild(card);
    }
}

function escapeAttr(str) {
    return String(str).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

function updateSetupFooter() {
    const activeCount = slotConfigs.filter((s) => s.type !== 'off').length;
    const startBtn = document.getElementById('btn-start-match');
    const targetVal = Number(winScoreSelect?.value ?? 10);

    if (activeCount < 2) {
        if (setupWarningEl) {
            setupWarningEl.textContent = t('needPlayers');
            setupWarningEl.classList.add('is-warn');
        }
        if (startBtn) startBtn.disabled = true;
    } else {
        if (setupWarningEl) {
            setupWarningEl.classList.remove('is-warn');
            setupWarningEl.textContent = targetVal > 0
                ? t('readyStatus', { n: activeCount, target: targetVal })
                : t('readyEndless', { n: activeCount });
        }
        if (startBtn) startBtn.disabled = false;
    }
}

// ==================== MATCH LIFECYCLE ====================
function startMatch() {
    const activeSlots = slotConfigs.filter((s) => s.type !== 'off');
    if (activeSlots.length < 2) return;

    sound.unlock();
    gameState.winScore = Number(winScoreSelect?.value ?? 10);
    gameState.chaosEnabled = Boolean(chaosToggle?.checked);
    gameState.round = 1;
    gameState.wave = 1;
    gameState.winner = null;
    gameState.players = activeSlots.map((cfg) => new Player(cfg));

    setupScreen.classList.remove('active');
    gameScreen.classList.add('active');
    gameState.screen = 'game';
    victoryModalEl.classList.add('hidden');

    // Auto-minimize lobby during match so tunnel arena has full focus
    const lobbyEl = document.getElementById('lobby');
    const toggleBtn = document.getElementById('toggle-lobby-btn');
    if (lobbyEl && !lobbyEl.classList.contains('minimized')) {
        lobbyEl.classList.add('minimized');
        if (toggleBtn) toggleBtn.textContent = t('show');
    }

    startNewRound();
}

function backToSetup() {
    gameState.screen = 'setup';
    gameScreen.classList.remove('active');
    setupScreen.classList.add('active');
    victoryModalEl.classList.add('hidden');
    hideOverlay();
    renderSetupSlots();
    updateSetupFooter();
}

function startNewRound() {
    gameState.wave = 1;
    particles.clear();
    botAI.reset();

    // Place all players evenly along the central tracks
    const count = gameState.players.length;
    const span = WALL_RIGHT - WALL_LEFT - 240;
    gameState.players.forEach((p, idx) => {
        const frac = count === 1 ? 0.5 : idx / (count - 1);
        const sx = WALL_LEFT + 120 + frac * span;
        const sy = TRACK_CENTER_Y + (idx % 2 === 0 ? -52 : 52);
        p.resetForRound(sx, sy);
    });

    beginRoamPhase();
}

function beginRoamPhase() {
    gameState.phase = 'roam';
    gameState.phaseDuration = 3.0 + Math.random() * 2.0; // 3.0 - 5.0s random
    gameState.phaseTimer = gameState.phaseDuration;
    gameState.fakeSlammed = false;
    gameState.lastTickSec = -1;

    tunnel.resetForRoam(gameState.chaosEnabled);

    // Push any survivor who was in an alcove back onto the track smoothly
    for (const p of gameState.players) {
        if (!p.alive) continue;
        p.inAlcoveId = null;
        if (p.y < TRACK_CENTER_Y - 110) p.y = TRACK_CENTER_Y - 105;
        if (p.y > TRACK_CENTER_Y + 110) p.y = TRACK_CENTER_Y + 105;
        p.vx = 0;
        p.vy = 0;
        p.stunTimer = 0;
    }

    sound.playShutter(false);
    showOverlay(t('roamTitle'), t('roamSub'), 1100);
    updateHudPills();
    renderScoreboard();
    syncAllPhones();
}

function beginScramblePhase() {
    const alivePlayers = gameState.players.filter((p) => p.alive);
    const openCount = tunnel.openAlcovesForScramble(alivePlayers.length, gameState.chaosEnabled);

    // 4.5s on wave 1 -> progressively decreases down to 2.4s in final rounds
    const duration = Math.max(2.4, 4.5 - (gameState.wave - 1) * 0.52);
    gameState.phase = 'scramble';
    gameState.phaseDuration = duration;
    gameState.phaseTimer = duration;
    gameState.fakeSlammed = false;
    gameState.lastTickSec = -1;

    botAI.onScrambleStart();
    sound.playShutter(true);
    sound.playTrainHorn(false);
    showOverlay(t('scrambleTitle'), t('scrambleSub', { n: openCount }), 1050);

    updateHudPills();
    renderScoreboard();
    syncAllPhones();
}

function beginTrainImpactPhase() {
    gameState.phase = 'train';
    gameState.phaseDuration = 1.6;
    gameState.phaseTimer = 1.6;
    gameState.shakeTime = 1.45;
    gameState.shakeIntensity = 11;

    tunnel.startTrainImpact();
    sound.playTrainHorn(true);
    sound.playTrainPass();
    hideOverlay();

    updateHudPills();
    syncAllPhones();
}

function finishTrainImpact() {
    tunnel.trainActive = false;
    tunnel.signalPhase = 'result';

    const survivors = gameState.players.filter((p) => p.alive);

    // Every survivor gains +1 pt for surviving a train wave
    for (const p of survivors) {
        p.score += 1;
        particles.spawnText(p.x, p.y - 34, '+1', '#22c55e', 20);
    }

    renderScoreboard();
    syncAllPhones();

    if (survivors.length >= 2) {
        // Continue to next wave with remaining alive players
        gameState.phase = 'result';
        gameState.phaseDuration = 1.25;
        gameState.phaseTimer = 1.25;
        gameState.wave += 1;
        updateHudPills();
        return;
    }

    // Round ended (1 survivor or 0 survivors)
    gameState.phase = 'result';
    gameState.phaseDuration = 2.3;
    gameState.phaseTimer = 2.3;

    if (survivors.length === 1) {
        const champ = survivors[0];
        champ.score += 2;
        sound.playVictory();
        showOverlay(t('roundSurvivorTitle', { name: champ.name }), t('roundSurvivorSub'), 2200);
    } else {
        showOverlay(t('roundDrawTitle'), t('roundDrawSub'), 2100);
    }

    renderScoreboard();
    syncAllPhones();

    // Check match victory condition
    if (gameState.winScore > 0) {
        const sorted = [...gameState.players].sort((a, b) => b.score - a.score);
        if (sorted[0] && sorted[0].score >= gameState.winScore) {
            gameState.winner = sorted[0];
            setTimeout(() => {
                if (gameState.screen === 'game') {
                    showVictoryModal(sorted);
                }
            }, 1350);
        }
    }
}

function showVictoryModal(sortedPlayers) {
    gameState.phase = 'victory';
    hideOverlay();
    victoryTitleEl.textContent = t('victoryTitle', { name: sortedPlayers[0].name });
    victorySubEl.textContent = t('victorySub');
    victoryStandingsEl.innerHTML = sortedPlayers
        .map((p, idx) => `
            <div class="standing-row" style="border-left-color:${p.color}">
                <span>#${idx + 1} ${escapeHtml(p.name)}</span>
                <span>${p.score} ${t('ptsUnit')}</span>
            </div>
        `)
        .join('');
    victoryModalEl.classList.remove('hidden');
}

function escapeHtml(str) {
    return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// ==================== HUD & SCOREBOARD ====================
function updateHudPills() {
    if (roundPillEl) {
        roundPillEl.textContent = t('roundPill', { n: gameState.round });
    }
    if (targetPillEl) {
        targetPillEl.textContent = gameState.winScore > 0
            ? t('targetPill', { n: gameState.winScore })
            : t('endlessPill');
    }
    if (phasePillEl) {
        const phaseMap = {
            roam: ['phaseRoam', 'phase-roam'],
            scramble: ['phaseScramble', 'phase-scramble'],
            train: ['phaseTrain', 'phase-train'],
            result: ['phaseResult', 'phase-result'],
            victory: ['phaseResult', 'phase-result']
        };
        const [key, cls] = phaseMap[gameState.phase] || ['phaseRoam', 'phase-roam'];
        phasePillEl.textContent = t(key);
        phasePillEl.className = `hud-pill phase-pill ${cls}`;
    }

    if (chaosBadgesEl) {
        const badges = [];
        if (tunnel.activeModifiers.fakeAlcove) badges.push(`<span class="chaos-chip fake">${t('chaosBadgeFake')}</span>`);
        if (tunnel.activeModifiers.oilSpill) badges.push(`<span class="chaos-chip oil">${t('chaosBadgeOil')}</span>`);
        if (tunnel.activeModifiers.crates) badges.push(`<span class="chaos-chip crate">${t('chaosBadgeCrates')}</span>`);
        chaosBadgesEl.innerHTML = badges.join('');
    }
}

function renderScoreboard() {
    if (!scoreboardListEl) return;
    const aliveCount = gameState.players.filter((p) => p.alive).length;
    const totalCount = gameState.players.length;
    if (aliveCounterEl) {
        aliveCounterEl.textContent = t('aliveCounter', { alive: aliveCount, total: totalCount });
    }

    const sorted = [...gameState.players].sort((a, b) => b.score - a.score || a.slot - b.slot);
    const maxPts = gameState.winScore > 0 ? gameState.winScore : Math.max(10, sorted[0]?.score || 10);

    scoreboardListEl.innerHTML = sorted
        .map((p) => {
            const pct = Math.min(100, Math.round((p.score / maxPts) * 100));
            let badgeHtml = '';
            if (!p.alive) {
                badgeHtml = `<span class="eff-badge debuff">${t('outTag')}</span>`;
            } else if (p.stunTimer > 0) {
                badgeHtml = `<span class="eff-badge warn">${t('stunnedTag')}</span>`;
            } else if (p.inAlcoveId !== null) {
                badgeHtml = `<span class="eff-badge self">${t('inAlcoveTag')}</span>`;
            }

            return `
                <div class="score-row ${p.alive ? '' : 'dead'}" style="border-left-color:${p.color}">
                    <div class="score-row-top">
                        <div class="score-name-wrap">
                            <span class="score-status-dot ${p.alive ? '' : 'dead'}" style="background:${p.color}"></span>
                            <span class="score-name">P${p.slot} ${escapeHtml(p.name)}</span>
                        </div>
                        <span class="score-pts">${p.score}</span>
                    </div>
                    <div class="score-bar-track">
                        <div class="score-bar-fill" style="width:${pct}%; background:${p.color}"></div>
                    </div>
                    ${badgeHtml ? `<div class="score-effects">${badgeHtml}</div>` : ''}
                </div>
            `;
        })
        .join('');
}

function syncAllPhones() {
    for (const p of gameState.players) {
        if (!network.isSlotPhoneConnected(p.slot)) continue;
        network.sendPlayerState(p.slot, {
            alive: p.alive,
            phase: gameState.phase,
            inAlcove: p.inAlcoveId !== null,
            shoveCdPct: p.getShoveCdPct(),
            score: p.score
        });
    }
}

// ==================== UPDATE & RENDER LOOP ====================
function updateGame(dt) {
    if (gameState.screen !== 'game' || gameState.phase === 'victory') return;

    // Camera shake decay
    if (gameState.shakeTime > 0) {
        gameState.shakeTime = Math.max(0, gameState.shakeTime - dt);
    }

    // Update phase timers
    gameState.phaseTimer -= dt;

    if (gameState.phase === 'roam') {
        if (gameState.phaseTimer <= 0) {
            beginScramblePhase();
        }
    } else if (gameState.phase === 'scramble') {
        // Fake Alcove slams shut 1.2s before train arrives
        if (!gameState.fakeSlammed && gameState.phaseTimer <= 1.2) {
            gameState.fakeSlammed = true;
            const slammed = tunnel.slamFakeAlcoves();
            if (slammed.length > 0) {
                sound.playSlamShut();
                showToast(t('fakeClosedToast'), 'red');
                // Eject any player caught inside the fake alcove onto the tracks!
                for (const a of slammed) {
                    particles.spawnText(a.cx, a.cy, t('fakeWord'), '#ef4444', 18);
                    for (const p of gameState.players) {
                        if (!p.alive) continue;
                        if (p.inAlcoveId === a.id || (p.x >= a.x && p.x <= a.x + a.w && ((a.side === 'top' && p.y < a.mouthY + 18) || (a.side === 'bottom' && p.y > a.mouthY - 18)))) {
                            const outDir = a.side === 'top' ? 1 : -1;
                            p.y = a.side === 'top' ? a.mouthY + p.radius + 6 : a.mouthY - p.radius - 6;
                            p.inAlcoveId = null;
                            p.applyKnockback((Math.random() - 0.5) * 140, outDir * 440, 0.28);
                            network.sendHapticToSlot(p.slot, [60, 40, 90]);
                        }
                    }
                }
            }
        }

        // Countdown audio ticks in last 1.5s
        if (gameState.phaseTimer <= 1.5 && gameState.phaseTimer > 0) {
            const sec = Math.ceil(gameState.phaseTimer * 2);
            if (sec !== gameState.lastTickSec) {
                gameState.lastTickSec = sec;
                sound.playTick(gameState.phaseTimer <= 0.6);
            }
        }

        if (gameState.phaseTimer <= 0) {
            beginTrainImpactPhase();
        }
    } else if (gameState.phase === 'train') {
        const progress = Math.min(1, Math.max(0, 1 - gameState.phaseTimer / gameState.phaseDuration));
        tunnel.updateTrain(progress, particles);

        // Check train impact against every alive player outside open alcoves
        for (const p of gameState.players) {
            if (!p.alive) continue;
            const safeAlcove = tunnel.isPlayerSafeInOpenAlcove(p);
            if (!safeAlcove && tunnel.isTrainTouchingX(p.x, p.radius)) {
                p.alive = false;
                p.eliminatedAnim = 0.55;
                p.vx = tunnel.trainDir * 920;
                p.vy = (Math.random() - 0.5) * 260;
                sound.playEliminated();
                particles.spawnEliminationBurst(p.x, p.y, p.color, tunnel.trainDir);
                particles.spawnText(p.x, p.y - 24, t('koWord'), '#ef4444', 20);
                showToast(t('hitByTrainToast', { name: p.name }), 'red');
                network.sendHapticToSlot(p.slot, [120, 40, 180]);
                renderScoreboard();
            }
        }

        if (gameState.phaseTimer <= 0) {
            finishTrainImpact();
        }
    } else if (gameState.phase === 'result') {
        if (gameState.phaseTimer <= 0 && !gameState.winner) {
            const aliveCount = gameState.players.filter((p) => p.alive).length;
            if (aliveCount >= 2) {
                beginRoamPhase();
            } else {
                gameState.round += 1;
                startNewRound();
            }
        }
    }

    tunnel.update(dt, gameState.phase === 'scramble' ? gameState.phaseTimer : 99);

    // Update all players
    for (const p of gameState.players) {
        let vx = 0;
        let vy = 0;
        let wantShove = false;

        if (p.alive) {
            if (p.type === 'ai') {
                const aiIn = botAI.computeInput(p, gameState.players, tunnel, gameState.phase, dt);
                vx = aiIn.vx;
                vy = aiIn.vy;
                wantShove = aiIn.shove;
            } else {
                const kb = getKeyboardVector(p.slot);
                const ph = network.getPhoneVector(p.slot);
                vx = Math.hypot(ph.vx, ph.vy) > 0.08 ? ph.vx : kb.vx;
                vy = Math.hypot(ph.vx, ph.vy) > 0.08 ? ph.vy : kb.vy;

                if (network.consumeShove(p.slot)) wantShove = true;
                if (kbShoveQueued[p.slot]) {
                    kbShoveQueued[p.slot] = false;
                    wantShove = true;
                }
            }

            if (wantShove) {
                const didShove = p.tryShove(vx, vy, sound, particles);
                if (didShove) {
                    network.sendHapticToSlot(p.slot, [25]);
                }
            }
        }

        p.update(dt, vx, vy, tunnel, particles);
    }

    // Resolve player-vs-player collisions, SHOVE knockback & 1-person alcove enforcement
    resolvePlayerInteractions(gameState.players, tunnel, {
        onShoveHit: (attacker, victim, kx, ky) => {
            sound.playShoveHit();
            particles.spawnShoveBurst(victim.x, victim.y, kx, ky, attacker.color);
            particles.spawnText(victim.x, victim.y - 28, t('shoveWord'), '#f59e0b', 18);
            showToast(t('shoveToast', { a: attacker.name, b: victim.name }), 'amber');
            gameState.shakeTime = Math.max(gameState.shakeTime, 0.14);
            gameState.shakeIntensity = Math.max(gameState.shakeIntensity, 5);

            network.sendHapticToSlot(attacker.slot, [35]);
            network.sendHapticToSlot(victim.slot, [70, 30, 110]);
            renderScoreboard();
        }
    });

    particles.update(dt);

    // Periodic phone HUD sync (~15Hz)
    gameState.stateSyncAccum += dt;
    if (gameState.stateSyncAccum >= 0.066) {
        gameState.stateSyncAccum = 0;
        syncAllPhones();
        renderScoreboard();
    }
}

function renderGame() {
    ctx.save();

    // Camera screen shake
    if (gameState.shakeTime > 0) {
        const mag = gameState.shakeIntensity * Math.min(1, gameState.shakeTime / 0.25);
        const sx = (Math.random() - 0.5) * 2 * mag;
        const sy = (Math.random() - 0.5) * 2 * mag;
        ctx.translate(sx, sy);
    }

    // 1. Tunnel floor, rails, sleepers, oil spills, crates, alcove floors
    tunnel.drawFloorAndTracks(ctx);

    // 2. Players
    const safeWord = t('safeWord');
    for (const p of gameState.players) {
        p.draw(ctx, { safeWord });
    }

    // 3. Tunnel walls, rolling shutters & signal lamps (drawn over alcove rims)
    tunnel.drawWallsAndShutters(ctx);

    // 4. Express Subway Train
    tunnel.drawTrain(ctx);

    // 5. Particles & floating texts
    particles.draw(ctx);

    // 6. Top-center crisp countdown timer bar during SCRAMBLE
    if (gameState.phase === 'scramble') {
        const frac = Math.max(0, Math.min(1, gameState.phaseTimer / gameState.phaseDuration));
        const barW = 340;
        const barH = 18;
        const bx = (ARENA_W - barW) / 2;
        const by = 18;

        ctx.fillStyle = '#1e222b';
        ctx.strokeStyle = '#11141b';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(bx, by, barW, barH, 9);
        ctx.fill();
        ctx.stroke();

        const fillCol = gameState.phaseTimer <= 1.2 ? '#ef4444' : '#f59e0b';
        ctx.fillStyle = fillCol;
        ctx.beginPath();
        ctx.roundRect(bx + 3, by + 3, Math.max(0, (barW - 6) * frac), barH - 6, 6);
        ctx.fill();

        ctx.font = '700 13px Arial, Helvetica, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#11141b';
        ctx.lineWidth = 3;
        const secStr = `${Math.max(0, gameState.phaseTimer).toFixed(1)}s`;
        ctx.strokeText(secStr, ARENA_W / 2, by + barH / 2 + 0.5);
        ctx.fillText(secStr, ARENA_W / 2, by + barH / 2 + 0.5);
    }

    ctx.restore();
}

let lastFrame = performance.now();
function loop(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrame) / 1000));
    lastFrame = now;

    if (gameState.screen === 'game') {
        updateGame(dt);
        renderGame();
    }

    requestAnimationFrame(loop);
}

// ==================== WIRE UP EVENTS ====================
function initUI() {
    // Floating QR Lobby toggle
    const lobbyEl = document.getElementById('lobby');
    const toggleLobbyBtn = document.getElementById('toggle-lobby-btn');
    if (toggleLobbyBtn && lobbyEl) {
        toggleLobbyBtn.addEventListener('click', () => {
            lobbyEl.classList.toggle('minimized');
            toggleLobbyBtn.textContent = lobbyEl.classList.contains('minimized') ? t('show') : t('hide');
        });
    }

    // Language toggle switches (Setup + Game top bar)
    document.querySelectorAll('.lang-switch input').forEach((inp) => {
        inp.addEventListener('change', () => {
            setLang(inp.checked ? 'en' : 'vi');
        });
    });

    onLangChange(() => {
        applyStaticTranslations();
    });

    // Setup controls
    winScoreSelect?.addEventListener('change', updateSetupFooter);

    document.getElementById('btn-add-bots')?.addEventListener('click', () => {
        const offSlot = slotConfigs.find((s) => s.type === 'off');
        if (offSlot) {
            offSlot.type = 'ai';
            offSlot.name = `Bot ${offSlot.slot}`;
            renderSetupSlots();
            updateSetupFooter();
            network.broadcastPlayersUpdate();
        }
    });

    document.getElementById('btn-reset-slots')?.addEventListener('click', () => {
        for (let s = 1; s <= 6; s++) {
            if (network.isSlotPhoneConnected(s)) network.kickSlot(s);
        }
        slotConfigs = createDefaultSlots();
        renderSetupSlots();
        updateSetupFooter();
        network.broadcastPlayersUpdate();
        network.updateLobbyUI();
    });

    document.getElementById('btn-start-match')?.addEventListener('click', startMatch);
    document.getElementById('btn-back-setup')?.addEventListener('click', backToSetup);
    document.getElementById('btn-victory-setup')?.addEventListener('click', backToSetup);
    document.getElementById('btn-rematch')?.addEventListener('click', startMatch);

    document.getElementById('btn-mute')?.addEventListener('click', () => {
        sound.toggleMute();
        const btn = document.getElementById('btn-mute');
        if (btn) btn.textContent = sound.muted ? t('soundOff') : t('soundOn');
    });

    applyStaticTranslations();
    network.init();
    requestAnimationFrame(loop);
}

initUI();
