// Tabletop Arcade Hub — 8-Game Catalog (100% Relative URLs for GitHub Pages)

export const CATEGORIES = [
    { id: 'all', key: 'catAll' },
    { id: 'arena', key: 'catArena' },
    { id: 'coop', key: 'catCoop' },
    { id: 'strategy', key: 'catStrategy' },
    { id: 'classic', key: 'catClassic' }
];

export const GAMES_CATALOG = [
    {
        id: 'curve-neon',
        title: 'Curve Clash',
        subtitle: { vi: 'Rắn cắt đầu đấu trường', en: 'Curve Arena' },
        category: 'arena',
        players: '2–8P',
        accent: '#f59e0b',
        entryUrl: './games/curve-neon/index.html',
        controllerPath: './games/curve-neon/controller.html',
        tagline: {
            vi: '2 nút Trái/Phải khổng lồ, 8 người chen nhau cắt đầu siêu cuốn.',
            en: '2 huge Left/Right buttons, up to 8 players cutting off trails.'
        }
    },
    {
        id: 'neon-bomber',
        title: 'Bomber Clash',
        subtitle: { vi: 'Đặt bom mê cung', en: 'Maze Bomber' },
        category: 'arena',
        players: '2–6P',
        accent: '#ef4444',
        entryUrl: './games/neon-bomber/index.html',
        controllerPath: './games/neon-bomber/controller.html',
        tagline: {
            vi: 'Đặt bom phá gạch, nổ dây chuyền, đá bom và đột tử xoắn ốc.',
            en: 'Blast bricks, chain explosions, kick bombs, and survive Sudden Death.'
        }
    },
    {
        id: 'hidden-crowd',
        title: 'Hidden Crowd',
        subtitle: { vi: 'Ẩn vai trà trộn', en: 'Stealth Deduction' },
        category: 'strategy',
        players: '2–6P',
        accent: '#8b5cf6',
        entryUrl: './games/hidden-crowd/index.html',
        controllerPath: './games/hidden-crowd/controller.html',
        tagline: {
            vi: 'Trà trộn giữa 50 NPC, làm nhiệm vụ mật trên điện thoại hoặc làm Sniper.',
            en: 'Blend into 50 NPCs with secret phone missions or play as the Sniper.'
        }
    },
    {
        id: 'chain-buddies',
        title: 'Chain Buddies',
        subtitle: { vi: 'Co-op giải đố buộc dây', en: 'Tethered Co-op' },
        category: 'coop',
        players: '2–6P',
        accent: '#22c55e',
        entryUrl: './games/chain-buddies/index.html',
        controllerPath: './games/chain-buddies/controller.html',
        extraUrl: './games/chain-buddies/editor.html',
        extraLabel: { vi: 'Tạo Map', en: 'Map Editor' },
        tagline: {
            vi: 'Nhảy lên đầu nhau, đẩy khối nặng, buộc dây chung và tự tạo map.',
            en: 'Stack on teammates, push heavy blocks, rope tether, and build custom maps.'
        }
    },
    {
        id: 'turbo-monopoly',
        title: 'Turbo Monopoly',
        subtitle: { vi: 'Cờ Tỷ Phú tốc độ cao', en: 'Fast Board Game' },
        category: 'strategy',
        players: '2–6P',
        accent: '#0ea5e9',
        entryUrl: './games/turbo-monopoly/index.html',
        controllerPath: './games/turbo-monopoly/controller.html',
        tagline: {
            vi: 'Đấu giá kín 10s, thẻ quyền năng mật, lắc máy tung xúc xắc.',
            en: '10s blind auctions, secret action cards, and shake-to-roll dice.'
        }
    },
    {
        id: 'tank-az',
        title: 'AZ Tank 4P',
        subtitle: { vi: 'Bắn xe tăng mê cung', en: 'Ricochet Tanks' },
        category: 'classic',
        players: '2–4P',
        accent: '#16a34a',
        entryUrl: './games/tank-az/index.html',
        controllerPath: './games/tank-az/controller.html',
        tagline: {
            vi: 'Đạn nảy tường kinh điển, 6 vũ khí đặc biệt và Bot Neural AI.',
            en: 'Classic ricochet maze battles, 6 special weapons, and Neural AI.'
        }
    },
    {
        id: 'fireboy-watergirl',
        title: 'Fireboy & Watergirl',
        subtitle: { vi: '4 ngôi đền kinh điển', en: '4 Classic Temples' },
        category: 'coop',
        players: '2P',
        accent: '#ea580c',
        entryUrl: './games/fireboy-watergirl/index.html',
        controllerPath: './games/fireboy-watergirl/controller.html',
        tagline: {
            vi: 'Trọn bộ 4 phần Forest, Light, Ice & Crystal Temple trên Ruffle.',
            en: 'All 4 classic temples (Forest, Light, Ice & Crystal) on Ruffle.'
        }
    },
    {
        id: 'gun-mayhem',
        title: 'Gun Mayhem',
        subtitle: { vi: 'Đẩy rơi khỏi sàn đấu', en: 'Platform Brawler' },
        category: 'classic',
        players: '2–4P',
        accent: '#dc2626',
        entryUrl: './games/gun-mayhem/index.html',
        controllerPath: './games/gun-mayhem/controller.html',
        tagline: {
            vi: 'Bắn đẩy lùi hỗn loạn 4 người chơi bản Flash gốc trên Ruffle.',
            en: 'Chaotic 4-player knockback platform shooter on Ruffle Flash.'
        }
    }
];
