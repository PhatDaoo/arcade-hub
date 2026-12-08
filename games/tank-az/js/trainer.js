// Neuroevolution & Imitation Learning Trainer for AZ Tank 4P (100% Client-Side JS)

import { Maze } from './maze.js';
import { resolveTankVsTankCollisions, stepBulletWithRicochet, hasLineOfSight } from './physics.js';
import { ParticleSystem } from './particles.js';
import { TANK_COLORS, Tank, Bullet } from './tank.js';
import { PowerUpCrate, checkLaserHitsTank } from './powerups.js';
import { AIController } from './ai.js';
import {
    NeuralNet,
    NN_TOPOLOGY,
    saveBrainState,
    loadBrainState,
    clearBrainState
} from './neural-net.js';
import { extractSensors, drawTankSensors } from './neural-sensors.js';

const FIXED_DT = 1 / 60;
const ARENA_W = 960;
const ARENA_H = 600;
const BOUT_MAX_TIME = 15.0;

function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
}

function normalizeAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
}

class SimulationBout {
    constructor(participants, simAI, opts = {}) {
        // participants: [{ name, type: 'neural' | 'heuristic', aiLevel, brain, genome, colorIndex }]
        this.simAI = simAI;
        this.simAI.reset();
        this.simAI.recordDebug = Boolean(opts.recordDebug);

        this.maze = new Maze(8, 5, ARENA_W, ARENA_H);
        const spawns = this.maze.pickSpawnCells(participants.length);
        this.particles = new ParticleSystem();
        this.bullets = [];
        this.crates = [];
        this.mines = [];
        this.laserBeams = [];
        this.crateTimer = 3.2;
        this.elapsed = 0;
        this.graceTimer = -1;
        this.finished = false;
        this.winnerTank = null;

        this.participants = participants;
        this.tanks = participants.map((p, idx) => {
            const tank = new Tank(
                {
                    slot: idx + 1,
                    name: p.name,
                    type: 'ai',
                    aiLevel: p.type === 'neural' ? 'neural' : p.aiLevel || 'hard',
                    brain: p.type === 'neural' ? p.brain : null,
                    color: TANK_COLORS[p.colorIndex !== undefined ? p.colorIndex : idx % TANK_COLORS.length]
                },
                spawns[idx]
            );
            return tank;
        });

        // Per-tank tracking for fitness & unique maze exploration
        this.trackers = this.tanks.map((t) => ({
            lastX: t.x,
            lastY: t.y,
            visitedCells: new Set([this.cellKey(t.x, t.y)]),
            fitness: 0,
            kills: 0,
            selfKills: 0,
            crates: 0
        }));
    }

    cellKey(x, y) {
        const c = this.maze.worldToCell(x, y);
        return c.row * 100 + c.col;
    }

    spawnCrate() {
        if (this.crates.length >= 2) return;
        for (let attempt = 0; attempt < 15; attempt++) {
            const col = Math.floor(Math.random() * this.maze.cols);
            const row = Math.floor(Math.random() * this.maze.rows);
            const pos = this.maze.cellCenter(col, row);
            const nearTank = this.tanks.some(
                (t) => t.alive && Math.hypot(t.x - pos.x, t.y - pos.y) < this.maze.cellSize * 0.8
            );
            if (!nearTank) {
                this.crates.push(new PowerUpCrate(pos.x, pos.y));
                break;
            }
        }
    }

    detonateFrag(ownerSlot, x, y, count = 12) {
        for (let i = 0; i < count; i++) {
            const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.15;
            this.bullets.push(
                new Bullet(ownerSlot, x, y, angle, {
                    speed: 295,
                    radius: 3.1,
                    maxAge: 2.0,
                    color: '#aa00ff',
                    leftShooter: true
                })
            );
        }
    }

    destroyTank(victim, killerSlot) {
        if (!victim.alive) return;
        victim.alive = false;
        victim.weapon = null;
        this.particles.spawnTankExplosion(victim.x, victim.y, victim.color.fill);

        const vIdx = victim.slot - 1;
        if (killerSlot === victim.slot) {
            this.trackers[vIdx].fitness -= 150;
            this.trackers[vIdx].selfKills++;
        } else if (killerSlot >= 1 && killerSlot <= this.tanks.length) {
            const kIdx = killerSlot - 1;
            this.trackers[kIdx].fitness += 280;
            this.trackers[kIdx].kills++;
        }
    }

    step(dt = FIXED_DT, onFrameSample = null) {
        if (this.finished) return;

        this.elapsed += dt;
        this.crateTimer -= dt;
        if (this.crateTimer <= 0) {
            this.spawnCrate();
            this.crateTimer = 4.8;
        }
        for (const c of this.crates) c.update(dt);

        // 1. Update tanks & shape fitness
        for (let i = 0; i < this.tanks.length; i++) {
            const tank = this.tanks[i];
            if (!tank.alive) continue;

            const tr = this.trackers[i];
            const prevX = tank.x;
            const prevY = tank.y;
            const input = this.simAI.computeInput(tank, this.tanks, this.bullets, this.maze, dt, this.crates);

            if (onFrameSample) {
                onFrameSample(tank, input, this);
            }

            const meta = this.simAI.getLastSensorMeta(tank.slot);
            const preBankStatus = meta ? meta.bankShotStatus : 0;

            tank.update(dt, input, this.maze, this.bullets, this.mines, this.laserBeams, this.particles, {
                onShoot: () => {
                    if (this.participants[i].type === 'neural') {
                        if (preBankStatus > 0) tr.fitness += 8;
                        else if (preBankStatus < 0) tr.fitness -= 12;
                    }
                },
                onLaserFire: (shooter, points) => {
                    for (const other of this.tanks) {
                        if (!other.alive) continue;
                        if (checkLaserHitsTank(points, other, other.slot === shooter.slot).hit) {
                            this.destroyTank(other, shooter.slot);
                        }
                    }
                }
            });

            // Crate pickup
            for (let cIdx = this.crates.length - 1; cIdx >= 0; cIdx--) {
                const c = this.crates[cIdx];
                if (!c.alive) continue;
                if (Math.hypot(tank.x - c.x, tank.y - c.y) < tank.radius + c.radius) {
                    c.alive = false;
                    this.crates.splice(cIdx, 1);
                    tank.equipWeapon(c.weaponKey);
                    tr.fitness += 30;
                    tr.crates++;
                }
            }

            // Dense Navigation, Anti-Reverse & Anti-Wall-Scraping Fitness
            const dx = tank.x - prevX;
            const dy = tank.y - prevY;
            const actualMoved = Math.hypot(dx, dy);
            const forwardDisp = dx * Math.cos(tank.angle) + dy * Math.sin(tank.angle);
            tr.lastX = tank.x;
            tr.lastY = tank.y;

            // 1) Reward forward progress along BFS corridor waypoint
            if (meta && meta.waypointPos) {
                const wx = meta.waypointPos.x - prevX;
                const wy = meta.waypointPos.y - prevY;
                const wLen = Math.hypot(wx, wy);
                if (wLen > 4) {
                    const wpProgress = (dx * wx + dy * wy) / wLen;
                    if (forwardDisp > 0 && wpProgress > 0) {
                        tr.fitness += wpProgress * 0.28;
                    }
                }
            }

            // 2) Penalize driving backward unless dodging an urgent incoming bullet
            if (forwardDisp < -15 * dt && !(meta && meta.bulletUrgency > 0.25)) {
                tr.fitness -= 0.35;
            }

            // 3) Penalize scraping/ramming walls or stalling in place
            const intendedSpeed = input.up ? tank.moveSpeed : input.down ? tank.reverseSpeed : 0;
            if (intendedSpeed > 0 && actualMoved < intendedSpeed * dt * 0.55) {
                tr.fitness -= 0.50;
            } else if (actualMoved < 10 * dt) {
                tr.fitness -= 0.30;
            }

            // 4) Forward-only maze exploration bonus
            if (forwardDisp >= 0) {
                const ck = this.cellKey(tank.x, tank.y);
                if (!tr.visitedCells.has(ck)) {
                    tr.visitedCells.add(ck);
                    tr.fitness += 20;
                }
            }

            // 5) Reward aiming at a visible enemy
            for (const other of this.tanks) {
                if (!other.alive || other.slot === tank.slot) continue;
                if (hasLineOfSight(tank.x, tank.y, other.x, other.y, this.maze)) {
                    const aim = Math.atan2(other.y - tank.y, other.x - tank.x);
                    if (Math.abs(normalizeAngle(aim - tank.angle)) < 0.25) {
                        tr.fitness += 0.40;
                        break;
                    }
                }
            }
        }

        resolveTankVsTankCollisions(this.tanks);

        // 2. Update Proximity Mines
        for (let i = this.mines.length - 1; i >= 0; i--) {
            const m = this.mines[i];
            if (!m.alive) {
                this.mines.splice(i, 1);
                continue;
            }
            m.update(dt);
            if (m.isArmed()) {
                const triggered = this.tanks.some(
                    (t) => t.alive && Math.hypot(t.x - m.x, t.y - m.y) < m.triggerRadius + t.radius * 0.5
                );
                if (triggered) {
                    m.alive = false;
                    this.mines.splice(i, 1);
                    for (const t of this.tanks) {
                        if (t.alive && Math.hypot(t.x - m.x, t.y - m.y) < 54) {
                            this.destroyTank(t, m.ownerSlot);
                        }
                    }
                    this.detonateFrag(m.ownerSlot, m.x, m.y, 10);
                }
            }
        }

        // 3. Update Bullets
        for (let i = this.bullets.length - 1; i >= 0; i--) {
            const b = this.bullets[i];
            if (!b.alive) {
                this.bullets.splice(i, 1);
                continue;
            }

            b.age += dt;
            if (b.age >= b.maxAge) {
                this.bullets.splice(i, 1);
                if (b.isSpecial === 'FRAG') {
                    this.detonateFrag(b.ownerSlot, b.x, b.y, 12);
                }
                continue;
            }

            if (b.isSpecial === 'HOMING') {
                b.steerTowardsTarget(dt, this.tanks, this.maze, this.particles);
            }

            stepBulletWithRicochet(b, dt, this.maze);

            // Mine hit
            for (let mIdx = this.mines.length - 1; mIdx >= 0; mIdx--) {
                const m = this.mines[mIdx];
                if (m.alive && Math.hypot(b.x - m.x, b.y - m.y) < b.radius + m.radius) {
                    b.alive = false;
                    m.alive = false;
                    this.mines.splice(mIdx, 1);
                    this.bullets.splice(i, 1);
                    for (const t of this.tanks) {
                        if (t.alive && Math.hypot(t.x - m.x, t.y - m.y) < 54) {
                            this.destroyTank(t, m.ownerSlot);
                        }
                    }
                    this.detonateFrag(m.ownerSlot, m.x, m.y, 10);
                    break;
                }
            }
            if (!b.alive) continue;

            if (!b.leftShooter) {
                const shooter = this.tanks.find((t) => t.slot === b.ownerSlot);
                if (!shooter || !shooter.alive) {
                    b.leftShooter = true;
                } else {
                    const dist = Math.hypot(b.x - shooter.x, b.y - shooter.y);
                    if (dist > shooter.radius + b.radius + 3 || b.bounces > 0 || b.age > 0.14) {
                        b.leftShooter = true;
                    }
                }
            }

            for (const tank of this.tanks) {
                if (!tank.alive) continue;
                if (tank.slot === b.ownerSlot && !b.leftShooter) continue;
                if (Math.hypot(b.x - tank.x, b.y - tank.y) < tank.radius + b.radius) {
                    b.alive = false;
                    this.bullets.splice(i, 1);
                    if (b.isSpecial === 'FRAG') {
                        this.detonateFrag(b.ownerSlot, b.x, b.y, 12);
                    }
                    this.destroyTank(tank, b.ownerSlot);
                    break;
                }
            }
        }

        for (let i = this.laserBeams.length - 1; i >= 0; i--) {
            this.laserBeams[i].update(dt);
            if (this.laserBeams[i].life <= 0) this.laserBeams.splice(i, 1);
        }
        this.particles.update(dt);

        // 4. Check Bout End Conditions
        const living = this.tanks.filter((t) => t.alive);
        if (this.graceTimer < 0 && living.length <= 1) {
            this.graceTimer = 1.2;
        } else if (this.graceTimer >= 0) {
            this.graceTimer -= dt;
            if (living.length === 0 && this.graceTimer > 0.4) {
                this.graceTimer = 0.4;
            }
            if (this.graceTimer <= 0) {
                this.conclude();
            }
        }

        if (!this.finished && this.elapsed >= BOUT_MAX_TIME) {
            this.conclude();
        }
    }

    conclude() {
        this.finished = true;
        const living = this.tanks.filter((t) => t.alive);
        if (living.length === 1) {
            this.winnerTank = living[0];
            const tr = this.trackers[this.winnerTank.slot - 1];
            // Only grant round victory bonus if tank actually moved or scored a kill
            if (tr.kills > 0 || tr.visitedCells.size >= 3) {
                tr.fitness += 140;
            }
        }
    }

    commitScoresToGenomes() {
        for (let i = 0; i < this.participants.length; i++) {
            const p = this.participants[i];
            if (p.type !== 'neural' || !p.genome) continue;
            const tr = this.trackers[i];
            p.genome.fitnessSum += tr.fitness;
            p.genome.boutsPlayed += 1;
            p.genome.kills += tr.kills;
            p.genome.selfKills += tr.selfKills;
            p.genome.crates += tr.crates;
            if (this.winnerTank && this.winnerTank.slot === i + 1) {
                p.genome.wins += 1;
            }
        }
    }
}

export class NeuralTrainer {
    constructor(callbacks = {}) {
        this.onBrainUpdated = callbacks.onBrainUpdated || (() => {});
        this.onStatsUpdated = callbacks.onStatsUpdated || (() => {});
        this.onStatusMessage = callbacks.onStatusMessage || (() => {});

        this.popSize = 20;
        this.eliteCount = 4;
        this.tournamentK = 3;

        this.simAI = new AIController();
        this.generation = 0;
        this.bestFitness = 0;
        this.avgFitness = 0;
        this.totalMatches = 0;
        this.history = [];
        this.championBrain = null;
        this.championValScore = -Infinity;

        this.isTraining = false;
        this.speedMode = '10x'; // '1x' | '10x' | '50x'
        this.showSensors = true;

        this.population = [];
        this.schedule = [];
        this.boutIndex = 0;
        this.activeBout = null;
        this.lastBenchmark = null;

        this.initFromStorage();
    }

    initFromStorage() {
        const saved = loadBrainState();
        if (saved && saved.brain) {
            this.generation = saved.generation;
            this.bestFitness = saved.bestFitness;
            this.avgFitness = saved.avgFitness;
            this.totalMatches = saved.totalMatches;
            this.history = saved.history || [];
            this.championBrain = saved.brain.clone();
            this.seedPopulationFromBrain(this.championBrain);
        } else {
            this.generation = 0;
            this.bestFitness = 0;
            this.avgFitness = 0;
            this.totalMatches = 0;
            this.history = [];
            this.population = Array.from({ length: this.popSize }, () => this.createGenome(new NeuralNet(NN_TOPOLOGY)));
            this.championBrain = this.population[0].brain.clone();
        }
        this.buildGenerationSchedule();
    }

    createGenome(brain) {
        return {
            brain,
            fitnessSum: 0,
            boutsPlayed: 0,
            fitness: 0,
            kills: 0,
            wins: 0,
            selfKills: 0,
            crates: 0
        };
    }

    seedPopulationFromBrain(seedBrain) {
        this.population = [];
        for (let i = 0; i < this.popSize; i++) {
            const b = seedBrain.clone();
            if (i >= 1 && i <= 5) {
                b.mutate(0.15, 0.12);
            } else if (i >= 6 && i <= 11) {
                b.mutate(0.22, 0.28);
            } else if (i >= 12) {
                b.mutate(0.35, 0.45);
            }
            this.population.push(this.createGenome(b));
        }
    }

    buildGenerationSchedule() {
        this.population.forEach((g) => {
            g.fitnessSum = 0;
            g.boutsPlayed = 0;
            g.fitness = 0;
            g.kills = 0;
            g.wins = 0;
            g.selfKills = 0;
            g.crates = 0;
        });

        // Shuffle indices so pairings vary every generation
        const order = Array.from({ length: this.popSize }, (_, i) => i);
        for (let i = order.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [order[i], order[j]] = [order[j], order[i]];
        }

        this.schedule = [];

        // 5 Bouts of 4 Neural Genomes FFA (every genome in popSize=20 plays once)
        for (let b = 0; b < 5; b++) {
            const slice = order.slice(b * 4, b * 4 + 4);
            this.schedule.push(
                slice.map((gIdx, slotIdx) => ({
                    name: `NN-${gIdx + 1}`,
                    type: 'neural',
                    brain: this.population[gIdx].brain,
                    genome: this.population[gIdx],
                    colorIndex: slotIdx
                }))
            );
        }

        // 5 Mixed Sparring Bouts (3 Neural Genomes vs 1 Heuristic Bot)
        const sparLevel = this.generation < 4 ? 'normal' : 'hard';
        for (let b = 0; b < 5; b++) {
            const gA = this.population[order[(b * 3) % this.popSize]];
            const gB = this.population[order[(b * 3 + 1) % this.popSize]];
            const gC = this.population[order[(b * 3 + 2) % this.popSize]];
            this.schedule.push([
                { name: 'NN-A', type: 'neural', brain: gA.brain, genome: gA, colorIndex: 1 },
                { name: 'NN-B', type: 'neural', brain: gB.brain, genome: gB, colorIndex: 2 },
                { name: 'NN-C', type: 'neural', brain: gC.brain, genome: gC, colorIndex: 3 },
                { name: `Spar-${sparLevel.toUpperCase()}`, type: 'heuristic', aiLevel: sparLevel, colorIndex: 0 }
            ]);
        }

        this.boutIndex = 0;
        this.startNextBout();
    }

    evaluateValidationScore(brain) {
        const valAI = new AIController();
        const sparLevel = this.generation < 4 ? 'normal' : 'hard';
        let totalScore = 0;

        for (let r = 0; r < 3; r++) {
            const bout = new SimulationBout(
                [
                    { name: 'Val-NN', type: 'neural', brain, colorIndex: 5 },
                    { name: 'Val-Bot', type: 'heuristic', aiLevel: sparLevel, colorIndex: 0 }
                ],
                valAI,
                { recordDebug: false }
            );
            for (let t = 0; t < BOUT_MAX_TIME * 60 && !bout.finished; t++) {
                bout.step(FIXED_DT);
            }
            if (!bout.finished) bout.conclude();

            const tr = bout.trackers[0];
            totalScore += tr.fitness + (bout.winnerTank && bout.winnerTank.slot === 1 ? 180 : 0);
        }
        return totalScore / 3;
    }

    startNextBout() {
        const participants = this.schedule[this.boutIndex];
        this.activeBout = new SimulationBout(participants, this.simAI, {
            recordDebug: this.showSensors
        });
    }

    selectTournamentParent() {
        let best = null;
        for (let i = 0; i < this.tournamentK; i++) {
            const cand = this.population[Math.floor(Math.random() * this.population.length)];
            if (!best || cand.fitness > best.fitness) {
                best = cand;
            }
        }
        return best;
    }

    evolveGeneration() {
        // Compute normalized fitness across bouts played
        let sumFitness = 0;
        for (const g of this.population) {
            g.fitness = g.boutsPlayed > 0 ? g.fitnessSum / g.boutsPlayed : 0;
            sumFitness += g.fitness;
        }
        this.population.sort((a, b) => b.fitness - a.fitness);

        const genBest = this.population[0];
        this.avgFitness = sumFitness / this.population.length;
        this.generation += 1;

        // Validate top 2 elites across 3 independent 1v1 bouts to prevent single-lucky-seed lock-in
        let bestValCand = genBest;
        let bestValScore = -Infinity;
        for (let i = 0; i < Math.min(2, this.population.length); i++) {
            const sc = this.evaluateValidationScore(this.population[i].brain);
            if (sc > bestValScore) {
                bestValScore = sc;
                bestValCand = this.population[i];
            }
        }

        if (Number.isFinite(this.championValScore)) {
            this.championValScore *= 0.985;
        }
        if (bestValScore >= this.championValScore || this.generation === 1) {
            this.championValScore = bestValScore;
            this.championBrain = bestValCand.brain.clone();
        }
        this.bestFitness = Math.max(this.bestFitness, genBest.fitness);

        this.history.push({
            gen: this.generation,
            best: Number(genBest.fitness.toFixed(1)),
            avg: Number(this.avgFitness.toFixed(1))
        });
        if (this.history.length > 100) this.history.shift();

        const meta = {
            generation: this.generation,
            bestFitness: this.bestFitness,
            avgFitness: this.avgFitness,
            totalMatches: this.totalMatches,
            history: this.history,
            brain: this.championBrain
        };
        saveBrainState(meta);
        this.onBrainUpdated(this.championBrain, meta);

        // Next Generation: Elites + Champion mutants + 1 random immigrant + Crossover offspring
        const nextPop = [];
        for (let i = 0; i < this.eliteCount; i++) {
            nextPop.push(this.createGenome(this.population[i].brain.clone()));
        }
        nextPop.push(this.createGenome(this.championBrain.clone().mutate(0.08, 0.1)));
        nextPop.push(this.createGenome(this.championBrain.clone().mutate(0.16, 0.22)));
        nextPop.push(this.createGenome(new NeuralNet(NN_TOPOLOGY)));

        const mutRate = this.generation < 10 ? 0.16 : 0.11;
        const mutSigma = this.generation < 10 ? 0.24 : 0.16;

        while (nextPop.length < this.popSize) {
            const p1 = this.selectTournamentParent();
            const p2 = this.selectTournamentParent();
            const childBrain = NeuralNet.crossover(p1.brain, p2.brain).mutate(mutRate, mutSigma);
            nextPop.push(this.createGenome(childBrain));
        }

        this.population = nextPop;
        this.buildGenerationSchedule();
        this.onStatsUpdated(this.getSnapshot());
    }

    stepTrainingFrame() {
        if (!this.isTraining || !this.activeBout) return;

        const targetSteps = this.speedMode === '1x' ? 1 : this.speedMode === '10x' ? 10 : 50;
        const frameBudgetMs = 12;
        const tStart = performance.now();

        this.simAI.recordDebug = this.showSensors || this.speedMode === '1x';

        for (let s = 0; s < targetSteps; s++) {
            this.activeBout.step(FIXED_DT);

            if (this.activeBout.finished) {
                this.activeBout.commitScoresToGenomes();
                this.totalMatches += 1;
                this.boutIndex += 1;

                if (this.boutIndex >= this.schedule.length) {
                    this.evolveGeneration();
                } else {
                    this.startNextBout();
                }
            }

            if (s > 0 && performance.now() - tStart > frameBudgetMs) {
                break;
            }
        }

        this.onStatsUpdated(this.getSnapshot());
    }

    // Run N full generations asynchronously in chunks so UI never freezes
    stepGenerationsAsync(count = 5, onDone = () => {}) {
        const wasTraining = this.isTraining;
        this.isTraining = false;

        const targetGen = this.generation + count;
        this.onStatusMessage(`⚡ Evolving ${count} generations in turbo mode...`);

        const chunk = () => {
            const chunkStart = performance.now();
            while (this.generation < targetGen && performance.now() - chunkStart < 28) {
                if (!this.activeBout) this.startNextBout();
                this.activeBout.step(FIXED_DT);
                if (this.activeBout.finished) {
                    this.activeBout.commitScoresToGenomes();
                    this.totalMatches += 1;
                    this.boutIndex += 1;
                    if (this.boutIndex >= this.schedule.length) {
                        this.evolveGeneration();
                    } else {
                        this.startNextBout();
                    }
                }
            }

            this.onStatsUpdated(this.getSnapshot());
            if (this.generation < targetGen) {
                setTimeout(chunk, 0);
            } else {
                this.onStatusMessage(`✅ Completed +${count} generations (Gen ${this.generation}, Best: ${this.bestFitness.toFixed(0)})`);
                this.isTraining = wasTraining;
                onDone();
            }
        };

        setTimeout(chunk, 0);
    }

    // Class-Balanced Supervised Imitation Learning from Hard Heuristic Bot
    runWarmStart(bouts = 4, epochs = 22) {
        const samples = [];
        const teacherAI = new AIController();
        let recordedFrames = 0;

        for (let b = 0; b < bouts; b++) {
            const participants = [0, 1, 2, 3].map((idx) => ({
                name: `Teacher-${idx + 1}`,
                type: 'heuristic',
                aiLevel: 'hard',
                colorIndex: idx
            }));

            const prevPositions = {};
            const bout = new SimulationBout(participants, teacherAI, { recordDebug: false });
            for (let tick = 0; tick < 600 && !bout.finished; tick++) {
                bout.step(FIXED_DT, (tank, input, bRef) => {
                    const prev = prevPositions[tank.slot];
                    const movedDist = prev ? Math.hypot(tank.x - prev.x, tank.y - prev.y) : 10;
                    prevPositions[tank.slot] = { x: tank.x, y: tank.y };
                    const wasStuck = movedDist < 18 * FIXED_DT;

                    // Record every 3rd frame or any shooting frame
                    if (tick % 3 === 0 || input.shoot) {
                        const { features } = extractSensors(
                            tank,
                            bRef.tanks,
                            bRef.bullets,
                            bRef.maze,
                            bRef.crates,
                            false,
                            wasStuck
                        );
                        const target = new Float32Array([
                            input.up ? 0.9 : input.down ? -0.75 : 0,
                            input.right ? 0.85 : input.left ? -0.85 : 0,
                            input.shoot ? 0.95 : -0.8
                        ]);
                        recordedFrames++;

                        // Oversample firing frames 6x to fix shoot/non-shoot class imbalance
                        const copies = input.shoot ? 6 : 1;
                        for (let c = 0; c < copies; c++) {
                            samples.push({ features, target });
                        }
                    }
                });
            }
        }

        const net = new NeuralNet(NN_TOPOLOGY);
        let firstLoss = 0;
        let finalLoss = 0;

        for (let ep = 0; ep < epochs; ep++) {
            // Shuffle samples
            for (let i = samples.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [samples[i], samples[j]] = [samples[j], samples[i]];
            }

            let epochLoss = 0;
            for (let i = 0; i < samples.length; i++) {
                epochLoss += net.trainStep(samples[i].features, samples[i].target, 0.008);
            }
            epochLoss /= Math.max(1, samples.length);
            if (ep === 0) firstLoss = epochLoss;
            finalLoss = epochLoss;
        }

        this.championBrain = net.clone();
        this.championValScore = -Infinity;
        this.generation = Math.max(1, this.generation);
        this.seedPopulationFromBrain(this.championBrain);
        this.buildGenerationSchedule();

        const meta = {
            generation: this.generation,
            bestFitness: this.bestFitness,
            avgFitness: this.avgFitness,
            totalMatches: this.totalMatches,
            history: this.history,
            brain: this.championBrain
        };
        saveBrainState(meta);
        this.onBrainUpdated(this.championBrain, meta);
        this.onStatsUpdated(this.getSnapshot());
        this.onStatusMessage(
            `🎓 Warm-Start complete (${recordedFrames} frames, MSE ${firstLoss.toFixed(3)} → ${finalLoss.toFixed(3)})`
        );

        return { samples: recordedFrames, firstLoss, finalLoss };
    }

    // Ensure at least a starter brain exists if user launches NEURAL slot before visiting AI Lab
    ensureStarterBrain() {
        const saved = loadBrainState();
        if (saved && saved.brain) {
            this.championBrain = saved.brain;
            return this.championBrain;
        }
        this.runWarmStart(2, 12);
        return this.championBrain;
    }

    // 1v1 Benchmark: Champion Neural Tank vs Hard Heuristic Bot
    runBenchmark(rounds = 8) {
        const benchAI = new AIController();
        let wins = 0;
        let losses = 0;
        let draws = 0;

        for (let r = 0; r < rounds; r++) {
            const bout = new SimulationBout(
                [
                    { name: 'Neural-Champ', type: 'neural', brain: this.championBrain, colorIndex: 5 },
                    { name: 'Hard-Bot', type: 'heuristic', aiLevel: 'hard', colorIndex: 0 }
                ],
                benchAI,
                { recordDebug: false }
            );

            for (let t = 0; t < BOUT_MAX_TIME * 60 && !bout.finished; t++) {
                bout.step(FIXED_DT);
            }
            if (!bout.finished) bout.conclude();

            if (bout.winnerTank && bout.winnerTank.slot === 1) wins++;
            else if (bout.winnerTank && bout.winnerTank.slot === 2) losses++;
            else draws++;
        }

        const winRate = Math.round((wins / rounds) * 100);
        this.lastBenchmark = { wins, losses, draws, rounds, winRate };
        this.onStatsUpdated(this.getSnapshot());
        this.onStatusMessage(
            `⚔️ Benchmark vs Hard Bot (${rounds} rounds): ${wins}W - ${losses}L - ${draws}D (${winRate}% Win Rate)`
        );
        return this.lastBenchmark;
    }

    importBrainJSON(parsedObj) {
        let brainPayload = parsedObj;
        let gen = this.generation;
        let bestFit = this.bestFitness;
        let history = this.history;

        if (parsedObj && parsedObj.brain) {
            brainPayload = parsedObj.brain;
            if (Number.isFinite(parsedObj.generation)) gen = parsedObj.generation;
            if (Number.isFinite(parsedObj.bestFitness)) bestFit = parsedObj.bestFitness;
            if (Array.isArray(parsedObj.history)) history = parsedObj.history;
        }

        const net = NeuralNet.fromJSON(brainPayload);
        this.championBrain = net;
        this.championValScore = -Infinity;
        this.generation = Math.max(1, gen);
        this.bestFitness = bestFit;
        this.history = history;
        this.seedPopulationFromBrain(this.championBrain);
        this.buildGenerationSchedule();

        const meta = {
            generation: this.generation,
            bestFitness: this.bestFitness,
            avgFitness: this.avgFitness,
            totalMatches: this.totalMatches,
            history: this.history,
            brain: this.championBrain
        };
        saveBrainState(meta);
        this.onBrainUpdated(this.championBrain, meta);
        this.onStatsUpdated(this.getSnapshot());
        this.onStatusMessage(`📂 Imported Neural Brain (Gen ${this.generation}) successfully!`);
    }

    exportBrainJSON() {
        return {
            version: 1,
            topology: NN_TOPOLOGY,
            generation: this.generation,
            bestFitness: this.bestFitness,
            avgFitness: this.avgFitness,
            totalMatches: this.totalMatches,
            history: this.history,
            brain: this.championBrain.toJSON()
        };
    }

    resetBrain() {
        clearBrainState();
        this.lastBenchmark = null;
        this.championValScore = -Infinity;
        this.initFromStorage();
        this.onBrainUpdated(this.championBrain, {
            generation: 0,
            bestFitness: 0,
            avgFitness: 0,
            totalMatches: 0
        });
        this.onStatsUpdated(this.getSnapshot());
        this.onStatusMessage('🗑 Reset Neural Brain to random Gen 0 weights.');
    }

    getSnapshot() {
        const bKills = this.activeBout
            ? this.activeBout.trackers.reduce((acc, tr) => acc + tr.kills, 0)
            : 0;
        return {
            generation: this.generation,
            bestFitness: this.bestFitness,
            avgFitness: this.avgFitness,
            totalMatches: this.totalMatches,
            boutIndex: this.boutIndex + 1,
            boutTotal: this.schedule.length,
            boutKills: bKills,
            history: this.history,
            benchmark: this.lastBenchmark
        };
    }

    drawTrainingArena(ctx) {
        if (!this.activeBout) return;
        const bout = this.activeBout;

        ctx.save();
        ctx.clearRect(0, 0, ARENA_W, ARENA_H);
        ctx.fillStyle = '#dfe3e8';
        ctx.fillRect(0, 0, ARENA_W, ARENA_H);

        bout.maze.draw(ctx);
        bout.particles.drawFloorDecals(ctx);

        for (const m of bout.mines) m.draw(ctx);
        for (const c of bout.crates) c.draw(ctx);
        for (const lb of bout.laserBeams) lb.draw(ctx);
        for (const b of bout.bullets) b.draw(ctx);

        if (this.showSensors && bout.tanks[0] && bout.tanks[0].alive) {
            const dbg = this.simAI.getLastSensorDebug(bout.tanks[0].slot);
            if (dbg) {
                drawTankSensors(ctx, bout.tanks[0], dbg);
            }
        }

        for (const tank of bout.tanks) {
            tank.draw(ctx, bout.maze);
        }
        bout.particles.drawTopParticles(ctx);

        // Training HUD Pill inside Canvas
        ctx.fillStyle = 'rgba(15, 18, 22, 0.82)';
        ctx.fillRect(14, 10, 390, 28);
        ctx.strokeStyle = '#00e5ff';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(14, 10, 390, 28);

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 12px "Segoe UI", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(
            `GEN ${this.generation}  |  BOUT ${this.boutIndex + 1}/${this.schedule.length}  |  ${this.speedMode.toUpperCase()}  |  ${bout.elapsed.toFixed(1)}s`,
            24,
            28
        );

        ctx.restore();
    }

    drawNetworkVisualizer(ctx) {
        const w = ctx.canvas.width;
        const h = ctx.canvas.height;
        ctx.clearRect(0, 0, w, h);

        ctx.fillStyle = '#12151a';
        ctx.fillRect(0, 0, w, h);

        // Pick Tank 0's active brain if alive in bout, else champion
        let net = this.championBrain;
        if (this.activeBout && this.activeBout.participants[0] && this.activeBout.participants[0].brain) {
            net = this.activeBout.participants[0].brain;
        }
        if (!net) return;

        const layers = net.layerSizes;
        const padX = 32;
        const padY = 18;
        const layerSpacing = (w - padX * 2) / (layers.length - 1);

        // Precompute node coordinates
        const positions = layers.map((count, lIdx) => {
            const x = padX + lIdx * layerSpacing;
            const availH = h - padY * 2;
            const stepY = count > 1 ? availH / (count - 1) : 0;
            return Array.from({ length: count }, (_, nIdx) => ({
                x,
                y: count === 1 ? h / 2 : padY + nIdx * stepY
            }));
        });

        // Draw strong connections
        ctx.lineWidth = 0.85;
        for (let l = 0; l < net.weights.length; l++) {
            const inSize = layers[l];
            const outSize = layers[l + 1];
            const weights = net.weights[l];
            const srcPos = positions[l];
            const dstPos = positions[l + 1];

            for (let j = 0; j < outSize; j++) {
                const rowOffset = j * inSize;
                for (let i = 0; i < inSize; i++) {
                    const weight = weights[rowOffset + i];
                    if (Math.abs(weight) < 0.22) continue;
                    const alpha = Math.min(0.65, Math.abs(weight) * 0.35);
                    ctx.strokeStyle = weight >= 0 ? `rgba(118, 214, 62, ${alpha})` : `rgba(255, 82, 82, ${alpha})`;
                    ctx.beginPath();
                    ctx.moveTo(srcPos[i].x, srcPos[i].y);
                    ctx.lineTo(dstPos[j].x, dstPos[j].y);
                    ctx.stroke();
                }
            }
        }

        // Draw nodes lit by live activation values
        const outLabels = ['THR', 'STR', 'FIR'];
        for (let l = 0; l < layers.length; l++) {
            const act = net.lastActivations[l];
            const pts = positions[l];
            const radius = l === 0 ? 3.2 : l === layers.length - 1 ? 7 : 4.2;

            for (let i = 0; i < pts.length; i++) {
                const val = act ? clamp(act[i], -1, 1) : 0;
                const intensity = Math.round(Math.abs(val) * 210);
                ctx.fillStyle =
                    val >= 0
                        ? `rgb(${40 + Math.round(intensity * 0.3)}, ${60 + intensity}, 80)`
                        : `rgb(${60 + intensity}, 50, 60)`;

                ctx.strokeStyle = '#000';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.arc(pts[i].x, pts[i].y, radius, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();

                if (l === layers.length - 1) {
                    ctx.fillStyle = '#e0e0e0';
                    ctx.font = 'bold 10px "Segoe UI", sans-serif';
                    ctx.textAlign = 'left';
                    ctx.textBaseline = 'middle';
                    ctx.fillText(`${outLabels[i]} ${val.toFixed(1)}`, pts[i].x + 10, pts[i].y);
                }
            }
        }
    }

    drawFitnessChart(ctx) {
        const w = ctx.canvas.width;
        const h = ctx.canvas.height;
        ctx.clearRect(0, 0, w, h);

        ctx.fillStyle = '#12151a';
        ctx.fillRect(0, 0, w, h);

        const padL = 38;
        const padR = 12;
        const padT = 20;
        const padB = 22;
        const plotW = w - padL - padR;
        const plotH = h - padT - padB;

        // Grid lines
        ctx.strokeStyle = 'rgba(255,255,255,0.08)';
        ctx.lineWidth = 1;
        for (let i = 0; i <= 3; i++) {
            const y = padT + (plotH * i) / 3;
            ctx.beginPath();
            ctx.moveTo(padL, y);
            ctx.lineTo(w - padR, y);
            ctx.stroke();
        }

        if (this.history.length === 0) {
            ctx.fillStyle = '#8b949e';
            ctx.font = 'bold 12px "Segoe UI", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('Run Evolution or +5 Gens to plot learning curve', w / 2, h / 2);
            return;
        }

        let minVal = Infinity;
        let maxVal = -Infinity;
        for (const pt of this.history) {
            if (pt.avg < minVal) minVal = pt.avg;
            if (pt.best < minVal) minVal = pt.best;
            if (pt.best > maxVal) maxVal = pt.best;
            if (pt.avg > maxVal) maxVal = pt.avg;
        }
        if (maxVal - minVal < 20) {
            maxVal += 10;
            minVal -= 10;
        }

        const toX = (idx) =>
            this.history.length === 1 ? padL + plotW / 2 : padL + (idx / (this.history.length - 1)) * plotW;
        const toY = (val) => padT + plotH - ((val - minVal) / (maxVal - minVal)) * plotH;

        // Avg Fitness curve (Cyan)
        ctx.strokeStyle = '#00e5ff';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        this.history.forEach((pt, idx) => {
            const x = toX(idx);
            const y = toY(pt.avg);
            if (idx === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        });
        ctx.stroke();

        // Best Fitness curve (Green)
        ctx.strokeStyle = '#76d63e';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        this.history.forEach((pt, idx) => {
            const x = toX(idx);
            const y = toY(pt.best);
            if (idx === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        });
        ctx.stroke();

        // Axis labels & Legend
        ctx.fillStyle = '#9aa0a6';
        ctx.font = 'bold 10px "Segoe UI", sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(Math.round(maxVal), padL - 4, padT + 4);
        ctx.fillText(Math.round(minVal), padL - 4, padT + plotH);

        ctx.textAlign = 'left';
        ctx.fillStyle = '#76d63e';
        ctx.fillText('● Best', padL + 4, 12);
        ctx.fillStyle = '#00e5ff';
        ctx.fillText('● Avg', padL + 52, 12);
    }
}
