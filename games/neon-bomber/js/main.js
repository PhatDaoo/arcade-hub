// Main Orchestrator for Bomber Clash (2-6P Maze Arena)

import { MazeGrid, TILE } from './grid.js';
import { Player, PLAYER_COLORS } from './player.js';
import { BombManager } from './bomb.js';
import { PowerupManager } from './powerups.js';
import { SuddenDeathManager } from './sudden-death.js';
import { BotAI } from './ai.js';
import { ParticleSystem } from './particles.js';
import { inputManager, KEYBOARD_PRESETS } from './input.js';
import { HostNetworkManager } from './network.js';
import { sound } from './sound.js';

// ==================== INLINE SVG HELPERS (ZERO EMOJI) ====================
const SVG_PHONE = `<svg class="ui-icon ui-icon-sm" viewBox="0 0 24 24"><rect x="6" y="2" width="12" height="20" rx="2.5"/><line x1="10" y1="18" x2="14" y2="18"/></svg>`;
const SVG_KB = `<svg class="ui-icon ui-icon-sm" viewBox="0 0 24 24"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="6" y1="9" x2="6.01" y2="9"/><line x1="10" y1="9" x2="10.01" y2="9"/><line x1="14" y1="9" x2="14.01" y2="9"/><line x1="18" y1="9" x2="18.01" y2="9"/><line x1="7" y1="15" x2="17" y2="15"/></svg>`;
const SVG_BOT = `<svg class="ui-icon ui-icon-sm" viewBox="0 0 24 24"><rect x="4" y="7" width="16" height="12" rx="3"/><line x1="12" y1="3" x2="12" y2="7"/><circle cx="9" cy="13" r="1"/><circle cx="15" cy="13" r="1"/></svg>`;
const SVG_BOMB = `<svg class="ui-icon ui-icon-sm" viewBox="0 0 24 24"><circle cx="11" cy="14" r="6.5"/><path d="M15.5 8.5 19 5"/><path d="M18 3v2"/><path d="M21 6h-2"/></svg>`;
const SVG_FIRE = `<svg class="ui-icon ui-icon-sm" viewBox="0 0 24 24"><path d="M12 2c1 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-4.5 2.5-6 .5 1.8 1.5 2.5 2.5 2.5 0-2.5-.5-4.5 0-6.5Z"/></svg>`;
const SVG_SPEED = `<svg class="ui-icon ui-icon-sm" viewBox="0 0 24 24"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`;
const SVG_SHIELD = `<svg class="ui-icon ui-icon-sm" viewBox="0 0 24 24"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/></svg>`;

// ==================== DEFAULT 6-SLOT CONFIGS ====================
function createDefaultSlots() {
    return [
        { slot: 1, type: 'human', name: 'Player 1', colorIndex: 0 },
        { slot: 2, type: 'ai', name: 'Bot 2', colorIndex: 1 },
        { slot: 3, type: 'ai', name: 'Bot 3', colorIndex: 2 },
        { slot: 4, type: 'empty', name: 'Player 4', colorIndex: 3 },
        { slot: 5, type: 'empty', name: 'Player 5', colorIndex: 4 },
        { slot: 6, type: 'empty', name: 'Player 6', colorIndex: 5 }
    ];
}

class BomberClashApp {
    constructor() {
        this.slotConfigs = createDefaultSlots();
        this.phase = 'setup'; // 'setup' | 'countdown' | 'playing' | 'round_over' | 'match_over'

        this.grid = new MazeGrid(13, 11);
        this.bombManager = new BombManager();
        this.powerupManager = new PowerupManager();
        this.suddenDeath = new SuddenDeathManager(60);
        this.botAI = new BotAI();
        this.particles = new ParticleSystem();
        this.players = [];

        this.roundNumber = 1;
        this.roundTime = 0;
        this.countdownTimer = 0;
        this.lastCountdownDigit = 4;
        this.roundOverTimer = 0;
        this.targetScore = 3;
        this.mapSizeOption = 'auto';
        this.ghostRevengeEnabled = true;

        this.shakeTimer = 0;
        this.shakeMagnitude = 0;
        this.toastTimer = null;
        this.hudRefreshTimer = 0;
        this.lastFrameTime = performance.now();

        this.canvas = document.getElementById('game-canvas');
        this.ctx = this.canvas.getContext('2d');

        this.network = new HostNetworkManager({
            getSlotConfigs: () => this.slotConfigs,
            onSlotsChanged: () => {
                this.renderSetupSlots();
                if (this.phase !== 'setup') {
                    for (const p of this.players) {
                        if (inputManager.isPhoneConnected(p.slot) && p.isAI) {
                            p.isAI = false;
                        }
                        this.syncPlayerStatsToPhone(p);
                    }
                }
            }
        });

        this.bindUI();
        this.renderSetupSlots();
        this.network.init();
        requestAnimationFrame((ts) => this.loop(ts));
    }

    bindUI() {
        // Lobby minimize toggle
        const lobbyEl = document.getElementById('lobby');
        const toggleBtn = document.getElementById('toggle-lobby-btn');
        toggleBtn.addEventListener('click', () => {
            const min = lobbyEl.classList.toggle('minimized');
            toggleBtn.textContent = min ? 'Show' : 'Hide';
        });

        // Setup actions
        const mapSizeSel = document.getElementById('map-size-select');
        if (mapSizeSel) {
            mapSizeSel.addEventListener('change', () => this.renderSetupSlots());
        }
        document.getElementById('btn-add-bots').addEventListener('click', () => {
            const emptySlot = this.slotConfigs.find((s) => s.type === 'empty');
            if (emptySlot) {
                emptySlot.type = 'ai';
                emptySlot.name = `Bot ${emptySlot.slot}`;
                this.renderSetupSlots();
                this.network.broadcastPlayersUpdate();
            }
        });

        document.getElementById('btn-reset-slots').addEventListener('click', () => {
            this.slotConfigs = createDefaultSlots();
            // Keep any connected phones as human
            for (const s of this.slotConfigs) {
                if (inputManager.isPhoneConnected(s.slot)) {
                    s.type = 'human';
                    s.name = `Player ${s.slot}`;
                }
            }
            this.renderSetupSlots();
            this.network.broadcastPlayersUpdate();
            this.network.updateLobbyUI();
        });

        document.getElementById('btn-start-match').addEventListener('click', () => {
            this.startMatch();
        });

        // Arena controls
        const muteBtn = document.getElementById('btn-mute');
        muteBtn.addEventListener('click', () => {
            sound.setMuted(!sound.muted);
            muteBtn.textContent = sound.muted ? 'Sound: OFF' : 'Sound: ON';
        });

        document.getElementById('btn-back-setup').addEventListener('click', () => {
            this.returnToSetup();
        });

        document.getElementById('btn-rematch').addEventListener('click', () => {
            this.startMatch();
        });

        document.getElementById('btn-victory-setup').addEventListener('click', () => {
            this.returnToSetup();
        });

        window.addEventListener('keydown', (e) => {
            if (e.code === 'Escape' && this.phase !== 'setup') {
                this.returnToSetup();
            }
        });
    }

    renderSetupSlots() {
        const container = document.getElementById('slots-grid');
        container.innerHTML = '';

        let activeCount = 0;
        for (const cfg of this.slotConfigs) {
            if (cfg.type !== 'empty') activeCount++;
            const color = (PLAYER_COLORS[cfg.colorIndex] || PLAYER_COLORS[0]).fill;
            const phoneConnected = inputManager.isPhoneConnected(cfg.slot);
            const kbPreset = KEYBOARD_PRESETS[cfg.slot];

            const card = document.createElement('div');
            card.className = `slot-card ${cfg.type === 'empty' ? 'empty' : ''}`;
            card.style.borderTopColor = color;

            let deviceHtml = '';
            if (phoneConnected) {
                deviceHtml = `<span class="slot-device-tag phone">${SVG_PHONE} Phone</span>`;
            } else if (cfg.type === 'ai') {
                deviceHtml = `<span class="slot-device-tag">${SVG_BOT} BFS AI</span>`;
            } else if (kbPreset) {
                deviceHtml = `<span class="slot-device-tag">${SVG_KB} ${kbPreset.label.split(' ')[0]}</span>`;
            } else {
                deviceHtml = `<span class="slot-device-tag">${SVG_PHONE} QR Slot</span>`;
            }

            card.innerHTML = `
                <div class="slot-top-row">
                    <span class="slot-badge">
                        <span class="slot-color-dot" style="background:${color}"></span>
                        P${cfg.slot}
                    </span>
                    ${deviceHtml}
                </div>
                <div class="slot-type-bar">
                    <button type="button" class="type-btn ${cfg.type === 'empty' ? 'active' : ''}" data-type="empty">EMPTY</button>
                    <button type="button" class="type-btn human ${cfg.type === 'human' ? 'active' : ''}" data-type="human">HUMAN</button>
                    <button type="button" class="type-btn ai ${cfg.type === 'ai' ? 'active' : ''}" data-type="ai">AI</button>
                </div>
                <input type="text" class="slot-name-input" maxlength="14" value="${this.escapeHtml(cfg.name)}" ${cfg.type === 'empty' ? 'disabled' : ''} />
                <div class="slot-colors">
                    ${PLAYER_COLORS.map(
                        (c, idx) =>
                            `<button type="button" class="color-swatch ${cfg.colorIndex === idx ? 'selected' : ''}" style="background:${c.fill}" data-cidx="${idx}" title="${c.name}"></button>`
                    ).join('')}
                </div>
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
                    this.renderSetupSlots();
                    this.network.broadcastPlayersUpdate();
                });
            });

            const nameInput = card.querySelector('.slot-name-input');
            nameInput.addEventListener('input', () => {
                cfg.name = nameInput.value.trim() || `Player ${cfg.slot}`;
                this.network.broadcastPlayersUpdate();
            });

            card.querySelectorAll('.color-swatch').forEach((sw) => {
                sw.addEventListener('click', () => {
                    cfg.colorIndex = Number(sw.dataset.cidx);
                    this.renderSetupSlots();
                    this.network.broadcastPlayersUpdate();
                    this.network.updateLobbyUI();
                });
            });

            container.appendChild(card);
        }

        const startBtn = document.getElementById('btn-start-match');
        const warningEl = document.getElementById('setup-warning');
        if (activeCount < 2) {
            startBtn.disabled = true;
            warningEl.textContent = 'Select at least 2 active players or bots to start.';
        } else {
            startBtn.disabled = false;
            warningEl.textContent = `${activeCount} players ready (Map: ${this.resolveMapDims(activeCount).label})`;
        }
    }

    resolveMapDims(playerCount) {
        const sel = document.getElementById('map-size-select').value;
        if (sel === '13x11') return { cols: 13, rows: 11, label: '13x11' };
        if (sel === '17x13') return { cols: 17, rows: 13, label: '17x13' };
        return playerCount >= 5 ? { cols: 17, rows: 13, label: '17x13' } : { cols: 13, rows: 11, label: '13x11' };
    }

    startMatch() {
        const activeConfigs = this.slotConfigs.filter((s) => s.type !== 'empty');
        if (activeConfigs.length < 2) return;

        sound.ensureContext();
        this.targetScore = Number(document.getElementById('target-score-select').value);
        this.ghostRevengeEnabled = document.getElementById('ghost-revenge-toggle').checked;
        this.roundNumber = 1;

        const dims = this.resolveMapDims(activeConfigs.length);
        this.grid.generate(dims.cols, dims.rows);
        this.resizeCanvasToGrid();

        // Create Player instances
        this.players = activeConfigs.map((cfg, idx) => {
            const sp = this.grid.spawns[idx % this.grid.spawns.length];
            return new Player({ ...cfg, score: 0 }, sp, this.grid);
        });

        // Switch screens and auto-minimize lobby
        document.getElementById('setup-screen').classList.remove('active');
        document.getElementById('game-screen').classList.add('active');
        document.getElementById('victory-modal').classList.add('hidden');

        const lobbyEl = document.getElementById('lobby');
        const toggleBtn = document.getElementById('toggle-lobby-btn');
        lobbyEl.classList.add('minimized');
        toggleBtn.textContent = 'Show';

        this.startRound();
    }

    resizeCanvasToGrid() {
        // High-res crisp canvas matching map aspect ratio
        const tilePx = this.grid.cols >= 17 ? 64 : 72;
        this.canvas.width = this.grid.cols * tilePx + 32;
        this.canvas.height = this.grid.rows * tilePx + 32;
        this.grid.computeLayout(this.canvas.width, this.canvas.height);
    }

    startRound() {
        const dims = this.resolveMapDims(this.players.length);
        this.grid.generate(dims.cols, dims.rows);
        this.resizeCanvasToGrid();

        this.bombManager.clear();
        this.powerupManager.clear();
        this.particles.clear();
        this.suddenDeath.reset(this.grid);
        this.botAI.reset();

        // Shuffle spawn assignment slightly each round for fairness
        const shuffledSpawns = [...this.grid.spawns.slice(0, Math.max(this.players.length, 4))].sort(
            () => Math.random() - 0.5
        );
        this.players.forEach((p, idx) => {
            const sp = shuffledSpawns[idx % shuffledSpawns.length];
            p.resetForRound(sp, this.grid);
            this.syncPlayerStatsToPhone(p);
        });

        this.roundTime = 0;
        this.phase = 'countdown';
        this.countdownTimer = 2.6;
        this.lastCountdownDigit = 4;

        document.getElementById('canvas-frame').classList.remove('sudden-death-active');
        document.getElementById('round-pill').textContent = `ROUND ${this.roundNumber}`;
        document.getElementById('target-pill').textContent =
            this.targetScore > 0 ? `FIRST TO ${this.targetScore}` : 'ENDLESS';
        this.updateTimerHUD();
        this.renderScoreboard();
    }

    returnToSetup() {
        this.phase = 'setup';
        document.getElementById('game-screen').classList.remove('active');
        document.getElementById('setup-screen').classList.add('active');
        document.getElementById('victory-modal').classList.add('hidden');
        document.getElementById('arena-overlay').classList.add('hidden');
        this.renderSetupSlots();
    }

    showOverlay(bigText, subText) {
        const ov = document.getElementById('arena-overlay');
        document.getElementById('overlay-big').textContent = bigText;
        document.getElementById('overlay-sub').textContent = subText;
        ov.classList.remove('hidden');
    }

    hideOverlay() {
        document.getElementById('arena-overlay').classList.add('hidden');
    }

    showToast(msg) {
        const el = document.getElementById('event-toast');
        el.textContent = msg;
        el.classList.add('show');
        clearTimeout(this.toastTimer);
        this.toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
    }

    triggerShake(magnitude = 6, duration = 0.16) {
        this.shakeMagnitude = Math.max(this.shakeMagnitude, magnitude);
        this.shakeTimer = Math.max(this.shakeTimer, duration);
    }

    syncPlayerStatsToPhone(player) {
        this.network.sendStatsToSlot(player.slot, {
            state: player.state,
            bombs: player.maxBombs,
            fire: player.fireRange,
            speed: player.speedLevel,
            hasKick: player.hasKick,
            hasRemote: player.hasRemote,
            hasShield: player.hasShield,
            score: player.score
        });
    }

    loop(now) {
        const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
        this.lastFrameTime = now;

        if (this.phase !== 'setup') {
            this.updateGame(dt);
            this.renderGame();
        }

        requestAnimationFrame((ts) => this.loop(ts));
    }

    updateGame(dt) {
        if (this.shakeTimer > 0) {
            this.shakeTimer = Math.max(0, this.shakeTimer - dt);
        }

        this.particles.update(dt);
        this.powerupManager.update(dt);

        if (this.phase === 'countdown') {
            this.countdownTimer -= dt;
            const digit = Math.ceil(this.countdownTimer);
            if (digit !== this.lastCountdownDigit && digit >= 1 && digit <= 3) {
                this.lastCountdownDigit = digit;
                sound.playCountdown(false);
                this.showOverlay(String(digit), `ROUND ${this.roundNumber} — GET READY`);
            }
            if (this.countdownTimer <= 0) {
                this.phase = 'playing';
                sound.playCountdown(true);
                this.showOverlay('GO!', 'BLAST THE MAZE');
                setTimeout(() => {
                    if (this.phase === 'playing') this.hideOverlay();
                }, 550);
            }
            return;
        }

        if (this.phase === 'round_over') {
            this.roundOverTimer -= dt;
            if (this.roundOverTimer <= 0) {
                this.roundNumber++;
                this.startRound();
            }
            return;
        }

        if (this.phase !== 'playing') return;

        this.roundTime += dt;
        this.updateTimerHUD();

        // 1. Update players (Human / Bot AI)
        const playerCallbacks = {
            onBombPlaced: (pl) => {
                sound.playBombPlace();
                this.network.sendHapticToSlot(pl.slot, [20]);
            },
            onBombKicked: (pl) => {
                sound.playKick();
                this.network.sendHapticToSlot(pl.slot, [25]);
            },
            onGhostThrow: (pl, bomb) => {
                sound.playBombPlace();
                const pos = this.grid.tileToPixelCenter(bomb.col, bomb.row);
                this.particles.spawnFloatingText(pos.x, pos.y - 12, 'GHOST BOMB!', '#ffffff', '#6d28d9');
            },
            onExplode: (bomb, destroyedSofts) => this.handleExplosion(bomb, destroyedSofts)
        };

        for (const p of this.players) {
            if (p.state === 'dead') continue;
            let input;
            if (p.isAI) {
                input = this.botAI.decide(
                    dt,
                    p,
                    this.grid,
                    this.bombManager,
                    this.powerupManager,
                    this.suddenDeath,
                    this.players
                );
            } else {
                input = inputManager.getInput(p.slot);
            }
            p.update(dt, input.dir, input.bomb, input.special, this.grid, this.bombManager, this.players, playerCallbacks);
        }

        // 2. Update bombs & explosions
        this.bombManager.update(dt, this.grid, this.players, {
            onExplode: (bomb, destroyedSofts) => this.handleExplosion(bomb, destroyedSofts)
        });

        // 3. Sudden Death spiral iron walls
        this.suddenDeath.update(
            dt,
            this.roundTime,
            this.grid,
            () => {
                document.getElementById('canvas-frame').classList.add('sudden-death-active');
                this.showToast('SUDDEN DEATH! IRON WALLS CLOSING IN!');
                sound.playIronSlam();
            },
            (col, row) => {
                this.handleSuddenDeathSlam(col, row);
            }
        );

        // 4. Power-up collection & flame hit checks
        for (const p of this.players) {
            if (p.state !== 'alive') continue;
            const tile = this.grid.pixelToTile(p.x, p.y);

            // Power-up pickup
            const item = this.powerupManager.getAt(tile.col, tile.row);
            if (item) {
                this.powerupManager.removeAt(tile.col, tile.row, false);
                this.powerupManager.applyToPlayer(p, item);
                sound.playPowerup();
                this.particles.spawnFloatingText(p.x, p.y - 24, item.label, '#11141b', item.color);
                this.network.sendHapticToSlot(p.slot, [28]);
                this.syncPlayerStatsToPhone(p);
                this.renderScoreboard();
            }

            // Flame damage
            if (p.invulnTimer <= 0 && this.bombManager.hasFlameAt(tile.col, tile.row)) {
                if (p.hasShield) {
                    p.hasShield = false;
                    p.invulnTimer = 1.25;
                    sound.playShieldBreak();
                    this.particles.spawnShieldShatter(p.x, p.y, this.grid.tileSize);
                    this.particles.spawnFloatingText(p.x, p.y - 24, 'SHIELD BLOCK!', '#ffffff', '#22c55e');
                    this.network.sendHapticToSlot(p.slot, [45, 25, 45]);
                    this.syncPlayerStatsToPhone(p);
                    this.renderScoreboard();
                } else {
                    this.eliminatePlayer(p, false);
                }
            }
        }

        // 5. Burn exposed power-ups in flames (respecting spawnGrace)
        for (const f of this.bombManager.flames) {
            this.powerupManager.removeAt(f.col, f.row, true);
        }

        // 6. Check round win condition
        const alive = this.players.filter((p) => p.state === 'alive');
        if (alive.length <= 1) {
            this.finishRound(alive[0] || null);
        }

        // Periodic HUD refresh
        this.hudRefreshTimer += dt;
        if (this.hudRefreshTimer >= 0.25) {
            this.hudRefreshTimer = 0;
            this.renderScoreboard();
        }
    }

    handleExplosion(bomb, destroyedSofts) {
        sound.playExplosion(bomb.fireRange);
        this.triggerShake(Math.min(10, 4 + bomb.fireRange * 0.8), 0.16);

        const origin = this.grid.tileToPixelCenter(bomb.col, bomb.row);
        this.particles.spawnExplosionSparks(origin.x, origin.y, this.grid.tileSize);

        for (const s of destroyedSofts) {
            const c = this.grid.tileToPixelCenter(s.col, s.row);
            this.particles.spawnBrickDebris(c.x, c.y, this.grid.tileSize);
            this.powerupManager.trySpawn(s.col, s.row, 0.4);
        }

        // Send haptic to nearby players
        for (const p of this.players) {
            if (p.state !== 'alive') continue;
            const pt = this.grid.pixelToTile(p.x, p.y);
            const dist = Math.abs(pt.col - bomb.col) + Math.abs(pt.row - bomb.row);
            if (dist <= 3) {
                this.network.sendHapticToSlot(p.slot, [35]);
            }
        }
    }

    handleSuddenDeathSlam(col, row) {
        sound.playIronSlam();
        this.triggerShake(4, 0.1);
        this.bombManager.removeAt(col, row);
        this.powerupManager.removeAt(col, row, false);

        const center = this.grid.tileToPixelCenter(col, row);
        this.particles.spawnExplosionSparks(center.x, center.y, this.grid.tileSize * 0.7);

        const ts = this.grid.tileSize;
        const ironMinX = col * ts;
        const ironMaxX = (col + 1) * ts;
        const ironMinY = row * ts;
        const ironMaxY = (row + 1) * ts;

        for (const p of this.players) {
            if (p.state !== 'alive') continue;
            const pt = this.grid.pixelToTile(p.x, p.y);
            if (pt.col === col && pt.row === row) {
                this.eliminatePlayer(p, true);
            } else {
                // Prevent hitbox edge from getting permanently trapped in the newly slammed iron tile
                const r = ts * 0.35 + 1;
                if (p.x + r > ironMinX && p.x - r < ironMaxX && p.y + r > ironMinY && p.y - r < ironMaxY) {
                    if (pt.col < col) p.x = ironMinX - r;
                    else if (pt.col > col) p.x = ironMaxX + r;
                    if (pt.row < row) p.y = ironMinY - r;
                    else if (pt.row > row) p.y = ironMaxY + r;
                }
            }
        }
    }

    eliminatePlayer(player, crushedByIron = false) {
        sound.playPlayerEliminated();
        this.triggerShake(8, 0.22);
        this.particles.spawnPlayerBurst(player.x, player.y, player.color, this.grid.tileSize);
        this.particles.spawnFloatingText(
            player.x,
            player.y - 20,
            crushedByIron ? 'CRUSHED!' : 'OUT!',
            '#ffffff',
            '#ef4444'
        );
        this.network.sendHapticToSlot(player.slot, [90, 40, 140]);

        const remainingAlive = this.players.filter((p) => p.state === 'alive' && p.slot !== player.slot).length;
        if (this.ghostRevengeEnabled && remainingAlive >= 2) {
            player.enterGhostMode(this.grid);
            this.showToast(`${player.name} became a Ghost! Throw bombs from the edge!`);
        } else {
            player.state = 'dead';
        }

        this.syncPlayerStatsToPhone(player);
        this.renderScoreboard();
    }

    finishRound(winner) {
        if (winner) {
            winner.score += 1;
            sound.playWin();
            this.syncPlayerStatsToPhone(winner);
            this.showOverlay(`${winner.name} WINS!`, `ROUND ${this.roundNumber} COMPLETE`);
        } else {
            this.showOverlay('DRAW!', `NO SURVIVORS IN ROUND ${this.roundNumber}`);
        }

        this.renderScoreboard();

        if (winner && this.targetScore > 0 && winner.score >= this.targetScore) {
            this.phase = 'match_over';
            if (this.victoryTimerId) clearTimeout(this.victoryTimerId);
            this.victoryTimerId = setTimeout(() => {
                if (this.phase !== 'match_over') return;
                this.hideOverlay();
                this.showVictoryModal(winner);
            }, 1300);
        } else {
            this.phase = 'round_over';
            this.roundOverTimer = 2.4;
        }
    }

    showVictoryModal(winner) {
        const modal = document.getElementById('victory-modal');
        const title = document.getElementById('victory-title');
        const sub = document.getElementById('victory-sub');
        const list = document.getElementById('victory-standings');

        title.textContent = `${winner.name} WINS!`;
        title.style.color = winner.color;
        sub.textContent = `Reached ${winner.score} round wins in ${this.roundNumber} rounds!`;

        const sorted = [...this.players].sort((a, b) => b.score - a.score);
        list.innerHTML = sorted
            .map(
                (p, idx) => `
                <div class="standing-row" style="border-left-color:${p.color}">
                    <span>#${idx + 1} ${this.escapeHtml(p.name)}</span>
                    <span>${p.score} ${p.score === 1 ? 'WIN' : 'WINS'}</span>
                </div>
            `
            )
            .join('');

        modal.classList.remove('hidden');
    }

    updateTimerHUD() {
        const pill = document.getElementById('timer-pill');
        if (!pill) return;
        const remaining = Math.max(0, Math.ceil(this.suddenDeath.triggerSeconds - this.roundTime));
        if (remaining > 0) {
            const mins = String(Math.floor(remaining / 60)).padStart(2, '0');
            const secs = String(remaining % 60).padStart(2, '0');
            pill.textContent = `${mins}:${secs}`;
            pill.classList.toggle('danger', remaining <= 10);
        } else {
            pill.textContent = 'SUDDEN DEATH';
            pill.classList.add('danger');
        }
    }

    renderScoreboard() {
        const list = document.getElementById('scoreboard-list');
        const aliveCounter = document.getElementById('alive-counter');
        if (!list) return;

        const aliveCount = this.players.filter((p) => p.state === 'alive').length;
        aliveCounter.textContent = `${aliveCount}/${this.players.length} ALIVE`;

        const sorted = [...this.players].sort((a, b) => b.score - a.score || a.slot - b.slot);
        list.innerHTML = sorted
            .map((p) => {
                const stateTag =
                    p.state === 'ghost'
                        ? '<span class="score-state-tag ghost">GHOST</span>'
                        : p.state === 'dead'
                          ? '<span class="score-state-tag">OUT</span>'
                          : '';
                const skillChips = [
                    p.hasKick ? '<span class="stat-chip skill">KICK</span>' : '',
                    p.hasRemote ? '<span class="stat-chip skill-remote">REMOTE</span>' : '',
                    p.hasShield ? `<span class="stat-chip skill-shield">${SVG_SHIELD} SHIELD</span>` : ''
                ].join('');

                return `
                    <div class="score-row ${p.state}" style="border-left-color:${p.color}">
                        <div class="score-row-top">
                            <div class="score-name-wrap">
                                <span class="score-status-dot ${p.state}" style="background:${p.color}"></span>
                                <span class="score-name">${this.escapeHtml(p.name)}</span>
                                ${stateTag}
                            </div>
                            <span class="score-pts">${p.score}</span>
                        </div>
                        <div class="score-stats-row">
                            <span class="stat-chip" title="Max Bombs">${SVG_BOMB} ${p.maxBombs}</span>
                            <span class="stat-chip" title="Fire Range">${SVG_FIRE} ${p.fireRange}</span>
                            <span class="stat-chip" title="Speed Level">${SVG_SPEED} ${p.speedLevel}</span>
                            ${skillChips}
                        </div>
                    </div>
                `;
            })
            .join('');
    }

    renderGame() {
        const ctx = this.ctx;
        ctx.save();

        if (this.shakeTimer > 0) {
            const sx = (Math.random() - 0.5) * 2 * this.shakeMagnitude;
            const sy = (Math.random() - 0.5) * 2 * this.shakeMagnitude;
            ctx.translate(sx, sy);
        }

        // 1. Matte tabletop floor, walls, and sudden death warnings
        this.grid.draw(ctx, this.suddenDeath.warnings);

        // 2. Power-ups
        this.powerupManager.draw(ctx, this.grid);

        // 3. Bombs & flames
        this.bombManager.draw(ctx, this.grid);

        // 4. Players (sort by Y so overlapping looks natural)
        const drawOrder = [...this.players].sort((a, b) => a.y - b.y);
        for (const p of drawOrder) {
            p.draw(ctx, this.grid);
        }

        // 5. Particles & floating text
        this.particles.draw(ctx);

        ctx.restore();
    }

    escapeHtml(str) {
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }
}

window.addEventListener('DOMContentLoaded', () => {
    new BomberClashApp();
});
