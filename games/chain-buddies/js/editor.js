// Visual Map Editor for Chain Buddies (Click/Drag Paint, Button<->Gate/Bridge Linking, LocalStorage & JSON)

import {
    GRID_COLS,
    GRID_ROWS,
    TILE_SIZE,
    WORLD_WIDTH,
    WORLD_HEIGHT,
    LINK_COLORS,
    createEmptyGrid,
    normalizeLevelData,
    parseLevel,
    loadCustomMaps,
    saveCustomMap,
    saveTestLevel,
    consumeTestLevel
} from './levels.js';
import { drawWorld } from './entities.js';
import { soundManager } from './sound.js';

const canvas = document.getElementById('editor-canvas');
const ctx = canvas.getContext('2d');
const mapNameInput = document.getElementById('map-name');
const chkRope = document.getElementById('chk-rope');
const rngRopeLen = document.getElementById('rng-rope-len');
const ropeLenVal = document.getElementById('rope-len-val');
const jsonModal = document.getElementById('json-modal');
const jsonTextarea = document.getElementById('json-textarea');
const toastEl = document.getElementById('toast');

let mapId = `custom-${Date.now()}`;
let grid = createEmptyGrid();
let selectedTool = '#';
let selectedLinkId = 1;
let isMouseDown = false;
let mouseButton = 0;
let hoverCell = { c: -1, r: -1 };
let toastTimeout = null;

// Seed starter spawn, key, and exit so a fresh editor map is immediately testable
function seedDefaultElements() {
    setCell(3, 14, 'P');
    setCell(14, 11, 'K');
    setCell(13, 12, '#');
    setCell(14, 12, '#');
    setCell(15, 12, '#');
    setCell(26, 14, 'E');
}

function showToast(msg, isError = false) {
    toastEl.textContent = msg;
    toastEl.style.background = isError ? '#ef4444' : '#22c55e';
    toastEl.style.color = isError ? '#ffffff' : '#11141b';
    toastEl.classList.add('show');
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => toastEl.classList.remove('show'), 2200);
}

function getEffectiveChar() {
    if (selectedTool === 'BTN') return String(selectedLinkId);
    if (selectedTool === 'GATE') return String.fromCharCode(96 + selectedLinkId); // a..d
    if (selectedTool === 'BRIDGE') return String.fromCharCode(64 + selectedLinkId); // A..D
    return selectedTool;
}

function setCell(c, r, ch) {
    if (c < 0 || c >= GRID_COLS || r < 0 || r >= GRID_ROWS) return;

    // Ensure only one Key (K) or Exit Door (E) exists at a time
    if (ch === 'K' || ch === 'E') {
        for (let rr = 0; rr < GRID_ROWS; rr++) {
            if (grid[rr].includes(ch)) {
                grid[rr] = grid[rr].split(ch).join('.');
            }
        }
    }

    const row = grid[r];
    if (row[c] === ch) return;
    grid[r] = row.slice(0, c) + ch + row.slice(c + 1);
    render();
}

function buildLevelData() {
    return normalizeLevelData({
        id: mapId,
        name: mapNameInput.value.trim() || 'My Co-op Map',
        desc: chkRope.checked ? 'Custom Rope Tether puzzle map.' : 'Custom co-op puzzle map.',
        ropeEnabled: chkRope.checked,
        ropeLength: Number(rngRopeLen.value) || 175,
        grid: [...grid]
    });
}

function loadLevelIntoEditor(lvl) {
    const norm = normalizeLevelData(lvl);
    mapId = norm.id;
    mapNameInput.value = norm.name;
    chkRope.checked = norm.ropeEnabled;
    rngRopeLen.value = String(norm.ropeLength);
    ropeLenVal.textContent = `${norm.ropeLength}px`;
    grid = [...norm.grid];
    render();
}

function resizeCanvas() {
    const wrap = document.querySelector('.editor-canvas-wrap');
    if (!wrap) return;
    const availW = Math.max(320, wrap.clientWidth - 28);
    const availH = Math.max(200, wrap.clientHeight - 48);
    const scale = Math.min(availW / WORLD_WIDTH, availH / WORLD_HEIGHT);
    canvas.style.width = `${Math.floor(WORLD_WIDTH * scale)}px`;
    canvas.style.height = `${Math.floor(WORLD_HEIGHT * scale)}px`;
}

function getCellFromEvent(e) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = WORLD_WIDTH / rect.width;
    const scaleY = WORLD_HEIGHT / rect.height;
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;
    return {
        c: Math.floor(x / TILE_SIZE),
        r: Math.floor(y / TILE_SIZE)
    };
}

function render() {
    const world = parseLevel(buildLevelData());
    drawWorld(ctx, world, [], 6, 0);

    // Subtle editor grid lines
    ctx.strokeStyle = 'rgba(17, 20, 27, 0.11)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let c = 1; c < GRID_COLS; c++) {
        ctx.moveTo(c * TILE_SIZE, 0);
        ctx.lineTo(c * TILE_SIZE, WORLD_HEIGHT);
    }
    for (let r = 1; r < GRID_ROWS; r++) {
        ctx.moveTo(0, r * TILE_SIZE);
        ctx.lineTo(WORLD_WIDTH, r * TILE_SIZE);
    }
    ctx.stroke();

    // Draw Spawn markers (P) clearly in editor
    for (let r = 0; r < GRID_ROWS; r++) {
        for (let c = 0; c < GRID_COLS; c++) {
            if (grid[r][c] === 'P') {
                const x = c * TILE_SIZE + 5;
                const y = r * TILE_SIZE + 4;
                ctx.fillStyle = '#0ea5e9';
                ctx.strokeStyle = '#11141b';
                ctx.lineWidth = 2.4;
                ctx.fillRect(x, y, 30, 32);
                ctx.strokeRect(x, y, 30, 32);
                ctx.fillStyle = '#ffffff';
                ctx.font = '700 13px Arial, sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText('P', x + 15, y + 17);
            }
        }
    }

    // Hover highlight
    if (hoverCell.c >= 0 && hoverCell.c < GRID_COLS && hoverCell.r >= 0 && hoverCell.r < GRID_ROWS) {
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 3;
        ctx.strokeRect(
            hoverCell.c * TILE_SIZE + 1.5,
            hoverCell.r * TILE_SIZE + 1.5,
            TILE_SIZE - 3,
            TILE_SIZE - 3
        );
    }
}

// ==================== INTERACTION ====================
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    isMouseDown = true;
    mouseButton = e.button;
    const cell = getCellFromEvent(e);
    hoverCell = cell;
    const ch = mouseButton === 2 ? '.' : getEffectiveChar();
    setCell(cell.c, cell.r, ch);
});

canvas.addEventListener('pointermove', (e) => {
    const cell = getCellFromEvent(e);
    const changed = cell.c !== hoverCell.c || cell.r !== hoverCell.r;
    hoverCell = cell;
    if (isMouseDown) {
        const ch = mouseButton === 2 ? '.' : getEffectiveChar();
        setCell(cell.c, cell.r, ch);
    } else if (changed) {
        render();
    }
});

window.addEventListener('pointerup', () => {
    isMouseDown = false;
});

canvas.addEventListener('pointerleave', () => {
    hoverCell = { c: -1, r: -1 };
    render();
});

// Tool selection
document.querySelectorAll('.tool-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
        soundManager.playClick();
        document.querySelectorAll('.tool-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        selectedTool = btn.dataset.tool;
    });
});

// Link ID selection (1..4)
function updateLinkSwatches() {
    const color = LINK_COLORS[selectedLinkId] || '#ef4444';
    const swBtn = document.getElementById('swatch-btn');
    const swGate = document.getElementById('swatch-gate');
    const swBridge = document.getElementById('swatch-bridge');

    swBtn.style.background = color;
    swBtn.textContent = String(selectedLinkId);

    swGate.style.background = color;
    swGate.textContent = String.fromCharCode(96 + selectedLinkId);

    swBridge.style.background = color;
    swBridge.textContent = String.fromCharCode(64 + selectedLinkId);
}

document.querySelectorAll('#link-id-pills .count-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
        soundManager.playClick();
        selectedLinkId = Number(btn.dataset.link);
        document.querySelectorAll('#link-id-pills .count-pill').forEach((b) => {
            b.classList.toggle('active', Number(b.dataset.link) === selectedLinkId);
        });
        updateLinkSwatches();
    });
});

rngRopeLen.addEventListener('input', () => {
    ropeLenVal.textContent = `${rngRopeLen.value}px`;
});

// Topbar actions
document.getElementById('btn-clear-grid').addEventListener('click', () => {
    soundManager.playClick();
    grid = createEmptyGrid();
    seedDefaultElements();
    render();
    showToast('Grid reset');
});

document.getElementById('btn-save-local').addEventListener('click', () => {
    soundManager.playClick();
    const saved = saveCustomMap(buildLevelData());
    mapId = saved.id;
    showToast(`Saved "${saved.name}" to My Maps!`);
});

document.getElementById('btn-test-now').addEventListener('click', () => {
    soundManager.playClick();
    const data = buildLevelData();
    saveTestLevel(data);
    window.location.href = 'index.html?test=1';
});

// JSON Modal
document.getElementById('btn-json-modal').addEventListener('click', () => {
    soundManager.playClick();
    jsonTextarea.value = JSON.stringify(buildLevelData(), null, 2);
    jsonModal.classList.add('show');
});

document.getElementById('btn-close-json').addEventListener('click', () => {
    jsonModal.classList.remove('show');
});

document.getElementById('btn-copy-json').addEventListener('click', async () => {
    try {
        await navigator.clipboard.writeText(jsonTextarea.value);
        showToast('Copied JSON to clipboard!');
    } catch {
        jsonTextarea.select();
        document.execCommand('copy');
        showToast('Copied JSON!');
    }
});

document.getElementById('btn-import-json').addEventListener('click', () => {
    try {
        const parsed = JSON.parse(jsonTextarea.value);
        loadLevelIntoEditor(parsed);
        jsonModal.classList.remove('show');
        showToast('Imported map JSON!');
    } catch {
        showToast('Invalid JSON format!', true);
    }
});

window.addEventListener('resize', resizeCanvas);

// ==================== BOOT ====================
const params = new URLSearchParams(window.location.search);
const editId = params.get('edit');
if (editId) {
    const found = loadCustomMaps().find((m) => m.id === editId);
    if (found) {
        loadLevelIntoEditor(found);
    } else {
        seedDefaultElements();
    }
} else if (params.get('resumeTest') === '1') {
    const testMap = consumeTestLevel();
    if (testMap) {
        loadLevelIntoEditor(testMap);
    } else {
        seedDefaultElements();
    }
} else {
    seedDefaultElements();
}

updateLinkSwatches();
resizeCanvas();
render();
