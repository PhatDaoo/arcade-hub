// Bomb Tag — Main 60fps Engine, Round Manager, Hidden 3s Countdown, Scoreboard & Victory

import { initLangSwitches, onLangChange, t } from './i18n.js';
import { ARENA_WIDTH, ARENA_HEIGHT, getMapById, drawMap } from './maps.js';
import {
    Player,
    ARCADE_COLORS,
    KEYBOARD_PRESETS,
    PASS_LOCK_DURATION,
    getFuseTipWorldPos
} from './player.js';
import { computeBotControl } from './ai.js';
import { ParticleSystem } from './particles.js';
import { sound } from './sound.js';
import { HostNetworkManager } from './network.js';

// ==================== GAME STATE ====================
const slotConfigs = [
    { slot: 1, type: 'human', name: 'Player 1', colorIndex: 0 },
    { slot: 2, type: 'ai', name: 'Bot 2', colorIndex: 1 },
    { slot: 3, type: 'ai', name: 'Bot 3', colorIndex: 2 },
    { slot: 4, type: 'ai', name: 'Bot 4', colorIndex: 3 },
    { slot: 5, type: 'off', name: 'Bot 5', colorIndex: 4 },
    { slot: 6, type: 'off', name: 'Bot 6', colorIndex: 5 }
];

let selectedMapId = 'warehouse';
let targetScoreSetting = 'auto'; // 'auto' | '5' | '10' | '15' | '0'
let targetScore = 9;
let doubleBombEnabled = false;

let screenMode = 'setup'; // 'setup' | 'game'
let roundPhase = 'idle'; // 'countdown' | 'playing' | 'intermission' | 'round_end' | 'match_end'
let roundNumber = 1;
let phaseTimer = 0;
let lastCountdownInt = 0;

let players = [];
let bombs = []; // { id, holderSlot, timer, maxTimer, urgent, tickAccum, sparkAccum, hapticAccum }
let nextBombId = 1;
let passLocks = new Map(); // "minSlot-maxSlot" -> remainingSeconds

let timeSec = 0;
let shakeTime = 0;
let shakeMagnitude = 0;
let stateSyncAccum = 0;
let toastTimeout = null;

// Keyboard state
const keysDown = new Set();
const keyDashQueued = new Set();

const particles = new ParticleSystem();
const network = new HostNetworkManager({
    getSlotConfigs: () => slotConfigs,
    onSlotsChanged: () => {
        renderSlotsGrid();
        updateSetupFooter();
    }
});

// ==================== DOM REFS ====================
const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

const setupScreen = document.getElementById('setup-screen');
const gameScreen = document.getElementById('game-screen');
const slotsGrid = document.getElementById('slots-grid');
const mapSelect = document.getElementById('map-select');
const targetSelect = document.getElementById('target-score-select');
const doubleBombToggle = document.getElementById('double-bomb-toggle');
const doubleBombWrap = document.getElementById('double-bomb-wrap');
const setupWarning = document.getElementById('setup-warning');
const btnStartMatch = document.getElementById('btn-start-match');
const btnAddBot = document.getElementById('btn-add-bots');
const btnResetSlots = document.getElementById('btn-reset-slots');

const roundPill = document.getElementById('round-pill');
const mapPill = document.getElementById('map-pill');
const targetPill = document.getElementById('target-pill');
const btnMute = document.getElementById('btn-mute');
const btnBackSetup = document.getElementById('btn-back-setup');
const aliveCounter = document.getElementById('alive-counter');
const scoreboardList = document.getElementById('scoreboard-list');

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

const lobbyEl = document.getElementById('lobby');
const toggleLobbyBtn = document.getElementById('toggle-lobby-btn');

// ==================== HELPERS ====================
function getActiveConfigs() {
    return slotConfigs.filter((s) => s.type !== 'off');
}

function computeTargetScore(playerCount) {
    if (targetScoreSetting === '0') return 0;
    if (targetScoreSetting === 'auto') {
        return Math.max(5, (playerCount - 1) * 3);
    }
    return Number(targetScoreSetting) || 10;
}

function pairKey(slotA, slotB) {
    return slotA < slotB ? `${slotA}-${slotB}` : `${slotB}-${slotA}`;
}

function canPassBetween(slotA, slotB) {
    return (passLocks.get(pairKey(slotA, slotB)) || 0) <= 0;
}

function setPassLock(slotA, slotB) {
    passLocks.set(pairKey(slotA, slotB), PASS_LOCK_DURATION);
}

function showToast(text, urgent = false) {
    if (!eventToast) return;
    eventToast.textContent = text;
    eventToast.classList.toggle('urgent', urgent);
    eventToast.classList.add('show');
    if (toastTimeout) clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
        eventToast.classList.remove('show');
    }, 2000);
}

function showOverlay(big, sub, isUrgent = false) {
    overlayBig.textContent = big;
    overlaySub.textContent = sub;
    overlayBig.classList.toggle('urgent', isUrgent);
    arenaOverlay.classList.remove('hidden');
}

function hideOverlay() {
    arenaOverlay.classList.add('hidden');
}

function triggerShake(duration, magnitude) {
    shakeTime = Math.max(shakeTime, duration);
    shakeMagnitude = Math.max(shakeMagnitude, magnitude);
}

// ==================== SETUP UI ====================
function renderSlotsGrid() {
    if (!slotsGrid) return;
    slotsGrid.innerHTML = '';

    for (const cfg of slotConfigs) {
        const colorHex = ARCADE_COLORS[cfg.colorIndex]?.hex || '#0ea5e9';
        const isPhone = network.isPhoneConnected(cfg.slot);
        const isOff = cfg.type === 'off';

        const card = document.createElement('div');
        card.className = `slot-card${isOff ? ' empty' : ''}`;
        card.style.borderTopColor = isOff ? '#4b5568' : colorHex;

        let deviceLabel = t('deviceOff');
        if (isPhone) deviceLabel = t('devicePhone');
        else if (cfg.type === 'ai') deviceLabel = t('deviceBot');
        else if (cfg.type === 'human') deviceLabel = KEYBOARD_PRESETS[cfg.slot]?.label || t('devicePhone');

        const kickHtml = isPhone
            ? `<button class="slot-kick-btn" data-kick="${cfg.slot}" type="button">${t('kickBtn')}</button>`
            : '';

        const swatchesHtml = ARCADE_COLORS.map(
            (c, idx) =>
                `<button type="button" class="color-swatch${cfg.colorIndex === idx ? ' selected' : ''}" data-slot="${cfg.slot}" data-color="${idx}" style="background:${c.hex}" aria-label="${c.name}"></button>`
        ).join('');

        card.innerHTML = `
            <div class="slot-top-row">
                <span class="slot-badge">
                    <span class="slot-color-dot" style="background:${isOff ? '#4b5568' : colorHex}"></span>
                    P${cfg.slot}
                </span>
                <div class="slot-top-right">
                    <span class="slot-device-tag${isPhone ? ' phone' : ''}">${deviceLabel}</span>
                    ${kickHtml}
                </div>
            </div>
            <div class="slot-type-bar">
                <button type="button" class="type-btn${cfg.type === 'human' ? ' active human' : ''}" data-slot="${cfg.slot}" data-type="human">${t('slotHuman')}</button>
                <button type="button" class="type-btn${cfg.type === 'ai' ? ' active ai' : ''}" data-slot="${cfg.slot}" data-type="ai">${t('slotAI')}</button>
                <button type="button" class="type-btn${cfg.type === 'off' ? ' active' : ''}" data-slot="${cfg.slot}" data-type="off">${t('slotOff')}</button>
            </div>
            <input type="text" class="slot-name-input" data-slot="${cfg.slot}" value="${escapeHtml(cfg.name)}" maxlength="14" ${isOff ? 'disabled' : ''} />
            <div class="slot-colors">${swatchesHtml}</div>
        `;

        slotsGrid.appendChild(card);
    }

    // Bind events
    slotsGrid.querySelectorAll('.type-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            const slot = Number(btn.dataset.slot);
            const newType = btn.dataset.type;
            const cfg = slotConfigs.find((s) => s.slot === slot);
            if (!cfg) return;
            cfg.type = newType;
            if (newType === 'ai' && cfg.name.startsWith('Player ')) {
                cfg.name = `Bot ${slot}`;
            } else if (newType === 'human' && cfg.name.startsWith('Bot ')) {
                cfg.name = `Player ${slot}`;
            }
            network.broadcastPlayersUpdate();
            renderSlotsGrid();
            updateSetupFooter();
        });
    });

    slotsGrid.querySelectorAll('.slot-name-input').forEach((inp) => {
        inp.addEventListener('input', () => {
            const slot = Number(inp.dataset.slot);
            const cfg = slotConfigs.find((s) => s.slot === slot);
            if (!cfg) return;
            cfg.name = inp.value.trim() || `Player ${slot}`;
            network.broadcastPlayersUpdate();
        });
    });

    slotsGrid.querySelectorAll('.color-swatch').forEach((sw) => {
        sw.addEventListener('click', () => {
            const slot = Number(sw.dataset.slot);
            const cIdx = Number(sw.dataset.color);
            const cfg = slotConfigs.find((s) => s.slot === slot);
            if (!cfg) return;
            cfg.colorIndex = cIdx;
            network.broadcastPlayersUpdate();
            network.updateLobbyUI();
            renderSlotsGrid();
        });
    });

    slotsGrid.querySelectorAll('.slot-kick-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            const slot = Number(btn.dataset.kick);
            network.kickSlot(slot);
        });
    });
}

function updateSetupFooter() {
    const active = getActiveConfigs();
    const count = active.length;
    const canDouble = count >= 5;

    if (doubleBombToggle && doubleBombWrap) {
        doubleBombToggle.disabled = !canDouble;
        doubleBombWrap.classList.toggle('disabled', !canDouble);
        if (!canDouble) {
            doubleBombToggle.checked = false;
            doubleBombEnabled = false;
        }
    }

    if (count < 2) {
        setupWarning.textContent = t('warnMinPlayers');
        btnStartMatch.disabled = true;
    } else {
        const tgt = computeTargetScore(count);
        setupWarning.textContent =
            tgt > 0
                ? t('readySummary', { n: count, target: tgt })
                : t('readyEndless', { n: count });
        btnStartMatch.disabled = false;
    }
}

function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (m) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    }[m]));
}

// ==================== MATCH & ROUND FLOW ====================
function startMatch() {
    const active = getActiveConfigs();
    if (active.length < 2) return;

    sound.ensureContext();
    selectedMapId = mapSelect.value || 'warehouse';
    targetScoreSetting = targetSelect.value || 'auto';
    targetScore = computeTargetScore(active.length);
    doubleBombEnabled = Boolean(doubleBombToggle.checked && active.length >= 5);

    roundNumber = 1;
    const map = getMapById(selectedMapId);
    players = active.map((cfg, idx) => {
        const spawn = map.spawns[idx % map.spawns.length];
        return new Player({ ...cfg, score: 0 }, spawn);
    });

    screenMode = 'game';
    setupScreen.classList.remove('active');
    gameScreen.classList.add('active');
    victoryModal.classList.add('hidden');

    // Minimize lobby automatically when entering game for clean big-screen view
    lobbyEl.classList.add('minimized');
    toggleLobbyBtn.textContent = t('lobbyShow');

    updateHudHeader();
    startRound();
}

function startRound() {
    const map = getMapById(selectedMapId);
    bombs = [];
    passLocks.clear();
    particles.clear();

    // Shuffle spawn order slightly each round for freshness
    const spawnIndices = map.spawns.map((_, i) => i);
    for (let i = spawnIndices.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [spawnIndices[i], spawnIndices[j]] = [spawnIndices[j], spawnIndices[i]];
    }

    players.forEach((p, idx) => {
        const sp = map.spawns[spawnIndices[idx % spawnIndices.length]];
        p.resetForRound(sp);
    });

    roundPhase = 'countdown';
    phaseTimer = 2.6;
    lastCountdownInt = 4;

    updateHudHeader();
    updateScoreboardUI();
    syncAllPhoneStates();
    showOverlay('3', t('getReady'));
}

function spawnBombsForWave(isOpeningWave = false) {
    const alive = players.filter((p) => p.alive && !p.hasBomb);
    if (alive.length < 2) return;

    // Double Bomb mode: 2 parallel bombs on opening wave when 5-6 alive
    const wantCount = isOpeningWave && doubleBombEnabled && alive.length >= 5 ? 2 : 1;

    const pool = [...alive];
    for (let i = 0; i < wantCount && pool.length > 0; i++) {
        const pickIdx = Math.floor(Math.random() * pool.length);
        const holder = pool.splice(pickIdx, 1)[0];
        const baseFuse = isOpeningWave ? 11 + Math.random() * 4 : 9 + Math.random() * 4;
        const fuse = wantCount === 2 ? baseFuse + i * 1.6 : baseFuse;

        holder.hasBomb = true;
        holder.bombUrgent = false;

        bombs.push({
            id: nextBombId++,
            holderSlot: holder.slot,
            timer: fuse,
            maxTimer: fuse,
            urgent: false,
            tickAccum: 0,
            sparkAccum: 0,
            hapticAccum: 0
        });

        network.sendHapticToSlot(holder.slot, [70, 40, 70]);
    }

    if (wantCount === 2) {
        showToast(t('doubleBombToast'), true);
    } else if (bombs.length === 1) {
        const p = players.find((pl) => pl.slot === bombs[0].holderSlot);
        if (p) showToast(t('bombAssignedToast', { name: p.name }), false);
    }

    updateScoreboardUI();
    syncAllPhoneStates();
}

function detonateBomb(bomb) {
    const holder = players.find((p) => p.slot === bomb.holderSlot);
    if (holder && holder.alive) {
        holder.alive = false;
        holder.hasBomb = false;
        holder.bombUrgent = false;

        particles.spawnExplosion(holder.x, holder.y, holder.color);
        sound.playExplosion();
        triggerShake(0.45, 13);
        network.sendHapticToSlot(holder.slot, [240, 60, 240]);
        showToast(t('explodedToast', { name: holder.name }), true);

        // Award +1 survival point to all remaining alive players
        for (const p of players) {
            if (p.alive) p.score += 1;
        }
    }

    bombs = bombs.filter((b) => b.id !== bomb.id);
    updateScoreboardUI();
    syncAllPhoneStates();

    const survivors = players.filter((p) => p.alive);
    if (survivors.length <= 1) {
        finishRound(survivors[0] || null);
    } else if (bombs.length === 0) {
        roundPhase = 'intermission';
        phaseTimer = 1.35;
    }
}

function finishRound(winner) {
    bombs = [];
    if (winner) {
        winner.hasBomb = false;
        winner.bombUrgent = false;
        winner.score += 1; // +1 round win bonus
    }
    updateScoreboardUI();
    syncAllPhoneStates();

    // Check match victory condition
    const sorted = [...players].sort((a, b) => b.score - a.score);
    const leader = sorted[0];
    if (targetScore > 0 && leader && leader.score >= targetScore) {
        roundPhase = 'match_end';
        sound.playVictory();
        showVictoryModal(leader, sorted);
        return;
    }

    roundPhase = 'round_end';
    phaseTimer = 3.2;
    sound.playVictory();
    if (winner) {
        showOverlay(t('roundWinnerTitle', { name: winner.name }), t('roundWinnerSub'));
    } else {
        showOverlay(t('roundDrawTitle'), t('roundDrawSub'));
    }
}

function showVictoryModal(leader, sorted) {
    hideOverlay();
    victoryTitle.textContent = t('victoryTitle', { name: leader.name });
    victorySub.textContent = t('victorySub', { rounds: roundNumber });

    victoryStandings.innerHTML = sorted
        .map(
            (p, idx) => `
            <div class="victory-row" style="border-left-color:${p.color}">
                <span>#${idx + 1} &nbsp; ${escapeHtml(p.name)}</span>
                <span>${p.score} ${t('ptsUnit')}</span>
            </div>`
        )
        .join('');

    victoryModal.classList.remove('hidden');
}

function backToSetup() {
    screenMode = 'setup';
    roundPhase = 'idle';
    bombs = [];
    particles.clear();
    gameScreen.classList.remove('active');
    setupScreen.classList.add('active');
    victoryModal.classList.add('hidden');
    hideOverlay();
    renderSlotsGrid();
    updateSetupFooter();
}

// ==================== HUD & SCOREBOARD ====================
function updateHudHeader() {
    const map = getMapById(selectedMapId);
    roundPill.textContent = t('roundPill', { n: roundNumber });
    mapPill.textContent = t(map.nameKey);
    targetPill.textContent =
        targetScore > 0 ? t('targetPill', { n: targetScore }) : t('endlessPill');
    btnMute.textContent = sound.isMuted() ? t('soundOff') : t('soundOn');
}

function updateScoreboardUI() {
    if (!scoreboardList) return;
    const aliveCount = players.filter((p) => p.alive).length;
    aliveCounter.textContent = t('aliveCounter', { alive: aliveCount, total: players.length });

    const sorted = [...players].sort((a, b) => b.score - a.score || a.slot - b.slot);
    const maxBar = targetScore > 0 ? targetScore : Math.max(10, sorted[0]?.score || 10);

    scoreboardList.innerHTML = sorted
        .map((p) => {
            const pct = Math.min(100, (p.score / maxBar) * 100);
            let badgeHtml = '';
            if (!p.alive) {
                badgeHtml = `<span class="eff-badge out">${t('statusOut')}</span>`;
            } else if (p.hasBomb) {
                badgeHtml = `<span class="eff-badge bomb${p.bombUrgent ? ' urgent' : ''}">${p.bombUrgent ? t('urgentHint') : t('statusHolder')}</span>`;
            }

            return `
            <div class="score-row${p.alive ? '' : ' dead'}${p.hasBomb ? ' has-bomb' : ''}" style="border-left-color:${p.color}">
                <div class="score-row-top">
                    <span class="score-name-wrap">
                        <span class="score-status-dot${p.alive ? '' : ' dead'}" style="background:${p.color}"></span>
                        <span class="score-name">${escapeHtml(p.name)}</span>
                    </span>
                    <span class="score-pts">${p.score}</span>
                </div>
                <div class="score-bar-track">
                    <div class="score-bar-fill" style="width:${pct}%; background:${p.color}"></div>
                </div>
                ${badgeHtml ? `<div class="score-effects">${badgeHtml}</div>` : ''}
            </div>`;
        })
        .join('');
}

function syncAllPhoneStates() {
    for (const p of players) {
        if (!network.isPhoneConnected(p.slot)) continue;
        network.sendPlayerState(p.slot, {
            alive: p.alive,
            hasBomb: p.hasBomb,
            urgent: p.bombUrgent,
            dashCdPct: p.getDashCooldownPct(),
            score: p.score
        });
    }
}

// ==================== INPUT READING ====================
function getHumanInput(slot) {
    if (network.isPhoneConnected(slot)) {
        const pi = network.getPhoneInput(slot);
        return {
            x: pi.vx,
            y: pi.vy,
            dash: network.consumePhoneDash(slot)
        };
    }

    const preset = KEYBOARD_PRESETS[slot];
    if (!preset || !preset.up) return { x: 0, y: 0, dash: false };

    let x = 0;
    let y = 0;
    if (keysDown.has(preset.left)) x -= 1;
    if (keysDown.has(preset.right)) x += 1;
    if (keysDown.has(preset.up)) y -= 1;
    if (keysDown.has(preset.down)) y += 1;

    const dash = keyDashQueued.has(preset.dash);
    if (dash) keyDashQueued.delete(preset.dash);

    return { x, y, dash };
}

// ==================== UPDATE LOOP ====================
function update(dt) {
    timeSec += dt;
    if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);

    if (screenMode !== 'game') return;

    particles.update(dt);

    // Tick pair pass-locks
    for (const [k, v] of passLocks.entries()) {
        const next = v - dt;
        if (next <= 0) passLocks.delete(k);
        else passLocks.set(k, next);
    }

    const map = getMapById(selectedMapId);

    if (roundPhase === 'countdown') {
        phaseTimer -= dt;
        const ceilSec = Math.ceil(phaseTimer);
        if (ceilSec < lastCountdownInt && ceilSec >= 1) {
            lastCountdownInt = ceilSec;
            showOverlay(String(ceilSec), t('getReady'));
            sound.playCountdown(false);
        }
        if (phaseTimer <= 0) {
            roundPhase = 'playing';
            hideOverlay();
            sound.playCountdown(true);
            spawnBombsForWave(true);
        }
        return;
    }

    if (roundPhase === 'intermission') {
        updatePlayersPhysics(dt, map);
        phaseTimer -= dt;
        if (phaseTimer <= 0) {
            roundPhase = 'playing';
            spawnBombsForWave(false);
        }
        return;
    }

    if (roundPhase === 'round_end') {
        updatePlayersPhysics(dt, map);
        phaseTimer -= dt;
        if (phaseTimer <= 0) {
            roundNumber += 1;
            startRound();
        }
        return;
    }

    if (roundPhase === 'match_end') {
        return;
    }

    // PLAYING PHASE
    updatePlayersPhysics(dt, map);
    resolvePlayerTagPasses();
    updateBombs(dt);

    // Throttled Phone HUD state sync (~15Hz)
    stateSyncAccum += dt;
    if (stateSyncAccum >= 0.066) {
        stateSyncAccum = 0;
        syncAllPhoneStates();
    }
}

function updatePlayersPhysics(dt, map) {
    for (const p of players) {
        if (!p.alive) continue;
        let ctrl;
        if (p.type === 'ai') {
            ctrl = computeBotControl(p, players, bombs, map, canPassBetween, timeSec);
        } else {
            ctrl = getHumanInput(p.slot);
        }
        p.update(dt, ctrl, ctrl.dash, map, particles, sound);
    }

    // Soft circle-vs-circle separation so players don't stack completely on top of each other
    for (let i = 0; i < players.length; i++) {
        const a = players[i];
        if (!a.alive) continue;
        for (let j = i + 1; j < players.length; j++) {
            const b = players[j];
            if (!b.alive) continue;
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const dist = Math.hypot(dx, dy);
            const minDist = a.radius + b.radius;
            if (dist > 0.001 && dist < minDist) {
                const overlap = (minDist - dist) * 0.5;
                const nx = dx / dist;
                const ny = dy / dist;
                a.x -= nx * overlap;
                a.y -= ny * overlap;
                b.x += nx * overlap;
                b.y += ny * overlap;
                a.resolveCollisions(map);
                b.resolveCollisions(map);
            }
        }
    }
}

function resolvePlayerTagPasses() {
    for (const bomb of bombs) {
        const holder = players.find((p) => p.slot === bomb.holderSlot);
        if (!holder || !holder.alive) continue;

        for (const target of players) {
            if (!target.alive || target.slot === holder.slot || target.hasBomb) continue;
            if (!canPassBetween(holder.slot, target.slot)) continue;

            const dist = Math.hypot(target.x - holder.x, target.y - holder.y);
            // Slightly generous tag radius (+4px) so fast dashes & corner tags feel crisp
            if (dist <= holder.radius + target.radius + 4) {
                holder.hasBomb = false;
                holder.bombUrgent = false;
                holder.hitFlash = 0.12;

                target.hasBomb = true;
                target.bombUrgent = bomb.urgent;
                target.hitFlash = 0.16;

                bomb.holderSlot = target.slot;
                setPassLock(holder.slot, target.slot);

                particles.spawnPassShockwave((holder.x + target.x) * 0.5, (holder.y + target.y) * 0.5, '#f59e0b');
                sound.playPass();
                triggerShake(0.14, 4.5);

                network.sendHapticToSlot(holder.slot, [30]);
                network.sendHapticToSlot(target.slot, bomb.urgent ? [90, 40, 90] : [65]);

                updateScoreboardUI();
                syncAllPhoneStates();
                break;
            }
        }
    }
}

function updateBombs(dt) {
    let scoreboardDirty = false;

    for (let i = bombs.length - 1; i >= 0; i--) {
        const bomb = bombs[i];
        const holder = players.find((p) => p.slot === bomb.holderSlot);
        if (!holder || !holder.alive) {
            bombs.splice(i, 1);
            continue;
        }

        bomb.timer -= dt;
        const wasUrgent = bomb.urgent;
        bomb.urgent = bomb.timer <= 3.0;
        holder.bombUrgent = bomb.urgent;
        if (bomb.urgent && !wasUrgent) {
            scoreboardDirty = true;
            syncAllPhoneStates();
        }

        // Fuse sparks
        bomb.sparkAccum += dt;
        const sparkInterval = bomb.urgent ? 0.032 : 0.075;
        if (bomb.sparkAccum >= sparkInterval) {
            bomb.sparkAccum = 0;
            const tip = getFuseTipWorldPos(holder);
            particles.spawnFuseSpark(tip.x, tip.y, bomb.urgent);
        }

        // Accelerating tick-tock beep
        const urgencyRatio = bomb.urgent ? Math.max(0, Math.min(1, 1 - bomb.timer / 3.0)) : 0;
        const tickInterval = bomb.urgent ? 0.34 - urgencyRatio * 0.22 : 0.72;
        bomb.tickAccum += dt;
        if (bomb.tickAccum >= tickInterval) {
            bomb.tickAccum = 0;
            sound.playTick(bomb.urgent, urgencyRatio);
        }

        // Continuous heartbeat haptic on phone during final 3 seconds
        if (bomb.urgent) {
            const hapticInterval = 0.42 - urgencyRatio * 0.2;
            bomb.hapticAccum += dt;
            if (bomb.hapticAccum >= hapticInterval) {
                bomb.hapticAccum = 0;
                network.sendHapticToSlot(holder.slot, [60, 45, 80]);
            }
        }

        if (bomb.timer <= 0) {
            detonateBomb(bomb);
        }
    }

    if (scoreboardDirty) {
        updateScoreboardUI();
    }
}

// ==================== RENDER LOOP ====================
function render() {
    if (screenMode !== 'game') return;

    const map = getMapById(selectedMapId);
    ctx.save();

    if (shakeTime > 0) {
        const sx = (Math.random() - 0.5) * shakeMagnitude * 2;
        const sy = (Math.random() - 0.5) * shakeMagnitude * 2;
        ctx.translate(sx, sy);
    }

    drawMap(ctx, map, timeSec);
    particles.drawTrails(ctx);

    // Draw players sorted by Y for crisp tabletop depth
    const ordered = [...players].sort((a, b) => a.y - b.y);
    for (const p of ordered) {
        const bombInfo = p.hasBomb ? bombs.find((b) => b.holderSlot === p.slot) || null : null;
        p.draw(ctx, timeSec, bombInfo);
    }

    particles.drawForeground(ctx);

    // Subtle red frame border flash on TV when any bomb is in final 3s
    const anyUrgent = bombs.some((b) => b.urgent);
    if (anyUrgent) {
        const pulse = 0.35 + 0.35 * Math.sin(timeSec * 18);
        ctx.strokeStyle = `rgba(239, 68, 68, ${pulse.toFixed(2)})`;
        ctx.lineWidth = 10;
        ctx.strokeRect(5, 5, ARENA_WIDTH - 10, ARENA_HEIGHT - 10);
    }

    ctx.restore();
}

// ==================== MAIN RAF ====================
let lastTs = performance.now();
function loop(ts) {
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    update(dt);
    render();
    requestAnimationFrame(loop);
}

// ==================== EVENT LISTENERS ====================
window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        if (screenMode === 'game') e.preventDefault();
    }
    if (!keysDown.has(e.code)) {
        keyDashQueued.add(e.code);
    }
    keysDown.add(e.code);

    if (e.code === 'Escape' && screenMode === 'game') {
        backToSetup();
    }
    if (e.code === 'Space' && screenMode === 'game' && roundPhase === 'round_end') {
        roundNumber += 1;
        startRound();
    }
});

window.addEventListener('keyup', (e) => {
    keysDown.delete(e.code);
});

toggleLobbyBtn.addEventListener('click', () => {
    lobbyEl.classList.toggle('minimized');
    toggleLobbyBtn.textContent = lobbyEl.classList.contains('minimized')
        ? t('lobbyShow')
        : t('lobbyHide');
});

mapSelect.addEventListener('change', () => {
    selectedMapId = mapSelect.value;
});

targetSelect.addEventListener('change', () => {
    targetScoreSetting = targetSelect.value;
    updateSetupFooter();
});

doubleBombToggle.addEventListener('change', () => {
    doubleBombEnabled = doubleBombToggle.checked;
});

btnAddBot.addEventListener('click', () => {
    const emptySlot = slotConfigs.find((s) => s.type === 'off');
    if (!emptySlot) return;
    emptySlot.type = 'ai';
    emptySlot.name = `Bot ${emptySlot.slot}`;
    network.broadcastPlayersUpdate();
    renderSlotsGrid();
    updateSetupFooter();
});

btnResetSlots.addEventListener('click', () => {
    slotConfigs.forEach((s, idx) => {
        if (network.isPhoneConnected(s.slot)) {
            s.type = 'human';
            s.name = `Player ${s.slot}`;
        } else if (idx === 0) {
            s.type = 'human';
            s.name = 'Player 1';
        } else if (idx <= 3) {
            s.type = 'ai';
            s.name = `Bot ${s.slot}`;
        } else {
            s.type = 'off';
            s.name = `Bot ${s.slot}`;
        }
        s.colorIndex = idx;
    });
    network.broadcastPlayersUpdate();
    network.updateLobbyUI();
    renderSlotsGrid();
    updateSetupFooter();
});

btnStartMatch.addEventListener('click', startMatch);

btnMute.addEventListener('click', () => {
    sound.setMuted(!sound.isMuted());
    btnMute.textContent = sound.isMuted() ? t('soundOff') : t('soundOn');
});

btnBackSetup.addEventListener('click', backToSetup);
btnRematch.addEventListener('click', startMatch);
btnVictorySetup.addEventListener('click', backToSetup);

// Bilingual language change sync
onLangChange(() => {
    toggleLobbyBtn.textContent = lobbyEl.classList.contains('minimized')
        ? t('lobbyShow')
        : t('lobbyHide');
    network.refreshControllerUrlAndQR();
    network.updateLobbyUI();
    network.broadcastPlayersUpdate();
    renderSlotsGrid();
    updateSetupFooter();
    if (screenMode === 'game') {
        updateHudHeader();
        updateScoreboardUI();
        syncAllPhoneStates();
    }
});

// ==================== BOOT ====================
initLangSwitches();
renderSlotsGrid();
updateSetupFooter();
network.init();
requestAnimationFrame(loop);
