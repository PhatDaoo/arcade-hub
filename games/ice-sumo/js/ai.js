// Ice Sumo — Bot AI (Holds Island Center, Collects Power-ups, Charges to Ram Edge Opponents)

export class SumoAIController {
    constructor() {
        this.stateBySlot = new Map();
    }

    reset() {
        this.stateBySlot.clear();
    }

    getMemory(slot) {
        if (!this.stateBySlot.has(slot)) {
            this.stateBySlot.set(slot, {
                desiredCharge: 0.45 + Math.random() * 0.35,
                wanderAngle: Math.random() * Math.PI * 2,
                wanderTimer: 0.6 + Math.random() * 0.8
            });
        }
        return this.stateBySlot.get(slot);
    }

    update(player, allPlayers, island, powerups, dt) {
        if (!player.alive) {
            player.inputVx = 0;
            player.inputVy = 0;
            player.chargeHeld = false;
            return;
        }

        const mem = this.getMemory(player.slot);
        mem.wanderTimer -= dt;
        if (mem.wanderTimer <= 0) {
            mem.wanderTimer = 0.7 + Math.random() * 0.9;
            mem.wanderAngle = Math.random() * Math.PI * 2;
        }

        const dxCenter = island.cx - player.x;
        const dyCenter = island.cy - player.y;
        const distCenter = Math.hypot(dxCenter, dyCenter);
        const safeR = island.getSafeRadius();

        const currentTile = island.getTileAt(player.x, player.y);
        const onWarningTile = currentTile && currentTile.state === 'warning';

        // 1. Emergency survival: get back onto safe inner ice if near edge or on cracking ring
        if (onWarningTile || distCenter > safeR * 0.78) {
            const nx = distCenter > 1 ? dxCenter / distCenter : 0;
            const ny = distCenter > 1 ? dyCenter / distCenter : 0;
            player.inputVx = nx;
            player.inputVy = ny;
            // Release charge immediately if pointing back toward center and in danger
            if (player.charging) {
                const facingDot = Math.cos(player.angle) * nx + Math.sin(player.angle) * ny;
                if (facingDot > 0.75 && player.chargeTime >= 0.25) {
                    player.chargeHeld = false;
                } else {
                    player.chargeHeld = false;
                }
            } else {
                player.chargeHeld = false;
            }
            return;
        }

        // 2. Opportunistic power-up collection if safe & close
        let bestPowerup = null;
        let bestPowerupDist = 175;
        for (const item of powerups.items) {
            const dItemCenter = Math.hypot(item.x - island.cx, item.y - island.cy);
            if (dItemCenter > safeR * 0.85) continue;
            const d = Math.hypot(item.x - player.x, item.y - player.y);
            if (d < bestPowerupDist) {
                bestPowerupDist = d;
                bestPowerup = item;
            }
        }
        if (bestPowerup && !player.charging) {
            const dx = bestPowerup.x - player.x;
            const dy = bestPowerup.y - player.y;
            const d = Math.hypot(dx, dy) || 1;
            player.inputVx = dx / d;
            player.inputVy = dy / d;
            player.chargeHeld = false;
            return;
        }

        // 3. Pick best opponent to ram (prefer opponents near the ice edge!)
        let target = null;
        let bestScore = -Infinity;
        for (const other of allPlayers) {
            if (!other.alive || other === player) continue;
            const d = Math.hypot(other.x - player.x, other.y - player.y);
            const otherEdgeDist = Math.hypot(other.x - island.cx, other.y - island.cy);
            // Higher score for closer opponents who are also closer to the edge
            const score = otherEdgeDist * 1.15 - d * 0.8;
            if (score > bestScore) {
                bestScore = score;
                target = other;
            }
        }

        if (!target) {
            // Hold center
            if (distCenter > 26) {
                player.inputVx = dxCenter / distCenter;
                player.inputVy = dyCenter / distCenter;
            } else {
                player.inputVx = Math.cos(mem.wanderAngle) * 0.25;
                player.inputVy = Math.sin(mem.wanderAngle) * 0.25;
            }
            player.chargeHeld = false;
            return;
        }

        // Predict target slightly ahead
        const leadX = target.x + target.vx * 0.16;
        const leadY = target.y + target.vy * 0.16;
        const tx = leadX - player.x;
        const ty = leadY - player.y;
        const distTarget = Math.hypot(tx, ty) || 1;
        const dirX = tx / distTarget;
        const dirY = ty / distTarget;

        // Check if lunging toward target would overshoot us into water
        const projectedX = player.x + dirX * 155;
        const projectedY = player.y + dirY * 155;
        const lungeSafe = island.isPointOnIce(projectedX, projectedY);

        if (player.charging) {
            // Aim at target while charging
            player.inputVx = dirX;
            player.inputVy = dirY;
            const aimDot = Math.cos(player.angle) * dirX + Math.sin(player.angle) * dirY;
            if (player.chargePct >= mem.desiredCharge && aimDot > 0.88 && lungeSafe) {
                player.chargeHeld = false;
                mem.desiredCharge = 0.35 + Math.random() * 0.48;
            } else if (!lungeSafe && player.chargeTime > 0.2) {
                // Cancel unsafe lunge by aiming inward before releasing
                player.inputVx = dxCenter / (distCenter || 1);
                player.inputVy = dyCenter / (distCenter || 1);
                player.chargeHeld = false;
            }
            return;
        }

        // Approach target while biasing slightly toward center
        const centerBias = distCenter > safeR * 0.45 ? 0.35 : 0.12;
        const moveX = dirX + (dxCenter / (distCenter || 1)) * centerBias;
        const moveY = dirY + (dyCenter / (distCenter || 1)) * centerBias;
        const mLen = Math.hypot(moveX, moveY) || 1;
        player.inputVx = moveX / mLen;
        player.inputVy = moveY / mLen;

        // Start charging when in striking range & safe to lunge
        if (distTarget < 210 && player.dashCooldown <= 0 && lungeSafe) {
            player.chargeHeld = true;
        } else {
            player.chargeHeld = false;
        }
    }
}
