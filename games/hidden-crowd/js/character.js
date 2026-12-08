// Shared Character Appearance Generator & Canvas 2D Renderer
// Used identically by both NPCs and Human/Bot Players so nobody stands out.

export const SKIN_TONES = [
    '#f6d5b8',
    '#ecc19c',
    '#d9a176',
    '#b87d52',
    '#8b5a3c'
];

export const COAT_COLORS = [
    '#3b5998', // slate blue
    '#b84a39', // terracotta red
    '#4a7c59', // forest green
    '#c98a2c', // ochre mustard
    '#6c5b7b', // muted plum
    '#4c5c68', // charcoal teal
    '#9e5a63', // dusty rose
    '#6d7f52'  // olive moss
];

export const TRIM_COLORS = [
    '#e8e2d5',
    '#2a2f3a',
    '#d9a441',
    '#a3b8c2',
    '#c76d57',
    '#d6d1c4'
];

export const HAIR_COLORS = [
    '#231f20',
    '#4b3425',
    '#7c5032',
    '#b8894d',
    '#6f7378',
    '#8f3d2e'
];

export const HAT_STYLES = ['none', 'none', 'fedora', 'beret', 'cap', 'beanie'];
export const HAIR_STYLES = ['short', 'bob', 'slick', 'curly', 'bun'];
export const ACCESSORIES = ['none', 'none', 'none', 'glasses', 'scarf'];

export const CHARACTER_RADIUS = 13;
export const CHARACTER_SPEED = 92; // px/sec — identical for NPCs and Players

function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
}

export function generateAppearance() {
    return {
        skin: pick(SKIN_TONES),
        coat: pick(COAT_COLORS),
        trim: pick(TRIM_COLORS),
        hairColor: pick(HAIR_COLORS),
        hairStyle: pick(HAIR_STYLES),
        hat: pick(HAT_STYLES),
        hatColor: pick(COAT_COLORS),
        accessory: pick(ACCESSORIES)
    };
}

/**
 * Draws a single character in Canvas 2D with Tabletop Arcade ink outlines.
 * Works both on the 1280x720 Arena canvas and on the Phone Controller preview canvas.
 */
export function drawCharacter(ctx, entity, timeSec = 0, options = {}) {
    const {
        x,
        y,
        angle = 0,
        speed = 0,
        appearance,
        isDoingTask = false,
        alive = true
    } = entity;

    const scale = options.scale || 1;
    const ink = '#11141b';

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    if (!alive) {
        // Eliminated / downed silhouette (faint chalk outline + X)
        ctx.globalAlpha = 0.55;
        ctx.fillStyle = '#303746';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, 2, 13, 8, angle, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(-6, -6);
        ctx.lineTo(6, 6);
        ctx.moveTo(6, -6);
        ctx.lineTo(-6, 6);
        ctx.stroke();
        ctx.restore();
        return;
    }

    const walkCycle = speed > 6 ? Math.sin(timeSec * 10 + (entity.animPhase || 0)) : 0;
    const bobY = Math.abs(walkCycle) * -1.4;
    // Subtle task tell: slight rhythmic inspecting sway when holding DO TASK
    const taskSway = isDoingTask ? Math.sin(timeSec * 6.5) * 0.14 : 0;

    // Ground shadow
    ctx.fillStyle = 'rgba(17, 20, 27, 0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 7.5, 11.5, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(angle + taskSway);

    // Subtle feet stepping when walking
    const stride = walkCycle * 4.2;
    ctx.fillStyle = '#252a34';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.6;

    // Left foot
    ctx.beginPath();
    ctx.ellipse(stride, -5.2, 4.2, 2.7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Right foot
    ctx.beginPath();
    ctx.ellipse(-stride, 5.2, 4.2, 2.7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Torso / Shoulders (coat)
    ctx.save();
    ctx.translate(0, bobY);

    ctx.fillStyle = appearance.coat;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(-1, 0, 9.5, 12.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Coat lapel / collar trim
    ctx.fillStyle = appearance.trim;
    ctx.beginPath();
    ctx.ellipse(2.5, 0, 4.2, 5.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Scarf accessory
    if (appearance.accessory === 'scarf') {
        ctx.fillStyle = appearance.trim;
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(-8, -4.5, 7, 9, 3);
        ctx.fill();
        ctx.stroke();
    }

    // Subtle hand forward when doing task
    if (isDoingTask) {
        const reach = 7.5 + Math.sin(timeSec * 8) * 1.2;
        ctx.fillStyle = appearance.skin;
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(reach, 4.5, 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    }

    // Head
    ctx.fillStyle = appearance.skin;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.arc(1.2, 0, 7.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Hair (drawn under hat or full head)
    drawHair(ctx, appearance, ink);

    // Glasses accessory (front-facing small rims)
    if (appearance.accessory === 'glasses') {
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.4;
        ctx.fillStyle = 'rgba(244, 246, 250, 0.65)';
        ctx.beginPath();
        ctx.arc(6.6, -2.5, 1.8, 0, Math.PI * 2);
        ctx.arc(6.6, 2.5, 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    }

    // Hat
    if (appearance.hat && appearance.hat !== 'none') {
        drawHat(ctx, appearance, ink);
    }

    ctx.restore();
    ctx.restore();
}

function drawHair(ctx, app, ink) {
    ctx.fillStyle = app.hairColor;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.5;

    if (app.hairStyle === 'short') {
        ctx.beginPath();
        ctx.arc(0.3, 0, 6.8, Math.PI * 0.45, Math.PI * 1.55);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
    } else if (app.hairStyle === 'bob') {
        ctx.beginPath();
        ctx.arc(-0.2, 0, 7.6, Math.PI * 0.35, Math.PI * 1.65);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
    } else if (app.hairStyle === 'slick') {
        ctx.beginPath();
        ctx.ellipse(-0.4, 0, 6.6, 6.2, 0, Math.PI * 0.4, Math.PI * 1.6);
        ctx.fill();
        ctx.stroke();
    } else if (app.hairStyle === 'curly') {
        for (let i = -2; i <= 2; i++) {
            const ang = Math.PI + i * 0.42;
            ctx.beginPath();
            ctx.arc(Math.cos(ang) * 4.5, Math.sin(ang) * 4.8, 3.3, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        }
    } else if (app.hairStyle === 'bun') {
        ctx.beginPath();
        ctx.arc(0, 0, 6.8, Math.PI * 0.48, Math.PI * 1.52);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(-6.4, 0, 3.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    }
}

function drawHat(ctx, app, ink) {
    ctx.fillStyle = app.hatColor;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.7;

    if (app.hat === 'fedora') {
        // Brim
        ctx.beginPath();
        ctx.ellipse(0.8, 0, 8.8, 7.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Crown
        ctx.fillStyle = app.trim;
        ctx.beginPath();
        ctx.ellipse(0.4, 0, 5.2, 4.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    } else if (app.hat === 'beret') {
        ctx.beginPath();
        ctx.ellipse(-0.8, -1.2, 7.6, 6.8, -0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(-1.8, -1.5, 1.3, 0, Math.PI * 2);
        ctx.fillStyle = ink;
        ctx.fill();
    } else if (app.hat === 'cap') {
        // Visor pointing forward (+x)
        ctx.fillStyle = ink;
        ctx.beginPath();
        ctx.ellipse(5.8, 0, 4.2, 4.8, 0, -Math.PI * 0.45, Math.PI * 0.45);
        ctx.fill();
        // Cap dome
        ctx.fillStyle = app.hatColor;
        ctx.beginPath();
        ctx.arc(0.5, 0, 6.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    } else if (app.hat === 'beanie') {
        ctx.beginPath();
        ctx.arc(0.2, 0, 6.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = app.trim;
        ctx.beginPath();
        ctx.arc(-2.5, 0, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    }
}
