// Laser Freeze — Main 60fps Game Loop, Setup Coordinator, Red/Yellow/Green Cycle & Scoring

import { bindLangSwitches, onLangChange, t } from './i18n.js';
import { sound } from './sound.js';
import { ParticleSystem } from './particles.js';
import { ARENA, getTrack, drawTrackBase, drawTrackPillars } from './track.js';
import { LaserTurret } from './turret.js';
import { ARCADE_COLORS, PLAYER_CONST, Player, resolvePlayerCollisions } from './player.js';
import { BotController } from './ai.js';
import { HostNetworkManager } from './network.js';

// ==================== DEFAULT 6-SLOT SETUP ====================
function createDefaultSlots() {
    return [
        { slot: 1, type: 'human', name: 'Player 1', colorIndex: 0 },
        { slot: 2, type: 'human', name: 'Player 2', colorIndex: 1 },
        { slot: 3, type: 'ai',    name: 'Bot 3',    colorIndex: 2 },
        { slot: 4, type: 'ai',    name: 'Bot 4',    colorIndex: 3 },
        { slot: 5, type: 'off',   name: 'Bot 5',    colorIndex: 4 },
        { slot: 6, type: 'off',   name: 'Bot 6',    colorIndex: 5 }
    ];
}

const FINISH_POINTS = [3, 2, 1];

// ==================== APPLICATION STATE ====================
let slotConfigs = createDefaultSlots();
let selectedTrackIndex = 0;
let targetScore = 10;

let screenMode = 'setup'; // 'setup' | 'game'
let roundPhase = 'idle';  // 'countdown' | 'playing' | 'roundEnd' | 'matchEnd'
let roundNumber = 1;
let countdownTimer = 0;
let roundEndTimer = 0;
let stateSyncAccum = 0;

let players = [];
let finishOrder = [];
let toastTimer = null;

const turret = new LaserTurret();
const particles = new ParticleSystem();
const botAI = new BotController();

// Input buffers: keyboard (P1: WASD + Space/E, P2: Arrows + Enter/ShiftRight) + Phone (1..6)
const keysDown = new Set();
const phoneVectors = {};
for (let i = 1; i <= 6; i++) phoneVectors[i] = { vx: 0, vy: 0 };

// DOM References
const lobbyEl = document.getElementById('lobby');
const toggleLobbyBtn = document.getElementById('toggle-lobby-btn');
const setupScreen = document.getElementById('setup-screen');
const gameScreen = document.getElementById('game-screen');
const slotsGridEl = document.getElementById('slots-grid');
const trackSelectEl = document.getElementById('track-select');
const targetSelectEl = document.getElementById('target-score-select');
const setupWarningEl = document.getElementById('setup-warning');
const btnAddBots = document.getElementById('btn-add-bots');
const btnResetSlots = document.getElementById('btn-reset-slots');
const btnStartMatch = document.getElementById('btn-start-match');

const roundPillEl = document.getElementById('round-pill');
const targetPillEl = document.getElementById('target-pill');
const lightStatusPill = document.getElementById('light-status-pill');
const lightStatusText = document.getElementById('light-status-text');
const btnMute = document.getElementById('btn-mute');
const btnBackSetup = document.getElementById('btn-back-setup');
const canvasFrame = document.getElementById('canvas-frame');
const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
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
const aliveCounterEl = document.getElementById('alive-counter');
const scoreboardListEl = document.getElementById('scoreboard-list');

// ==================== NETWORK MANAGER ====================
const network = new HostNetworkManager({
    getSlotConfigs: () => slotConfigs,
    onSlotsChanged: () => {
        renderSetupSlots();
    },
    onJoystick: (slotNum, vx, vy) => {
        phoneVectors[slotNum] = { vx, vy };
    },
    onAction: (slotNum, btn, pressed) => {
        if (btn === 'push' && pressed && screenMode === 'game' && roundPhase === 'playing') {
            const p = players.find((pl) => pl.slot === slotNum);
            if (p && p.alive && !p.finished) {
                p.pushQueued = true;
            }
        }
    }
});

// ==================== LOBBY TOGGLE ====================
function updateLobbyToggleLabel() {
    toggleLobbyBtn.textContent = lobbyEl.classList.contains('minimized') ? t('show') : t('hide');
}

toggleLobbyBtn.addEventListener('click', () => {
    lobbyEl.classList.toggle('minimized');
    updateLobbyToggleLabel();
});

// ==================== SETUP SCREEN RENDER ====================
function getActiveSlotConfigs() {
    return slotConfigs.filter((s) => s.type !== 'off');
}

function renderSetupSlots() {
    slotsGridEl.innerHTML = '';
    for (const cfg of slotConfigs) {
        const colorHex = ARCADE_COLORS[cfg.colorIndex]?.hex || '#0ea5e9';
        const isPhone = network.isPhoneConnected(cfg.slot);
        const card = document.createElement('div');
        card.className = `slot-card${cfg.type === 'off' ? ' empty' : ''}`;
        card.style.borderTopColor = colorHex;

        const kbLabel = cfg.slot === 1 ? t('kbP1') : (cfg.slot === 2 ? t('kbP2') : t('kbPhoneOnly'));
        const deviceLabel = isPhone ? t('phoneBadge') : (cfg.type === 'ai' ? 'BOT' : kbLabel);

        const swatchesHtml = ARCADE_COLORS.map((c, idx) => `
            <button type="button" class="color-swatch${idx === cfg.colorIndex ? ' selected' : ''}"
                data-color="${idx}" style="background:${c.hex}" aria-label="${c.name}"></button>
        `).join('');

        card.innerHTML = `
            <div class="slot-top-row">
                <span class="slot-badge">
                    <span class="slot-color-dot" style="background:${colorHex}"></span>
                    P${cfg.slot}
                </span>
                <span class="slot-device-tag${isPhone ? ' phone' : ''}">${deviceLabel}</span>
            </div>
            <div class="slot-type-bar">
                <button type="button" class="type-btn${cfg.type === 'off' ? ' active' : ''}" data-type="off">${t('slotOff')}</button>
                <button type="button" class="type-btn${cfg.type === 'human' ? ' active human' : ''}" data-type="human">${t('slotHuman')}</button>
                <button type="button" class="type-btn${cfg.type === 'ai' ? ' active ai' : ''}" data-type="ai">${t('slotAi')}</button>
            </div>
            <input type="text" class="slot-name-input" value="${escapeHtml(cfg.name)}" maxlength="14" ${cfg.type === 'off' ? 'disabled' : ''} />
            <div class="slot-colors">${swatchesHtml}</div>
        `;

        card.querySelectorAll('.type-btn').forEach((btn) => {
            btn.addEventListener('click', () => {
                const nextType = btn.dataset.type;
                cfg.type = nextType;
                if (nextType === 'ai' && cfg.name.startsWith('Player ')) {
                    cfg.name = `Bot ${cfg.slot}`;
                } else if (nextType === 'human' && cfg.name.startsWith('Bot ')) {
                    cfg.name = `Player ${cfg.slot}`;
                }
                renderSetupSlots();
                network.broadcastPlayersUpdate();
                network.updateLobbyUI();
            });
        });

        const nameInput = card.querySelector('.slot-name-input');
        nameInput.addEventListener('input', () => {
            cfg.name = nameInput.value.trim() || (cfg.type === 'ai' ? `Bot ${cfg.slot}` : `Player ${cfg.slot}`);
            network.broadcastPlayersUpdate();
        });

        card.querySelectorAll('.color-swatch').forEach((sw) => {
            sw.addEventListener('click', () => {
                cfg.colorIndex = Number(sw.dataset.color);
                renderSetupSlots();
                network.broadcastPlayersUpdate();
                network.updateLobbyUI();
            });
        });

        slotsGridEl.appendChild(card);
    }

    const activeCount = getActiveSlotConfigs().length;
    if (activeCount < 2) {
        setupWarningEl.textContent = t('needTwoPlayers');
        btnStartMatch.disabled = true;
    } else {
        const targetText = targetScore === 0 ? t('endlessShort') : t('ptsShort', { n: targetScore });
        setupWarningEl.textContent = t('readyStatus', { n: activeCount, t: targetText });
        btnStartMatch.disabled = false;
    }
}

function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (m) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[m]));
}

// Setup Controls
trackSelectEl.addEventListener('change', () => {
    selectedTrackIndex = Number(trackSelectEl.value) || 0;
});

targetSelectEl.addEventListener('change', () => {
    targetScore = Number(targetSelectEl.value) || 0;
    renderSetupSlots();
});

btnAddBots.addEventListener('click', () => {
    const emptySlot = slotConfigs.find((s) => s.type === 'off');
    if (emptySlot) {
        emptySlot.type = 'ai';
        emptySlot.name = `Bot ${emptySlot.slot}`;
        renderSetupSlots();
        network.broadcastPlayersUpdate();
    }
});

btnResetSlots.addEventListener('click', () => {
    slotConfigs = createDefaultSlots();
    // Preserve connected phones as human
    for (const cfg of slotConfigs) {
        if (network.isPhoneConnected(cfg.slot)) {
            cfg.type = 'human';
            cfg.name = `Player ${cfg.slot}`;
        }
    }
    renderSetupSlots();
    network.broadcastPlayersUpdate();
    network.updateLobbyUI();
});

btnStartMatch.addEventListener('click', () => {
    sound.unlock();
    startMatch();
});

// ==================== MATCH & ROUND FLOW ====================
function startMatch() {
    const active = getActiveSlotConfigs();
    if (active.length < 2) return;

    players = active.map((cfg) => new Player(cfg));
    roundNumber = 1;

    setupScreen.classList.remove('active');
    gameScreen.classList.add('active');
    screenMode = 'game';
    lobbyEl.classList.add('minimized');
    updateLobbyToggleLabel();
    victoryModal.classList.add('hidden');

    startRound();
}

function startRound() {
    finishOrder = [];
    particles.clear();
    botAI.reset();
    turret.reset();

    players.forEach((p, idx) => p.resetForRound(idx, players.length));

    roundPhase = 'countdown';
    countdownTimer = 2.4;
    roundEndTimer = 0;

    updateHudPills();
    updateLightIndicator('ready');
    renderScoreboard();
    syncAllPhones();

    showOverlay('3', t('readySub'));
    sound.playCountdown(false);
}

function showOverlay(big, sub) {
    overlayBig.textContent = big;
    overlaySub.textContent = sub;
    arenaOverlay.classList.remove('hidden');
}

function hideOverlay() {
    arenaOverlay.classList.add('hidden');
}

function showToast(msg) {
    eventToast.textContent = msg;
    eventToast.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
        eventToast.classList.remove('show');
    }, 2200);
}

function updateHudPills() {
    roundPillEl.textContent = t('roundPill', { n: roundNumber });
    targetPillEl.textContent = targetScore > 0
        ? t('targetPill', { n: targetScore })
        : t('targetEndlessPill');
}

function updateLightIndicator(state) {
    lightStatusPill.classList.remove('green', 'yellow', 'red');
    canvasFrame.classList.remove('light-green', 'light-yellow', 'light-red');
    if (state === 'green') {
        lightStatusPill.classList.add('green');
        canvasFrame.classList.add('light-green');
        lightStatusText.textContent = t('lightGreen');
    } else if (state === 'yellow') {
        lightStatusPill.classList.add('yellow');
        canvasFrame.classList.add('light-yellow');
        lightStatusText.textContent = t('lightYellow');
    } else if (state === 'red') {
        lightStatusPill.classList.add('red');
        canvasFrame.classList.add('light-red');
        lightStatusText.textContent = t('lightRed');
    } else {
        lightStatusText.textContent = t('lightReady');
    }
}

function renderScoreboard() {
    const aliveCount = players.filter((p) => p.alive).length;
    aliveCounterEl.textContent = t('aliveCounter', { a: aliveCount, t: players.length });

    const sorted = [...players].sort((a, b) => b.score - a.score || b.getProgressPct() - a.getProgressPct());
    scoreboardListEl.innerHTML = sorted.map((p) => {
        const prog = p.finished ? 100 : p.getProgressPct();
        let statusClass = 'running';
        let statusLabel = t('statusRunning');
        if (!p.alive) {
            statusClass = 'eliminated';
            statusLabel = t('statusEliminated');
        } else if (p.finished) {
            statusClass = 'finished';
            statusLabel = `${t('statusFinished')} #${p.finishRank}`;
        } else if (p.inCover) {
            statusClass = 'cover';
            statusLabel = t('statusCover');
        }

        return `
            <div class="score-row${!p.alive ? ' dead' : ''}${p.finished ? ' finished' : ''}" style="border-left-color:${p.color}">
                <div class="score-row-top">
                    <span class="score-name-wrap">
                        <span class="score-status-dot${!p.alive ? ' dead' : ''}" style="background:${p.color}"></span>
                        <span class="score-name">${escapeHtml(p.name)}</span>
                    </span>
                    <span class="score-pts">${p.score}</span>
                </div>
                <div class="score-bar-track">
                    <div class="score-bar-fill" style="width:${prog}%; background:${p.color}"></div>
                </div>
                <div class="score-meta-row">
                    <span>P${p.slot} • ${prog}%</span>
                    <span class="status-tag ${statusClass}">${statusLabel}</span>
                </div>
            </div>
        `;
    }).join('');
}

function syncAllPhones() {
    const light = roundPhase === 'playing' ? turret.state : 'green';
    for (const p of players) {
        if (network.isPhoneConnected(p.slot)) {
            network.sendPlayerState(p.slot, {
                alive: p.alive,
                finished: p.finished,
                light,
                pushCdPct: p.getPushCdPct(),
                progressPct: p.getProgressPct(),
                score: p.score
            });
        }
    }
}

// ==================== GAMEPLAY ACTIONS ====================
function eliminatePlayer(p, reasonKey) {
    if (!p.alive || p.finished) return;
    p.alive = false;
    p.vx = 0;
    p.vy = 0;

    particles.spawnLaserHit(turret.x, turret.y, p.x, p.y, p.color);
    sound.playLaserZap();
    showToast(t(reasonKey, { name: p.name }));
    network.sendHapticToSlot(p.slot, [120, 40, 180]);
    renderScoreboard();
    syncAllPhones();
}

function handlePushAction(pusher) {
    if (!pusher.alive || pusher.finished) return;

    // Anti-spam rule: Pressing PUSH during RED counts as moving and immediately gets the pusher zapped!
    if (turret.state === 'red') {
        eliminatePlayer(pusher, 'toastElimPushRed');
        return;
    }

    if (pusher.pushCooldown > 0) return;

    pusher.pushCooldown = PLAYER_CONST.pushCooldown;
    pusher.pushAnimTimer = 0.22;

    // Find closest rival within PUSH_RANGE
    let victim = null;
    let bestDist = PLAYER_CONST.pushRange;
    for (const other of players) {
        if (other === pusher || !other.alive || other.finished) continue;
        if (other.pushImmunityTimer > 0) continue;
        const d = Math.hypot(other.x - pusher.x, other.y - pusher.y);
        if (d <= bestDist) {
            bestDist = d;
            victim = other;
        }
    }

    if (victim) {
        let dx = victim.x - pusher.x;
        let dy = victim.y - pusher.y;
        const len = Math.hypot(dx, dy);
        if (len > 0.01) {
            dx /= len;
            dy /= len;
        } else {
            dx = Math.cos(pusher.facingAngle);
            dy = Math.sin(pusher.facingAngle);
        }
        victim.applyPushImpulse(dx, dy, pusher.name);
        particles.spawnPushWave(pusher.x, pusher.y, pusher.color, victim);
        sound.playPush(true);
        showToast(t('toastPushed', { pusher: pusher.name, victim: victim.name }));
        network.sendHapticToSlot(victim.slot, [60, 25, 60]);
        network.sendHapticToSlot(pusher.slot, [30]);
    } else {
        particles.spawnPushWave(pusher.x, pusher.y, pusher.color, null);
        sound.playPush(false);
    }
}

function checkRoundCompletion() {
    if (roundPhase !== 'playing') return;

    const aliveNotFinished = players.filter((p) => p.alive && !p.finished);
    const totalFinished = finishOrder.length;

    // Case 1: Only 1 survivor left and nobody finished yet -> Last survivor wins +3!
    if (totalFinished === 0 && aliveNotFinished.length === 1) {
        const survivor = aliveNotFinished[0];
        survivor.score += 3;
        particles.spawnConfetti(survivor.x, survivor.y);
        sound.playFinish(1);
        endRound(t('lastSurvivorSub', { name: survivor.name }));
        return;
    }

    // Case 2: Everyone still on the field is eliminated or finished
    if (aliveNotFinished.length === 0) {
        if (totalFinished > 0) {
            endRound(t('roundWinnerSub', { name: finishOrder[0].name }));
        } else {
            endRound(t('allEliminatedSub'));
        }
    }
}

function endRound(subtitle) {
    roundPhase = 'roundEnd';
    roundEndTimer = 3.2;
    renderScoreboard();
    syncAllPhones();

    // Check match victory condition
    if (targetScore > 0) {
        const sorted = [...players].sort((a, b) => b.score - a.score);
        if (sorted[0] && sorted[0].score >= targetScore) {
            roundPhase = 'matchEnd';
            hideOverlay();
            showVictoryModal(sorted);
            return;
        }
    }

    showOverlay(t('roundOver'), subtitle);
}

function showVictoryModal(sortedPlayers) {
    const winner = sortedPlayers[0];
    victoryTitle.textContent = t('victoryWins', { name: winner.name });
    victorySub.textContent = t('victorySub', { rounds: roundNumber });
    victoryStandings.innerHTML = sortedPlayers.map((p, idx) => `
        <div class="standing-row" style="border-left-color:${p.color}">
            <span>#${idx + 1} ${escapeHtml(p.name)}</span>
            <span>${p.score} ${t('ptsUnit')}</span>
        </div>
    `).join('');
    victoryModal.classList.remove('hidden');
    sound.playVictory();
}

function advanceNextRound() {
    if (roundPhase !== 'roundEnd') return;
    roundNumber++;
    startRound();
}

// ==================== KEYBOARD & HUD EVENTS ====================
function readKeyboardVector(slotNum) {
    let x = 0;
    let y = 0;
    if (slotNum === 1) {
        if (keysDown.has('KeyA')) x -= 1;
        if (keysDown.has('KeyD')) x += 1;
        if (keysDown.has('KeyW')) y -= 1;
        if (keysDown.has('KeyS')) y += 1;
    } else if (slotNum === 2) {
        if (keysDown.has('ArrowLeft')) x -= 1;
        if (keysDown.has('ArrowRight')) x += 1;
        if (keysDown.has('ArrowUp')) y -= 1;
        if (keysDown.has('ArrowDown')) y += 1;
    }
    const len = Math.hypot(x, y);
    if (len > 1) {
        x /= len;
        y /= len;
    }
    return { x, y };
}

window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        if (screenMode === 'game') e.preventDefault();
    }
    if (e.repeat) return;
    keysDown.add(e.code);

    if (screenMode === 'game') {
        if (e.code === 'Escape') {
            returnToSetup();
            return;
        }
        if (e.code === 'Space' && roundPhase === 'roundEnd') {
            advanceNextRound();
            return;
        }
        if (roundPhase === 'playing') {
            if (e.code === 'Space' || e.code === 'KeyE') {
                const p1 = players.find((p) => p.slot === 1 && p.type === 'human');
                if (p1) p1.pushQueued = true;
            }
            if (e.code === 'Enter' || e.code === 'ShiftRight') {
                const p2 = players.find((p) => p.slot === 2 && p.type === 'human');
                if (p2) p2.pushQueued = true;
            }
        }
    }
});

window.addEventListener('keyup', (e) => {
    keysDown.delete(e.code);
});

function returnToSetup() {
    screenMode = 'setup';
    roundPhase = 'idle';
    victoryModal.classList.add('hidden');
    hideOverlay();
    gameScreen.classList.remove('active');
    setupScreen.classList.add('active');
    lobbyEl.classList.remove('minimized');
    updateLobbyToggleLabel();
    renderSetupSlots();
}

btnBackSetup.addEventListener('click', returnToSetup);
btnVictorySetup.addEventListener('click', returnToSetup);
btnRematch.addEventListener('click', () => {
    sound.unlock();
    startMatch();
});

btnMute.addEventListener('click', () => {
    sound.setMuted(!sound.isMuted());
    btnMute.textContent = sound.isMuted() ? t('soundOff') : t('soundOn');
});

// ==================== 60FPS MAIN LOOP ====================
let lastTs = performance.now();
let prevCountdownInt = 3;

function tick(now) {
    const dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;

    if (screenMode === 'game') {
        updateGame(dt);
        renderGame();
    }

    requestAnimationFrame(tick);
}

function updateGame(dt) {
    const track = getTrack(selectedTrackIndex);
    particles.update(dt);

    if (roundPhase === 'countdown') {
        countdownTimer -= dt;
        const curInt = Math.ceil(countdownTimer);
        if (curInt !== prevCountdownInt && curInt > 0) {
            prevCountdownInt = curInt;
            showOverlay(String(curInt), t('readySub'));
            sound.playCountdown(false);
        }
        if (countdownTimer <= 0) {
            roundPhase = 'playing';
            turret.reset();
            updateLightIndicator('green');
            showOverlay(t('goText'), t('goSub'));
            sound.playCountdown(true);
            setTimeout(() => {
                if (roundPhase === 'playing') hideOverlay();
            }, 650);
            syncAllPhones();
        }
        return;
    }

    if (roundPhase === 'roundEnd') {
        roundEndTimer -= dt;
        if (roundEndTimer <= 0) {
            advanceNextRound();
        }
        return;
    }

    if (roundPhase !== 'playing') return;

    // 1. Update Turret state machine
    turret.update(dt, {
        onStateChange: (nextState) => {
            updateLightIndicator(nextState);
            if (nextState === 'yellow') {
                sound.playYellowWarning();
                network.broadcastHaptic([45, 35, 45]);
            } else if (nextState === 'red') {
                sound.playRedScan();
            } else if (nextState === 'green') {
                sound.playGreenLight();
            }
            syncAllPhones();
        }
    });

    // 2. Gather inputs (Human Keyboard/Phone + Bot AI)
    for (const p of players) {
        if (!p.alive || p.finished) {
            p.inputX = 0;
            p.inputY = 0;
            continue;
        }
        if (p.type === 'ai') {
            botAI.updateBot(p, dt, players, track, turret);
        } else {
            const kb = readKeyboardVector(p.slot);
            const ph = phoneVectors[p.slot] || { vx: 0, vy: 0 };
            if (Math.hypot(ph.vx, ph.vy) > 0.1) {
                p.inputX = ph.vx;
                p.inputY = ph.vy;
            } else {
                p.inputX = kb.x;
                p.inputY = kb.y;
            }
        }
    }

    // 3. Process queued PUSH actions
    for (const p of players) {
        if (p.pushQueued) {
            p.pushQueued = false;
            handlePushAction(p);
        }
    }

    // 4. Update player physics & collisions
    for (const p of players) {
        p.update(dt, track, particles);
    }
    resolvePlayerCollisions(players);

    // 5. Check Finish Line crossings
    for (const p of players) {
        if (p.alive && !p.finished && p.x + PLAYER_CONST.radius >= ARENA.finishX + 6) {
            p.finished = true;
            finishOrder.push(p);
            p.finishRank = finishOrder.length;
            const pts = FINISH_POINTS[p.finishRank - 1] || 0;
            p.score += pts;
            particles.spawnConfetti(p.x, p.y);
            sound.playFinish(p.finishRank);
            showToast(t('toastFinished', { name: p.name, rank: p.finishRank, pts }));
            network.sendHapticToSlot(p.slot, [40, 30, 40, 30, 80]);
            renderScoreboard();
            syncAllPhones();
        }
    }

    // 6. Red Light Laser Motion Detection (after 0.15s grace period)
    const violators = turret.detectViolators(players, track);
    for (const v of violators) {
        eliminatePlayer(v, 'toastElimMove');
    }

    // 7. Check Round End
    checkRoundCompletion();

    // 8. Throttled HUD + Phone telemetry sync (~10 Hz)
    stateSyncAccum += dt;
    if (stateSyncAccum >= 0.1) {
        stateSyncAccum = 0;
        renderScoreboard();
        syncAllPhones();
    }
}

function renderGame() {
    const track = getTrack(selectedTrackIndex);
    ctx.clearRect(0, 0, ARENA.width, ARENA.height);

    // 1. Track base, mud, ice, start/finish, cover shadow cones
    drawTrackBase(ctx, track, turret.state);

    // 2. Scorch marks on floor
    particles.drawScorches(ctx);

    // 3. Sweeping red laser scanner cone
    turret.drawScanner(ctx, track);

    // 4. Players
    for (const p of players) {
        p.draw(ctx, turret.state);
    }

    // 5. Stone Cover Pillars (drawn over floor shadows & edges)
    drawTrackPillars(ctx, track);

    // 6. Laser Turret & Traffic Light Housing
    turret.drawTurret(ctx);

    // 7. Foreground laser kill beams, push shockwaves, dust, confetti
    particles.drawForeground(ctx);
}

// ==================== BOOTSTRAP ====================
bindLangSwitches();
onLangChange(() => {
    updateLobbyToggleLabel();
    renderSetupSlots();
    network.refreshLocalizedUI();
    btnMute.textContent = sound.isMuted() ? t('soundOff') : t('soundOn');
    if (screenMode === 'game') {
        updateHudPills();
        updateLightIndicator(roundPhase === 'playing' ? turret.state : 'ready');
        renderScoreboard();
        syncAllPhones();
    }
});

renderSetupSlots();
updateLobbyToggleLabel();
network.init();
requestAnimationFrame(tick);
