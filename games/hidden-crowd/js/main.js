// Hidden Crowd — Main Host Orchestrator (60fps Crowd Engine, 2 Modes, Secret Phone Sync, Reveal Screen)

import { CHARACTER_RADIUS, CHARACTER_SPEED, generateAppearance, drawCharacter } from './character.js';
import {
    ARENA_WIDTH,
    ARENA_HEIGHT,
    MAPS,
    getMap,
    getMapDisplayName,
    getRandomWalkablePoint,
    resolveMapCollisions,
    drawMapFloor,
    drawMapLabels
} from './maps.js';
import { createNPCs, updateNPCs, triggerCrowdPanic, computeBotInput, lerpAngle } from './crowd-ai.js';
import { assignSecretTasks, updatePlayerMission, getTaskDisplayLabel } from './mission.js';
import {
    MODE_CONFIG,
    pickSniperSlot,
    getSniperModeTaskTarget,
    getSniperAmmo,
    evaluateWinCondition
} from './modes.js';
import { EffectsManager } from './particles.js';
import { sound } from './sound.js';
import { HostNetworkManager, SLOT_COLORS } from './network.js';
import { getLang, setLang, t } from './i18n.js';

// ==================== SLOT & MATCH CONFIGURATION ====================
function createDefaultSlots() {
    return [
        { slot: 1, name: 'Player 1', type: 'human' },
        { slot: 2, name: 'Player 2', type: 'human' },
        { slot: 3, name: 'Player 3', type: 'off' },
        { slot: 4, name: 'Player 4', type: 'off' },
        { slot: 5, name: 'Player 5', type: 'off' },
        { slot: 6, name: 'Player 6', type: 'off' }
    ];
}

const config = {
    mode: 'assassin',      // 'assassin' | 'sniper'
    sniperPref: 'random',  // 'random' | 'rotate' | 'P1'..'P6'
    npcCount: 45,          // 30 | 45 | 60
    mapId: 'plaza',        // 'plaza' | 'museum' | 'gala'
    lastSniperSlot: null
};

let slotConfigs = createDefaultSlots();

// Live controller inputs indexed by slot 1..6
const slotInputs = {};
for (let i = 1; i <= 6; i++) {
    slotInputs[i] = { vx: 0, vy: 0, holdingTask: false };
}

// ==================== GAME STATE ====================
const effects = new EffectsManager();

const gameState = {
    screen: 'setup',   // 'setup' | 'game'
    phase: 'idle',     // 'idle' | 'identify' | 'playing' | 'reveal'
    mode: 'assassin',
    map: getMap('plaza'),
    npcs: [],
    players: [],       // active players (for sniper mode, sniper has role='sniper' and no character on map)
    timeLeft: 120,
    identifyLeft: 0,
    elapsed: 0,
    teamTasksDone: 0,
    teamTasksTotal: 4,
    sniper: {
        slot: null,
        x: ARENA_WIDTH / 2,
        y: ARENA_HEIGHT / 2,
        ammoLeft: 2,
        maxAmmo: 2,
        zoomed: false,
        recoilTimer: 0
    },
    killLog: [],       // { killerSlot, killerName, victimSlot, victimName, x, y, victimX, victimY, method }
    result: null,
    hideRevealCard: false,
    lastSyncTime: 0
};

// ==================== DOM ELEMENTS ====================
const setupScreen = document.getElementById('setup-screen');
const gameScreen = document.getElementById('game-screen');
const slotsGrid = document.getElementById('slots-grid');
const setupWarning = document.getElementById('setup-warning');

const modeSelect = document.getElementById('mode-select');
const sniperSelectWrap = document.getElementById('sniper-select-wrap');
const sniperSelect = document.getElementById('sniper-select');
const npcCountSelect = document.getElementById('npc-count-select');
const mapSelect = document.getElementById('map-select');

const btnAddBot = document.getElementById('btn-add-bot');
const btnResetSlots = document.getElementById('btn-reset-slots');
const btnStartMatch = document.getElementById('btn-start-match');

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

const hudModePill = document.getElementById('hud-mode-pill');
const hudMapPill = document.getElementById('hud-map-pill');
const hudTimerEl = document.getElementById('hud-timer');
const hudObjectiveEl = document.getElementById('hud-objective');
const hudExtraEl = document.getElementById('hud-extra');

const arenaOverlay = document.getElementById('arena-overlay');
const overlayBig = document.getElementById('overlay-big');
const overlaySub = document.getElementById('overlay-sub');
const eventToast = document.getElementById('event-toast');

const revealModal = document.getElementById('reveal-modal');
const revealTitle = document.getElementById('reveal-title');
const revealSub = document.getElementById('reveal-sub');
const revealStandings = document.getElementById('reveal-standings');
const btnToggleBoard = document.getElementById('btn-toggle-board');
const btnShowReveal = document.getElementById('btn-show-reveal');
const btnRematch = document.getElementById('btn-rematch');
const btnRevealSetup = document.getElementById('btn-reveal-setup');

const btnMute = document.getElementById('btn-mute');
const btnBackSetup = document.getElementById('btn-back-setup');
const lobbyEl = document.getElementById('lobby');
const toggleLobbyBtn = document.getElementById('toggle-lobby-btn');

// ==================== NETWORK MANAGER ====================
const network = new HostNetworkManager({
    getSlotConfigs: () => slotConfigs,
    onSlotsChanged: () => {
        renderSetupSlots();
    },
    onJoystickVector: (slot, vx, vy) => {
        if (slotInputs[slot]) {
            slotInputs[slot].vx = vx;
            slotInputs[slot].vy = vy;
        }
    },
    onTaskHold: (slot, holding) => {
        if (slotInputs[slot]) {
            slotInputs[slot].holdingTask = holding;
        }
    },
    onPlayerAction: (slot, actionType) => {
        handlePlayerAction(slot, actionType);
    },
    onSniperDelta: (slot, dx, dy) => {
        if (gameState.phase !== 'playing' && gameState.phase !== 'identify') return;
        if (gameState.mode !== 'sniper' || gameState.sniper.slot !== slot) return;
        gameState.sniper.x = Math.max(24, Math.min(ARENA_WIDTH - 24, gameState.sniper.x + dx));
        gameState.sniper.y = Math.max(24, Math.min(ARENA_HEIGHT - 24, gameState.sniper.y + dy));
    },
    onSniperAction: (slot, actionType) => {
        handleSniperAction(slot, actionType);
    },
    isMatchRunning: () => gameState.screen === 'game',
    onSlotReconnected: (slot) => {
        // If match is in progress, re-send their private role & current state (human slots only)
        if (gameState.screen === 'game' && (gameState.phase === 'identify' || gameState.phase === 'playing')) {
            const p = gameState.players.find((pl) => pl.slot === slot);
            if (p && p.type === 'human') {
                sendPrivateRoleToPlayer(p);
                if (p.role !== 'sniper') {
                    pushMissionUpdate(p);
                } else {
                    pushSniperUpdate();
                }
            }
        }
    }
});

// ==================== SETUP UI ====================
function renderSetupSlots() {
    if (!slotsGrid) return;
    slotsGrid.innerHTML = '';

    for (const cfg of slotConfigs) {
        const connected = network.isSlotConnected(cfg.slot);
        const color = SLOT_COLORS[(cfg.slot - 1) % SLOT_COLORS.length];

        const card = document.createElement('div');
        card.className = `slot-card ${cfg.type === 'off' ? 'slot-off' : ''}`;
        card.style.borderTopColor = cfg.type === 'off' ? '#475569' : color;

        const statusBadge = connected
            ? `<span class="slot-badge badge-phone">PHONE</span>`
            : cfg.type === 'bot'
                ? `<span class="slot-badge badge-bot">BOT</span>`
                : cfg.type === 'human'
                    ? `<span class="slot-badge badge-human">ACTIVE</span>`
                    : `<span class="slot-badge badge-off">OFF</span>`;

        card.innerHTML = `
            <div class="slot-card-top">
                <div class="slot-id-wrap">
                    <span class="slot-color-dot" style="background:${color}"></span>
                    <span class="slot-id">P${cfg.slot}</span>
                </div>
                ${statusBadge}
            </div>
            <input type="text" class="slot-name-input" value="${escapeHtml(cfg.name)}" maxlength="14" data-slot="${cfg.slot}" ${cfg.type === 'off' ? 'disabled' : ''} />
            <div class="slot-type-row">
                <button type="button" class="slot-type-btn ${cfg.type === 'human' ? 'active' : ''}" data-slot="${cfg.slot}" data-type="human">${t('typeHuman')}</button>
                <button type="button" class="slot-type-btn ${cfg.type === 'bot' ? 'active' : ''}" data-slot="${cfg.slot}" data-type="bot">${t('typeBot')}</button>
                <button type="button" class="slot-type-btn ${cfg.type === 'off' ? 'active' : ''}" data-slot="${cfg.slot}" data-type="off">${t('typeOff')}</button>
            </div>
        `;
        slotsGrid.appendChild(card);
    }

    // Bind name edits
    slotsGrid.querySelectorAll('.slot-name-input').forEach((input) => {
        input.addEventListener('input', (e) => {
            const slotNum = Number(e.target.dataset.slot);
            const cfg = slotConfigs.find((s) => s.slot === slotNum);
            if (cfg) {
                cfg.name = e.target.value.trim() || `Player ${slotNum}`;
                network.broadcastPlayersUpdate();
            }
        });
    });

    // Bind type buttons
    slotsGrid.querySelectorAll('.slot-type-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            const slotNum = Number(btn.dataset.slot);
            const type = btn.dataset.type;
            const cfg = slotConfigs.find((s) => s.slot === slotNum);
            if (!cfg) return;
            cfg.type = type;
            if (type !== 'human' && network.isSlotConnected(slotNum)) {
                network.kickSlot(slotNum);
            }
            if (type === 'bot' && cfg.name.startsWith('Player ')) {
                cfg.name = `Bot ${slotNum}`;
            } else if (type === 'human' && cfg.name.startsWith('Bot ')) {
                cfg.name = `Player ${slotNum}`;
            }
            renderSetupSlots();
            network.broadcastPlayersUpdate();
        });
    });

    validateSetup();
}

function getActiveSlotConfigs() {
    return slotConfigs.filter((s) => s.type !== 'off');
}

function validateSetup() {
    const active = getActiveSlotConfigs();
    if (active.length < 2) {
        setupWarning.textContent = t('warnMinPlayers');
        btnStartMatch.disabled = true;
    } else {
        setupWarning.textContent = '';
        btnStartMatch.disabled = false;
    }
}

function applyLanguageUI() {
    const lang = getLang();
    document.documentElement.lang = lang;

    // Sync all VI/EN toggle switches on Host
    document.querySelectorAll('.lang-switch').forEach((sw) => {
        sw.dataset.lang = lang;
        const input = sw.querySelector('.lang-toggle-input');
        if (input) input.checked = lang === 'en';
    });

    // Update static data-i18n labels
    document.querySelectorAll('[data-i18n]').forEach((el) => {
        const key = el.getAttribute('data-i18n');
        if (key) el.textContent = t(key);
    });

    // Update rich HTML rules briefing
    const rulesA = document.getElementById('rules-mode-a');
    const rulesB = document.getElementById('rules-mode-b');
    if (rulesA) rulesA.innerHTML = t('rulesModeA');
    if (rulesB) rulesB.innerHTML = t('rulesModeB');

    // Update dynamic buttons & lobby
    if (toggleLobbyBtn && lobbyEl) {
        toggleLobbyBtn.textContent = lobbyEl.classList.contains('minimized') ? t('lobbyShow') : t('lobbyHide');
    }
    if (btnMute) {
        btnMute.textContent = sound.muted ? t('soundOff') : t('soundOn');
    }
    if (hudMapPill && gameState.map) {
        hudMapPill.textContent = getMapDisplayName(gameState.map, lang).toUpperCase();
    }
    if (gameState.phase === 'identify' && overlaySub) {
        overlaySub.textContent = t('overlayIdentify');
    }

    // Refresh task labels for active players so phone updates also carry localized strings
    for (const p of gameState.players) {
        if (p.tasks) {
            for (const task of p.tasks) {
                task.label = getTaskDisplayLabel(task, lang);
            }
        }
    }

    renderSetupSlots();
    network.refreshLobbyNote();
    network.updateLobbyUI();
    if (gameState.screen === 'game') {
        updateHud();
    }
}

function updateModeVisibility() {
    if (sniperSelectWrap) {
        sniperSelectWrap.style.display = config.mode === 'sniper' ? 'flex' : 'none';
    }
}

// ==================== MATCH LIFECYCLE ====================
function startMatch() {
    const activeConfigs = getActiveSlotConfigs();
    if (activeConfigs.length < 2) return;

    sound.ensureContext();
    sound.playMatchStart();

    // Minimize floating lobby automatically during match
    if (lobbyEl && !lobbyEl.classList.contains('minimized')) {
        lobbyEl.classList.add('minimized');
        if (toggleLobbyBtn) toggleLobbyBtn.textContent = t('lobbyShow');
    }

    const modeCfg = MODE_CONFIG[config.mode] || MODE_CONFIG.assassin;
    const map = getMap(config.mapId);

    gameState.screen = 'game';
    gameState.phase = 'identify';
    gameState.mode = config.mode;
    gameState.map = map;
    gameState.timeLeft = modeCfg.roundDurationSec;
    gameState.identifyLeft = 4.0;
    gameState.elapsed = 0;
    gameState.killLog = [];
    gameState.result = null;
    gameState.hideRevealCard = false;
    effects.clear();

    // Reset inputs
    for (let i = 1; i <= 6; i++) {
        slotInputs[i].vx = 0;
        slotInputs[i].vy = 0;
        slotInputs[i].holdingTask = false;
    }

    // Spawn NPC crowd
    gameState.npcs = createNPCs(config.npcCount, map);

    // Assign roles & spawn players seamlessly inside the crowd
    const activeSlots = activeConfigs.map((c) => c.slot);
    const humanSlots = activeConfigs.filter((c) => c.type === 'human').map((c) => c.slot);
    let sniperSlot = null;
    if (config.mode === 'sniper') {
        const sniperPool = humanSlots.length > 0 ? humanSlots : activeSlots;
        sniperSlot = pickSniperSlot(sniperPool, config.sniperPref, config.lastSniperSlot);
        config.lastSniperSlot = sniperSlot;
    }

    const players = [];
    let spyIdx = 0;
    for (const cfg of activeConfigs) {
        const isSniper = config.mode === 'sniper' && cfg.slot === sniperSlot;
        if (isSniper) {
            players.push({
                id: `player-${cfg.slot}`,
                slot: cfg.slot,
                name: cfg.name,
                type: cfg.type,
                color: SLOT_COLORS[(cfg.slot - 1) % SLOT_COLORS.length],
                isPlayer: true,
                role: 'sniper',
                alive: true,
                kills: 0,
                tasksDone: 0,
                tasksTotal: 0,
                tasks: []
            });
            continue;
        }

        const spawn = getRandomWalkablePoint(map, 70);
        const taskCount = config.mode === 'assassin' ? modeCfg.tasksPerPlayer : modeCfg.tasksPerSpy;
        const tasks = assignSecretTasks(map, taskCount, spyIdx++);

        players.push({
            id: `player-${cfg.slot}`,
            slot: cfg.slot,
            name: cfg.name,
            type: cfg.type,
            color: SLOT_COLORS[(cfg.slot - 1) % SLOT_COLORS.length],
            isPlayer: true,
            role: config.mode === 'assassin' ? 'assassin' : 'spy',
            x: spawn.x,
            y: spawn.y,
            vx: 0,
            vy: 0,
            angle: Math.random() * Math.PI * 2,
            speed: 0,
            alive: true,
            appearance: generateAppearance(),
            animPhase: Math.random() * Math.PI * 2,
            isDoingTask: false,
            taskProgress: 0,
            tasks,
            tasksDone: 0,
            tasksTotal: tasks.length,
            smokeLeft: 1,
            strikeCooldown: 0,
            revealTimer: 0,
            marked: false,
            kills: 0,
            eliminatedBy: null
        });
    }

    gameState.players = players;

    // Mode B Sniper setup
    const spyCount = players.filter((p) => p.role === 'spy').length;
    gameState.teamTasksDone = 0;
    gameState.teamTasksTotal = getSniperModeTaskTarget(spyCount);
    gameState.sniper = {
        slot: sniperSlot,
        x: ARENA_WIDTH / 2,
        y: ARENA_HEIGHT / 2,
        ammoLeft: getSniperAmmo(spyCount),
        maxAmmo: getSniperAmmo(spyCount),
        zoomed: false,
        recoilTimer: 0
    };

    // Switch screens
    setupScreen.classList.remove('active');
    gameScreen.classList.add('active');
    revealModal.classList.add('hidden');
    btnShowReveal.classList.add('hidden');

    // Update HUD pills
    hudModePill.textContent = modeCfg.name.toUpperCase();
    hudMapPill.textContent = getMapDisplayName(map).toUpperCase();
    updateHud();

    // Send private roles & 4-second secret spawnHint to each connected phone
    for (const p of gameState.players) {
        sendPrivateRoleToPlayer(p);
        if (p.role !== 'sniper') {
            sendSpawnHintToPlayer(p);
            pushMissionUpdate(p);
        } else {
            pushSniperUpdate();
        }
    }

    // Show non-spoiling IDENTIFY overlay
    showOverlay('4', t('overlayIdentify'));
}

function sendPrivateRoleToPlayer(p) {
    network.sendToSlot(p.slot, {
        type: 'privateRole',
        mode: gameState.mode,
        role: p.role,
        name: p.name,
        appearance: p.appearance || null,
        tasks: p.tasks || [],
        ammo: p.role === 'sniper' ? gameState.sniper.maxAmmo : 0,
        mapName: gameState.map.name
    });
}

function sendSpawnHintToPlayer(p) {
    network.sendToSlot(p.slot, {
        type: 'spawnHint',
        xPct: p.x / ARENA_WIDTH,
        yPct: p.y / ARENA_HEIGHT,
        appearance: p.appearance,
        durationMs: 4000,
        mapName: gameState.map.name,
        landmarks: gameState.map.landmarks.map((lm) => ({
            xPct: lm.x / ARENA_WIDTH,
            yPct: lm.y / ARENA_HEIGHT,
            color: lm.color
        }))
    });
}

function pushMissionUpdate(p, nearLandmarkId = null, progress = 0) {
    network.sendToSlot(p.slot, {
        type: 'missionUpdate',
        alive: p.alive,
        tasks: p.tasks,
        nearLandmarkId,
        progress,
        strikeCooldown: Number((p.strikeCooldown || 0).toFixed(1)),
        smokeLeft: p.smokeLeft || 0,
        revealed: (p.revealTimer || 0) > 0
    });
}

function pushSniperUpdate() {
    if (gameState.mode !== 'sniper' || !gameState.sniper.slot) return;
    const spiesAlive = gameState.players.filter((p) => p.role === 'spy' && p.alive).length;
    network.sendToSlot(gameState.sniper.slot, {
        type: 'sniperUpdate',
        ammoLeft: gameState.sniper.ammoLeft,
        maxAmmo: gameState.sniper.maxAmmo,
        spiesAlive,
        tasksDone: gameState.teamTasksDone,
        tasksTotal: gameState.teamTasksTotal,
        zoomed: gameState.sniper.zoomed
    });
}

// ==================== PLAYER & SNIPER ACTIONS ====================
function handlePlayerAction(slot, actionType) {
    if (gameState.phase !== 'playing') return;
    const player = gameState.players.find((p) => p.slot === slot);
    if (!player || !player.alive || player.role === 'sniper' || player.type === 'bot') return;

    const modeCfg = MODE_CONFIG[gameState.mode];

    if (actionType === 'smoke') {
        if (player.smokeLeft <= 0) return;
        player.smokeLeft -= 1;
        effects.spawnSmoke(player.x, player.y, modeCfg.smokeRadius, modeCfg.smokeDurationSec);
        sound.playSmoke();
        triggerCrowdPanic(gameState.npcs, player.x, player.y, 140);
        network.sendHapticToSlot(slot, [35, 25, 35]);
        pushMissionUpdate(player);
        return;
    }

    if (actionType === 'strike' && gameState.mode === 'assassin') {
        if (player.strikeCooldown > 0) return;

        // Find closest living entity (other player or NPC) within strikeRange
        const candidates = [
            ...gameState.players.filter((p) => p !== player && p.alive && p.role !== 'sniper'),
            ...gameState.npcs.filter((n) => n.alive)
        ];

        let closest = null;
        let closestDist = modeCfg.strikeRange;
        for (const ent of candidates) {
            const d = Math.hypot(ent.x - player.x, ent.y - player.y);
            if (d < closestDist) {
                closestDist = d;
                closest = ent;
            }
        }

        if (!closest) {
            // Missed air — short 1.2s recovery so players don't spam blindly
            player.strikeCooldown = 1.2;
            pushMissionUpdate(player);
            return;
        }

        if (closest.isPlayer) {
            // Successful assassination!
            closest.alive = false;
            closest.eliminatedBy = player.name;
            player.kills += 1;
            player.strikeCooldown = 2.0;

            gameState.killLog.push({
                killerSlot: player.slot,
                killerName: player.name,
                victimSlot: closest.slot,
                victimName: closest.name,
                x: player.x,
                y: player.y,
                victimX: closest.x,
                victimY: closest.y,
                method: 'STRIKE'
            });

            effects.spawnBurst(closest.x, closest.y, '#ef4444', 18);
            effects.spawnFloatingText(closest.x, closest.y - 20, t('floatEliminated'), '#ef4444');
            sound.playStrikeHit();
            triggerCrowdPanic(gameState.npcs, closest.x, closest.y, 170);

            network.sendHapticToSlot(player.slot, [40, 30, 90]);
            network.sendHapticToSlot(closest.slot, [150, 60, 150]);
            pushMissionUpdate(player);
            pushMissionUpdate(closest);
            showToast(t('toastAssassinated'), 'danger');
        } else {
            // Wrong hit on NPC -> 2.5s red reveal ring + 8s strike lock
            player.revealTimer = modeCfg.wrongStrikeRevealSec;
            player.strikeCooldown = modeCfg.wrongStrikeCooldownSec;
            effects.spawnBurst(closest.x, closest.y, '#f59e0b', 10);
            effects.spawnFloatingText(player.x, player.y - 24, t('floatExposed'), '#ef4444');
            sound.playStrikePenalty();
            triggerCrowdPanic(gameState.npcs, closest.x, closest.y, 160);
            network.sendHapticToSlot(player.slot, [100, 40, 100]);
            pushMissionUpdate(player);
            showToast(t('toastWrongStrike'), 'warn');
        }
    }
}

function handleSniperAction(slot, actionType) {
    if (gameState.phase !== 'playing') return;
    if (gameState.mode !== 'sniper' || gameState.sniper.slot !== slot) return;

    const modeCfg = MODE_CONFIG.sniper;
    const sx = gameState.sniper.x;
    const sy = gameState.sniper.y;

    if (actionType === 'zoom') {
        gameState.sniper.zoomed = !gameState.sniper.zoomed;
        sound.playZoom();
        pushSniperUpdate();
        return;
    }

    if (actionType === 'mark') {
        const living = [
            ...gameState.players.filter((p) => p.role === 'spy' && p.alive),
            ...gameState.npcs.filter((n) => n.alive)
        ];
        let closest = null;
        let minDist = modeCfg.markRadius;
        for (const ent of living) {
            const d = Math.hypot(ent.x - sx, ent.y - sy);
            if (d < minDist) {
                minDist = d;
                closest = ent;
            }
        }
        if (closest) {
            closest.marked = !closest.marked;
            sound.playMark();
            network.sendHapticToSlot(slot, [25]);
        }
        return;
    }

    if (actionType === 'shoot') {
        if (gameState.sniper.ammoLeft <= 0) return;

        gameState.sniper.ammoLeft -= 1;
        gameState.sniper.recoilTimer = 0.22;
        sound.playSniperShot();
        triggerCrowdPanic(gameState.npcs, sx, sy, 210);

        const living = [
            ...gameState.players.filter((p) => p.role === 'spy' && p.alive),
            ...gameState.npcs.filter((n) => n.alive)
        ];
        let target = null;
        let minDist = modeCfg.shotHitRadius;
        for (const ent of living) {
            const d = Math.hypot(ent.x - sx, ent.y - sy);
            if (d < minDist) {
                minDist = d;
                target = ent;
            }
        }

        const sniperPlayer = gameState.players.find((p) => p.role === 'sniper');

        if (target && target.isPlayer) {
            // Spy eliminated!
            target.alive = false;
            target.eliminatedBy = sniperPlayer ? sniperPlayer.name : 'Sniper';
            if (sniperPlayer) sniperPlayer.kills += 1;

            gameState.killLog.push({
                killerSlot: slot,
                killerName: sniperPlayer ? sniperPlayer.name : 'Sniper',
                victimSlot: target.slot,
                victimName: target.name,
                x: sx,
                y: sy,
                victimX: target.x,
                victimY: target.y,
                method: 'SNIPER'
            });

            effects.spawnSniperShot(target.x, target.y, 'spy');
            effects.spawnFloatingText(target.x, target.y - 22, t('floatSpyDown', { name: target.name }), '#ef4444');
            showToast(t('toastSpyEliminated', { name: target.name }), 'danger');
            network.sendHapticToSlot(slot, [45, 30, 95]);
            network.sendHapticToSlot(target.slot, [180, 60, 180]);
            pushMissionUpdate(target);
        } else if (target && !target.isPlayer) {
            // Civilian hit!
            target.alive = false;
            effects.spawnSniperShot(target.x, target.y, 'civilian');
            effects.spawnFloatingText(target.x, target.y - 22, t('floatCivilianHit'), '#f59e0b');
            showToast(t('toastCivilianHit'), 'warn');
            network.sendHapticToSlot(slot, [110, 45, 110]);
        } else {
            // Missed ground
            effects.spawnSniperShot(sx, sy, 'miss');
            effects.spawnFloatingText(sx, sy - 18, t('floatMiss'), '#9aa4b8');
            showToast(t('toastMiss'), 'info');
            network.sendHapticToSlot(slot, [40]);
        }

        pushSniperUpdate();
    }
}

// ==================== UPDATE LOOP ====================
function update(dt) {
    if (gameState.screen !== 'game') return;
    if (gameState.phase === 'reveal' || gameState.phase === 'idle') {
        effects.update(dt);
        return;
    }

    gameState.elapsed += dt;

    // Collect all living crowd entities for separation
    const crowdEntities = [
        ...gameState.npcs,
        ...gameState.players.filter((p) => p.role !== 'sniper')
    ];

    // Always animate NPCs (even during 4s IDENTIFY so crowd looks alive right away)
    updateNPCs(gameState.npcs, crowdEntities, gameState.map, dt);

    if (gameState.phase === 'identify') {
        gameState.identifyLeft -= dt;
        const sec = Math.max(1, Math.ceil(gameState.identifyLeft));
        overlayBig.textContent = String(sec);
        if (gameState.identifyLeft <= 0) {
            gameState.phase = 'playing';
            hideOverlay();
            showToast(t('toastMatchStart'), 'info');
        }
        effects.update(dt);
        return;
    }

    // PLAYING phase
    gameState.timeLeft = Math.max(0, gameState.timeLeft - dt);
    if (gameState.sniper.recoilTimer > 0) {
        gameState.sniper.recoilTimer = Math.max(0, gameState.sniper.recoilTimer - dt);
    }

    const shouldSyncPhones = (gameState.elapsed - gameState.lastSyncTime) >= 0.1;
    if (shouldSyncPhones) {
        gameState.lastSyncTime = gameState.elapsed;
    }

    let sniperNeedsUpdate = false;

    // Update each Spy / Assassin player
    for (const p of gameState.players) {
        if (p.role === 'sniper') continue;

        if (p.strikeCooldown > 0) {
            p.strikeCooldown = Math.max(0, p.strikeCooldown - dt);
        }
        if (p.revealTimer > 0) {
            p.revealTimer = Math.max(0, p.revealTimer - dt);
        }

        if (!p.alive) {
            p.speed = 0;
            continue;
        }

        let inputVx = 0;
        let inputVy = 0;
        let holdingTask = false;

        if (p.type === 'bot') {
            const botCmd = computeBotInput(p, gameState.map, dt);
            inputVx = botCmd.vx;
            inputVy = botCmd.vy;
            holdingTask = botCmd.holdingTask;
        } else {
            const inp = slotInputs[p.slot];
            inputVx = inp.vx;
            inputVy = inp.vy;
            holdingTask = inp.holdingTask;
        }

        const mag = Math.hypot(inputVx, inputVy);
        if (mag > 0.08) {
            const clampedMag = Math.min(1, mag);
            const nx = inputVx / mag;
            const ny = inputVy / mag;
            // Exact same max speed as NPCs
            p.vx = nx * CHARACTER_SPEED * clampedMag;
            p.vy = ny * CHARACTER_SPEED * clampedMag;
            const prevX = p.x;
            const prevY = p.y;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            resolveMapCollisions(p, gameState.map, CHARACTER_RADIUS);
            p.speed = Math.hypot(p.x - prevX, p.y - prevY) / Math.max(dt, 0.001);
            p.angle = lerpAngle(p.angle, Math.atan2(ny, nx), dt * 10);
        } else {
            p.vx = 0;
            p.vy = 0;
            p.speed = 0;
        }

        // Mission progress check
        const mRes = updatePlayerMission(p, gameState.map, holdingTask, dt);
        if (mRes.completedTask) {
            p.tasksDone = p.tasks.filter((t) => t.done).length;
            if (gameState.mode === 'sniper') {
                gameState.teamTasksDone += 1;
                sniperNeedsUpdate = true;
            }
            sound.playTaskComplete();
            network.sendHapticToSlot(p.slot, [35, 30, 75]);
            pushMissionUpdate(p, mRes.nearTargetLandmarkId, 0);
        } else if (shouldSyncPhones) {
            pushMissionUpdate(p, mRes.nearTargetLandmarkId, mRes.progress);
        }
    }

    if (sniperNeedsUpdate) {
        pushSniperUpdate();
    }

    effects.update(dt);
    updateHud();

    // Check win conditions
    const result = evaluateWinCondition(gameState);
    if (result) {
        enterRevealPhase(result);
    }
}

function enterRevealPhase(result) {
    gameState.phase = 'reveal';
    gameState.result = result;
    sound.playVictory();

    // Notify all connected phones
    for (const p of gameState.players) {
        const won = result.winnerSlots.includes(p.slot);
        network.sendToSlot(p.slot, {
            type: 'matchEnd',
            won,
            title: result.title,
            subtitle: result.subtitle
        });
        network.sendHapticToSlot(p.slot, won ? [50, 40, 50, 40, 120] : [180]);
    }

    // Populate Reveal Modal
    revealTitle.textContent = result.title;
    revealSub.textContent = result.subtitle;
    revealStandings.innerHTML = '';

    for (const p of gameState.players) {
        const isWinner = result.winnerSlots.includes(p.slot);
        const roleLabel = p.role === 'sniper' ? 'SNIPER' : p.role === 'spy' ? 'SPY' : 'ASSASSIN';
        const statusText = p.role === 'sniper'
            ? `${t('statKills')}: ${p.kills} • ${t('statAmmoLeft')}: ${gameState.sniper.ammoLeft}/${gameState.sniper.maxAmmo}`
            : `${t('statTasks')}: ${p.tasksDone}/${p.tasksTotal}${gameState.mode === 'assassin' ? ` • ${t('statKills')}: ${p.kills}` : ''}${!p.alive ? ` • ${t('statEliminatedBy')} ${p.eliminatedBy || '?'}` : ` • ${t('statSurvived')}`}`;

        const row = document.createElement('div');
        row.className = `reveal-row ${isWinner ? 'winner' : ''}`;
        row.innerHTML = `
            <div class="reveal-row-left">
                <span class="slot-color-dot" style="background:${p.color}"></span>
                <strong>${escapeHtml(p.name)}</strong>
                <span class="role-tag role-${p.role}">${roleLabel}</span>
            </div>
            <div class="reveal-row-right">${escapeHtml(statusText)}</div>
        `;
        revealStandings.appendChild(row);
    }

    revealModal.classList.remove('hidden');
    btnShowReveal.classList.add('hidden');
}

// ==================== RENDER LOOP ====================
function render() {
    if (gameState.screen !== 'game') return;

    drawScene(ctx);

    // Mode B: Sniper 1.5x Local Magnifying Lens around Crosshair
    if (gameState.mode === 'sniper' && gameState.phase === 'playing' && gameState.sniper.zoomed) {
        drawSniperZoomLens(ctx, gameState.sniper.x, gameState.sniper.y);
    }

    // Mode B: Sniper Crosshair Reticle
    if (gameState.mode === 'sniper' && (gameState.phase === 'playing' || gameState.phase === 'identify')) {
        drawSniperReticle(ctx, gameState.sniper);
    }

    // REVEAL Screen overlays directly on the Arena canvas!
    if (gameState.phase === 'reveal') {
        drawRevealOverlays(ctx);
    }
}

function drawScene(targetCtx) {
    // 1. Matte map floor, landmark zones, and obstacles
    drawMapFloor(targetCtx, gameState.map);

    // 2. Collect all visible crowd entities (NPCs + non-Sniper players) and sort by Y for clean depth
    const crowdEntities = [
        ...gameState.npcs,
        ...gameState.players.filter((p) => p.role !== 'sniper')
    ];
    crowdEntities.sort((a, b) => a.y - b.y);

    // 3. Suspicion marks & Red reveal penalty rings
    effects.drawCharacterRings(targetCtx, crowdEntities, gameState.elapsed);

    // 4. Draw all characters identically (ZERO nameplates or slot indicators!)
    for (const ent of crowdEntities) {
        drawCharacter(targetCtx, ent, gameState.elapsed);
    }

    // 5. Smoke clouds (obscure characters inside)
    effects.drawSmokeClouds(targetCtx, gameState.elapsed);

    // 6. Landmark labels on top for crisp big-screen legibility
    drawMapLabels(targetCtx, gameState.map);

    // 7. Foreground bursts, shots, and floating callouts
    effects.drawForegroundEffects(targetCtx);
}

function drawSniperZoomLens(targetCtx, sx, sy) {
    const lensRadius = 110;
    const zoom = 1.5;

    targetCtx.save();
    targetCtx.beginPath();
    targetCtx.arc(sx, sy, lensRadius, 0, Math.PI * 2);
    targetCtx.clip();

    // Scale around (sx, sy) and re-render the scene inside the circular lens
    targetCtx.translate(sx, sy);
    targetCtx.scale(zoom, zoom);
    targetCtx.translate(-sx, -sy);
    drawScene(targetCtx);
    targetCtx.restore();

    // Lens housing bezel (tactile ink rim)
    targetCtx.save();
    targetCtx.strokeStyle = '#11141b';
    targetCtx.lineWidth = 5;
    targetCtx.beginPath();
    targetCtx.arc(sx, sy, lensRadius, 0, Math.PI * 2);
    targetCtx.stroke();

    targetCtx.strokeStyle = '#0ea5e9';
    targetCtx.lineWidth = 2;
    targetCtx.beginPath();
    targetCtx.arc(sx, sy, lensRadius - 3, 0, Math.PI * 2);
    targetCtx.stroke();

    // 1.5x badge
    targetCtx.fillStyle = '#1e222b';
    targetCtx.strokeStyle = '#11141b';
    targetCtx.lineWidth = 2;
    targetCtx.beginPath();
    targetCtx.roundRect(sx - 24, sy + lensRadius - 12, 48, 20, 6);
    targetCtx.fill();
    targetCtx.stroke();
    targetCtx.fillStyle = '#f4f6fa';
    targetCtx.font = '700 11px Arial, Helvetica, sans-serif';
    targetCtx.textAlign = 'center';
    targetCtx.textBaseline = 'middle';
    targetCtx.fillText('1.5x', sx, sy + lensRadius - 2);
    targetCtx.restore();
}

function drawSniperReticle(targetCtx, sniper) {
    const { x, y, recoilTimer, zoomed } = sniper;
    const r = (zoomed ? 28 : 22) + recoilTimer * 35;

    targetCtx.save();
    targetCtx.translate(x, y);

    // Subtle faint laser reticle
    targetCtx.strokeStyle = 'rgba(239, 68, 68, 0.78)';
    targetCtx.lineWidth = 2.2;
    targetCtx.beginPath();
    targetCtx.arc(0, 0, r, 0, Math.PI * 2);
    targetCtx.stroke();

    // Crosshair ticks
    const inner = 7;
    const outer = r + 9;
    targetCtx.beginPath();
    targetCtx.moveTo(-outer, 0); targetCtx.lineTo(-inner, 0);
    targetCtx.moveTo(inner, 0); targetCtx.lineTo(outer, 0);
    targetCtx.moveTo(0, -outer); targetCtx.lineTo(0, -inner);
    targetCtx.moveTo(0, inner); targetCtx.lineTo(0, outer);
    targetCtx.stroke();

    // Center laser dot
    targetCtx.fillStyle = '#ef4444';
    targetCtx.beginPath();
    targetCtx.arc(0, 0, 3, 0, Math.PI * 2);
    targetCtx.fill();

    targetCtx.restore();
}

function drawRevealOverlays(targetCtx) {
    targetCtx.save();

    // Draw kill lines from killLog
    for (const k of gameState.killLog) {
        if (k.method === 'STRIKE') {
            targetCtx.strokeStyle = '#ef4444';
            targetCtx.lineWidth = 2.5;
            targetCtx.setLineDash([6, 4]);
            targetCtx.beginPath();
            targetCtx.moveTo(k.x, k.y);
            targetCtx.lineTo(k.victimX, k.victimY);
            targetCtx.stroke();
            targetCtx.setLineDash([]);
        }
    }

    // Circle and label every real player on the map!
    targetCtx.font = '700 13px Arial, Helvetica, sans-serif';
    targetCtx.textAlign = 'center';
    targetCtx.textBaseline = 'middle';

    for (const p of gameState.players) {
        if (p.role === 'sniper') continue;

        // Bold colored reveal ring
        targetCtx.strokeStyle = '#11141b';
        targetCtx.lineWidth = 6;
        targetCtx.beginPath();
        targetCtx.arc(p.x, p.y, 24, 0, Math.PI * 2);
        targetCtx.stroke();

        targetCtx.strokeStyle = p.color;
        targetCtx.lineWidth = 3.5;
        targetCtx.beginPath();
        targetCtx.arc(p.x, p.y, 24, 0, Math.PI * 2);
        targetCtx.stroke();

        // Nameplate pill
        const label = `${p.name} (${p.tasksDone}/${p.tasksTotal})`;
        const tw = targetCtx.measureText(label).width + 18;
        const py = p.y - 38;

        targetCtx.fillStyle = '#1e222b';
        targetCtx.strokeStyle = p.color;
        targetCtx.lineWidth = 2.4;
        targetCtx.beginPath();
        targetCtx.roundRect(p.x - tw / 2, py - 12, tw, 24, 7);
        targetCtx.fill();
        targetCtx.stroke();

        targetCtx.fillStyle = '#f4f6fa';
        targetCtx.fillText(label, p.x, py + 0.5);
    }

    targetCtx.restore();
}

// ==================== HUD & OVERLAYS ====================
function updateHud() {
    const secs = Math.ceil(gameState.timeLeft);
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    hudTimerEl.textContent = `${m}:${String(s).padStart(2, '0')}`;
    hudTimerEl.classList.toggle('timer-low', secs <= 15);

    if (gameState.mode === 'sniper') {
        const spiesAlive = gameState.players.filter((p) => p.role === 'spy' && p.alive).length;
        hudObjectiveEl.textContent = `${t('hudTasks')}: ${gameState.teamTasksDone}/${gameState.teamTasksTotal}`;
        hudExtraEl.textContent = `${t('hudAmmo')}: ${gameState.sniper.ammoLeft}/${gameState.sniper.maxAmmo} • ${t('hudSpies')}: ${spiesAlive}`;
    } else {
        const aliveCount = gameState.players.filter((p) => p.alive).length;
        hudObjectiveEl.textContent = `${t('hudAgentsAlive')}: ${aliveCount}/${gameState.players.length}`;
        hudExtraEl.textContent = t('hudGoalAssassin');
    }
}

function showOverlay(big, sub) {
    overlayBig.textContent = big;
    overlaySub.textContent = sub;
    arenaOverlay.classList.remove('hidden');
}

function hideOverlay() {
    arenaOverlay.classList.add('hidden');
}

let toastTimer = null;
function showToast(msg, kind = 'info') {
    if (!eventToast) return;
    eventToast.textContent = msg;
    eventToast.className = `event-toast show toast-${kind}`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
        eventToast.classList.remove('show');
    }, 2600);
}

function backToSetup() {
    gameState.screen = 'setup';
    gameState.phase = 'idle';
    gameScreen.classList.remove('active');
    setupScreen.classList.add('active');
    revealModal.classList.add('hidden');
    btnShowReveal.classList.add('hidden');
    hideOverlay();

    // Notify controllers to return to waiting lobby
    network.broadcast({ type: 'returnToLobby' });

    if (lobbyEl && lobbyEl.classList.contains('minimized')) {
        lobbyEl.classList.remove('minimized');
        if (toggleLobbyBtn) toggleLobbyBtn.textContent = t('lobbyHide');
    }
}

function escapeHtml(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

// ==================== EVENT LISTENERS ====================
modeSelect.addEventListener('change', () => {
    config.mode = modeSelect.value;
    updateModeVisibility();
});

sniperSelect.addEventListener('change', () => {
    config.sniperPref = sniperSelect.value;
});

npcCountSelect.addEventListener('change', () => {
    config.npcCount = Number(npcCountSelect.value) || 45;
});

mapSelect.addEventListener('change', () => {
    config.mapId = mapSelect.value;
});

btnAddBot.addEventListener('click', () => {
    const offSlot = slotConfigs.find((s) => s.type === 'off');
    if (!offSlot) return;
    offSlot.type = 'bot';
    offSlot.name = `Bot ${offSlot.slot}`;
    renderSetupSlots();
    network.broadcastPlayersUpdate();
});

btnResetSlots.addEventListener('click', () => {
    const taken = network.getTakenSlots();
    slotConfigs = createDefaultSlots();
    for (const s of taken) {
        const cfg = slotConfigs.find((c) => c.slot === s);
        if (cfg) cfg.type = 'human';
    }
    renderSetupSlots();
    network.broadcastPlayersUpdate();
});

btnStartMatch.addEventListener('click', startMatch);
btnRematch.addEventListener('click', startMatch);
btnRevealSetup.addEventListener('click', backToSetup);
btnBackSetup.addEventListener('click', backToSetup);

btnToggleBoard.addEventListener('click', () => {
    revealModal.classList.add('hidden');
    btnShowReveal.classList.remove('hidden');
});

btnShowReveal.addEventListener('click', () => {
    revealModal.classList.remove('hidden');
    btnShowReveal.classList.add('hidden');
});

btnMute.addEventListener('click', () => {
    sound.setMuted(!sound.muted);
    btnMute.textContent = sound.muted ? t('soundOff') : t('soundOn');
});

if (toggleLobbyBtn && lobbyEl) {
    toggleLobbyBtn.addEventListener('click', () => {
        const minimized = lobbyEl.classList.toggle('minimized');
        toggleLobbyBtn.textContent = minimized ? t('lobbyShow') : t('lobbyHide');
    });
}

// Bind all VI/EN language toggle switches on Host
document.querySelectorAll('.lang-toggle-input').forEach((input) => {
    input.addEventListener('change', (e) => {
        const nextLang = e.target.checked ? 'en' : 'vi';
        setLang(nextLang);
        applyLanguageUI();
        network.broadcastLangUpdate(nextLang);
    });
});

window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && gameState.screen === 'game') {
        backToSetup();
    }
});

// ==================== ANIMATION LOOP ====================
let lastTime = performance.now();
function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
}

// ==================== BOOT ====================
updateModeVisibility();
applyLanguageUI();
network.init();
requestAnimationFrame(loop);
