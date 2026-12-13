// Ice Sumo — Ice Inertia Physics, Charge Lunge, 2D Elastic Billiard Collisions & 40ms Hit-Stop

import { CHARGE_MIN_TIME, CHARGE_MAX_TIME, DASH_COOLDOWN } from './player.js';

export const HIT_STOP_DURATION = 0.04; // 40ms hit-stop on strong impact

export function triggerRadialShockwave(sourcePlayer, allPlayers, radius = 225, strength = 540, callbacks = {}) {
    let hitCount = 0;
    for (const other of allPlayers) {
        if (!other.alive || other === sourcePlayer) continue;
        const dx = other.x - sourcePlayer.x;
        const dy = other.y - sourcePlayer.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 0.001 && dist < radius) {
            const nx = dx / dist;
            const ny = dy / dist;
            const falloff = 1 - (dist / radius) * 0.55;
            const resist = other.buffs.anchor > 0 ? 0.52 : (other.buffs.heavy > 0 ? 0.6 : 1.0);
            const push = strength * falloff * resist;
            other.vx += nx * push;
            other.vy += ny * push;
            other.hitFlash = 0.16;
            other.lastHitBy = sourcePlayer.slot;
            hitCount++;
            if (callbacks.onShockwaveHit) {
                callbacks.onShockwaveHit(sourcePlayer, other);
            }
        }
    }
    return hitCount;
}

export function stepPhysics(players, island, dt, callbacks = {}) {
    let hitStopTriggered = 0;

    // 1. Update each alive player's movement, charge & dash
    for (const p of players) {
        if (p.falling) {
            p.updateFalling(dt);
            continue;
        }
        if (!p.alive) continue;

        p.updateBuffs(dt);

        // Normalize input vector
        let ivx = p.inputVx;
        let ivy = p.inputVy;
        const imag = Math.hypot(ivx, ivy);
        if (imag > 1) {
            ivx /= imag;
            ivy /= imag;
        }

        // Aim facing angle smoothly when steering
        if (imag > 0.12) {
            const targetAngle = Math.atan2(ivy, ivx);
            let diff = targetAngle - p.angle;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            const turnRate = p.charging ? 11 : 15;
            p.angle += diff * Math.min(1, turnRate * dt);
        }

        // Charge hold & release state machine
        if (p.chargeHeld && p.dashCooldown <= 0) {
            if (!p.charging) {
                p.charging = true;
                p.chargeTime = 0;
                p.chargeTickAccum = 0;
            }
            p.chargeTime = Math.min(CHARGE_MAX_TIME, p.chargeTime + dt);
            if (p.chargeTime >= CHARGE_MIN_TIME) {
                p.chargePct = Math.min(
                    1,
                    (p.chargeTime - CHARGE_MIN_TIME) / (CHARGE_MAX_TIME - CHARGE_MIN_TIME)
                );
            } else {
                p.chargePct = 0;
            }
            p.chargeTickAccum += dt;
            if (p.chargeTickAccum >= 0.14) {
                p.chargeTickAccum = 0;
                if (callbacks.onChargeTick) callbacks.onChargeTick(p);
            }
        } else if (p.charging && !p.chargeHeld) {
            // Released CHARGE!
            const heldTime = p.chargeTime;
            const pct = p.chargePct;
            p.charging = false;
            p.chargeTime = 0;
            p.chargePct = 0;

            if (heldTime >= CHARGE_MIN_TIME) {
                const lungeSpeed = 370 + pct * 430;
                // Blend current velocity slightly with lunge direction for responsive feel
                p.vx = p.vx * 0.28 + Math.cos(p.angle) * lungeSpeed;
                p.vy = p.vy * 0.28 + Math.sin(p.angle) * lungeSpeed;
                p.dashActiveTimer = 0.28;
                p.dashPower = 0.35 + pct * 0.65;
                p.dashCooldown = DASH_COOLDOWN;

                if (callbacks.onDash) callbacks.onDash(p, pct);

                // If carrying Shockwave buff, emit a bonus radial shockwave on lunge!
                if (p.buffs.shockwave > 0) {
                    p.buffs.shockwave = 0;
                    triggerRadialShockwave(p, players, 210, 480, callbacks);
                    if (callbacks.onShockwavePulse) callbacks.onShockwavePulse(p);
                }
            }
        }
        p.prevChargeHeld = p.chargeHeld;

        // Ice acceleration & friction
        const isAnchored = p.buffs.anchor > 0;
        const baseAccel = isAnchored ? 980 : 620;
        const accel = p.charging ? baseAccel * 0.38 : baseAccel;
        p.vx += ivx * accel * dt;
        p.vy += ivy * accel * dt;

        // Slippery ice drag vs Anchor high-traction drag
        const dragPer60 = isAnchored ? 0.875 : (p.charging ? 0.945 : 0.968);
        const drag = Math.pow(dragPer60, dt * 60);
        p.vx *= drag;
        p.vy *= drag;

        // Clamp extreme speed
        const speed = Math.hypot(p.vx, p.vy);
        const maxSpeed = 860;
        if (speed > maxSpeed) {
            p.vx = (p.vx / speed) * maxSpeed;
            p.vy = (p.vy / speed) * maxSpeed;
        }

        // Skid particles when sliding fast on ice
        if (speed > 260 && Math.random() < 0.35 && callbacks.onSkid) {
            callbacks.onSkid(p);
        }

        // Integrate position
        p.x += p.vx * dt;
        p.y += p.vy * dt;
    }

    // 2. Pairwise 2D elastic billiard collisions (supports chain knockbacks!)
    for (let i = 0; i < players.length; i++) {
        const a = players[i];
        if (!a.alive) continue;

        for (let j = i + 1; j < players.length; j++) {
            const b = players[j];
            if (!b.alive) continue;

            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const dist = Math.hypot(dx, dy);
            const minDist = a.getRadius() + b.getRadius();

            if (dist < minDist && dist > 0.0001) {
                const nx = dx / dist;
                const ny = dy / dist;
                const overlap = minDist - dist;

                const massA = a.getMass();
                const massB = b.getMass();
                const invMassA = 1 / massA;
                const invMassB = 1 / massB;
                const invMassSum = invMassA + invMassB;

                // Positional separation proportional to inverse mass
                a.x -= nx * overlap * (invMassA / invMassSum);
                a.y -= ny * overlap * (invMassA / invMassSum);
                b.x += nx * overlap * (invMassB / invMassSum);
                b.y += ny * overlap * (invMassB / invMassSum);

                // Relative velocity along normal
                const rvx = b.vx - a.vx;
                const rvy = b.vy - a.vy;
                const velAlongNormal = rvx * nx + rvy * ny;

                if (velAlongNormal < 0) {
                    const aDashing = a.dashActiveTimer > 0;
                    const bDashing = b.dashActiveTimer > 0;

                    // Elastic restitution (>1 for juicy billiard knockback)
                    let restitution = 1.06;
                    if (aDashing || bDashing) {
                        const maxDashPow = Math.max(aDashing ? a.dashPower : 0, bDashing ? b.dashPower : 0);
                        restitution = 1.18 + maxDashPow * 0.25;
                    }

                    let impulse = -(1 + restitution) * velAlongNormal / invMassSum;

                    // Extra knockback bonus if one player is mid-charge lunge
                    const aResist = a.buffs.anchor > 0 ? 0.58 : 1.0;
                    const bResist = b.buffs.anchor > 0 ? 0.58 : 1.0;

                    a.vx -= impulse * invMassA * nx * aResist;
                    a.vy -= impulse * invMassA * ny * aResist;
                    b.vx += impulse * invMassB * nx * bResist;
                    b.vy += impulse * invMassB * ny * bResist;

                    // Direct extra lunge punch along normal
                    if (aDashing && !bDashing) {
                        const bonus = (135 + a.dashPower * 170) * (massA / massB) * bResist;
                        b.vx += nx * bonus;
                        b.vy += ny * bonus;
                        b.lastHitBy = a.slot;
                    } else if (bDashing && !aDashing) {
                        const bonus = (135 + b.dashPower * 170) * (massB / massA) * aResist;
                        a.vx -= nx * bonus;
                        a.vy -= ny * bonus;
                        a.lastHitBy = b.slot;
                    } else {
                        a.lastHitBy = b.slot;
                        b.lastHitBy = a.slot;
                    }

                    // Interrupt enemy charge on heavy hit
                    const impactSpeed = Math.abs(velAlongNormal);
                    if (impactSpeed > 210) {
                        if (aDashing && b.charging) {
                            b.charging = false;
                            b.chargeTime = 0;
                            b.chargePct = 0;
                        }
                        if (bDashing && a.charging) {
                            a.charging = false;
                            a.chargeTime = 0;
                            a.chargePct = 0;
                        }
                    }

                    const intensity = Math.min(1.5, impactSpeed / 360 + (aDashing || bDashing ? 0.35 : 0));
                    if (impactSpeed > 150 || aDashing || bDashing) {
                        a.hitFlash = 0.1;
                        b.hitFlash = 0.1;
                        if (impactSpeed > 220 || aDashing || bDashing) {
                            hitStopTriggered = HIT_STOP_DURATION;
                        }
                        const midX = (a.x + b.x) * 0.5;
                        const midY = (a.y + b.y) * 0.5;
                        if (callbacks.onCollision) {
                            callbacks.onCollision(a, b, midX, midY, intensity);
                        }
                    }
                }
            }
        }
    }

    // 3. Check if any alive player slipped off the ice island into the water
    for (const p of players) {
        if (!p.alive) continue;
        if (!island.isPointOnIce(p.x, p.y)) {
            p.startFalling();
            if (callbacks.onFallInWater) {
                callbacks.onFallInWater(p);
            }
        }
    }

    return hitStopTriggered;
}
