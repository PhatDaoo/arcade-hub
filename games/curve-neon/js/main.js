// CURVE CLASH — Main Fixed-Timestep 60fps Game Loop, Setup Screen, Round & Score Manager

import { inputManager, KEYBOARD_PRESETS } from './input.js';
import { Player, ARCADE_COLORS } from './player.js';
import { CollisionArena } from './collision.js';
import { PowerupManager } from './powerups.js';
import { BotAI } from './ai.js';
import { ParticleSystem } from './particles.js';
import { soundManager } from './sound.js';
import { HostNetworkManager } from './network.js';

const ARENA_WIDTH = 1280;
const ARENA_HEIGHT = 720;
const FIXED_DT = 1 / 60;
const COUNTDOWN_SECONDS = 3.0;
const ROUND_END_DELAY = 2.4;

const SVG_PHONE = '<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="2" width="12" height="20" rx="2.5"/><line x1="10" y1="18" x2="14" y2="18"/></svg>';
const SVG_BOT = '<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="8" width="16" height="12" rx="2.5"/><line x1="12" y1="4" x2="12" y2="8"/><circle cx="9.5" cy="14" r="1.2"/><circle cx="14.5" cy="14" r="1.2"/></svg>';
const SVG_KEY = '<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="6" width="20" height="12" rx="2"/><line x1="6" y1="10" x2="6" y2="10"/><line x1="10" y1="10" x2="10" y2="10"/><line x1="14" y1="10" x2="14" y2="10"/><line x1="18" y1="10" x2="18" y2="10"/><line x1="8" y1="14" x2="16" y2="14"/></svg>';

class CurveClashGame {
    constructor() {
        this.canvas = document.getElementById('game-canvas');
        this.ctx = this.canvas.getContext('2d');
        this.canvasFrame = document.getElementById('canvas-frame');

        this.collisionArena = new CollisionArena(ARENA_WIDTH, ARENA_HEIGHT);
        this.powerups = new PowerupManager(ARENA_WIDTH, ARENA_HEIGHT);
        this.particles = new ParticleSystem();

        // 8-slot configuration
        this.slotConfigs = this._createDefaultSlots();
        this.players = [];

        // Match settings
        this.targetScoreMode = 'auto';
        this.targetScore = 20;
        this.powerupsEnabled = true;
        this.showAIRays = false;

        // State machine: 'setup' | 'countdown' | 'playing' | 'round_over' | 'match_over'
        this.state = 'setup';
        this.roundNumber = 1;
        this.stateTimer = 0;
        this.lastCountdownDigit = 4;
        this.elapsedTime = 0;
        this.phoneSyncTimer = 0;
        this.toastTimer = 0;

        // Fixed-timestep loop state
        this.accumulator = 0;
        this.lastFrameTime = performance.now();

        // WebRTC Host Manager
        this.network = new HostNetworkManager({
            getSlotConfigs: () => this.slotConfigs,
            onSlotsChanged: () => this.renderSetupSlots()
        });

        this._bindUI();
        this.renderSetupSlots();
        this.network.init();
        this.network.updateLobbyUI();

        requestAnimationFrame((t) => this._loop(t));
    }

    _createDefaultSlots() {
        const slots = [];
        for (let i = 1; i <= 8; i++) {
            let type = 'empty';
            let name = `Player ${i}`;
            if (i === 1) {
                type = 'human';
                name = 'Player 1';
            } else if (i === 2 || i === 3) {
                type = 'ai';
                name = `Bot ${i}`;
            }
            slots.push({
                slot: i,
                type,
                name,
                colorIndex: i - 1
            });
        }
        return slots;
    }

    _bindUI() {
        const lobbyEl = document.getElementById('lobby');
        const toggleLobbyBtn = document.getElementById('toggle-lobby-btn');
        toggleLobbyBtn.addEventListener('click', () => {
            lobbyEl.classList.toggle('minimized');
            toggleLobbyBtn.textContent = lobbyEl.classList.contains('minimized') ? 'Show' : 'Hide';
        });

        document.getElementById('target-score-select').addEventListener('change', (e) => {
            this.targetScoreMode = e.target.value;
            this._updateSetupStartButton();
        });
        document.getElementById('powerups-toggle').addEventListener('change', (e) => {
            this.powerupsEnabled = e.target.checked;
        });

        document.getElementById('btn-add-bots').addEventListener('click', () => {
            soundManager.playClick();
            const emptySlot = this.slotConfigs.find((s) => s.type === 'empty');
            if (emptySlot) {
                emptySlot.type = 'ai';
                emptySlot.name = `Bot ${emptySlot.slot}`;
                this.renderSetupSlots();
                this.network.broadcastPlayersUpdate();
            }
        });

        document.getElementById('btn-reset-slots').addEventListener('click', () => {
            soundManager.playClick();
            const taken = this.network.getTakenSlots();
            this.slotConfigs = this._createDefaultSlots();
            for (const slotNum of taken) {
                const cfg = this.slotConfigs.find((s) => s.slot === slotNum);
                if (cfg) {
                    cfg.type = 'human';
                    cfg.name = `Player ${slotNum}`;
                }
            }
            this.renderSetupSlots();
            this.network.broadcastPlayersUpdate();
            this.network.updateLobbyUI();
        });

        document.getElementById('btn-start-match').addEventListener('click', () => {
            soundManager.init();
            soundManager.playClick();
            this.startMatch();
        });

        document.getElementById('btn-toggle-rays').addEventListener('click', (e) => {
            this.showAIRays = !this.showAIRays;
            e.target.textContent = `AI Rays: ${this.showAIRays ? 'ON' : 'OFF'}`;
        });

        document.getElementById('btn-mute').addEventListener('click', (e) => {
            const muted = soundManager.toggleMute();
            e.target.textContent = muted ? 'Sound: OFF' : 'Sound: ON';
        });

        document.getElementById('btn-back-setup').addEventListener('click', () => {
            this.returnToSetup();
        });

        document.getElementById('btn-rematch').addEventListener('click', () => {
            soundManager.playClick();
            this.startMatch();
        });
        document.getElementById('btn-victory-setup').addEventListener('click', () => {
            soundManager.playClick();
            this.returnToSetup();
        });

        window.addEventListener('keydown', (e) => {
            if (e.code === 'Escape' && this.state !== 'setup') {
                this.returnToSetup();
            } else if (e.code === 'Space' && this.state === 'round_over') {
                this.startRound();
            }
        });
    }

    renderSetupSlots() {
        const grid = document.getElementById('slots-grid');
        grid.innerHTML = '';
        const takenPhones = this.network.getTakenSlots();

        for (const cfg of this.slotConfigs) {
            const colorHex = ARCADE_COLORS[cfg.colorIndex].hex;
            const isPhone = takenPhones.includes(cfg.slot);
            const kbLabel = KEYBOARD_PRESETS[cfg.slot]?.label || 'Phone';

            const card = document.createElement('div');
            card.className = `slot-card ${cfg.type === 'empty' ? 'empty' : ''}`;
            card.style.borderTopColor = colorHex;

            const deviceHtml = isPhone
                ? `${SVG_PHONE} PHONE`
                : cfg.type === 'ai'
                    ? `${SVG_BOT} BOT`
                    : `${SVG_KEY} ${kbLabel}`;

            const topRow = document.createElement('div');
            topRow.className = 'slot-top-row';
            topRow.innerHTML = `
                <div class="slot-badge">
                    <span class="slot-color-dot" style="background:${colorHex}"></span>
                    P${cfg.slot}
                </div>
                <span class="slot-device-tag ${isPhone ? 'phone' : ''}">${deviceHtml}</span>
            `;

            const typeBar = document.createElement('div');
            typeBar.className = 'slot-type-bar';
            ['empty', 'human', 'ai'].forEach((t) => {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = `type-btn ${cfg.type === t ? `active ${t}` : ''}`;
                btn.textContent = t === 'empty' ? 'OFF' : t === 'human' ? 'HUMAN' : 'AI';
                btn.addEventListener('click', () => {
                    soundManager.playClick();
                    cfg.type = t;
                    if (t !== 'human' && inputManager.isPhoneConnected(cfg.slot)) {
                        this.network.kickSlot(cfg.slot);
                    }
                    if (t === 'ai' && cfg.name.startsWith('Player ')) {
                        cfg.name = `Bot ${cfg.slot}`;
                    } else if (t === 'human' && cfg.name.startsWith('Bot ')) {
                        cfg.name = `Player ${cfg.slot}`;
                    }
                    this.renderSetupSlots();
                    this.network.broadcastPlayersUpdate();
                });
                typeBar.appendChild(btn);
            });

            const nameInput = document.createElement('input');
            nameInput.type = 'text';
            nameInput.className = 'slot-name-input';
            nameInput.maxLength = 14;
            nameInput.value = cfg.name;
            nameInput.disabled = cfg.type === 'empty';
            nameInput.addEventListener('input', (e) => {
                cfg.name = e.target.value.trim() || `Player ${cfg.slot}`;
                this.network.broadcastPlayersUpdate();
            });

            const colorsWrap = document.createElement('div');
            colorsWrap.className = 'slot-colors';
            ARCADE_COLORS.forEach((c, idx) => {
                const sw = document.createElement('button');
                sw.type = 'button';
                sw.className = `color-swatch ${cfg.colorIndex === idx ? 'selected' : ''}`;
                sw.style.backgroundColor = c.hex;
                sw.title = c.name;
                sw.addEventListener('click', () => {
                    cfg.colorIndex = idx;
                    this.renderSetupSlots();
                    this.network.broadcastPlayersUpdate();
                    this.network.updateLobbyUI();
                });
                colorsWrap.appendChild(sw);
            });

            card.appendChild(topRow);
            card.appendChild(typeBar);
            card.appendChild(nameInput);
            card.appendChild(colorsWrap);
            grid.appendChild(card);
        }

        this._updateSetupStartButton();
    }

    _updateSetupStartButton() {
        const activeCount = this.slotConfigs.filter((s) => s.type !== 'empty').length;
        const warnEl = document.getElementById('setup-warning');
        const startBtn = document.getElementById('btn-start-match');

        if (activeCount < 2) {
            warnEl.textContent = 'Need at least 2 players (or AI bots) to start!';
            warnEl.style.color = '#f87171';
            startBtn.disabled = true;
        } else {
            const target = this._computeTargetScore(activeCount);
            warnEl.textContent =
                target > 0
                    ? `Ready: ${activeCount} players | Target ${target} pts`
                    : `Ready: ${activeCount} players | Endless mode`;
            warnEl.style.color = '#9aa4b8';
            startBtn.disabled = false;
        }
    }

    _computeTargetScore(playerCount) {
        if (this.targetScoreMode === 'auto') {
            return Math.max(10, (playerCount - 1) * 10);
        }
        return Number(this.targetScoreMode) || 0;
    }

    startMatch() {
        const activeConfigs = this.slotConfigs.filter((s) => s.type !== 'empty');
        if (activeConfigs.length < 2) return;

        this.players = activeConfigs.map((cfg) => new Player(cfg));
        this.targetScore = this._computeTargetScore(this.players.length);
        this.roundNumber = 0;

        const lobbyEl = document.getElementById('lobby');
        const toggleBtn = document.getElementById('toggle-lobby-btn');
        lobbyEl.classList.add('minimized');
        toggleBtn.textContent = 'Show';

        document.getElementById('setup-screen').classList.remove('active');
        document.getElementById('game-screen').classList.add('active');
        document.getElementById('victory-modal').classList.add('hidden');
        document.getElementById('target-pill').textContent =
            this.targetScore > 0 ? `TARGET: ${this.targetScore} PTS` : 'ENDLESS MODE';

        this.startRound();
    }

    returnToSetup() {
        this.state = 'setup';
        document.getElementById('game-screen').classList.remove('active');
        document.getElementById('setup-screen').classList.add('active');
        document.getElementById('victory-modal').classList.add('hidden');
        for (const slot of this.network.getTakenSlots()) {
            this.network.sendPlayerState(slot, { alive: true, score: 0, reversed: false, effects: [] });
        }
        this.renderSetupSlots();
    }

    startRound() {
        this.roundNumber += 1;
        this.collisionArena.clear();
        this.particles.clear();
        this.powerups.reset(this.powerupsEnabled);

        this._spawnPlayersSafely();

        this.state = 'countdown';
        this.stateTimer = COUNTDOWN_SECONDS;
        this.lastCountdownDigit = 4;

        document.getElementById('round-pill').textContent = `ROUND ${this.roundNumber}`;
        this.canvasFrame.classList.remove('wall-wrap-active');
        this._showOverlay('3', 'AIM YOUR ARROW - TRAILS START SOON');
        this.renderScoreboard();
        this._syncAllPhones();
    }

    _spawnPlayersSafely() {
        const margin = 120;
        const count = this.players.length;
        const centerX = ARENA_WIDTH / 2;
        const centerY = ARENA_HEIGHT / 2;

        const rx = ARENA_WIDTH * 0.34;
        const ry = ARENA_HEIGHT * 0.34;
        const baseOffset = Math.random() * Math.PI * 2;

        const indices = Array.from({ length: count }, (_, i) => i);
        for (let i = indices.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [indices[i], indices[j]] = [indices[j], indices[i]];
        }

        this.players.forEach((p, idx) => {
            const posIndex = indices[idx];
            const theta = baseOffset + (Math.PI * 2 * posIndex) / count;
            const jitterX = (Math.random() - 0.5) * 70;
            const jitterY = (Math.random() - 0.5) * 55;
            const x = Math.max(margin, Math.min(ARENA_WIDTH - margin, centerX + Math.cos(theta) * rx + jitterX));
            const y = Math.max(margin, Math.min(ARENA_HEIGHT - margin, centerY + Math.sin(theta) * ry + jitterY));
            const angleToCenter = Math.atan2(centerY - y, centerX - x);
            const angle = angleToCenter + (Math.random() - 0.5) * 0.9;
            p.resetForRound(x, y, angle);
        });
    }

    _showOverlay(bigText, subText) {
        const overlay = document.getElementById('arena-overlay');
        document.getElementById('overlay-big').textContent = bigText;
        document.getElementById('overlay-sub').textContent = subText;
        overlay.classList.remove('hidden');
    }

    _hideOverlay() {
        document.getElementById('arena-overlay').classList.add('hidden');
    }

    _showToast(text, borderColor = '#f59e0b') {
        const toast = document.getElementById('event-toast');
        toast.textContent = text;
        toast.style.borderColor = borderColor;
        toast.classList.add('show');
        this.toastTimer = 2.0;
    }

    _getSteerForPlayer(player) {
        if (player.isAI) {
            return BotAI.computeSteer(player, this.collisionArena, this.powerups.orbs);
        }
        return inputManager.getSteer(player.slot);
    }

    _eliminatePlayer(player) {
        if (!player.alive) return;
        player.alive = false;

        soundManager.playCrash();
        this.particles.spawnCrash(player.x, player.y, player.color);
        this.network.sendHapticToSlot(player.slot, [90, 40, 130]);

        for (const other of this.players) {
            if (other.alive) {
                other.score += 1;
            }
        }

        this.renderScoreboard();
        this._syncAllPhones();

        const alivePlayers = this.players.filter((p) => p.alive);
        if (alivePlayers.length <= 1) {
            this._finishRound(alivePlayers[0] || null);
        }
    }

    _finishRound(survivor) {
        if (this.targetScore > 0) {
            const sorted = [...this.players].sort((a, b) => b.score - a.score);
            const leader = sorted[0];
            const second = sorted[1];
            if (leader.score >= this.targetScore && (!second || leader.score > second.score)) {
                this.state = 'match_over';
                this._hideOverlay();
                soundManager.playMatchWin();
                this._showVictoryModal(leader, sorted);
                return;
            }
        }

        this.state = 'round_over';
        this.stateTimer = ROUND_END_DELAY;
        soundManager.playRoundWin();

        if (survivor) {
            this._showOverlay(`${survivor.name}`, 'ROUND SURVIVOR! (PRESS SPACE)');
        } else {
            this._showOverlay('DRAW!', 'ALL PLAYERS CRASHED (PRESS SPACE)');
        }
    }

    _showVictoryModal(winner, sorted) {
        const modal = document.getElementById('victory-modal');
        const titleEl = document.getElementById('victory-title');
        const subEl = document.getElementById('victory-sub');
        const standingsEl = document.getElementById('victory-standings');

        titleEl.textContent = `${winner.name} WINS!`;
        titleEl.style.color = winner.color;
        subEl.textContent = `Reached ${winner.score} points (Target ${this.targetScore}) in ${this.roundNumber} rounds!`;

        const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        standingsEl.innerHTML = sorted
            .map(
                (p, idx) => `
                <div class="standing-row" style="border-left-color:${p.color}">
                    <span>#${idx + 1} ${esc(p.name)}</span>
                    <span style="color:${p.color}">${p.score} pts</span>
                </div>
            `
            )
            .join('');

        modal.classList.remove('hidden');
    }

    _syncAllPhones() {
        for (const p of this.players) {
            if (p.isAI) continue;
            this.network.sendPlayerState(p.slot, {
                alive: p.alive,
                score: p.score,
                reversed: p.hasEffect('reverse'),
                effects: p.getActiveEffectsList()
            });
        }
    }

    renderScoreboard() {
        const listEl = document.getElementById('scoreboard-list');
        const aliveCount = this.players.filter((p) => p.alive).length;
        document.getElementById('alive-counter').textContent = `${aliveCount}/${this.players.length} ALIVE`;

        const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        const sorted = [...this.players].sort((a, b) => b.score - a.score || a.slot - b.slot);
        listEl.innerHTML = sorted
            .map((p) => {
                const pct = this.targetScore > 0 ? Math.min(100, (p.score / this.targetScore) * 100) : 0;
                const effectsHtml = p
                    .getActiveEffectsList()
                    .map((e) => `<span class="eff-badge ${e.category}">${e.tag} ${e.remaining}s</span>`)
                    .join('');
                return `
                    <div class="score-row ${p.alive ? '' : 'dead'}" style="border-left-color:${p.color}">
                        <div class="score-row-top">
                            <div class="score-name-wrap">
                                <span class="score-status-dot ${p.alive ? '' : 'dead'}" style="background:${p.color}"></span>
                                <span class="score-name">${esc(p.name)}</span>
                            </div>
                            <span class="score-pts">${p.score}</span>
                        </div>
                        ${
                            this.targetScore > 0
                                ? `<div class="score-bar-track"><div class="score-bar-fill" style="width:${pct}%;background:${p.color}"></div></div>`
                                : ''
                        }
                        ${effectsHtml ? `<div class="score-effects">${effectsHtml}</div>` : ''}
                    </div>
                `;
            })
            .join('');
    }

    _updateFixed(dt) {
        this.elapsedTime += dt;

        if (this.toastTimer > 0) {
            this.toastTimer -= dt;
            if (this.toastTimer <= 0) {
                document.getElementById('event-toast').classList.remove('show');
            }
        }

        this.particles.update(dt);

        if (this.state === 'countdown') {
            this.stateTimer -= dt;
            const digit = Math.ceil(this.stateTimer);
            if (digit !== this.lastCountdownDigit && digit >= 1) {
                this.lastCountdownDigit = digit;
                soundManager.playCountdownBeep(false);
                this._showOverlay(String(digit), 'AIM YOUR ARROW - TRAILS START SOON');
            }

            for (const p of this.players) {
                const steer = p.isAI ? 0 : inputManager.getSteer(p.slot);
                p.updateCountdown(dt, steer);
            }

            if (this.stateTimer <= 0) {
                this.state = 'playing';
                soundManager.playCountdownBeep(true);
                this._hideOverlay();
            }
            return;
        }

        if (this.state === 'playing') {
            let anyWallWrap = false;

            for (const p of this.players) {
                if (!p.alive) continue;

                const steer = this._getSteerForPlayer(p);
                const result = p.update(dt, steer, ARENA_WIDTH, ARENA_HEIGHT);

                if (p.hasEffect('wallWrap')) {
                    anyWallWrap = true;
                }

                if (result.hitWall) {
                    this._eliminatePlayer(p);
                    if (this.state !== 'playing') break;
                    continue;
                }

                if (
                    result.canCollideTrail &&
                    this.collisionArena.checkTrailCollision(
                        p.x,
                        p.y,
                        p.angle,
                        p.getCurrentRadius(),
                        p.hasEffect('wallWrap')
                    )
                ) {
                    this._eliminatePlayer(p);
                    if (this.state !== 'playing') break;
                    continue;
                }

                if (result.shouldDrawTrail) {
                    this.collisionArena.drawSegment(
                        p.prevX,
                        p.prevY,
                        p.x,
                        p.y,
                        p.getCurrentRadius() * 2,
                        p.color
                    );
                }
            }

            this.canvasFrame.classList.toggle('wall-wrap-active', anyWallWrap);
            if (this.state !== 'playing') return;

            this.powerups.update(dt, this.players, this.collisionArena, this.particles, (picker, orb, affected) => {
                soundManager.playPowerup(orb.category);
                this._showToast(`${picker.name} activated ${orb.label}!`, orb.color);

                if (orb.type === 'reverse') {
                    for (const victim of affected) {
                        if (!victim.isAI) {
                            this.network.sendHapticToSlot(victim.slot, [45, 35, 45, 35, 90]);
                        }
                    }
                } else if (!picker.isAI) {
                    this.network.sendHapticToSlot(picker.slot, [30]);
                }

                this.renderScoreboard();
                this._syncAllPhones();
            });

            this.phoneSyncTimer += dt;
            if (this.phoneSyncTimer >= 0.16) {
                this.phoneSyncTimer = 0;
                this.renderScoreboard();
                this._syncAllPhones();
            }
            return;
        }

        if (this.state === 'round_over') {
            this.stateTimer -= dt;
            if (this.stateTimer <= 0) {
                this.startRound();
            }
        }
    }

    _render() {
        if (this.state === 'setup') return;

        const ctx = this.ctx;
        ctx.clearRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

        // Warm matte tabletop board surface
        ctx.fillStyle = '#f2efe6';
        ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

        // Subtle clean tabletop grid
        ctx.strokeStyle = 'rgba(20, 24, 34, 0.065)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let x = 64; x < ARENA_WIDTH; x += 64) {
            ctx.moveTo(x, 0);
            ctx.lineTo(x, ARENA_HEIGHT);
        }
        for (let y = 64; y < ARENA_HEIGHT; y += 64) {
            ctx.moveTo(0, y);
            ctx.lineTo(ARENA_WIDTH, y);
        }
        ctx.stroke();

        // Blit crisp matte trails
        this.collisionArena.renderTrails(ctx);

        // Optional AI sensor rays
        if (this.showAIRays && this.state === 'playing') {
            BotAI.renderSensors(ctx, this.players);
        }

        // Arcade power-up tokens
        this.powerups.render(ctx, this.elapsedTime);

        // Player pawn heads (and directional arrows during countdown)
        const isCountdown = this.state === 'countdown';
        for (const p of this.players) {
            p.renderHead(ctx, isCountdown, this.elapsedTime);
        }

        // Confetti & ring particles
        this.particles.render(ctx, ARENA_WIDTH, ARENA_HEIGHT);
    }

    _loop(now) {
        const rawDt = (now - this.lastFrameTime) / 1000;
        this.lastFrameTime = now;
        const clampedDt = Math.min(rawDt, 0.05);

        if (this.state !== 'setup') {
            this.accumulator += clampedDt;
            while (this.accumulator >= FIXED_DT) {
                this._updateFixed(FIXED_DT);
                this.accumulator -= FIXED_DT;
            }
            this._render();
        }

        requestAnimationFrame((t) => this._loop(t));
    }
}

window.addEventListener('DOMContentLoaded', () => {
    window.curveClashGame = new CurveClashGame();
});
