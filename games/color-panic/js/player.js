// Color Panic — Player Movement, SHOVE Impulse (1.6s CD, 0.3s slide), Collision & Fall Check

export const PLAYER_COLORS = [
    { name: 'Crimson', hex: '#ef4444', rim: '#991b1b' },
    { name: 'Sky', hex: '#0ea5e9', rim: '#0369a1' },
    { name: 'Emerald', hex: '#22c55e', rim: '#15803d' },
    { name: 'Amber', hex: '#f59e0b', rim: '#b45309' },
    { name: 'Violet', hex: '#a855f7', rim: '#6b21a8' },
    { name: 'Rose', hex: '#ec4899', rim: '#9d174d' }
];

export const KEYBOARD_PRESETS = {
    1: { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', shove: ['Space', 'KeyE'], label: 'WASD + Space' },
    2: { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', shove: ['Enter', 'ShiftRight'], label: 'Arrows + Enter' },
    3: { up: 'KeyI', down: 'KeyK', left: 'KeyJ', right: 'KeyL', shove: ['KeyU', 'KeyO'], label: 'IJKL + U' },
    4: { up: null, down: null, left: null, right: null, shove: [], label: 'Phone / Bot' },
    5: { up: null, down: null, left: null, right: null, shove: [], label: 'Phone / Bot' },
    6: { up: null, down: null, left: null, right: null, shove: [], label: 'Phone / Bot' }
};

export const SHOVE_COOLDOWN = 1.6;
export const SHOVE_SLIDE_DURATION = 0.3;
export const SHOVE_RANGE = 82;
export const SHOVE_IMPULSE = 640;

export class Player {
    constructor({ slot, name, type, colorIndex, x, y }) {
        this.slot = slot;
        this.name = name;
        this.type = type; // 'human' | 'bot'
        this.colorIndex = colorIndex;
        this.color = PLAYER_COLORS[colorIndex % PLAYER_COLORS.length];

        this.x = x;
        this.y = y;
        this.vx = 0;
        this.vy = 0;
        this.radius = 22;
        this.moveSpeed = 265;

        this.facingX = 0;
        this.facingY = -1;

        this.alive = true;
        this.falling = false;
        this.fallProgress = 0;

        this.score = 0;
        this.shoveCooldown = 0;
        this.shoveAnimTimer = 0;
        this.shovedTimer = 0;
        this.shovedVx = 0;
        this.shovedVy = 0;

        // Input state
        this.inputVx = 0;
        this.inputVy = 0;
        this.shoveRequested = false;
    }

    resetForRound(x, y) {
        this.x = x;
        this.y = y;
        this.vx = 0;
        this.vy = 0;
        this.alive = true;
        this.falling = false;
        this.fallProgress = 0;
        this.shoveCooldown = 0;
        this.shoveAnimTimer = 0;
        this.shovedTimer = 0;
        this.shovedVx = 0;
        this.shovedVy = 0;
        this.inputVx = 0;
        this.inputVy = 0;
        this.shoveRequested = false;
    }

    getShoveCooldownPct() {
        return Math.max(0, Math.min(1, this.shoveCooldown / SHOVE_COOLDOWN));
    }

    canShove() {
        return this.alive && !this.falling && this.shoveCooldown <= 0;
    }

    tryShove(allPlayers, particles, sound, onVictimShoved) {
        if (!this.canShove()) return false;

        this.shoveCooldown = SHOVE_COOLDOWN;
        this.shoveAnimTimer = 0.22;

        let hitAny = false;
        for (const other of allPlayers) {
            if (other === this || !other.alive || other.falling) continue;
            const dx = other.x - this.x;
            const dy = other.y - this.y;
            const dist = Math.hypot(dx, dy);
            if (dist <= SHOVE_RANGE && dist > 0.001) {
                const nx = dx / dist;
                const ny = dy / dist;
                other.shovedTimer = SHOVE_SLIDE_DURATION;
                other.shovedVx = nx * SHOVE_IMPULSE;
                other.shovedVy = ny * SHOVE_IMPULSE;
                hitAny = true;

                if (onVictimShoved) onVictimShoved(other, this);
            }
        }

        if (particles) {
            particles.spawnShoveBurst(this.x, this.y, this.color.hex, SHOVE_RANGE);
        }
        if (sound) {
            sound.shoveHit(hitAny);
        }
        return hitAny;
    }

    update(dt, board, allowControl = true) {
        if (this.shoveCooldown > 0) {
            this.shoveCooldown = Math.max(0, this.shoveCooldown - dt);
        }
        if (this.shoveAnimTimer > 0) {
            this.shoveAnimTimer = Math.max(0, this.shoveAnimTimer - dt);
        }

        if (this.falling) {
            this.fallProgress = Math.min(1, this.fallProgress + dt * 2.4);
            this.x += this.vx * dt * 0.35;
            this.y += this.vy * dt * 0.35 + 65 * dt;
            if (this.fallProgress >= 1) {
                this.alive = false;
            }
            return;
        }

        if (!this.alive) return;

        // Movement input
        let moveX = allowControl ? this.inputVx : 0;
        let moveY = allowControl ? this.inputVy : 0;
        const mag = Math.hypot(moveX, moveY);
        if (mag > 1) {
            moveX /= mag;
            moveY /= mag;
        }
        if (mag > 0.12) {
            this.facingX = moveX / Math.max(0.001, Math.min(1, mag));
            this.facingY = moveY / Math.max(0.001, Math.min(1, mag));
        }

        let targetVx = moveX * this.moveSpeed;
        let targetVy = moveY * this.moveSpeed;

        if (this.shovedTimer > 0) {
            this.shovedTimer = Math.max(0, this.shovedTimer - dt);
            const slideFactor = this.shovedTimer / SHOVE_SLIDE_DURATION;
            // While shoved, impulse dominates with smooth exponential slide
            targetVx = this.shovedVx * slideFactor + targetVx * 0.25;
            targetVy = this.shovedVy * slideFactor + targetVy * 0.25;
            this.vx = targetVx;
            this.vy = targetVy;
        } else {
            // Smooth acceleration / deceleration
            const accel = 16;
            this.vx += (targetVx - this.vx) * Math.min(1, accel * dt);
            this.vy += (targetVy - this.vy) * Math.min(1, accel * dt);
        }

        this.x += this.vx * dt;
        this.y += this.vy * dt;

        // Clamp to arena outer edge
        const clamped = board.clampToBoard(this.x, this.y, this.radius);
        this.x = clamped.x;
        this.y = clamped.y;
    }

    triggerFall(particles, sound, fallLabel = 'OUT!') {
        if (this.falling || !this.alive) return;
        this.falling = true;
        this.fallProgress = 0.01;
        if (particles) {
            particles.spawnLavaSplash(this.x, this.y);
            particles.spawnFloatingText(this.x, this.y - 16, fallLabel, '#f87171');
        }
        if (sound) {
            sound.playerFall();
        }
    }

    draw(ctx) {
        if (!this.alive && !this.falling) return;

        const scale = this.falling ? Math.max(0.08, 1 - this.fallProgress * 0.92) : 1;
        const alpha = this.falling ? Math.max(0, 1 - this.fallProgress) : 1;

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(this.x, this.y);
        ctx.scale(scale, scale);

        // Deep elevated ground shadow (separates player token from floor tiles)
        if (!this.falling) {
            ctx.beginPath();
            ctx.ellipse(0, this.radius * 0.78, this.radius * 1.08, this.radius * 0.52, 0, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(17, 20, 27, 0.48)';
            ctx.fill();
        }

        // Shove animation ring around player
        if (this.shoveAnimTimer > 0) {
            ctx.beginPath();
            ctx.arc(0, 0, this.radius + 11, 0, Math.PI * 2);
            ctx.strokeStyle = '#f59e0b';
            ctx.lineWidth = 4.5;
            ctx.stroke();
        }

        // Facing directional triangle pointer on the outer collar
        const angle = Math.atan2(this.facingY, this.facingX);
        ctx.save();
        ctx.rotate(angle);
        ctx.beginPath();
        ctx.moveTo(this.radius + 10, 0);
        ctx.lineTo(this.radius - 1, -7);
        ctx.lineTo(this.radius - 1, 7);
        ctx.closePath();
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.strokeStyle = '#11141b';
        ctx.lineWidth = 2.5;
        ctx.lineJoin = 'round';
        ctx.stroke();
        ctx.restore();

        // Outer high-contrast tabletop collar (thick ink -> pure white halo -> vivid token core)
        ctx.beginPath();
        ctx.arc(0, 0, this.radius + 3, 0, Math.PI * 2);
        ctx.fillStyle = '#11141b';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();

        // Main vivid saturated player puck body
        ctx.beginPath();
        ctx.arc(0, 0, this.radius - 3.5, 0, Math.PI * 2);
        ctx.fillStyle = this.color.hex;
        ctx.fill();
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = '#11141b';
        ctx.stroke();

        // Subtle inner glossy crescent for 3D board-game piece look
        ctx.beginPath();
        ctx.arc(-4.5, -5.5, this.radius * 0.34, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
        ctx.fill();

        // Shoved hit flash outline
        if (this.shovedTimer > 0) {
            ctx.beginPath();
            ctx.arc(0, 0, this.radius + 5, 0, Math.PI * 2);
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 3.5;
            ctx.stroke();
        }

        // Player slot label (P1..P6)
        ctx.font = '700 14px Arial, Helvetica, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#11141b';
        ctx.strokeText(`P${this.slot}`, 0, 1);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(`P${this.slot}`, 0, 1);

        // Cooldown arc outside collar if SHOVE cooling
        if (this.shoveCooldown > 0 && !this.falling) {
            const pct = 1 - this.getShoveCooldownPct();
            ctx.beginPath();
            ctx.arc(0, 0, this.radius + 6.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
            ctx.strokeStyle = '#f59e0b';
            ctx.lineWidth = 3;
            ctx.stroke();
        }

        ctx.restore();
    }
}

export function resolvePlayerCollisions(players, board) {
    for (let i = 0; i < players.length; i++) {
        const a = players[i];
        if (!a.alive || a.falling) continue;
        for (let j = i + 1; j < players.length; j++) {
            const b = players[j];
            if (!b.alive || b.falling) continue;

            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const dist = Math.hypot(dx, dy);
            const minDist = a.radius + b.radius;
            if (dist < minDist && dist > 0.001) {
                const overlap = (minDist - dist) * 0.5;
                const nx = dx / dist;
                const ny = dy / dist;
                a.x -= nx * overlap;
                a.y -= ny * overlap;
                b.x += nx * overlap;
                b.y += ny * overlap;

                const ca = board.clampToBoard(a.x, a.y, a.radius);
                a.x = ca.x;
                a.y = ca.y;
                const cb = board.clampToBoard(b.x, b.y, b.radius);
                b.x = cb.x;
                b.y = cb.y;
            }
        }
    }
}
