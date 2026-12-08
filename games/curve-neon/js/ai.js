// Raycast-Sensor Bot AI for Curve Clash (7 rays scanning Offscreen Collision Canvas)

const RAY_ANGLES = [-1.1, -0.72, -0.36, 0, 0.36, 0.72, 1.1];
const MAX_RAY_DIST = 165;
const RAY_STEP = 7;

export class BotAI {
    /**
     * Computes steering decision (-1, 0, +1) for an AI player using 7 collision rays.
     */
    static computeSteer(player, collisionArena, orbs = []) {
        if (!player.alive) return 0;

        const w = collisionArena.width;
        const h = collisionArena.height;
        const radius = player.getCurrentRadius();
        const wallWrap = player.hasEffect('wallWrap');
        const isGhost = player.hasEffect('ghost');

        const rayDists = [];
        const rayCoords = [];

        for (let i = 0; i < RAY_ANGLES.length; i++) {
            const a = player.angle + RAY_ANGLES[i];
            const cos = Math.cos(a);
            const sin = Math.sin(a);
            let dist = MAX_RAY_DIST;
            let hitX = player.x + cos * MAX_RAY_DIST;
            let hitY = player.y + sin * MAX_RAY_DIST;

            for (let d = radius + 8; d <= MAX_RAY_DIST; d += RAY_STEP) {
                let sx = player.x + cos * d;
                let sy = player.y + sin * d;

                if (wallWrap) {
                    sx = ((sx % w) + w) % w;
                    sy = ((sy % h) + h) % h;
                } else {
                    if (sx < radius + 4 || sx > w - radius - 4 || sy < radius + 4 || sy > h - radius - 4) {
                        dist = d;
                        hitX = sx;
                        hitY = sy;
                        break;
                    }
                }

                if (!isGhost && collisionArena.isPointOccupied(sx, sy)) {
                    dist = d;
                    hitX = sx;
                    hitY = sy;
                    break;
                }
            }

            rayDists.push(dist);
            rayCoords.push({ x: hitX, y: hitY, dist });
        }

        player.lastRays = rayCoords;

        const leftScore = rayDists[0] * 0.7 + rayDists[1] * 1.1 + rayDists[2] * 1.4;
        const centerDist = rayDists[3];
        const rightScore = rayDists[4] * 1.4 + rayDists[5] * 1.1 + rayDists[6] * 0.7;

        let desiredSteer = 0;

        const dangerAhead = centerDist < 95 || rayDists[2] < 62 || rayDists[4] < 62;
        if (dangerAhead) {
            if (Math.abs(leftScore - rightScore) < 12) {
                desiredSteer = player.slot % 2 === 0 ? 1 : -1;
            } else {
                desiredSteer = leftScore > rightScore ? -1 : 1;
            }
        } else {
            let targetOrb = null;
            let bestOrbDist = 210;
            for (const orb of orbs) {
                if (orb.category === 'self' || orb.category === 'debuff') {
                    const d = Math.hypot(orb.x - player.x, orb.y - player.y);
                    if (d < bestOrbDist) {
                        bestOrbDist = d;
                        targetOrb = orb;
                    }
                }
            }

            if (targetOrb) {
                const toOrb = Math.atan2(targetOrb.y - player.y, targetOrb.x - player.x);
                let diff = toOrb - player.angle;
                while (diff > Math.PI) diff -= Math.PI * 2;
                while (diff < -Math.PI) diff += Math.PI * 2;

                if (Math.abs(diff) > 0.18 && Math.abs(diff) < 1.3) {
                    desiredSteer = diff > 0 ? 1 : -1;
                }
            } else if (leftScore > rightScore + 65) {
                desiredSteer = -1;
            } else if (rightScore > leftScore + 65) {
                desiredSteer = 1;
            }
        }

        // When reversed, bots only partially compensate so the debuff stays fun
        if (player.hasEffect('reverse') && Math.random() < 0.4) {
            desiredSteer = -desiredSteer;
        }

        return desiredSteer;
    }

    static renderSensors(ctx, players) {
        ctx.save();
        ctx.lineWidth = 1.4;
        for (const p of players) {
            if (!p.alive || !p.isAI || !p.lastRays.length) continue;
            for (const ray of p.lastRays) {
                const ratio = ray.dist / MAX_RAY_DIST;
                ctx.strokeStyle = ratio < 0.4 ? 'rgba(239, 68, 68, 0.72)' : 'rgba(14, 165, 233, 0.35)';
                ctx.beginPath();
                ctx.moveTo(p.x, p.y);
                ctx.lineTo(ray.x, ray.y);
                ctx.stroke();
            }
        }
        ctx.restore();
    }
}
