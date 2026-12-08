// Turbo Monopoly — 3D Interactive Dice Controller (CSS 3D Cubes + Gyro/Shake + Swipe-to-Roll)

// Exact cube rotations so each face points straight toward the viewer (+Z)
const FACE_ROTATIONS = {
    1: { rx: 0,   ry: 0 },
    2: { rx: 0,   ry: -90 },
    3: { rx: -90, ry: 0 },
    4: { rx: 90,  ry: 0 },
    5: { rx: 0,   ry: 90 },
    6: { rx: 0,   ry: 180 }
};

// 3x3 pip grid positions (1..9) for each die value
const PIP_LAYOUTS = {
    1: [5],
    2: [1, 9],
    3: [1, 5, 9],
    4: [1, 3, 7, 9],
    5: [1, 3, 5, 7, 9],
    6: [1, 3, 4, 6, 7, 9]
};

const FACE_CLASSES = [
    { val: 1, cls: 'face-1' },
    { val: 2, cls: 'face-2' },
    { val: 3, cls: 'face-3' },
    { val: 4, cls: 'face-4' },
    { val: 5, cls: 'face-5' },
    { val: 6, cls: 'face-6' }
];

function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
}

export class Dice3DController {
    constructor(options = {}) {
        this.onTriggerRoll = options.onTriggerRoll || (() => {});
        this.onHaptic = options.onHaptic || (() => {});
        this.onGyroStatusChange = options.onGyroStatusChange || (() => {});

        this.container = null;
        this.trayEl = null;
        this.swipeHintEl = null;
        this.resultBadgeEl = null;

        this.dice = [
            this.createDieState(-12, 16),
            this.createDieState(14, -18)
        ];

        this.mode = 'idle'; // 'idle' | 'rolling' | 'settled'
        this.enabled = false;
        this.rollElapsed = 0;
        this.rollDuration = 1.0;
        this.bounceTick1 = false;
        this.bounceTick2 = false;
        this.pendingValues = [1, 1];
        this.lastLaunchDir = { x: 0.25, y: -1 };

        // Gyro & Motion state
        this.gyroSupported = false;
        this.gyroNeedsPermission = false;
        this.gyroActive = false;
        this.tiltRx = 0;
        this.tiltRy = 0;
        this.lastShakeAt = 0;

        // Swipe state
        this.dragging = false;
        this.dragStartX = 0;
        this.dragStartY = 0;
        this.dragStartTime = 0;
        this.dragDx = 0;
        this.dragDy = 0;

        this.rafId = null;
        this.lastTime = 0;

        this.boundOrientation = this.handleOrientation.bind(this);
        this.boundMotion = this.handleMotion.bind(this);
        this.boundLoop = this.loop.bind(this);

        this.detectSensors();
    }

    createDieState(initRx, initRy) {
        return {
            el: null,
            shadowEl: null,
            rx: initRx,
            ry: initRy,
            rz: 0,
            startRx: initRx,
            startRy: initRy,
            targetRx: initRx,
            targetRy: initRy,
            offsetX: 0,
            offsetY: 0,
            bounceZ: 0
        };
    }

    detectSensors() {
        const hasMotion = typeof window !== 'undefined' && 'DeviceMotionEvent' in window;
        const hasOrient = typeof window !== 'undefined' && 'DeviceOrientationEvent' in window;
        this.gyroSupported = hasMotion || hasOrient;

        if (
            hasMotion &&
            typeof window.DeviceMotionEvent.requestPermission === 'function'
        ) {
            this.gyroNeedsPermission = true;
            this.gyroActive = false;
        } else if (this.gyroSupported && window.isSecureContext) {
            this.attachSensorListeners();
        }
    }

    async requestGyroPermission() {
        try {
            if (typeof window.DeviceMotionEvent?.requestPermission === 'function') {
                const res = await window.DeviceMotionEvent.requestPermission();
                if (res !== 'granted') return false;
            }
            if (typeof window.DeviceOrientationEvent?.requestPermission === 'function') {
                await window.DeviceOrientationEvent.requestPermission().catch(() => {});
            }
            this.gyroNeedsPermission = false;
            this.attachSensorListeners();
            this.onGyroStatusChange(this.getSensorStatus());
            return true;
        } catch (_) {
            return false;
        }
    }

    attachSensorListeners() {
        if (this.gyroActive) return;
        window.addEventListener('deviceorientation', this.boundOrientation);
        window.addEventListener('devicemotion', this.boundMotion);
        this.gyroActive = true;
    }

    getSensorStatus() {
        if (this.gyroNeedsPermission) return 'needs_permission';
        if (this.gyroActive && this.hasReceivedSensorEvent) return 'active';
        return 'swipe_only';
    }

    handleOrientation(ev) {
        if (ev.beta === null && ev.gamma === null) return;
        if (!this.hasReceivedSensorEvent) {
            this.hasReceivedSensorEvent = true;
            this.onGyroStatusChange('active');
        }
        // Clamp gentle tabletop tilt (-28..28 deg)
        const gamma = Math.max(-28, Math.min(28, ev.gamma || 0));
        const beta = Math.max(-28, Math.min(28, (ev.beta || 45) - 45));
        this.tiltRy = gamma * 0.9;
        this.tiltRx = -beta * 0.85;
    }

    handleMotion(ev) {
        const acc = ev.accelerationIncludingGravity || ev.acceleration;
        if (!acc) return;
        const ax = acc.x || 0;
        const ay = acc.y || 0;
        const az = acc.z || 0;
        const mag = Math.sqrt(ax * ax + ay * ay + az * az);

        if (mag > 0.5 && !this.hasReceivedSensorEvent) {
            this.hasReceivedSensorEvent = true;
            this.onGyroStatusChange('active');
        }

        if (!this.enabled || this.mode !== 'idle') return;
        const now = Date.now();
        if (mag > 20.5 && now - this.lastShakeAt > 1500) {
            this.lastShakeAt = now;
            this.lastLaunchDir = {
                x: Math.max(-1, Math.min(1, ax / 12)),
                y: Math.max(-1, Math.min(1, ay / 12 || -1))
            };
            this.onHaptic([45, 25, 65]);
            this.triggerLocalRoll('shake');
        }
    }

    mount(containerEl) {
        if (this.container === containerEl && this.trayEl) return;
        this.container = containerEl;
        this.container.innerHTML = '';

        const tray = document.createElement('div');
        tray.className = 'dice-tray-3d';
        tray.innerHTML = `
            <div class="dice-tray-inner">
                <div class="dice-scene">
                    <div class="die-slot" id="die-slot-0">
                        <div class="die-shadow"></div>
                        <div class="die-cube"></div>
                    </div>
                    <div class="die-slot" id="die-slot-1">
                        <div class="die-shadow"></div>
                        <div class="die-cube"></div>
                    </div>
                </div>
                <div class="dice-result-badge" id="dice-result-badge"></div>
                <div class="dice-swipe-hint" id="dice-swipe-hint"></div>
            </div>
        `;
        this.container.appendChild(tray);

        this.trayEl = tray;
        this.resultBadgeEl = tray.querySelector('#dice-result-badge');
        this.swipeHintEl = tray.querySelector('#dice-swipe-hint');

        for (let i = 0; i < 2; i++) {
            const slot = tray.querySelector(`#die-slot-${i}`);
            const cubeEl = slot.querySelector('.die-cube');
            const shadowEl = slot.querySelector('.die-shadow');
            this.buildCubeFaces(cubeEl);
            this.dice[i].el = cubeEl;
            this.dice[i].shadowEl = shadowEl;
        }

        this.bindSwipeEvents(tray);
        this.startLoop();
    }

    buildCubeFaces(cubeEl) {
        cubeEl.innerHTML = '';
        for (const f of FACE_CLASSES) {
            const face = document.createElement('div');
            face.className = `die-face ${f.cls}`;
            const pips = PIP_LAYOUTS[f.val];
            const isRed = f.val === 1 || f.val === 4;
            for (let cell = 1; cell <= 9; cell++) {
                const span = document.createElement('span');
                if (pips.includes(cell)) {
                    span.className = `die-pip ${isRed ? 'pip-red' : ''}`;
                }
                face.appendChild(span);
            }
            cubeEl.appendChild(face);
        }
    }

    bindSwipeEvents(tray) {
        tray.addEventListener('pointerdown', (e) => {
            if (!this.enabled || this.mode !== 'idle') return;
            this.dragging = true;
            this.dragStartX = e.clientX;
            this.dragStartY = e.clientY;
            this.dragStartTime = performance.now();
            this.dragDx = 0;
            this.dragDy = 0;
            tray.classList.add('is-dragging');
            try { tray.setPointerCapture(e.pointerId); } catch (_) {}
        });

        tray.addEventListener('pointermove', (e) => {
            if (!this.dragging) return;
            this.dragDx = Math.max(-90, Math.min(90, e.clientX - this.dragStartX));
            this.dragDy = Math.max(-90, Math.min(90, e.clientY - this.dragStartY));
        });

        const endDrag = () => {
            if (!this.dragging) return;
            this.dragging = false;
            tray.classList.remove('is-dragging');

            const dist = Math.hypot(this.dragDx, this.dragDy);
            const dt = Math.max(16, performance.now() - this.dragStartTime);
            const speed = dist / dt; // px/ms

            if (dist >= 36 || speed >= 0.35) {
                this.lastLaunchDir = {
                    x: dist > 0 ? this.dragDx / dist : 0,
                    y: dist > 0 ? this.dragDy / dist : -1
                };
                this.onHaptic([35, 20, 55]);
                this.triggerLocalRoll('swipe');
            }
            this.dragDx = 0;
            this.dragDy = 0;
        };

        tray.addEventListener('pointerup', endDrag);
        tray.addEventListener('pointercancel', endDrag);
    }

    setReady(hintText = '') {
        this.enabled = true;
        if (this.mode !== 'rolling') {
            this.mode = 'idle';
        }
        if (this.resultBadgeEl) {
            this.resultBadgeEl.classList.remove('visible');
        }
        if (this.swipeHintEl && hintText) {
            this.swipeHintEl.textContent = hintText;
        }
    }

    setHintText(text) {
        if (this.swipeHintEl) {
            this.swipeHintEl.textContent = text;
        }
    }

    triggerLocalRoll(method = 'tap') {
        if (!this.enabled || this.mode !== 'idle') return;
        this.enabled = false;
        this.onTriggerRoll({
            method,
            dirX: Number(this.lastLaunchDir.x.toFixed(2)),
            dirY: Number(this.lastLaunchDir.y.toFixed(2))
        });
    }

    playRollToValues(values, resultTextBuilder = null) {
        const d1 = Math.max(1, Math.min(6, Number(values?.[0]) || 1));
        const d2 = Math.max(1, Math.min(6, Number(values?.[1]) || 1));
        this.pendingValues = [d1, d2];
        this.resultTextBuilder = resultTextBuilder;
        this.mode = 'rolling';
        this.enabled = false;
        this.rollElapsed = 0;
        this.rollDuration = 0.98;
        this.bounceTick1 = false;
        this.bounceTick2 = false;

        if (this.resultBadgeEl) {
            this.resultBadgeEl.classList.remove('visible');
        }

        const dirSignX = this.lastLaunchDir.y <= 0 ? 1 : -1;
        const dirSignY = this.lastLaunchDir.x >= 0 ? 1 : -1;

        [d1, d2].forEach((val, idx) => {
            const d = this.dice[idx];
            const face = FACE_ROTATIONS[val] || FACE_ROTATIONS[1];
            d.startRx = d.rx;
            d.startRy = d.ry;
            const spinsX = (2 + idx) * dirSignX;
            const spinsY = (2 + (1 - idx)) * dirSignY;
            // Normalize target angle to land cleanly on exact face
            const baseRx = Math.round(d.rx / 360) * 360 + spinsX * 360 + face.rx;
            const baseRy = Math.round(d.ry / 360) * 360 + spinsY * 360 + face.ry;
            d.targetRx = baseRx;
            d.targetRy = baseRy;
        });
    }

    startLoop() {
        if (this.rafId) return;
        this.lastTime = performance.now();
        this.rafId = requestAnimationFrame(this.boundLoop);
    }

    unmount() {
        if (this.rafId) {
            cancelAnimationFrame(this.rafId);
            this.rafId = null;
        }
        this.container = null;
        this.trayEl = null;
    }

    loop(now) {
        const dt = Math.min(0.05, (now - this.lastTime) / 1000);
        this.lastTime = now;

        if (this.mode === 'idle') {
            const tSec = now * 0.0018;
            this.dice.forEach((d, idx) => {
                const idleRx = (idx === 0 ? -16 : 16) + Math.sin(tSec + idx * 1.8) * 5;
                const idleRy = (idx === 0 ? 20 : -20) + Math.cos(tSec * 0.9 + idx) * 6;
                const dragRx = -this.dragDy * 0.7;
                const dragRy = this.dragDx * 0.7;
                const goalRx = idleRx + this.tiltRx + dragRx;
                const goalRy = idleRy + this.tiltRy + dragRy;

                d.rx += (goalRx - d.rx) * Math.min(1, dt * 10);
                d.ry += (goalRy - d.ry) * Math.min(1, dt * 10);
                d.offsetX += (this.dragDx * 0.25 - d.offsetX) * Math.min(1, dt * 14);
                d.offsetY += (this.dragDy * 0.25 - d.offsetY) * Math.min(1, dt * 14);
                d.bounceZ += (0 - d.bounceZ) * Math.min(1, dt * 10);
            });
        } else if (this.mode === 'rolling') {
            this.rollElapsed += dt;
            const p = Math.min(1, this.rollElapsed / this.rollDuration);
            const eased = easeOutCubic(p);

            // Two damped parabolic bounces
            let z = 0;
            if (p < 0.62) {
                const bp = p / 0.62;
                z = Math.sin(bp * Math.PI) * 58;
            } else if (p < 0.88) {
                if (!this.bounceTick1) {
                    this.bounceTick1 = true;
                    this.onHaptic(18);
                }
                const bp = (p - 0.62) / 0.26;
                z = Math.sin(bp * Math.PI) * 18;
            } else if (!this.bounceTick2) {
                this.bounceTick2 = true;
                this.onHaptic(12);
            }

            const arcSpread = Math.sin(p * Math.PI);
            this.dice.forEach((d, idx) => {
                d.rx = d.startRx + (d.targetRx - d.startRx) * eased;
                d.ry = d.startRy + (d.targetRy - d.startRy) * eased;
                d.offsetX = (idx === 0 ? -1 : 1) * arcSpread * 16 + this.lastLaunchDir.x * arcSpread * 18;
                d.offsetY = this.lastLaunchDir.y * arcSpread * 24;
                d.bounceZ = z;
            });

            if (p >= 1) {
                this.mode = 'settled';
                if (this.resultBadgeEl) {
                    const [a, b] = this.pendingValues;
                    const txt = this.resultTextBuilder
                        ? this.resultTextBuilder(a, b)
                        : `${a} + ${b} = ${a + b}${a === b ? ' (ĐÔI!)' : ''}`;
                    this.resultBadgeEl.textContent = txt;
                    this.resultBadgeEl.classList.add('visible');
                }
            }
        }

        this.applyTransforms();
        this.rafId = requestAnimationFrame(this.boundLoop);
    }

    applyTransforms() {
        for (const d of this.dice) {
            if (!d.el) continue;
            const scale = 1 + (d.bounceZ / 260);
            d.el.style.transform = `translate3d(${d.offsetX.toFixed(1)}px, ${(d.offsetY - d.bounceZ * 0.55).toFixed(1)}px, 0px) scale(${scale.toFixed(3)}) rotateX(${d.rx.toFixed(1)}deg) rotateY(${d.ry.toFixed(1)}deg)`;
            if (d.shadowEl) {
                const sScale = Math.max(0.58, 1 - d.bounceZ / 130);
                const sAlpha = Math.max(0.14, 0.34 - d.bounceZ / 260);
                d.shadowEl.style.transform = `translate(${d.offsetX.toFixed(1)}px, ${(d.offsetY * 0.35).toFixed(1)}px) scale(${sScale.toFixed(2)})`;
                d.shadowEl.style.opacity = sAlpha.toFixed(2);
            }
        }
    }
}
