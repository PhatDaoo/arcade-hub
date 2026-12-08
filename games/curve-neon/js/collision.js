// Offscreen Collision Canvas (O(1) pixel collision) + Crisp Matte Tabletop Trail Layer

export class CollisionArena {
    constructor(width, height) {
        this.width = width;
        this.height = height;

        // 1. Crisp Offscreen Collision Canvas (exact hitbox)
        this.collisionCanvas = document.createElement('canvas');
        this.collisionCanvas.width = width;
        this.collisionCanvas.height = height;
        this.collisionCtx = this.collisionCanvas.getContext('2d', { willReadFrequently: true });

        // 2. Visible Matte Tabletop Trail Layer (clean satin vinyl finish, zero neon blur)
        this.trailCanvas = document.createElement('canvas');
        this.trailCanvas.width = width;
        this.trailCanvas.height = height;
        this.trailCtx = this.trailCanvas.getContext('2d');
    }

    clear() {
        this.collisionCtx.clearRect(0, 0, this.width, this.height);
        this.trailCtx.clearRect(0, 0, this.width, this.height);
    }

    /**
     * Draw a matte trail segment onto both the exact collision canvas and the visible trail layer.
     */
    drawSegment(x1, y1, x2, y2, lineWidth, color) {
        // Guard against wrap-around teleports drawing a line across the whole arena
        const dx = x2 - x1;
        const dy = y2 - y1;
        if (dx * dx + dy * dy > 1600) return;

        // Exact collision stroke (slightly inset by 0.5px for fair gap-squeezing)
        const cCtx = this.collisionCtx;
        cCtx.strokeStyle = '#000000';
        cCtx.lineWidth = Math.max(2, lineWidth - 0.5);
        cCtx.lineCap = 'round';
        cCtx.lineJoin = 'round';
        cCtx.beginPath();
        cCtx.moveTo(x1, y1);
        cCtx.lineTo(x2, y2);
        cCtx.stroke();

        // Visible matte vinyl ribbon stroke
        const tCtx = this.trailCtx;
        tCtx.save();
        tCtx.strokeStyle = color;
        tCtx.lineWidth = lineWidth;
        tCtx.lineCap = 'round';
        tCtx.lineJoin = 'round';
        tCtx.beginPath();
        tCtx.moveTo(x1, y1);
        tCtx.lineTo(x2, y2);
        tCtx.stroke();

        // Subtle satin sheen down the center of the ribbon
        tCtx.strokeStyle = 'rgba(255, 255, 255, 0.26)';
        tCtx.lineWidth = Math.max(1.2, lineWidth * 0.24);
        tCtx.beginPath();
        tCtx.moveTo(x1, y1);
        tCtx.lineTo(x2, y2);
        tCtx.stroke();
        tCtx.restore();
    }

    /**
     * O(1) check whether a single coordinate is occupied by any trail.
     */
    isPointOccupied(x, y) {
        const ix = Math.round(x);
        const iy = Math.round(y);
        if (ix < 0 || ix >= this.width || iy < 0 || iy >= this.height) {
            return true;
        }
        const pixel = this.collisionCtx.getImageData(ix, iy, 1, 1).data;
        return pixel[3] > 45;
    }

    /**
     * Checks 3 sensor points ahead of the player's nose at distance (radius + 2.5px)
     * so the player never self-collides with the trail segment just drawn behind them.
     */
    checkTrailCollision(x, y, angle, radius, wallWrap = false) {
        const dist = radius + 2.5;
        const offsets = [0, -0.52, 0.52];

        for (let i = 0; i < offsets.length; i++) {
            const a = angle + offsets[i];
            let sx = x + Math.cos(a) * dist;
            let sy = y + Math.sin(a) * dist;

            if (wallWrap) {
                sx = ((sx % this.width) + this.width) % this.width;
                sy = ((sy % this.height) + this.height) % this.height;
            } else {
                if (sx < 0 || sx >= this.width || sy < 0 || sy >= this.height) {
                    continue;
                }
            }

            const ix = Math.floor(sx);
            const iy = Math.floor(sy);
            const alpha = this.collisionCtx.getImageData(ix, iy, 1, 1).data[3];
            if (alpha > 45) {
                return true;
            }
        }
        return false;
    }

    renderTrails(ctx) {
        ctx.drawImage(this.trailCanvas, 0, 0);
    }
}
