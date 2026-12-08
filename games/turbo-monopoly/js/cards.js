// Turbo Monopoly — Chance, Community Chest, and Secret Action Cards (Thẻ Quyền Năng Mật)

export const SECRET_CARD_DEFS = {
    rent_free: {
        type: 'rent_free',
        name: 'Miễn Tiền Thuê',
        desc: 'Hủy 1 lần trả tiền thuê đất khi giẫm vào đất đối thủ.',
        color: '#22c55e',
        timing: 'rent' // Used during PAY_RENT_PROMPT
    },
    swap_pos: {
        type: 'swap_pos',
        name: 'Đổi Chỗ',
        desc: 'Hoán đổi vị trí trên bàn cờ với 1 người chơi bất kỳ.',
        color: '#0ea5e9',
        timing: 'turn' // Used during own turn
    },
    freeze_tile: {
        type: 'freeze_tile',
        name: 'Đóng Băng',
        desc: 'Khóa 1 ô đất đối thủ không thu được tiền thuê trong 2 vòng.',
        color: '#6366f1',
        timing: 'any' // Used during own turn or manage
    },
    light_heist: {
        type: 'light_heist',
        name: 'Cướp Nhẹ',
        desc: 'Lấy ngay 10% tiền mặt của người giàu nhất bàn.',
        color: '#f59e0b',
        timing: 'any'
    }
};

const SECRET_TYPES = Object.keys(SECRET_CARD_DEFS);
let secretCardUid = 1;

export function createRandomSecretCard(preferredType = null) {
    const type = preferredType && SECRET_CARD_DEFS[preferredType]
        ? preferredType
        : SECRET_TYPES[Math.floor(Math.random() * SECRET_TYPES.length)];
    const def = SECRET_CARD_DEFS[type];
    return {
        id: `sc_${secretCardUid++}`,
        type: def.type,
        name: def.name,
        desc: def.desc,
        color: def.color,
        timing: def.timing
    };
}

export const CHANCE_CARDS = [
    {
        id: 'ch_go',
        deck: 'CƠ HỘI',
        title: 'Tăng Tốc Về Đích',
        desc: 'Tiến thẳng tới ô BẮT ĐẦU và nhận ngay $200.',
        effect: 'move_to',
        targetTile: 0,
        passGo: true
    },
    {
        id: 'ch_secret',
        deck: 'CƠ HỘI',
        title: 'Kho Vũ Khí Mật',
        desc: 'Bạn nhận thêm 1 Thẻ Quyền Năng Mật vào điện thoại!',
        effect: 'grant_secret'
    },
    {
        id: 'ch_forward3',
        deck: 'CƠ HỘI',
        title: 'Gió Thuận Buồm Xuôi',
        desc: 'Tiến thêm 3 ô ngay lập tức.',
        effect: 'move_rel',
        steps: 3
    },
    {
        id: 'ch_dividend',
        deck: 'CƠ HỘI',
        title: 'Cổ Tức Tăng Vọt',
        desc: 'Ngân hàng chi trả cổ tức $150 cho bạn.',
        effect: 'cash',
        amount: 150
    },
    {
        id: 'ch_speed_fine',
        deck: 'CƠ HỘI',
        title: 'Phạt Quá Tốc Độ',
        desc: 'Đóng phạt $100 vào Quỹ Thưởng.',
        effect: 'tax',
        amount: 100
    },
    {
        id: 'ch_landmark',
        deck: 'CƠ HỘI',
        title: 'Chuyến Bay VIP',
        desc: 'Bay thẳng tới Landmark 81 (ô 27).',
        effect: 'move_to',
        targetTile: 27,
        passGo: true
    },
    {
        id: 'ch_jail',
        deck: 'CƠ HỘI',
        title: 'Thanh Tra Đột Xuất',
        desc: 'Đi thẳng vào Tù! Không nhận thưởng qua Bắt Đầu.',
        effect: 'go_to_jail'
    },
    {
        id: 'ch_secret2',
        deck: 'CƠ HỘI',
        title: 'Hợp Đồng Ngầm',
        desc: 'Nhận 1 Thẻ Quyền Năng Mật và $50 tiền mặt.',
        effect: 'grant_secret_cash',
        amount: 50
    }
];

export const CHEST_CARDS = [
    {
        id: 'cc_bonus',
        deck: 'KHÍ VẬN',
        title: 'Hoàn Thuế Doanh Nghiệp',
        desc: 'Nhận $200 từ kho bạc.',
        effect: 'cash',
        amount: 200
    },
    {
        id: 'cc_birthday',
        deck: 'KHÍ VẬN',
        title: 'Tiệc Sinh Nhật Tỷ Phú',
        desc: 'Mỗi người chơi khác mừng bạn $50.',
        effect: 'collect_each',
        amount: 50
    },
    {
        id: 'cc_repair',
        deck: 'KHÍ VẬN',
        title: 'Bảo Trì Bất Động Sản',
        desc: 'Trả $30 cho mỗi căn nhà bạn đang sở hữu (vào Quỹ Thưởng).',
        effect: 'house_tax',
        perHouse: 30
    },
    {
        id: 'cc_lottery',
        deck: 'KHÍ VẬN',
        title: 'Trúng Xổ Số Nhanh',
        desc: 'Nhận ngay $120 tiền thưởng.',
        effect: 'cash',
        amount: 120
    },
    {
        id: 'cc_charity',
        deck: 'KHÍ VẬN',
        title: 'Đóng Góp Quỹ Thưởng',
        desc: 'Góp $80 vào Quỹ Thưởng trung tâm.',
        effect: 'tax',
        amount: 80
    },
    {
        id: 'cc_secret',
        deck: 'KHÍ VẬN',
        title: 'Quân Bài Tẩy',
        desc: 'Rút thêm 1 Thẻ Quyền Năng Mật!',
        effect: 'grant_secret'
    },
    {
        id: 'cc_freeparking',
        deck: 'KHÍ VẬN',
        title: 'Du Lịch Miễn Phí',
        desc: 'Tiến thẳng tới ô Quỹ Thưởng (ô 14).',
        effect: 'move_to',
        targetTile: 14,
        passGo: true
    }
];

export function drawRandomCard(deckType) {
    const deck = deckType === 'chance' ? CHANCE_CARDS : CHEST_CARDS;
    return deck[Math.floor(Math.random() * deck.length)];
}
