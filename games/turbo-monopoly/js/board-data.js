// Turbo Monopoly — 28-Tile Board Data (8x8 perimeter, 7 color groups of 2-3 tiles)

export const PLAYER_COLORS = [
    { id: 'red',    name: 'Đỏ Ruby',       hex: '#ef4444', dark: '#991b1b' },
    { id: 'blue',   name: 'Xanh Biển',     hex: '#0ea5e9', dark: '#075985' },
    { id: 'green',  name: 'Xanh Lá',       hex: '#22c55e', dark: '#166534' },
    { id: 'amber',  name: 'Vàng Hổ Phách', hex: '#f59e0b', dark: '#b45309' },
    { id: 'purple', name: 'Tím Hoàng Gia', hex: '#a855f7', dark: '#6b21a8' },
    { id: 'pink',   name: 'Hồng San Hô',   hex: '#ec4899', dark: '#9d174d' }
];

export const COLOR_GROUPS = {
    brown:  { id: 'brown',  name: 'Phố Cổ',     color: '#92400e', text: '#ffffff', tileIds: [1, 3] },
    sky:    { id: 'sky',    name: 'Cao Nguyên', color: '#0284c7', text: '#ffffff', tileIds: [5, 6] },
    pink:   { id: 'pink',   name: 'Di Sản',     color: '#db2777', text: '#ffffff', tileIds: [8, 10, 11] },
    orange: { id: 'orange', name: 'Biển Đảo',   color: '#ea580c', text: '#ffffff', tileIds: [12, 13] },
    red:    { id: 'red',    name: 'Vịnh Xanh',  color: '#dc2626', text: '#ffffff', tileIds: [15, 17, 18] },
    green:  { id: 'green',  name: 'Đô Thị Mới', color: '#16a34a', text: '#ffffff', tileIds: [19, 20] },
    blue:   { id: 'blue',   name: 'Trung Tâm',  color: '#1d4ed8', text: '#ffffff', tileIds: [22, 24, 27] }
};

export const BOARD_TILES = [
    // Bottom Row (right -> left: col 7 -> 0, row 7)
    { id: 0,  type: 'go',       name: 'BẮT ĐẦU',      shortName: 'BẮT ĐẦU',     sub: '+$200', gridCol: 7, gridRow: 7, side: 'corner' },
    { id: 1,  type: 'property', name: 'Phố Cổ',        shortName: 'Phố Cổ',      group: 'brown',  price: 60,  houseCost: 50,  rent: [6, 25, 70, 190, 320, 450],    gridCol: 6, gridRow: 7, side: 'bottom' },
    { id: 2,  type: 'chest',    name: 'KHÍ VẬN',       shortName: 'KHÍ VẬN',     sub: 'Rút thẻ', gridCol: 5, gridRow: 7, side: 'bottom' },
    { id: 3,  type: 'property', name: 'Hồ Gươm',       shortName: 'Hồ Gươm',     group: 'brown',  price: 80,  houseCost: 50,  rent: [8, 35, 95, 250, 400, 540],    gridCol: 4, gridRow: 7, side: 'bottom' },
    { id: 4,  type: 'tax',      name: 'THUẾ THU NHẬP', shortName: 'THUẾ',        amount: 150, sub: '-$150', gridCol: 3, gridRow: 7, side: 'bottom' },
    { id: 5,  type: 'property', name: 'Đà Lạt',        shortName: 'Đà Lạt',      group: 'sky',    price: 100, houseCost: 50,  rent: [10, 45, 120, 310, 470, 620],  gridCol: 2, gridRow: 7, side: 'bottom' },
    { id: 6,  type: 'property', name: 'Sapa',          shortName: 'Sapa',        group: 'sky',    price: 120, houseCost: 50,  rent: [12, 55, 145, 360, 530, 700],  gridCol: 1, gridRow: 7, side: 'bottom' },

    // Left Column (bottom -> top: col 0, row 7 -> 0)
    { id: 7,  type: 'jail',     name: 'THĂM TÙ',       shortName: 'THĂM TÙ',     sub: 'Ở Tù', gridCol: 0, gridRow: 7, side: 'corner' },
    { id: 8,  type: 'property', name: 'Hội An',        shortName: 'Hội An',      group: 'pink',   price: 140, houseCost: 100, rent: [14, 65, 180, 450, 650, 820],  gridCol: 0, gridRow: 6, side: 'left' },
    { id: 9,  type: 'chance',   name: 'CƠ HỘI',        shortName: 'CƠ HỘI',      sub: 'Rút thẻ', gridCol: 0, gridRow: 5, side: 'left' },
    { id: 10, type: 'property', name: 'Huế',           shortName: 'Huế',         group: 'pink',   price: 160, houseCost: 100, rent: [16, 75, 200, 500, 710, 890],  gridCol: 0, gridRow: 4, side: 'left' },
    { id: 11, type: 'property', name: 'Đà Nẵng',       shortName: 'Đà Nẵng',     group: 'pink',   price: 180, houseCost: 100, rent: [18, 85, 225, 550, 770, 960],  gridCol: 0, gridRow: 3, side: 'left' },
    { id: 12, type: 'property', name: 'Nha Trang',     shortName: 'Nha Trang',   group: 'orange', price: 200, houseCost: 100, rent: [20, 95, 255, 610, 830, 1040], gridCol: 0, gridRow: 2, side: 'left' },
    { id: 13, type: 'property', name: 'Phú Quốc',      shortName: 'Phú Quốc',    group: 'orange', price: 220, houseCost: 100, rent: [22, 105, 285, 660, 890, 1120],gridCol: 0, gridRow: 1, side: 'left' },

    // Top Row (left -> right: col 0 -> 7, row 0)
    { id: 14, type: 'free_parking', name: 'QUỸ THƯỞNG', shortName: 'QUỸ THƯỞNG', sub: 'Nhận quỹ', gridCol: 0, gridRow: 0, side: 'corner' },
    { id: 15, type: 'property', name: 'Vũng Tàu',      shortName: 'Vũng Tàu',    group: 'red',    price: 240, houseCost: 150, rent: [24, 115, 320, 720, 950, 1180],gridCol: 1, gridRow: 0, side: 'top' },
    { id: 16, type: 'chance',   name: 'CƠ HỘI',        shortName: 'CƠ HỘI',      sub: 'Rút thẻ', gridCol: 2, gridRow: 0, side: 'top' },
    { id: 17, type: 'property', name: 'Hạ Long',       shortName: 'Hạ Long',     group: 'red',    price: 260, houseCost: 150, rent: [26, 125, 355, 780, 1020, 1260],gridCol: 3, gridRow: 0, side: 'top' },
    { id: 18, type: 'property', name: 'Cần Thơ',       shortName: 'Cần Thơ',     group: 'red',    price: 280, houseCost: 150, rent: [28, 135, 390, 840, 1080, 1340],gridCol: 4, gridRow: 0, side: 'top' },
    { id: 19, type: 'property', name: 'Thủ Đức',       shortName: 'Thủ Đức',     group: 'green',  price: 300, houseCost: 150, rent: [32, 150, 430, 910, 1160, 1440],gridCol: 5, gridRow: 0, side: 'top' },
    { id: 20, type: 'property', name: 'Quận 7',        shortName: 'Quận 7',      group: 'green',  price: 320, houseCost: 150, rent: [36, 170, 470, 980, 1240, 1540],gridCol: 6, gridRow: 0, side: 'top' },

    // Right Column (top -> bottom: col 7, row 0 -> 7)
    { id: 21, type: 'go_to_jail', name: 'VÀO TÙ',      shortName: 'VÀO TÙ',      sub: 'Đi thẳng', gridCol: 7, gridRow: 0, side: 'corner' },
    { id: 22, type: 'property', name: 'Hải Phòng',     shortName: 'Hải Phòng',   group: 'blue',   price: 350, houseCost: 200, rent: [40, 190, 520, 1080, 1360, 1700],gridCol: 7, gridRow: 1, side: 'right' },
    { id: 23, type: 'chest',    name: 'KHÍ VẬN',       shortName: 'KHÍ VẬN',     sub: 'Rút thẻ', gridCol: 7, gridRow: 2, side: 'right' },
    { id: 24, type: 'property', name: 'Quận 1',        shortName: 'Quận 1',      group: 'blue',   price: 400, houseCost: 200, rent: [48, 225, 610, 1240, 1560, 1940],gridCol: 7, gridRow: 3, side: 'right' },
    { id: 25, type: 'tax',      name: 'THUẾ XA XỈ',    shortName: 'THUẾ XA XỈ',  amount: 200, sub: '-$200', gridCol: 7, gridRow: 4, side: 'right' },
    { id: 26, type: 'chance',   name: 'CƠ HỘI',        shortName: 'CƠ HỘI',      sub: 'Rút thẻ', gridCol: 7, gridRow: 5, side: 'right' },
    { id: 27, type: 'property', name: 'Landmark 81',   shortName: 'Landmark 81', group: 'blue',   price: 450, houseCost: 200, rent: [58, 265, 720, 1450, 1820, 2250],gridCol: 7, gridRow: 6, side: 'right' }
];

export const BOARD_SIZE = BOARD_TILES.length; // 28
export const STARTING_CASH = 1500;
export const PASS_GO_REWARD = 200;
export const JAIL_TILE_ID = 7;
export const JAIL_BAIL = 100;
export const DEFAULT_MAX_ROUNDS = 20;
export const DEFAULT_MAX_MINUTES = 20;

export function getTileById(id) {
    return BOARD_TILES[((id % BOARD_SIZE) + BOARD_SIZE) % BOARD_SIZE];
}

export function getGroupColor(groupId) {
    return COLOR_GROUPS[groupId]?.color || '#64748b';
}

export function ownsFullGroup(tileStates, ownerSlot, groupId) {
    const grp = COLOR_GROUPS[groupId];
    if (!grp) return false;
    return grp.tileIds.every((tid) => {
        const st = tileStates[tid];
        return st && st.owner === ownerSlot && !st.mortgaged;
    });
}

export function calculateTileRent(tile, tileState, tileStates) {
    if (!tile || tile.type !== 'property' || !tileState || !tileState.owner) return 0;
    if (tileState.mortgaged) return 0;
    if (tileState.frozenRounds > 0) return 0;
    const houses = tileState.houses || 0;
    let rent = tile.rent[Math.min(houses, 5)] || tile.rent[0];
    if (houses === 0 && ownsFullGroup(tileStates, tileState.owner, tile.group)) {
        rent *= 2;
    }
    return rent;
}

export function getMortgageValue(tile) {
    return Math.floor((tile.price || 0) / 2);
}

export function getUnmortgageCost(tile) {
    return Math.ceil(getMortgageValue(tile) * 1.1);
}
