// Unified Input Manager: Keyboard (PC quick test P1-P4) + Phone WebRTC (P1-P8)

export const KEYBOARD_PRESETS = {
    1: { left: ['ArrowLeft'], right: ['ArrowRight'], label: '← / →' },
    2: { left: ['KeyA'], right: ['KeyD'], label: 'A / D' },
    3: { left: ['KeyJ'], right: ['KeyL'], label: 'J / L' },
    4: { left: ['Numpad4', 'KeyV'], right: ['Numpad6', 'KeyB'], label: 'Num4/6 or V/B' },
    5: { left: [], right: [], label: 'Phone Only' },
    6: { left: [], right: [], label: 'Phone Only' },
    7: { left: [], right: [], label: 'Phone Only' },
    8: { left: [], right: [], label: 'Phone Only' }
};

class InputManager {
    constructor() {
        this.keysDown = new Set();
        this.phoneState = {};
        for (let i = 1; i <= 8; i++) {
            this.phoneState[i] = {
                connected: false,
                dir: 0 // -1 (left), 0 (straight), 1 (right)
            };
        }
        this._bindKeyboard();
    }

    _bindKeyboard() {
        if (typeof window === 'undefined') return;

        window.addEventListener('keydown', (e) => {
            // Don't hijack typing inside name inputs
            const tag = e.target && e.target.tagName;
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

            if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) {
                e.preventDefault();
            }
            this.keysDown.add(e.code);
        });

        window.addEventListener('keyup', (e) => {
            this.keysDown.delete(e.code);
        });

        window.addEventListener('blur', () => {
            this.keysDown.clear();
        });
    }

    setPhoneSteer(slotNum, dir) {
        if (!this.phoneState[slotNum]) return;
        const clamped = dir < 0 ? -1 : dir > 0 ? 1 : 0;
        this.phoneState[slotNum].dir = clamped;
    }

    resetPhoneSlot(slotNum) {
        if (!this.phoneState[slotNum]) return;
        this.phoneState[slotNum].dir = 0;
    }

    /**
     * Returns unified steering direction (-1 = left, 0 = straight, +1 = right) for a slot.
     */
    getSteer(slotNum) {
        const phone = this.phoneState[slotNum];
        if (phone && phone.connected && phone.dir !== 0) {
            return phone.dir;
        }

        const preset = KEYBOARD_PRESETS[slotNum];
        if (!preset) return 0;

        let dir = 0;
        if (preset.left.some((code) => this.keysDown.has(code))) dir -= 1;
        if (preset.right.some((code) => this.keysDown.has(code))) dir += 1;
        return dir;
    }
}

export const inputManager = new InputManager();
