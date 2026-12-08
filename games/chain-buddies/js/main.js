// Main 60fps Game Loop, Level Select Manager, Quick Reset (R) & Camera Framing for Chain Buddies

import {
    CAMPAIGN_LEVELS,
    WORLD_WIDTH,
    WORLD_HEIGHT,
    parseLevel,
    loadCustomMaps,
    deleteCustomMap,
    loadClearedLevels,
    markLevelCleared,
    consumeTestLevel
} from './levels.js';
import { createPlayers, updateEntities, drawWorld, drawPlayers } from './entities.js';
import { stepPhysics } from './physics.js';
import { solveRopeConstraints, drawRopes } from './rope.js';
import { ParticleSystem } from './particles.js';
import { HostNetworkManager } from './network.js';
import { soundManager } from './sound.js';

// ==================== STATE ====================
const state = {
    screen: 'menu', // 'menu' | 'game'
    activeTab: 'campaign', // 'campaign' | 'custom'
    playerCount: 2,
    currentLevelList: CAMPAIGN_LEVELS,
    currentLevelIndex: 0,
    currentLevelDef: null,
    isTestMode: false,

    world: null,
    players: [],
    cleared: false,
    hurtTimer: 0,
    shakeTimer: 0,
    elapsedTime: 0
};

const particles = new ParticleSystem();

// ==================== DOM ELEMENTS ====================
const menuScreen = document.getElementById('menu-screen');
const gameScreen = document.getElementById('game-screen');
const levelGrid = document.getElementById('level-grid');
const tabCampaign = document.getElementById('tab-campaign');
const tabCustom = document.getElementById('tab-custom');
const customTabLabel = document.getElementById('custom-tab-label');
const countPills = document.querySelectorAll('#player-count-pills .count-pill');

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const hudLevelName = document.getElementById('hud-level-name');
const hudRopeTag = document.getElementById('hud-rope-tag');
const hudKeyTag = document.getElementById('hud-key-tag');
const hudKeyText = document.getElementById('hud-key-text');
const hudPlayersText = document.getElementById('hud-players-text');
const btnBackEditor = document.getElementById('btn-back-editor');

const clearModal = document.getElementById('clear-modal');
const clearTitle = document.getElementById('clear-title');
const clearSub = document.getElementById('clear-sub');
const btnNextLevel = document.getElementById('btn-next-level');

// ==================== NETWORK & INPUT ====================
const network = new HostNetworkManager({
    onSlotsChanged: (takenSlots) => {
        const maxSlot = takenSlots.length > 0 ? Math.max(...takenSlots) : 0;
        if (maxSlot > state.playerCount) {
            setPlayerCount(Math.min(6, maxSlot));
            if (state.screen === 'game' && state.currentLevelDef) {
                loadLevel(state.currentLevelDef);
                return;
            }
        }
        if (state.screen === 'game' && state.world) {
            network.broadcastLevelState(
                state.world.meta.name,
                state.world.meta.ropeEnabled,
                state.world.hasKey
            );
        }
    },
    onEmote: (slot, icon) => {
        const p = state.players.find((pl) => pl.slot === slot);
        if (p && !p.inDoor) {
            p.emoteIcon = icon;
            p.emoteTimer = 2.0;
            soundManager.playPing();
        }
    },
    onResetRequested: () => {
        if (state.screen === 'game' && state.currentLevelDef) {
            soundManager.playClick();
            loadLevel(state.currentLevelDef);
        }
    }
});

// ==================== UI HELPERS ====================
function setPlayerCount(n) {
    state.playerCount = Math.max(2, Math.min(6, n));
    countPills.forEach((btn) => {
        btn.classList.toggle('active', Number(btn.dataset.count) === state.playerCount);
    });
    if (hudPlayersText) {
        hudPlayersText.textContent = `${state.playerCount} Players`;
    }
}

function showScreen(name) {
    state.screen = name;
    menuScreen.classList.toggle('active', name === 'menu');
    gameScreen.classList.toggle('active', name === 'game');
    if (name === 'game') {
        resizeCanvas();
    } else {
        clearModal.classList.remove('show');
        renderLevelGrid();
        network.broadcastLevelState('Lobby', false, false);
    }
}

function updateMuteUI() {
    const muted = soundManager.isMuted();
    document.querySelectorAll('.mute-label').forEach((el) => {
        el.textContent = el.closest('#btn-mute-menu') ? (muted ? 'Sound OFF' : 'Sound ON') : (muted ? 'OFF' : 'ON');
    });
}

function renderLevelGrid() {
    const customMaps = loadCustomMaps();
    const clearedIds = loadClearedLevels();
    customTabLabel.textContent = `My Maps (${customMaps.length})`;

    tabCampaign.classList.toggle('active', state.activeTab === 'campaign');
    tabCustom.classList.toggle('active', state.activeTab === 'custom');

    levelGrid.innerHTML = '';

    if (state.activeTab === 'custom' && customMaps.length === 0) {
        levelGrid.innerHTML = `
            <div class="empty-custom" style="grid-column: 1 / -1;">
                <svg class="ui-icon" style="width:36px;height:36px;" viewBox="0 0 24 24">
                    <path d="M12 20h9"></path>
                    <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"></path>
                </svg>
                <div style="font-size:16px;font-weight: 700;color:#f4f6fa;">No Custom Maps Yet</div>
                <div style="font-size:13px;">Build your own co-op puzzles in the Visual Map Editor and save them locally!</div>
                <a href="editor.html" class="btn btn-primary">Open Map Editor</a>
            </div>
        `;
        return;
    }

    const list = state.activeTab === 'campaign' ? CAMPAIGN_LEVELS : customMaps;

    list.forEach((lvl, idx) => {
        const isCleared = clearedIds.includes(lvl.id);
        const card = document.createElement('div');
        card.className = `level-card${isCleared ? ' cleared' : ''}`;

        const ropeBadge = lvl.ropeEnabled
            ? `<span class="badge-pill badge-rope">ROPE</span>`
            : '';
        const clearBadge = isCleared
            ? `<span class="badge-pill badge-clear">CLEAR</span>`
            : '';

        const customFooter = state.activeTab === 'custom'
            ? `
                <div class="level-card-footer">
                    <button class="btn btn-sm btn-blue btn-edit-custom" type="button">Edit</button>
                    <button class="btn btn-sm btn-red btn-del-custom" type="button">Delete</button>
                </div>
              `
            : '';

        card.innerHTML = `
            <div class="level-card-top">
                <span class="level-num">${state.activeTab === 'campaign' ? `STAGE ${idx + 1}` : 'CUSTOM'}</span>
                <div class="level-badges">${ropeBadge}${clearBadge}</div>
            </div>
            <div class="level-name">${escapeHtml(lvl.name)}</div>
            <div class="level-desc">${escapeHtml(lvl.desc || 'Co-op puzzle stage')}</div>
            ${customFooter}
        `;

        card.addEventListener('click', (e) => {
            if (e.target.closest('.btn-edit-custom')) {
                e.stopPropagation();
                window.location.href = `editor.html?edit=${encodeURIComponent(lvl.id)}`;
                return;
            }
            if (e.target.closest('.btn-del-custom')) {
                e.stopPropagation();
                deleteCustomMap(lvl.id);
                renderLevelGrid();
                return;
            }
            soundManager.playClick();
            startLevelFromList(list, idx, false);
        });

        levelGrid.appendChild(card);
    });
}

function escapeHtml(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

// ==================== LEVEL LOADING ====================
function startLevelFromList(list, index, isTestMode = false) {
    state.currentLevelList = list;
    state.currentLevelIndex = index;
    state.isTestMode = isTestMode;
    btnBackEditor.style.display = isTestMode ? 'inline-flex' : 'none';
    loadLevel(list[index]);
    showScreen('game');
}

function loadLevel(levelDef) {
    state.currentLevelDef = levelDef;
    state.world = parseLevel(levelDef);
    state.players = createPlayers(state.playerCount, state.world.spawns, state.world);
    state.cleared = false;
    state.hurtTimer = 0;
    state.shakeTimer = 0;
    particles.clear();
    clearModal.classList.remove('show');

    updateGameHUD();
    network.broadcastLevelState(
        state.world.meta.name,
        state.world.meta.ropeEnabled,
        Boolean(state.world.key && (state.world.key.collectedBy || state.world.key.used))
    );
}

function updateGameHUD() {
    if (!state.world) return;
    hudLevelName.textContent = state.world.meta.name;
    hudRopeTag.style.display = state.world.meta.ropeEnabled ? 'inline-flex' : 'none';
    hudRopeTag.classList.toggle('active-rope', state.world.meta.ropeEnabled);
    hudPlayersText.textContent = `${state.players.length} Players`;

    if (!state.world.key) {
        hudKeyTag.classList.add('active-key');
        hudKeyText.textContent = 'Door Open';
    } else if (state.world.exitDoor && state.world.exitDoor.unlocked) {
        hudKeyTag.classList.add('active-key');
        hudKeyText.textContent = 'Door Unlocked';
    } else if (state.world.key.collectedBy) {
        hudKeyTag.classList.add('active-key');
        hudKeyText.textContent = `Key: ${state.world.key.collectedBy.name}`;
    } else {
        hudKeyTag.classList.remove('active-key');
        hudKeyText.textContent = 'Find Key';
    }
}

function triggerHazardReset() {
    if (state.hurtTimer > 0 || state.cleared) return;
    state.hurtTimer = 0.42;
    state.shakeTimer = 0.25;
    soundManager.playHurt();
    network.sendHaptic(null, [80, 40, 80]);
}

function triggerLevelClear() {
    if (state.cleared) return;
    state.cleared = true;
    soundManager.playLevelClear();
    particles.spawnConfetti(WORLD_WIDTH);
    network.sendHaptic(null, [50, 30, 50, 30, 120]);

    if (state.currentLevelDef && !state.isTestMode) {
        markLevelCleared(state.currentLevelDef.id);
    }

    const hasNext = !state.isTestMode && state.currentLevelIndex + 1 < state.currentLevelList.length;
    clearTitle.textContent = hasNext ? 'LEVEL CLEAR!' : 'ALL CLEAR!';
    clearSub.textContent = state.isTestMode
        ? 'Your custom map works! Jump back to the editor or replay.'
        : hasNext
            ? `Completed "${state.world.meta.name}" — ready for the next puzzle!`
            : `Awesome teamwork! You cleared "${state.world.meta.name}"!`;

    btnNextLevel.style.display = hasNext ? 'inline-flex' : 'none';
    setTimeout(() => {
        if (state.cleared && state.screen === 'game') {
            clearModal.classList.add('show');
        }
    }, 550);
}

// ==================== RESPONSIVE CANVAS SCALING ====================
function resizeCanvas() {
    const stage = document.querySelector('.arena-stage');
    if (!stage) return;
    const pad = 24;
    const availW = Math.max(320, stage.clientWidth - pad);
    const availH = Math.max(200, stage.clientHeight - pad);
    const scale = Math.min(availW / WORLD_WIDTH, availH / WORLD_HEIGHT);
    canvas.style.width = `${Math.floor(WORLD_WIDTH * scale)}px`;
    canvas.style.height = `${Math.floor(WORLD_HEIGHT * scale)}px`;
}

window.addEventListener('resize', resizeCanvas);

// ==================== MAIN 60FPS GAME LOOP ====================
let lastTime = performance.now();

function gameLoop(now) {
    const dt = Math.min(0.033, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    state.elapsedTime += dt;

    if (state.screen === 'game' && state.world) {
        updateGame(dt);
        renderGame();
    }

    requestAnimationFrame(gameLoop);
}

function updateGame(dt) {
    particles.update(dt);

    if (state.shakeTimer > 0) {
        state.shakeTimer = Math.max(0, state.shakeTimer - dt);
    }

    if (state.hurtTimer > 0) {
        state.hurtTimer -= dt;
        if (state.hurtTimer <= 0) {
            loadLevel(state.currentLevelDef);
        }
        return;
    }

    if (state.cleared) return;

    const getInput = (slot) => network.getInput(slot);
    const phys = stepPhysics(state.world, state.players, getInput, dt, particles);

    if (state.world.meta.ropeEnabled) {
        solveRopeConstraints(state.players, state.world, state.world.meta.ropeLength);
    }

    const ent = updateEntities(
        state.world,
        state.players,
        dt,
        particles,
        (slot, pattern) => network.sendHaptic(slot, pattern)
    );

    if (ent.keyPicked || ent.doorUnlocked) {
        updateGameHUD();
        network.broadcastLevelState(state.world.meta.name, state.world.meta.ropeEnabled, true);
    }

    if (phys.fellOut || ent.hazardHit) {
        triggerHazardReset();
        return;
    }

    if (ent.levelCleared) {
        triggerLevelClear();
    }
}

function renderGame() {
    ctx.save();

    if (state.shakeTimer > 0) {
        const mag = (state.shakeTimer / 0.25) * 7;
        ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
    }

    const activeCount = Math.max(1, state.players.filter((p) => !p.inDoor).length);
    drawWorld(ctx, state.world, state.players, activeCount, state.elapsedTime);

    if (state.world.meta.ropeEnabled) {
        drawRopes(ctx, state.players, state.world.meta.ropeLength);
    }

    drawPlayers(ctx, state.players);
    particles.draw(ctx);

    if (state.hurtTimer > 0) {
        ctx.fillStyle = `rgba(239, 68, 68, ${Math.min(0.32, state.hurtTimer * 0.8)})`;
        ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    }

    ctx.restore();
}

// ==================== EVENT BINDINGS ====================
document.getElementById('btn-toggle-lobby').addEventListener('click', (e) => {
    const lobby = document.getElementById('lobby');
    const minimized = lobby.classList.toggle('minimized');
    e.currentTarget.textContent = minimized ? 'Show' : 'Hide';
});

countPills.forEach((btn) => {
    btn.addEventListener('click', () => {
        soundManager.playClick();
        setPlayerCount(Number(btn.dataset.count));
    });
});

tabCampaign.addEventListener('click', () => {
    soundManager.playClick();
    state.activeTab = 'campaign';
    renderLevelGrid();
});

tabCustom.addEventListener('click', () => {
    soundManager.playClick();
    state.activeTab = 'custom';
    renderLevelGrid();
});

document.getElementById('btn-play-next').addEventListener('click', () => {
    soundManager.playClick();
    const clearedIds = loadClearedLevels();
    const nextIdx = CAMPAIGN_LEVELS.findIndex((l) => !clearedIds.includes(l.id));
    startLevelFromList(CAMPAIGN_LEVELS, nextIdx >= 0 ? nextIdx : 0, false);
});

document.getElementById('btn-back-menu').addEventListener('click', () => {
    soundManager.playClick();
    showScreen('menu');
});

document.getElementById('btn-reset-level').addEventListener('click', () => {
    soundManager.playClick();
    if (state.currentLevelDef) loadLevel(state.currentLevelDef);
});

document.getElementById('btn-mute-menu').addEventListener('click', () => {
    soundManager.toggleMute();
    updateMuteUI();
});

document.getElementById('btn-mute-game').addEventListener('click', () => {
    soundManager.toggleMute();
    updateMuteUI();
});

btnNextLevel.addEventListener('click', () => {
    soundManager.playClick();
    if (state.currentLevelIndex + 1 < state.currentLevelList.length) {
        startLevelFromList(state.currentLevelList, state.currentLevelIndex + 1, false);
    }
});

document.getElementById('btn-replay-level').addEventListener('click', () => {
    soundManager.playClick();
    if (state.currentLevelDef) loadLevel(state.currentLevelDef);
});

document.getElementById('btn-modal-menu').addEventListener('click', () => {
    soundManager.playClick();
    showScreen('menu');
});

window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape' && state.screen === 'game') {
        showScreen('menu');
    }
});

// ==================== BOOT ====================
network.init();
renderLevelGrid();
updateMuteUI();

// Check if launched directly from Map Editor's "Test Immediately"
const params = new URLSearchParams(window.location.search);
if (params.get('test') === '1') {
    const testLvl = consumeTestLevel();
    if (testLvl) {
        startLevelFromList([testLvl], 0, true);
    }
}

// Expose lightweight state accessor for verification & debugging
window.__chainBuddies = { state, loadLevel, setPlayerCount, startLevelFromList, CAMPAIGN_LEVELS };

requestAnimationFrame(gameLoop);
