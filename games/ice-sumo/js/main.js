// Ice Sumo — Main 60fps Loop, 6-Slot Setup, Round & Shrinking Island Manager, Scoreboard & Victory

import { ARCADE_COLORS, SumoPlayer, DASH_COOLDOWN } from './player.js';
import { HexIsland } from './island.js';
import { stepPhysics } from './physics.js';
import { PowerupManager } from './powerups.js';
import { SumoAIController } from './ai.js';
import { ParticleSystem } from './particles.js';
import { sound } from './sound.js';
import { HostNetworkManager, KEYBOARD_HINTS } from './network.js';
import { bindLangSwitches, onLangChange, applyDomI18n, t, getLang } from './i18n.js';

const CANVAS_W = 1280;
const CANVAS_H = 720;

// DOM references
const setupScreen = document.getElementById('setup-screen');
const gameScreen = document.getElementById('game-screen');
const slotsGrid = document.getElementById('slots-grid');
const setupWarning = document.getElementById('setup-warning');
const targetScoreSelect = document.getElementById('target-score-select');
const powerupsToggle = document.getElementById('powerups-toggle');
const btnAddBots = document.getElementById('btn-add-bots');
const btnResetSlots = document.getElementById('btn-reset-slots');
const btnStartMatch = document.getElementById('btn-start-match');

const lobbyEl = document.getElementById('lobby');
const toggleLobbyBtn = document.getElementById('toggle-lobby-btn');

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const roundPill = document.getElementById('round-pill');
const targetPill = document.getElementById('target-pill');
const iceTimerPill = document.getElementById('ice-timer-pill');
const aliveCounter = document.getElementById('alive-counter');
const scoreboardList = document.getElementById('scoreboard-list');
const btnMute = document.getElementById('btn-mute');
const btnBackSetup = document.getElementById('btn-back-setup');

const arenaOverlay = document.getElementById('arena-overlay');
const overlayBig = document.getElementById('overlay-big');
const overlaySub = document.getElementById('overlay-sub');
const eventToast = document.getElementById('event-toast');

const victoryModal = document.getElementById('victory-modal');
const victoryTitle = document.getElementById('victory-title');
const victorySub = document.getElementById('victory-sub');
const victoryStandings = document.getElementById('victory-standings');
const btnRematch = document.getElementById('btn-rematch');
const btnVictorySetup = document.getElementById('btn-victory-setup');

// 6-Slot Setup State
function createDefaultSlots() {
    return [
        { slot: 1, type: 'human', name: 'Player 1', colorIndex: 0 },
        { slot: 2, type: 'ai',    name: 'Bot 2',    colorIndex: 1 },
        { slot: 3, type: 'ai',    name: 'Bot 3',    colorIndex: 2 },
        { slot: 4, type: 'ai',    name: 'Bot 4',    colorIndex: 3 },
        { slot: 5, type: 'empty', name: 'Player 5', colorIndex: 4 },
        { slot: 6, type: 'empty', name: 'Player 6', colorIndex: 5 }
    ];
}

let slotConfigs = createDefaultSlots();

// Keyboard input state (P1: WASD + Space/KeyF, P2: Arrows + Enter/ShiftRight)
const keysDown = new Set();

window.addEventListener('keydown', (e) => {
    keysDown.add(e.code);
    if (e.code === 'Escape' && gameState.screen === 'game') {
        returnToSetup();
    }
    if (e.code === 'Space' && gameState.screen === 'game' && gameState.phase === 'roundEnd') {
        e.preventDefault();
        startNextRound();
    }
});

window.addEventListener('keyup', (e) => {
    keysDown.delete(e.code);
});

window.addEventListener('blur', () => {
    keysDown.clear();
});

// Game Engine State
const island = new HexIsland(CANVAS_W / 2, CANVAS_H / 2, 41, 4);
const powerups = new PowerupManager();
const aiController = new SumoAIController();
const particles = new ParticleSystem();

const gameState = {
    screen: 'setup',     // 'setup' | 'game'
    phase: 'idle',       // 'idle' | 'countdown' | 'playing' | 'roundEnd' | 'victory'
    round: 1,
    targetScore: 15,
    players: [],
    countdownTimer: 0,
    lastCountdownBeep: -1,
    roundEndTimer: 0,
    hitStopTimer: 0,
    stateSyncAccum: 0,
    toastTimer: 0
};

// Network Host Manager
const network = new HostNetworkManager({
    getSlotConfigs: () => slotConfigs,
    onSlotsChanged: () => {
        renderSetupSlots();
        updateSetupFooter();
    }
});

// ==================== TOAST & OVERLAY HELPERS ====================
function showToast(message, borderColor = '#f59e0b') {
    if (!eventToast) return;
    eventToast.textContent = message;
    eventToast.style.borderColor = borderColor;
    eventToast.classList.add('show');
    gameState.toastTimer = 2.2;
}

function showOverlay(bigText, subText) {
    overlayBig.textContent = bigText;
    overlaySub.textContent = subText || '';
    overlaySub.style.display = subText ? 'block' : 'none';
    arenaOverlay.classList.remove('hidden');
}

function hideOverlay() {
    arenaOverlay.classList.add('hidden');
}

// ==================== SETUP SCREEN ====================
function getActiveSlotConfigs() {
    return slotConfigs.filter((s) => s.type !== 'empty');
}

function computeTargetScore(playerCount) {
    const val = targetScoreSelect.value;
    if (val === '0') return 0; // Endless
    if (val === 'auto') return Math.max(8, (playerCount - 1) * 5);
    return Number(val) || 15;
}

function renderSetupSlots() {
    slotsGrid.innerHTML = '';
    const takenPhones = network.getTakenSlots();

    for (const cfg of slotConfigs) {
        const colorHex = ARCADE_COLORS[cfg.colorIndex].hex;
        const isPhone = takenPhones.includes(cfg.slot);

        const card = document.createElement('div');
        card.className = `slot-card ${cfg.type === 'empty' ? 'empty' : ''}`;
        card.style.borderTopColor = colorHex;

        let deviceLabel = t('offTag');
        let deviceClass = '';
        if (isPhone) {
            deviceLabel = t('phoneTag');
            deviceClass = 'phone';
        } else if (cfg.type === 'ai') {
            deviceLabel = t('botTag');
        } else if (cfg.type === 'human') {
            deviceLabel = KEYBOARD_HINTS[cfg.slot] || 'Phone';
        }

        const safeName = cfg.name.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

        card.innerHTML = `
            <div class="slot-top-row">
                <div class="slot-badge">
                    <span class="slot-color-dot" style="background:${colorHex}"></span>
                    P${cfg.slot}
                </div>
                <span class="slot-device-tag ${deviceClass}">${deviceLabel}</span>
            </div>
            <div class="slot-type-bar">
                <button type="button" class="type-btn ${cfg.type === 'empty' ? 'active' : ''}" data-type="empty">${t('typeOff')}</button>
                <button type="button" class="type-btn ${cfg.type === 'human' ? 'active human' : ''}" data-type="human">${t('typeHuman')}</button>
                <button type="button" class="type-btn ${cfg.type === 'ai' ? 'active ai' : ''}" data-type="ai">${t('typeAi')}</button>
            </div>
            <input type="text" class="slot-name-input" maxlength="16" value="${safeName}" ${cfg.type === 'empty' ? 'disabled' : ''} />
            <div class="slot-colors">
                ${ARCADE_COLORS.map((c, idx) => `
                    <button type="button" class="color-swatch ${idx === cfg.colorIndex ? 'selected' : ''}"
                        style="background:${c.hex}" data-color="${idx}" aria-label="${c.name}"></button>
                `).join('')}
            </div>
        `;

        // Type switch buttons
        card.querySelectorAll('.type-btn').forEach((btn) => {
            btn.addEventListener('click', () => {
                const nextType = btn.dataset.type;
                if (nextType !== 'human' && takenPhones.includes(cfg.slot)) {
                    network.kickSlot(cfg.slot);
                }
                cfg.type = nextType;
                if (nextType === 'ai' && cfg.name.startsWith('Player ')) {
                    cfg.name = `Bot ${cfg.slot}`;
                } else if (nextType === 'human' && cfg.name.startsWith('Bot ')) {
                    cfg.name = `Player ${cfg.slot}`;
                }
                renderSetupSlots();
                updateSetupFooter();
                network.broadcastPlayersUpdate();
                network.updateLobbyUI();
            });
        });

        // Name edit
        const nameInput = card.querySelector('.slot-name-input');
        nameInput.addEventListener('input', () => {
            cfg.name = nameInput.value.trim() || `Player ${cfg.slot}`;
            network.broadcastPlayersUpdate();
        });

        // Color swatches
        card.querySelectorAll('.color-swatch').forEach((sw) => {
            sw.addEventListener('click', () => {
                cfg.colorIndex = Number(sw.dataset.color);
                renderSetupSlots();
                network.broadcastPlayersUpdate();
                network.updateLobbyUI();
            });
        });

        slotsGrid.appendChild(card);
    }
}

function updateSetupFooter() {
    const active = getActiveSlotConfigs();
    const count = active.length;
    const target = computeTargetScore(count);

    if (count < 2) {
        setupWarning.textContent = t('needTwoPlayers');
        btnStartMatch.disabled = true;
    } else {
        setupWarning.textContent = target > 0
            ? t('readyStatus', { n: count, target })
            : t('readyEndless', { n: count });
        btnStartMatch.disabled = false;
    }
}

// ==================== MATCH & ROUND MANAGEMENT ====================
function startMatch() {
    const active = getActiveSlotConfigs();
    if (active.length < 2) return;

    sound.ensureContext();
    gameState.screen = 'game';
    gameState.round = 1;
    gameState.targetScore = computeTargetScore(active.length);
    gameState.players = active.map((cfg) => new SumoPlayer({
        slot: cfg.slot,
        name: cfg.name,
        isAI: cfg.type === 'ai',
        colorIndex: cfg.colorIndex,
        score: 0
    }));

    setupScreen.classList.remove('active');
    gameScreen.classList.add('active');
    victoryModal.classList.add('hidden');
    lobbyEl.classList.add('minimized');
    toggleLobbyBtn.textContent = t('show');

    startRound();
}

function startRound() {
    island.reset();
    powerups.reset(powerupsToggle.checked);
    aiController.reset();
    particles.clear();

    const spawns = island.getSpawnPoints(gameState.players.length);
    gameState.players.forEach((p, idx) => {
        const sp = spawns[idx];
        p.resetForRound(sp.x, sp.y, sp.angle);
    });

    gameState.phase = 'countdown';
    gameState.countdownTimer = 2.6;
    gameState.lastCountdownBeep = 4;
    gameState.hitStopTimer = 0;

    updateArenaHUD();
    renderScoreboard();
    syncControllerStates();
    showOverlay('3', t('getReady'));
}

function startNextRound() {
    gameState.round += 1;
    startRound();
}

function returnToSetup() {
    gameState.screen = 'setup';
    gameState.phase = 'idle';
    gameScreen.classList.remove('active');
    setupScreen.classList.add('active');
    victoryModal.classList.add('hidden');
    hideOverlay();
    renderSetupSlots();
    updateSetupFooter();
}

function handlePlayerFall(fallenPlayer) {
    sound.playSplash();
    particles.spawnSplash(fallenPlayer.x, fallenPlayer.y, fallenPlayer.color);
    network.sendHapticToSlot(fallenPlayer.slot, [120, 40, 160]);
    showToast(t('toastSplash', { name: fallenPlayer.name }), '#0ea5e9');

    // Award +1 point to every surviving player
    const survivors = gameState.players.filter((p) => p.alive);
    for (const s of survivors) {
        s.score += 1;
    }

    renderScoreboard();
    updateArenaHUD();
    syncControllerStates();

    // Check if round ended (<= 1 survivor)
    if (survivors.length <= 1 && gameState.phase === 'playing') {
        finishRound(survivors[0] || null);
    }
}

function finishRound(survivor) {
    // Check victory condition
    const sorted = [...gameState.players].sort((a, b) => b.score - a.score);
    const leader = sorted[0];
    const runnerUp = sorted[1];

    if (
        gameState.targetScore > 0 &&
        leader &&
        leader.score >= gameState.targetScore &&
        (!runnerUp || leader.score > runnerUp.score)
    ) {
        showVictory(leader, sorted);
        return;
    }

    gameState.phase = 'roundEnd';
    gameState.roundEndTimer = 2.6;
    if (survivor) {
        sound.playVictory();
        showOverlay(survivor.name.toUpperCase(), t('roundWinner', { name: survivor.name }));
    } else {
        showOverlay(t('drawTitle'), t('roundDraw'));
    }
}

function showVictory(winner, standings) {
    gameState.phase = 'victory';
    hideOverlay();
    sound.playVictory();

    victoryTitle.textContent = t('winsTitle', { name: winner.name });
    victoryTitle.style.color = winner.color;
    victorySub.textContent = t('victorySub');

    victoryStandings.innerHTML = standings.map((p, idx) => `
        <div class="standing-row" style="border-left-color:${p.color}">
            <span>#${idx + 1} ${escapeHtml(p.name)}</span>
            <span style="color:${p.color}">${p.score} ${t('ptsSuffix')}</span>
        </div>
    `).join('');

    victoryModal.classList.remove('hidden');
}

function escapeHtml(str) {
    return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// ==================== HUD & SCOREBOARD ====================
function updateArenaHUD() {
    roundPill.textContent = t('roundLabel', { n: gameState.round });
    targetPill.textContent = gameState.targetScore > 0
        ? t('targetPts', { n: gameState.targetScore })
        : t('endlessMode');

    if (island.phase === 'core') {
        iceTimerPill.textContent = t('iceCoreOnly');
        iceTimerPill.className = 'hud-pill pill-warn';
    } else if (island.phase === 'warning') {
        iceTimerPill.textContent = t('iceCracking');
        iceTimerPill.className = 'hud-pill pill-warn';
    } else {
        iceTimerPill.textContent = t('iceShrinkIn', { s: Math.ceil(island.timer) });
        iceTimerPill.className = 'hud-pill pill-ice';
    }

    const aliveCount = gameState.players.filter((p) => p.alive).length;
    aliveCounter.textContent = t('aliveCounter', { alive: aliveCount, total: gameState.players.length });
}

function renderScoreboard() {
    const sorted = [...gameState.players].sort((a, b) => b.score - a.score || a.slot - b.slot);
    const maxScore = gameState.targetScore > 0
        ? gameState.targetScore
        : Math.max(5, ...sorted.map((p) => p.score));

    scoreboardList.innerHTML = sorted.map((p) => {
        const pct = Math.min(100, (p.score / maxScore) * 100);
        const buffs = p.getActiveBuffList();
        const buffBadges = buffs.map((b) => {
            const labelKey = b.type === 'heavy' ? 'buffHeavy' : (b.type === 'shockwave' ? 'buffShockwave' : 'buffAnchor');
            return `<span class="eff-badge ${b.type}">${t(labelKey)} ${b.remaining}s</span>`;
        }).join('');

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
                    <div class="score-bar-fill" style="width:${pct}%;background:${p.color}"></div>
                </div>
                ${buffBadges ? `<div class="score-effects">${buffBadges}</div>` : ''}
            </div>
        `;
    }).join('');
}

function syncControllerStates() {
    for (const p of gameState.players) {
        if (p.isAI) continue;
        network.sendPlayerState(p.slot, {
            alive: p.alive,
            chargePct: Math.round(p.chargePct * 100),
            cooldownPct: Math.round((p.dashCooldown / DASH_COOLDOWN) * 100),
            buff: p.getActiveBuffInfo(),
            score: p.score
        });
    }
}

// ==================== INPUT GATHERING ====================
function readHumanInput(player) {
    const phone = network.phoneInput[player.slot];
    let vx = 0;
    let vy = 0;
    let chargeHeld = false;

    if (phone && phone.connected) {
        vx = phone.vx;
        vy = phone.vy;
        chargeHeld = phone.chargeHeld;
    }

    // Local keyboard support for P1 (WASD + Space/F) and P2 (Arrows + Enter/RightShift)
    if (player.slot === 1) {
        let kx = 0;
        let ky = 0;
        if (keysDown.has('KeyA')) kx -= 1;
        if (keysDown.has('KeyD')) kx += 1;
        if (keysDown.has('KeyW')) ky -= 1;
        if (keysDown.has('KeyS')) ky += 1;
        if (kx !== 0 || ky !== 0) {
            vx = kx;
            vy = ky;
        }
        if (keysDown.has('Space') || keysDown.has('KeyF')) {
            chargeHeld = true;
        }
    } else if (player.slot === 2) {
        let kx = 0;
        let ky = 0;
        if (keysDown.has('ArrowLeft')) kx -= 1;
        if (keysDown.has('ArrowRight')) kx += 1;
        if (keysDown.has('ArrowUp')) ky -= 1;
        if (keysDown.has('ArrowDown')) ky += 1;
        if (kx !== 0 || ky !== 0) {
            vx = kx;
            vy = ky;
        }
        if (keysDown.has('Enter') || keysDown.has('ShiftRight')) {
            chargeHeld = true;
        }
    }

    player.inputVx = vx;
    player.inputVy = vy;
    player.chargeHeld = chargeHeld;
}

// ==================== MAIN 60FPS GAME LOOP ====================
let lastTime = performance.now();

function tick(now) {
    const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    if (gameState.screen === 'game') {
        updateGame(rawDt);
        renderGame();
    }

    requestAnimationFrame(tick);
}

function updateGame(dt) {
    // Event toast decay
    if (gameState.toastTimer > 0) {
        gameState.toastTimer -= dt;
        if (gameState.toastTimer <= 0) {
            eventToast.classList.remove('show');
        }
    }

    // Hit-stop freeze frame (40ms on strong impacts!)
    if (gameState.hitStopTimer > 0) {
        gameState.hitStopTimer = Math.max(0, gameState.hitStopTimer - dt);
        particles.update(dt * 0.25);
        return;
    }

    if (gameState.phase === 'countdown') {
        island.waterTime += dt;
        gameState.countdownTimer -= dt;
        const sec = Math.ceil(gameState.countdownTimer);
        if (sec > 0 && sec !== gameState.lastCountdownBeep) {
            gameState.lastCountdownBeep = sec;
            sound.playCountdown(false);
            showOverlay(String(sec), t('getReady'));
        }
        if (gameState.countdownTimer <= 0) {
            gameState.phase = 'playing';
            sound.playCountdown(true);
            showOverlay(t('fight'), '');
            setTimeout(() => {
                if (gameState.phase === 'playing') hideOverlay();
            }, 420);
        }
        return;
    }

    if (gameState.phase === 'roundEnd') {
        island.waterTime += dt;
        particles.update(dt);
        for (const p of gameState.players) {
            if (p.falling) p.updateFalling(dt);
        }
        gameState.roundEndTimer -= dt;
        if (gameState.roundEndTimer <= 0) {
            startNextRound();
        }
        return;
    }

    if (gameState.phase !== 'playing') {
        island.waterTime += dt;
        particles.update(dt);
        return;
    }

    // 1. Update Hex Island shrinking cycle
    island.update(dt, {
        onRingWarning: () => {
            sound.playIceCrackWarning();
            showToast(t('toastRingCrack'), '#ef4444');
        },
        onRingSunk: (_ring, brokenTiles) => {
            sound.playIceShatter();
            for (const tile of brokenTiles) {
                particles.spawnIceBreak(tile.x, tile.y);
            }
            showToast(t('toastRingSunk'), '#0ea5e9');
        }
    });

    // 2. Gather inputs (Human + Bot AI)
    for (const p of gameState.players) {
        if (!p.alive) continue;
        if (p.isAI) {
            aiController.update(p, gameState.players, island, powerups, dt);
        } else {
            readHumanInput(p);
        }
    }

    // 3. Step ice inertia physics, charge lunge & billiard collisions
    const hitStop = stepPhysics(gameState.players, island, dt, {
        onChargeTick: (p) => {
            if (!p.isAI) sound.playChargeTick(p.chargePct);
        },
        onDash: (p, pct) => {
            sound.playDash(pct);
            network.sendHapticToSlot(p.slot, [22]);
        },
        onSkid: (p) => {
            particles.spawnIceSkid(p.x, p.y + 8);
        },
        onCollision: (a, b, midX, midY, intensity) => {
            sound.playImpact(intensity);
            particles.spawnImpact(midX, midY, a.color, b.color, intensity);
            const vib = intensity > 0.85 ? [55, 25, 70] : [35];
            network.sendHapticToSlot(a.slot, vib);
            network.sendHapticToSlot(b.slot, vib);
        },
        onShockwavePulse: (p) => {
            sound.playShockwave();
            particles.spawnShockwave(p.x, p.y, 225);
        },
        onShockwaveHit: (_src, target) => {
            network.sendHapticToSlot(target.slot, [60, 20, 60]);
        },
        onFallInWater: (fallen) => {
            handlePlayerFall(fallen);
        }
    });

    if (hitStop > 0) {
        gameState.hitStopTimer = hitStop;
    }

    // 4. Update Power-ups
    powerups.update(dt, island, gameState.players, {
        onPickup: (p, type) => {
            sound.playPowerup();
            network.sendHapticToSlot(p.slot, [25, 20, 40]);
            if (type === 'heavy') {
                showToast(t('toastHeavy', { name: p.name }), '#f59e0b');
            } else if (type === 'shockwave') {
                showToast(t('toastShockwave', { name: p.name }), '#ef4444');
            } else if (type === 'anchor') {
                showToast(t('toastAnchor', { name: p.name }), '#0ea5e9');
            }
            renderScoreboard();
        },
        onShockwavePulse: (p) => {
            sound.playShockwave();
            particles.spawnShockwave(p.x, p.y, 230);
        },
        onShockwaveHit: (_src, target) => {
            network.sendHapticToSlot(target.slot, [60, 20, 60]);
        }
    });

    // 5. Update particles & periodic HUD / controller state sync
    particles.update(dt);
    updateArenaHUD();

    gameState.stateSyncAccum += dt;
    if (gameState.stateSyncAccum >= 0.08) {
        gameState.stateSyncAccum = 0;
        syncControllerStates();
        renderScoreboard();
    }
}

function renderGame() {
    island.draw(ctx, CANVAS_W, CANVAS_H);
    powerups.draw(ctx);

    // Draw falling players under alive players
    for (const p of gameState.players) {
        if (p.falling) p.draw(ctx);
    }
    for (const p of gameState.players) {
        if (p.alive) p.draw(ctx);
    }

    particles.draw(ctx);
}

// ==================== UI EVENT BINDINGS ====================
toggleLobbyBtn.addEventListener('click', () => {
    const minimized = lobbyEl.classList.toggle('minimized');
    toggleLobbyBtn.textContent = minimized ? t('show') : t('hide');
});

btnAddBots.addEventListener('click', () => {
    const emptySlot = slotConfigs.find((s) => s.type === 'empty');
    if (emptySlot) {
        emptySlot.type = 'ai';
        emptySlot.name = `Bot ${emptySlot.slot}`;
        renderSetupSlots();
        updateSetupFooter();
        network.broadcastPlayersUpdate();
    }
});

btnResetSlots.addEventListener('click', () => {
    for (const taken of network.getTakenSlots()) {
        network.kickSlot(taken);
    }
    slotConfigs = createDefaultSlots();
    renderSetupSlots();
    updateSetupFooter();
    network.broadcastPlayersUpdate();
    network.updateLobbyUI();
});

targetScoreSelect.addEventListener('change', updateSetupFooter);
btnStartMatch.addEventListener('click', startMatch);
btnBackSetup.addEventListener('click', returnToSetup);

btnMute.addEventListener('click', () => {
    const muted = sound.toggleMute();
    btnMute.textContent = muted ? t('soundOff') : t('soundOn');
});

btnRematch.addEventListener('click', () => {
    victoryModal.classList.add('hidden');
    startMatch();
});

btnVictorySetup.addEventListener('click', returnToSetup);

// Bilingual VI/EN sync
onLangChange(() => {
    applyDomI18n();
    toggleLobbyBtn.textContent = lobbyEl.classList.contains('minimized') ? t('show') : t('hide');
    btnMute.textContent = sound.muted ? t('soundOff') : t('soundOn');
    renderSetupSlots();
    updateSetupFooter();
    network.refreshLobbyNote();
    network.updateLobbyUI();
    network.broadcastPlayersUpdate();
    if (gameState.screen === 'game') {
        updateArenaHUD();
        renderScoreboard();
        syncControllerStates();
    }
});

// Boot
bindLangSwitches();
network.init();
renderSetupSlots();
updateSetupFooter();
toggleLobbyBtn.textContent = t('hide');
btnMute.textContent = t('soundOn');
requestAnimationFrame(tick);
