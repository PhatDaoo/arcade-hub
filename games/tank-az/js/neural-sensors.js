// Ego-Centric 20-Feature Wall-Proximity Sensory Extractor & Live Visualizer for Neural Tank AI

import { hasLineOfSight } from './physics.js';
import { computeBouncingLaserPath, checkLaserHitsTank } from './powerups.js';

export const LIDAR_ANGLES = [0, 0.45, -0.45, 1.05, -1.05, 1.8, -1.8, Math.PI];

function normalizeAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
}

function raySegmentDist(rx, ry, rdx, rdy, x1, y1, x2, y2) {
    const sx = x2 - x1;
    const sy = y2 - y1;
    const denom = rdx * sy - rdy * sx;
    if (Math.abs(denom) < 1e-6) return null;

    const qpx = x1 - rx;
    const qpy = y1 - ry;
    const t = (qpx * sy - qpy * sx) / denom;
    const u = (qpx * rdy - qpy * rdx) / denom;

    if (t >= 0 && u >= 0 && u <= 1) {
        return t;
    }
    return null;
}

export function castWallRay(x, y, angle, maze, maxDist = 150) {
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    let bestDist = maxDist;

    if (maze && maze.segments) {
        for (let i = 0; i < maze.segments.length; i++) {
            const seg = maze.segments[i];
            const t = raySegmentDist(x, y, dx, dy, seg.x1, seg.y1, seg.x2, seg.y2);
            if (t !== null && t < bestDist) {
                bestDist = t;
            }
        }
    }

    return {
        dist: bestDist,
        hitX: x + dx * bestDist,
        hitY: y + dy * bestDist
    };
}

export function extractSensors(tank, allTanks, bullets, maze, crates = [], includeDebug = false, wasStuck = false) {
    const features = new Float32Array(20);

    if (!tank || !maze) {
        return { features, debug: null, waypointPos: null, frontDist: 150, bulletUrgency: 0 };
    }

    const debug = includeDebug
        ? {
              rays: [],
              targetPos: null,
              waypointPos: null,
              bankShotStatus: 0
          }
        : null;

    // 0..7: 8 Ego-centric LIDAR Wall Proximity sensors (1.0 = touching wall, 0.0 = clear >= 150px)
    let frontDist = 150;
    for (let i = 0; i < LIDAR_ANGLES.length; i++) {
        const rayAngle = tank.angle + LIDAR_ANGLES[i];
        const hit = castWallRay(tank.x, tank.y, rayAngle, maze, 150);
        if (i === 0) frontDist = hit.dist;
        const normDist = Math.max(0, Math.min(1, hit.dist / 150));
        features[i] = 1 - normDist;
        if (debug) {
            debug.rays.push({
                x1: tank.x,
                y1: tank.y,
                x2: hit.hitX,
                y2: hit.hitY,
                normDist
            });
        }
    }

    // Find nearest living enemy
    let nearestEnemy = null;
    let enemyDist = Infinity;
    for (let i = 0; i < allTanks.length; i++) {
        const other = allTanks[i];
        if (!other.alive || other.slot === tank.slot) continue;
        const d = Math.hypot(other.x - tank.x, other.y - tank.y);
        if (d < enemyDist) {
            enemyDist = d;
            nearestEnemy = other;
        }
    }

    let hasLOS = false;
    if (nearestEnemy) {
        const enemyAngle = Math.atan2(nearestEnemy.y - tank.y, nearestEnemy.x - tank.x);
        const relEnemy = normalizeAngle(enemyAngle - tank.angle);
        // 10..13: Nearest enemy relative angle, LOS & proximity
        features[10] = Math.sin(relEnemy);
        features[11] = Math.cos(relEnemy);
        hasLOS = hasLineOfSight(tank.x, tank.y, nearestEnemy.x, nearestEnemy.y, maze);
        features[12] = hasLOS ? 1 : 0;
        features[13] = Math.max(0, 1 - Math.min(1, enemyDist / 450));
        if (debug) {
            debug.targetPos = { x: nearestEnemy.x, y: nearestEnemy.y };
        }
    } else {
        features[10] = 0;
        features[11] = 0;
        features[12] = 0;
        features[13] = 0;
    }

    // Nearest Power-Up Crate
    let nearestCrate = null;
    let crateDist = Infinity;
    if (crates && crates.length > 0) {
        for (let i = 0; i < crates.length; i++) {
            const c = crates[i];
            if (!c.alive) continue;
            const d = Math.hypot(c.x - tank.x, c.y - tank.y);
            if (d < crateDist) {
                crateDist = d;
                nearestCrate = c;
            }
        }
    }

    // 18..19: Crate bearing & proximity / weapon flag
    if (tank.weapon) {
        features[18] = 0;
        features[19] = -1;
    } else if (nearestCrate) {
        const cAngle = Math.atan2(nearestCrate.y - tank.y, nearestCrate.x - tank.x);
        const relCrate = normalizeAngle(cAngle - tank.angle);
        features[18] = Math.sin(relCrate);
        features[19] = Math.max(0, 1 - Math.min(1, crateDist / 280));
    } else {
        features[18] = 0;
        features[19] = 0;
    }

    // 8..9: BFS Maze Next-Waypoint toward Enemy (or nearby Crate if unarmed & no LOS)
    let goalX = tank.x;
    let goalY = tank.y;
    let hasGoal = false;
    let waypointPos = null;

    if (!tank.weapon && !hasLOS && nearestCrate && crateDist < 240) {
        goalX = nearestCrate.x;
        goalY = nearestCrate.y;
        hasGoal = true;
    } else if (nearestEnemy) {
        goalX = nearestEnemy.x;
        goalY = nearestEnemy.y;
        hasGoal = true;
    }

    if (hasGoal) {
        const myCell = maze.worldToCell(tank.x, tank.y);
        const targetCell = maze.worldToCell(goalX, goalY);
        const nextCell = maze.getNextStepTowards(myCell.col, myCell.row, targetCell.col, targetCell.row);
        const wp =
            myCell.col === targetCell.col && myCell.row === targetCell.row
                ? { x: goalX, y: goalY }
                : maze.cellCenter(nextCell.col, nextCell.row);

        waypointPos = wp;
        const wpAngle = Math.atan2(wp.y - tank.y, wp.x - tank.x);
        const wpDiff = normalizeAngle(wpAngle - tank.angle);
        features[8] = Math.sin(wpDiff);
        features[9] = Math.cos(wpDiff);
        if (debug) {
            debug.waypointPos = wp;
        }
    } else {
        features[8] = 0;
        features[9] = 1;
    }

    // 14..15: Incoming Bullet Threat Vector scaled by urgency
    let urgentBullet = null;
    let bestBulletDist = 200;
    if (bullets && bullets.length > 0) {
        for (let i = 0; i < bullets.length; i++) {
            const b = bullets[i];
            if (!b.alive) continue;
            const rx = tank.x - b.x;
            const ry = tank.y - b.y;
            const dist = Math.hypot(rx, ry);
            if (dist >= bestBulletDist) continue;

            const bSpeed = Math.hypot(b.vx, b.vy) || 1;
            const bnx = b.vx / bSpeed;
            const bny = b.vy / bSpeed;
            const proj = rx * bnx + ry * bny;
            if (proj > 0) {
                const perpDist = Math.abs(rx * -bny + ry * bnx);
                if (perpDist < tank.radius + 22) {
                    bestBulletDist = dist;
                    urgentBullet = b;
                }
            }
        }
    }

    let bulletUrgency = 0;
    if (urgentBullet) {
        bulletUrgency = Math.max(0, 1 - Math.min(1, bestBulletDist / 200));
        const bAngle = Math.atan2(urgentBullet.y - tank.y, urgentBullet.x - tank.x);
        const bDiff = normalizeAngle(bAngle - tank.angle);
        features[14] = Math.sin(bDiff) * bulletUrgency;
        features[15] = Math.cos(bDiff) * bulletUrgency;
    } else {
        features[14] = 0;
        features[15] = 0;
    }

    // 16: Firing / Bank-Shot Alignment Sensor (point-blank wall warning + 2-bounce raycast)
    let bankShotStatus = 0;
    if (frontDist < 26) {
        bankShotStatus = -1;
    } else {
        const muzzleDist = tank.radius + 6;
        const bx = tank.x + Math.cos(tank.angle) * muzzleDist;
        const by = tank.y + Math.sin(tank.angle) * muzzleDist;
        const bouncePts = computeBouncingLaserPath(bx, by, tank.angle, maze, 2, 620);

        if (checkLaserHitsTank(bouncePts, tank, true).hit) {
            bankShotStatus = -1;
        } else {
            for (let i = 0; i < allTanks.length; i++) {
                const other = allTanks[i];
                if (!other.alive || other.slot === tank.slot) continue;
                if (checkLaserHitsTank(bouncePts, other, false).hit) {
                    bankShotStatus = 1;
                    break;
                }
            }
        }
    }
    features[16] = bankShotStatus;
    if (debug) {
        debug.bankShotStatus = bankShotStatus;
    }

    // 17: Stuck / Wall-Blocked Sensor
    features[17] = wasStuck ? 1 : 0;

    return { features, debug, waypointPos, frontDist, bulletUrgency };
}

export function drawTankSensors(ctx, tank, debug) {
    if (!tank || !tank.alive || !debug) return;

    ctx.save();

    // 1. 8 LIDAR rays
    if (debug.rays) {
        ctx.lineWidth = 1.3;
        for (let i = 0; i < debug.rays.length; i++) {
            const r = debug.rays[i];
            if (r.normDist < 0.35) {
                ctx.strokeStyle = 'rgba(255, 45, 85, 0.78)';
            } else if (r.normDist < 0.65) {
                ctx.strokeStyle = 'rgba(255, 193, 7, 0.58)';
            } else {
                ctx.strokeStyle = 'rgba(0, 229, 255, 0.42)';
            }

            ctx.beginPath();
            ctx.moveTo(r.x1, r.y1);
            ctx.lineTo(r.x2, r.y2);
            ctx.stroke();

            ctx.fillStyle = ctx.strokeStyle;
            ctx.beginPath();
            ctx.arc(r.x2, r.y2, 2.2, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    // 2. BFS Waypoint dashed line
    if (debug.waypointPos) {
        ctx.strokeStyle = 'rgba(118, 214, 62, 0.75)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(tank.x, tank.y);
        ctx.lineTo(debug.waypointPos.x, debug.waypointPos.y);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = 'rgba(118, 214, 62, 0.92)';
        ctx.beginPath();
        ctx.arc(debug.waypointPos.x, debug.waypointPos.y, 4, 0, Math.PI * 2);
        ctx.fill();
    }

    // 3. Bank-shot / Point-blank warning halo
    if (debug.bankShotStatus !== 0) {
        ctx.strokeStyle = debug.bankShotStatus > 0 ? '#00e676' : '#ff1744';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(tank.x, tank.y, tank.radius + 6, 0, Math.PI * 2);
        ctx.stroke();
    }

    ctx.restore();
}
