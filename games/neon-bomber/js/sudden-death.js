// Sudden Death Spiral Iron Wall System (Triggers after 60s, 1.0s red warning per tile)

import { TILE } from './grid.js';

export class SuddenDeathManager {
    constructor(triggerSeconds = 60) {
        this.triggerSeconds = triggerSeconds;
        this.active = false;
        this.spiral = [];
        this.nextIndex = 0;
        this.dropInterval = 0.52;
        this.warningDuration = 1.0;
        this.spawnTimer = 0;
        this.warnings = []; // { col, row, timer }
    }

    reset(grid) {
        this.active = false;
        this.spiral = this.buildSpiral(grid.cols, grid.rows);
        this.nextIndex = 0;
        this.spawnTimer = 0;
        this.warnings = [];
    }

    buildSpiral(cols, rows) {
        const order = [];
        let top = 1;
        let bottom = rows - 2;
        let left = 1;
        let right = cols - 2;

        while (top <= bottom && left <= right) {
            for (let c = left; c <= right; c++) order.push({ col: c, row: top });
            top++;
            for (let r = top; r <= bottom; r++) order.push({ col: right, row: r });
            right--;
            if (top <= bottom) {
                for (let c = right; c >= left; c--) order.push({ col: c, row: bottom });
                bottom--;
            }
            if (left <= right) {
                for (let r = bottom; r >= top; r--) order.push({ col: left, row: r });
                left++;
            }
        }
        return order;
    }

    update(dt, roundTime, grid, onTriggerStart, onTileSlam) {
        if (!this.active && roundTime >= this.triggerSeconds) {
            this.active = true;
            this.spawnTimer = 0;
            if (onTriggerStart) onTriggerStart();
        }

        if (!this.active) return;

        // Tick active warnings and slam down iron blocks
        for (let i = this.warnings.length - 1; i >= 0; i--) {
            const w = this.warnings[i];
            w.timer -= dt;
            if (w.timer <= 0) {
                this.warnings.splice(i, 1);
                grid.set(w.col, w.row, TILE.IRON);
                if (onTileSlam) onTileSlam(w.col, w.row);
            }
        }

        // Queue next warning tile in spiral
        if (this.nextIndex < this.spiral.length) {
            this.spawnTimer -= dt;
            if (this.spawnTimer <= 0) {
                // Skip tiles that are already IRON
                while (this.nextIndex < this.spiral.length) {
                    const coord = this.spiral[this.nextIndex++];
                    if (grid.get(coord.col, coord.row) !== TILE.IRON) {
                        this.warnings.push({
                            col: coord.col,
                            row: coord.row,
                            timer: this.warningDuration
                        });
                        break;
                    }
                }
                this.spawnTimer = this.dropInterval;
            }
        }
    }

    isWarningAt(col, row) {
        return this.warnings.some((w) => w.col === col && w.row === row);
    }
}
