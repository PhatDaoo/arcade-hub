// Smart Bot AI Controller for AZ Tank (Supports Easy / Normal / Hard + Self-Learning Neural Net)

import { hasLineOfSight } from './physics.js';
import { computeBouncingLaserPath, checkLaserHitsTank } from './powerups.js';
import { extractSensors } from './neural-sensors.js';
import { loadBrainState } from './neural-net.js';

function normalizeAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
}

export class AIController {
    constructor() {
        this.stateBySlot = {};
        this.championBrain = null;
        this.championMeta = {
            generation: 0,
            bestFitness: 0,
            avgFitness: 0,
            totalMatches: 0
        };
        this.brainLoadedOnce = false;
        this.lastSensorDebug = {};
        this.lastSensorMeta = {};
        this.recordDebug = false;
    }

    reset() {
        this.stateBySlot = {};
        this.lastSensorDebug = {};
        this.lastSensorMeta = {};
    }

    setChampionBrain(net, meta = {}) {
        this.championBrain = net || null;
        this.brainLoadedOnce = true;
        this.championMeta = {
            generation: Number(meta.generation) || 0,
            bestFitness: Number(meta.bestFitness) || 0,
            avgFitness: Number(meta.avgFitness) || 0,
            totalMatches: Number(meta.totalMatches) || 0
        };
    }

    getChampionBrain() {
        if (!this.brainLoadedOnce) {
            this.brainLoadedOnce = true;
            const saved = loadBrainState();
            if (saved && saved.brain) {
                this.championBrain = saved.brain;
                this.championMeta = {
                    generation: saved.generation,
                    bestFitness: saved.bestFitness,
                    avgFitness: saved.avgFitness,
                    totalMatches: saved.totalMatches
                };
            }
        }
        return this.championBrain;
    }

    getChampionMeta() {
        this.getChampionBrain();
        return this.championMeta;
    }

    getLastSensorDebug(slot) {
        return this.lastSensorDebug[slot] || null;
    }

    getLastSensorMeta(slot) {
        return this.lastSensorMeta[slot] || null;
    }

    computeNeuralInput(tank, brain, allTanks, bullets, maze, dt, crates = []) {
        const input = {
            up: false,
            down: false,
            left: false,
            right: false,
            shoot: false,
            steerMode: 'classic',
            vecX: 0,
            vecY: 0
        };

        if (!this.stateBySlot[tank.slot]) {
            this.stateBySlot[tank.slot] = {
                shootTimer: 0,
                stuckTimer: 0,
                reverseTimer: 0,
                lastX: tank.x,
                lastY: tank.y,
                lastTriedMove: false,
                stuckFrames: 0,
                neuralFirePulse: false
            };
        }
        const st = this.stateBySlot[tank.slot];

        const safeDt = dt > 0 ? dt : 1 / 60;
        const movedDist = Math.hypot(tank.x - st.lastX, tank.y - st.lastY);
        const blockedNow = st.lastTriedMove && movedDist < 30 * safeDt;
        st.stuckFrames = blockedNow ? Math.min(60, st.stuckFrames + 1) : Math.max(0, st.stuckFrames - 2);
        const wasStuck = st.stuckFrames >= 6;
        st.lastX = tank.x;
        st.lastY = tank.y;

        const { features, debug, waypointPos, frontDist, bulletUrgency } = extractSensors(
            tank,
            allTanks,
            bullets,
            maze,
            crates,
            this.recordDebug || Boolean(tank.brain),
            wasStuck
        );

        if (debug) {
            this.lastSensorDebug[tank.slot] = debug;
        }
        this.lastSensorMeta[tank.slot] = {
            waypointPos,
            frontDist,
            bulletUrgency,
            bankShotStatus: features[16],
            wasStuck
        };

        const out = brain.forward(features);

        input.up = out[0] > 0.15;
        input.down = out[0] < -0.38;
        input.left = out[1] < -0.15;
        input.right = out[1] > 0.15;
        st.lastTriedMove = input.up || input.down;

        const wantsFire = out[2] > 0.25;
        if (wantsFire) {
            if (tank.weapon && tank.weapon.id === 'GATLING') {
                input.shoot = true;
            } else if (tank.fireCooldown <= 0 && !st.neuralFirePulse) {
                input.shoot = true;
                st.neuralFirePulse = true;
            } else {
                input.shoot = false;
                st.neuralFirePulse = false;
            }
        } else {
            input.shoot = false;
            st.neuralFirePulse = false;
        }

        // In live matches, prevent self-laser suicide while keeping training penalty pure
        if (!tank.brain && tank.weapon && tank.weapon.id === 'LASER' && features[16] < -0.5) {
            input.shoot = false;
        }

        return input;
    }

    computeInput(tank, allTanks, bullets, maze, dt, crates = []) {
        const input = {
            up: false,
            down: false,
            left: false,
            right: false,
            shoot: false,
            steerMode: 'classic',
            vecX: 0,
            vecY: 0
        };

        if (!tank.alive) return input;

        if (tank.aiLevel === 'neural' || tank.brain) {
            const brain = tank.brain || this.getChampionBrain();
            if (brain) {
                return this.computeNeuralInput(tank, brain, allTanks, bullets, maze, dt, crates);
            }
        }

        if (!this.stateBySlot[tank.slot]) {
            this.stateBySlot[tank.slot] = {
                shootTimer: 0,
                stuckTimer: 0,
                reverseTimer: 0,
                lastX: tank.x,
                lastY: tank.y
            };
        }
        const st = this.stateBySlot[tank.slot];
        st.shootTimer = Math.max(0, st.shootTimer - dt);

        // 1. Check if stuck against a wall corner
        const movedDist = Math.hypot(tank.x - st.lastX, tank.y - st.lastY);
        st.lastX = tank.x;
        st.lastY = tank.y;
        if (movedDist < 12 * dt) {
            st.stuckTimer += dt;
            if (st.stuckTimer > 0.55) {
                st.reverseTimer = 0.45;
                st.stuckTimer = 0;
            }
        } else {
            st.stuckTimer = Math.max(0, st.stuckTimer - dt);
        }

        if (st.reverseTimer > 0) {
            st.reverseTimer -= dt;
            input.down = true;
            input.left = (tank.slot % 2 === 0);
            input.right = !input.left;
            return input;
        }

        // 2. Dodge incoming bullets heading toward this tank
        let urgentThreat = null;
        let minThreatTime = Infinity;
        for (const b of bullets) {
            if (!b.alive) continue;
            const rx = tank.x - b.x;
            const ry = tank.y - b.y;
            const dist = Math.hypot(rx, ry);
            if (dist > 170) continue;

            const bSpeed = Math.hypot(b.vx, b.vy) || 1;
            const bnx = b.vx / bSpeed;
            const bny = b.vy / bSpeed;
            const proj = rx * bnx + ry * bny;
            if (proj > 0) {
                // Perpendicular distance from tank center to bullet ray
                const perpDist = Math.abs(rx * (-bny) + ry * bnx);
                if (perpDist < tank.radius + 15) {
                    const tHit = proj / bSpeed;
                    if (tHit < minThreatTime) {
                        minThreatTime = tHit;
                        urgentThreat = { b, bnx, bny, rx, ry };
                    }
                }
            }
        }

        if (urgentThreat) {
            // Steer perpendicular to bullet path
            const cross = urgentThreat.rx * urgentThreat.bny - urgentThreat.ry * urgentThreat.bnx;
            const dodgeAngle = Math.atan2(urgentThreat.bny, urgentThreat.bnx) + (cross >= 0 ? -Math.PI / 2 : Math.PI / 2);
            const diff = normalizeAngle(dodgeAngle - tank.angle);
            if (Math.abs(diff) > Math.PI * 0.55) {
                // Reverse if facing opposite to dodge vector
                const revDiff = normalizeAngle(dodgeAngle + Math.PI - tank.angle);
                if (revDiff < -0.1) input.left = true;
                else if (revDiff > 0.1) input.right = true;
                input.down = true;
            } else {
                if (diff < -0.1) input.left = true;
                else if (diff > 0.1) input.right = true;
                input.up = true;
            }
            return input;
        }

        // 3. Find nearest living opponent
        let target = null;
        let bestDist = Infinity;
        for (const other of allTanks) {
            if (!other.alive || other.slot === tank.slot) continue;
            const d = Math.hypot(other.x - tank.x, other.y - tank.y);
            if (d < bestDist) {
                bestDist = d;
                target = other;
            }
        }

        if (!target) return input;

        const canSeeTarget = hasLineOfSight(tank.x, tank.y, target.x, target.y, maze);

        // If holding MINE and moving away from or near an enemy, drop mine!
        if (tank.weapon && tank.weapon.id === 'MINE' && st.shootTimer <= 0 && bestDist < 220) {
            input.shoot = true;
            st.shootTimer = 1.1;
        }

        if (canSeeTarget) {
            const aimAngle = Math.atan2(target.y - tank.y, target.x - tank.x);
            const diff = normalizeAngle(aimAngle - tank.angle);

            if (diff < -0.06) input.left = true;
            else if (diff > 0.06) input.right = true;

            // Keep comfortable combat distance
            if (bestDist > 125) input.up = true;
            else if (bestDist < 70) input.down = true;

            // Check safe front distance so AI doesn't blow itself up against a close wall
            const frontCheckX = tank.x + Math.cos(tank.angle) * 32;
            const frontCheckY = tank.y + Math.sin(tank.angle) * 32;
            const frontClear = hasLineOfSight(tank.x, tank.y, frontCheckX, frontCheckY, maze);

            const isGatling = tank.weapon && tank.weapon.id === 'GATLING';
            const aimTolerance = tank.aiLevel === 'hard' ? 0.16 : tank.aiLevel === 'easy' ? 0.32 : 0.22;
            const fireDelay = isGatling
                ? 0.05
                : tank.aiLevel === 'hard'
                ? 0.28
                : tank.aiLevel === 'easy'
                ? 0.78
                : 0.45;

            if (frontClear && Math.abs(diff) < aimTolerance && st.shootTimer <= 0) {
                input.shoot = true;
                st.shootTimer = fireDelay + (isGatling ? 0 : Math.random() * 0.18);
            }
        } else {
            // If no weapon equipped and a power-up crate is nearby, detour to grab it!
            let goalX = target.x;
            let goalY = target.y;

            if (!tank.weapon && crates.length > 0) {
                let bestCrate = null;
                let bestCrateDist = 230;
                for (const c of crates) {
                    if (!c.alive) continue;
                    const cd = Math.hypot(c.x - tank.x, c.y - tank.y);
                    if (cd < bestCrateDist) {
                        bestCrateDist = cd;
                        bestCrate = c;
                    }
                }
                if (bestCrate) {
                    goalX = bestCrate.x;
                    goalY = bestCrate.y;
                }
            }

            // Navigate through maze via BFS
            const myCell = maze.worldToCell(tank.x, tank.y);
            const targetCell = maze.worldToCell(goalX, goalY);
            const nextCell = maze.getNextStepTowards(myCell.col, myCell.row, targetCell.col, targetCell.row);
            const waypoint =
                myCell.col === targetCell.col && myCell.row === targetCell.row
                    ? { x: goalX, y: goalY }
                    : maze.cellCenter(nextCell.col, nextCell.row);

            const navAngle = Math.atan2(waypoint.y - tank.y, waypoint.x - tank.x);
            const diff = normalizeAngle(navAngle - tank.angle);

            if (diff < -0.11) input.left = true;
            if (diff > 0.11) input.right = true;

            if (Math.abs(diff) < 0.85) {
                input.up = true;
            }

            // Fire HOMING missile even around corners if reasonably close!
            const probeFarX = tank.x + Math.cos(tank.angle) * 58;
            const probeFarY = tank.y + Math.sin(tank.angle) * 58;
            const frontClear = hasLineOfSight(tank.x, tank.y, probeFarX, probeFarY, maze);

            if (tank.weapon && tank.weapon.id === 'HOMING' && frontClear && bestDist < maze.cellSize * 3.5 && st.shootTimer <= 0) {
                input.shoot = true;
                st.shootTimer = 0.7;
            } else if (
                (!tank.weapon || tank.weapon.id !== 'LASER') &&
                tank.aiLevel !== 'easy' &&
                bestDist < maze.cellSize * 1.9 &&
                st.shootTimer <= 0 &&
                frontClear &&
                Math.random() < 0.025
            ) {
                input.shoot = true;
                st.shootTimer = 0.85;
            }
        }

        // Special safety & bank-shot check when holding LASER:
        // Never fire if the reflected beam hits the AI itself; fire immediately if a bounce hits an enemy!
        if (tank.weapon && tank.weapon.id === 'LASER') {
            const muzzleDist = tank.radius + 6;
            const bx = tank.x + Math.cos(tank.angle) * muzzleDist;
            const by = tank.y + Math.sin(tank.angle) * muzzleDist;
            const laserPts = computeBouncingLaserPath(bx, by, tank.angle, maze, 3, 950);
            const hitsSelf = checkLaserHitsTank(laserPts, tank, true).hit;
            if (hitsSelf) {
                input.shoot = false;
            } else if (st.shootTimer <= 0) {
                const hitsEnemy = allTanks.some(
                    (o) => o.alive && o.slot !== tank.slot && checkLaserHitsTank(laserPts, o, false).hit
                );
                if (hitsEnemy) {
                    input.shoot = true;
                    st.shootTimer = 0.45;
                }
            }
        }

        return input;
    }
}

export const aiController = new AIController();
