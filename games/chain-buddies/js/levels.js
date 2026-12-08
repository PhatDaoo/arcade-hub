// ASCII Grid + JSON Metadata Level Parser, LocalStorage Custom Maps & 10 Campaign Levels

export const GRID_COLS = 30;
export const GRID_ROWS = 17;
export const TILE_SIZE = 40;
export const WORLD_WIDTH = GRID_COLS * TILE_SIZE;  // 1200
export const WORLD_HEIGHT = GRID_ROWS * TILE_SIZE; // 680

export const CUSTOM_MAPS_KEY = 'chain_buddies_custom_maps_v1';
export const CLEARED_LEVELS_KEY = 'chain_buddies_cleared_v1';
export const TEST_LEVEL_KEY = 'chain_buddies_test_level_v1';

export const LINK_COLORS = {
    1: '#ef4444', // Red
    2: '#0ea5e9', // Blue
    3: '#22c55e', // Green
    4: '#a855f7'  // Purple
};

/**
 * ASCII Legend:
 *  .  Empty
 *  #  Solid Tile
 *  ^  Spike
 *  S  Spring
 *  K  Key
 *  E  Exit Door
 *  P  Player Spawn
 *  1..4  Pressure Button (ID 1..4)
 *  a..d  Retracting Gate (linked to Button 1..4; opens when pressed)
 *  A..D  Temporary Bridge (linked to Button 1..4; solidifies when pressed)
 *  H  Heavy Push Block (Weight 2)
 *  M  Heavy Push Block (Weight 3)
 *  N  Heavy Push Block (Weight 4)
 */

export const CAMPAIGN_LEVELS = [
    {
        id: 'campaign-1',
        name: '1. First Stack',
        desc: 'Jump on a buddy to reach the high key, then head to the exit.',
        ropeEnabled: false,
        ropeLength: 170,
        grid: [
            '##############################',
            '#............................#',
            '#............................#',
            '#............................#',
            '#............................#',
            '#............................#',
            '#............................#',
            '#............................#',
            '#............................#',
            '#............................#',
            '#.............K..............#',
            '#...........#####............#',
            '#............................#',
            '#............................#',
            '#...P....................E...#',
            '##############################',
            '##############################'
        ]
    },
    {
        id: 'campaign-2',
        name: '2. Tower Reach',
        desc: 'Build a human staircase to grab the key and reach the upper door.',
        ropeEnabled: false,
        ropeLength: 170,
        grid: [
            '##############################',
            '#............................#',
            '#............................#',
            '#............................#',
            '#............................#',
            '#............................#',
            '#............................#',
            '#..............K.............#',
            '#............#####...........#',
            '#............................#',
            '#............................#',
            '#......####..............E...#',
            '#......................#####.#',
            '#............................#',
            '#..P.........................#',
            '##############################',
            '##############################'
        ]
    },
    {
        id: 'campaign-3',
        name: '3. Hold the Bridge',
        desc: 'Hold Button 1 to extend the bridge, then hold the far button for your team.',
        ropeEnabled: false,
        ropeLength: 170,
        grid: [
            '##############################',
            '#............................#',
            '#............................#',
            '#............................#',
            '#............................#',
            '#............................#',
            '#............................#',
            '#............................#',
            '#............................#',
            '#............................#',
            '#......................K.....#',
            '#....................#####...#',
            '#............................#',
            '#............................#',
            '#..P....1.......1........E...#',
            '##########AAAAAA##############',
            '##########......##############'
        ]
    },
    {
        id: 'campaign-4',
        name: '4. Heavy Lifting',
        desc: 'Push the Weight-2 block together onto Button 1 to keep the gate open.',
        ropeEnabled: false,
        ropeLength: 170,
        grid: [
            '##############################',
            '#............................#',
            '#............................#',
            '#............................#',
            '#............................#',
            '#............................#',
            '#............................#',
            '#............................#',
            '#............................#',
            '#............................#',
            '#......................a.....#',
            '#......................a.....#',
            '#......................a.....#',
            '#......................a.....#',
            '#..P.....H.....1...K...a..E..#',
            '##############################',
            '##############################'
        ]
    },
    {
        id: 'campaign-5',
        name: '5. Spring Fever',
        desc: 'Use springs to bounce up to the upper deck, grab the key, and unlock the gate.',
        ropeEnabled: false,
        ropeLength: 170,
        grid: [
            '##############################',
            '#............................#',
            '#............................#',
            '#............................#',
            '#............................#',
            '#............................#',
            '#............................#',
            '#.................K....1.....#',
            '#.............##############.#',
            '#............................#',
            '#.......................a....#',
            '#.......................a....#',
            '#.......................a....#',
            '#.......................a....#',
            '#..P....S..^^^^.........a..E.#',
            '##############################',
            '##############################'
        ]
    },
    {
        id: 'campaign-6',
        name: '6. Spike Rhythm',
        desc: 'Cross the spike pit using springs and a team-held bridge.',
        ropeEnabled: false,
        ropeLength: 170,
        grid: [
            '##############################',
            '#............................#',
            '#............................#',
            '#............................#',
            '#............................#',
            '#............................#',
            '#............................#',
            '#............................#',
            '#............................#',
            '#............................#',
            '#.................K..........#',
            '#..............######........#',
            '#............................#',
            '#............................#',
            '#..P...S..^^^.1......1..S.E..#',
            '##############.AAAAAA.########',
            '##############.^^^^^^.########'
        ]
    },
    {
        id: 'campaign-7',
        name: '7. Tied Together',
        desc: 'Rope Tether ON! Move in sync across the chasm — anchor buddies who slip.',
        ropeEnabled: true,
        ropeLength: 175,
        grid: [
            '##############################',
            '#............................#',
            '#............................#',
            '#............................#',
            '#............................#',
            '#............................#',
            '#............................#',
            '#............................#',
            '#............................#',
            '#............................#',
            '#..............K.............#',
            '#............#####...........#',
            '#............................#',
            '#............................#',
            '#..P.....................E...#',
            '########...#########...#######',
            '########...#########...#######'
        ]
    },
    {
        id: 'campaign-8',
        name: '8. Pendulum Drop',
        desc: 'Anchor on top while a tethered buddy drops into the vault for the key.',
        ropeEnabled: true,
        ropeLength: 195,
        grid: [
            '##############################',
            '#............................#',
            '#............................#',
            '#............................#',
            '#............................#',
            '#............................#',
            '#............................#',
            '#............................#',
            '#............................#',
            '#..P.....................E...#',
            '############.....#############',
            '#..........#.....#...........#',
            '#..........#.....#...........#',
            '#..........#..K..#...........#',
            '#..........#######...........#',
            '##############################',
            '##############################'
        ]
    },
    {
        id: 'campaign-9',
        name: '9. Team Machine',
        desc: 'Push the heavy block onto Button 1 to build the bridge, then spring up to the exit.',
        ropeEnabled: false,
        ropeLength: 175,
        grid: [
            '##############################',
            '#............................#',
            '#............................#',
            '#............................#',
            '#............................#',
            '#............................#',
            '#............................#',
            '#..........................E.#',
            '#.......................######',
            '#............................#',
            '#..........K.................#',
            '#........#####...............#',
            '#............................#',
            '#............................#',
            '#..P..H....1......S..........#',
            '#############AAAA#############',
            '#############^^^^#############'
        ]
    },
    {
        id: 'campaign-10',
        name: '10. Grand Finale',
        desc: 'Rope + Heavy Block + Gate + Spring! Put every co-op skill together.',
        ropeEnabled: true,
        ropeLength: 195,
        grid: [
            '##############################',
            '#............................#',
            '#............................#',
            '#............................#',
            '#............................#',
            '#............................#',
            '#............................#',
            '#..................K.........#',
            '#................#####.......#',
            '#............................#',
            '#.......................a....#',
            '#.......................a....#',
            '#.......................a....#',
            '#.......................a....#',
            '#..P..H...1....S..^^^...a..E.#',
            '#############..###############',
            '#############..###############'
        ]
    }
];

export function createEmptyGrid() {
    const rows = [];
    for (let r = 0; r < GRID_ROWS; r++) {
        let line = '';
        for (let c = 0; c < GRID_COLS; c++) {
            if (r === 0 || r >= GRID_ROWS - 2 || c === 0 || c === GRID_COLS - 1) {
                line += '#';
            } else {
                line += '.';
            }
        }
        rows.push(line);
    }
    return rows;
}

export function normalizeLevelData(raw) {
    const grid = [];
    const sourceRows = Array.isArray(raw.grid) ? raw.grid : createEmptyGrid();
    for (let r = 0; r < GRID_ROWS; r++) {
        let rowStr = typeof sourceRows[r] === 'string' ? sourceRows[r] : '.'.repeat(GRID_COLS);
        if (rowStr.length < GRID_COLS) {
            rowStr = rowStr.padEnd(GRID_COLS, '.');
        } else if (rowStr.length > GRID_COLS) {
            rowStr = rowStr.slice(0, GRID_COLS);
        }
        grid.push(rowStr);
    }

    return {
        id: raw.id || `custom-${Date.now()}`,
        name: String(raw.name || 'Untitled Map').slice(0, 40),
        desc: String(raw.desc || 'Custom co-op puzzle map.').slice(0, 120),
        ropeEnabled: Boolean(raw.ropeEnabled),
        ropeLength: Math.max(90, Math.min(340, Number(raw.ropeLength) || 175)),
        grid
    };
}

/**
 * Parse a level definition into runtime world geometry and entities.
 */
export function parseLevel(levelDef) {
    const norm = normalizeLevelData(levelDef);
    const tiles = Array.from({ length: GRID_ROWS }, () => new Array(GRID_COLS).fill(0));
    const spikes = [];
    const springs = [];
    const buttons = [];
    const gates = [];
    const bridges = [];
    const blocks = [];
    const spawns = [];
    let key = null;
    let exitDoor = null;

    for (let r = 0; r < GRID_ROWS; r++) {
        const row = norm.grid[r];
        for (let c = 0; c < GRID_COLS; c++) {
            const ch = row[c];
            const x = c * TILE_SIZE;
            const y = r * TILE_SIZE;

            if (ch === '#') {
                tiles[r][c] = 1;
            } else if (ch === '^') {
                spikes.push({ x, y, w: TILE_SIZE, h: TILE_SIZE, c, r });
            } else if (ch === 'S') {
                springs.push({ x, y, w: TILE_SIZE, h: TILE_SIZE, c, r, bounceAnim: 0 });
            } else if (ch >= '1' && ch <= '4') {
                buttons.push({
                    id: Number(ch),
                    x: x + 4,
                    y: y + TILE_SIZE - 12,
                    w: TILE_SIZE - 8,
                    h: 12,
                    c,
                    r,
                    pressed: false
                });
            } else if (ch >= 'a' && ch <= 'd') {
                const linkId = ch.charCodeAt(0) - 96; // a->1, b->2, c->3, d->4
                gates.push({
                    id: linkId,
                    x,
                    y,
                    w: TILE_SIZE,
                    h: TILE_SIZE,
                    c,
                    r,
                    open: false
                });
            } else if (ch >= 'A' && ch <= 'D') {
                const linkId = ch.charCodeAt(0) - 64; // A->1, B->2, C->3, D->4
                bridges.push({
                    id: linkId,
                    x,
                    y,
                    w: TILE_SIZE,
                    h: TILE_SIZE,
                    c,
                    r,
                    solid: false
                });
            } else if (ch === 'H' || ch === 'M' || ch === 'N') {
                const weight = ch === 'H' ? 2 : ch === 'M' ? 3 : 4;
                blocks.push({
                    x,
                    y,
                    w: TILE_SIZE,
                    h: TILE_SIZE,
                    vx: 0,
                    vy: 0,
                    weight,
                    onGround: false,
                    pushCount: 0,
                    pushDir: 0
                });
            } else if (ch === 'K') {
                key = {
                    x: x + TILE_SIZE / 2,
                    y: y + TILE_SIZE / 2,
                    startX: x + TILE_SIZE / 2,
                    startY: y + TILE_SIZE / 2,
                    collectedBy: null,
                    used: false,
                    bobPhase: 0
                };
            } else if (ch === 'E') {
                exitDoor = {
                    x: x + 2,
                    y: y - 14,
                    w: TILE_SIZE - 4,
                    h: TILE_SIZE + 14,
                    unlocked: false,
                    enteredSlots: []
                };
            } else if (ch === 'P') {
                spawns.push({ x: x + 5, y: y + 6 });
            }
        }
    }

    if (spawns.length === 0) {
        spawns.push({ x: TILE_SIZE * 2, y: TILE_SIZE * 13 });
    }
    if (!exitDoor) {
        exitDoor = {
            x: (GRID_COLS - 3) * TILE_SIZE,
            y: (GRID_ROWS - 3) * TILE_SIZE - 14,
            w: TILE_SIZE - 4,
            h: TILE_SIZE + 14,
            unlocked: !key,
            enteredSlots: []
        };
    } else if (!key) {
        exitDoor.unlocked = true;
    }

    return {
        meta: norm,
        tiles,
        spikes,
        springs,
        buttons,
        gates,
        bridges,
        blocks,
        spawns,
        key,
        exitDoor
    };
}

// ==================== LOCALSTORAGE HELPERS ====================

export function loadCustomMaps() {
    try {
        const raw = localStorage.getItem(CUSTOM_MAPS_KEY);
        if (!raw) return [];
        const arr = JSON.parse(raw);
        if (!Array.isArray(arr)) return [];
        return arr.map(normalizeLevelData);
    } catch {
        return [];
    }
}

export function saveCustomMap(levelData) {
    const norm = normalizeLevelData(levelData);
    const list = loadCustomMaps();
    const idx = list.findIndex((m) => m.id === norm.id);
    if (idx >= 0) {
        list[idx] = norm;
    } else {
        list.unshift(norm);
    }
    localStorage.setItem(CUSTOM_MAPS_KEY, JSON.stringify(list));
    return norm;
}

export function deleteCustomMap(id) {
    const list = loadCustomMaps().filter((m) => m.id !== id);
    localStorage.setItem(CUSTOM_MAPS_KEY, JSON.stringify(list));
    return list;
}

export function loadClearedLevels() {
    try {
        const raw = localStorage.getItem(CLEARED_LEVELS_KEY);
        if (!raw) return [];
        const arr = JSON.parse(raw);
        return Array.isArray(arr) ? arr : [];
    } catch {
        return [];
    }
}

export function markLevelCleared(id) {
    const list = loadClearedLevels();
    if (!list.includes(id)) {
        list.push(id);
        localStorage.setItem(CLEARED_LEVELS_KEY, JSON.stringify(list));
    }
    return list;
}

export function saveTestLevel(levelData) {
    const norm = normalizeLevelData(levelData);
    localStorage.setItem(TEST_LEVEL_KEY, JSON.stringify(norm));
    return norm;
}

export function consumeTestLevel() {
    try {
        const raw = localStorage.getItem(TEST_LEVEL_KEY);
        if (!raw) return null;
        return normalizeLevelData(JSON.parse(raw));
    } catch {
        return null;
    }
}
