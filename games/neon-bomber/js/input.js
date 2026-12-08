// Unified Keyboard (PC Test) + Phone WebRTC Input Manager (Slots 1..6)

export const KEYBOARD_PRESETS = {
    1: {
        label: 'WASD + Space / E',
        up: ['KeyW'],
        down: ['KeyS'],
        left: ['KeyA'],
        right: ['KeyD'],
        bomb: ['Space'],
        special: ['KeyE']
    },
    2: {
        label: 'Arrows + Enter / Shift',
        up: ['ArrowUp'],
        down: ['ArrowDown'],
        left: ['ArrowLeft'],
        right: ['ArrowRight'],
        bomb: ['Enter', 'Slash'],
        special: ['ShiftRight', 'ControlRight']
    },
    3: {
        label: 'IJKL + U / O',
        up: ['KeyI'],
        down: ['KeyK'],
        left: ['KeyJ'],
        right: ['KeyL'],
        bomb: ['KeyU'],
        special: ['KeyO']
    }
};

class InputManager {
    constructor() {
        this.keysDown = new Set();
        this.keyDirOrder = { 1: [], 2: [], 3: [] };
        this.phoneState = {};

        for (let slot = 1; slot <= 6; slot++) {
            this.phoneState[slot] = {
                connected: false,
                dir: null,
                bomb: false,
                special: false
            };
        }

        window.addEventListener('keydown', (e) => {
            if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
            const code = e.code;
            if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
                e.preventDefault();
            }
            if (!this.keysDown.has(code)) {
                this.keysDown.add(code);
                this.trackDirPress(code);
            }
        });

        window.addEventListener('keyup', (e) => {
            const code = e.code;
            this.keysDown.delete(code);
            this.trackDirRelease(code);
        });

        window.addEventListener('blur', () => {
            this.keysDown.clear();
            this.keyDirOrder = { 1: [], 2: [], 3: [] };
        });
    }

    trackDirPress(code) {
        for (const slotStr of Object.keys(KEYBOARD_PRESETS)) {
            const slot = Number(slotStr);
            const preset = KEYBOARD_PRESETS[slot];
            for (const dir of ['up', 'down', 'left', 'right']) {
                if (preset[dir].includes(code)) {
                    const arr = this.keyDirOrder[slot];
                    const idx = arr.indexOf(dir);
                    if (idx !== -1) arr.splice(idx, 1);
                    arr.push(dir);
                }
            }
        }
    }

    trackDirRelease(code) {
        for (const slotStr of Object.keys(KEYBOARD_PRESETS)) {
            const slot = Number(slotStr);
            const preset = KEYBOARD_PRESETS[slot];
            for (const dir of ['up', 'down', 'left', 'right']) {
                if (preset[dir].includes(code)) {
                    const arr = this.keyDirOrder[slot];
                    const idx = arr.indexOf(dir);
                    if (idx !== -1) arr.splice(idx, 1);
                }
            }
        }
    }

    setPhoneMove(slot, dir) {
        const ps = this.phoneState[slot];
        if (!ps) return;
        if (dir === 'up' || dir === 'down' || dir === 'left' || dir === 'right') {
            ps.dir = dir;
        } else {
            ps.dir = null;
        }
    }

    setPhoneAction(slot, btn, pressed) {
        const ps = this.phoneState[slot];
        if (!ps) return;
        if (btn === 'bomb') {
            ps.bomb = !!pressed;
            if (pressed) ps.bombLatch = true;
        } else if (btn === 'special') {
            ps.special = !!pressed;
            if (pressed) ps.specialLatch = true;
        }
    }

    resetPhoneSlot(slot) {
        const ps = this.phoneState[slot];
        if (!ps) return;
        ps.dir = null;
        ps.bomb = false;
        ps.special = false;
        ps.bombLatch = false;
        ps.specialLatch = false;
    }

    isPhoneConnected(slot) {
        return !!(this.phoneState[slot] && this.phoneState[slot].connected);
    }

    getInput(slot) {
        const ps = this.phoneState[slot];
        let dir = ps && ps.dir ? ps.dir : null;
        let bomb = !!(ps && (ps.bomb || ps.bombLatch));
        let special = !!(ps && (ps.special || ps.specialLatch));
        if (ps) {
            ps.bombLatch = false;
            ps.specialLatch = false;
        }

        const preset = KEYBOARD_PRESETS[slot];
        if (preset) {
            const order = this.keyDirOrder[slot];
            if (!dir && order && order.length > 0) {
                dir = order[order.length - 1];
            }
            if (!bomb && preset.bomb.some((c) => this.keysDown.has(c))) {
                bomb = true;
            }
            if (!special && preset.special.some((c) => this.keysDown.has(c))) {
                special = true;
            }
        }

        return { dir, bomb, special };
    }
}

export const inputManager = new InputManager();
