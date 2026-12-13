// Tabletop Arcade Hub — 8-Game Catalog (100% Relative URLs for GitHub Pages)

export const CATEGORIES = [
    { id: 'all', key: 'catAll' },
    { id: 'survival', key: 'catSurvival' },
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
        id: 'rail-rush',
        title: 'Rail Rush',
        subtitle: { vi: 'Tranh hốc tàu điện', en: 'Subway Scramble' },
        category: 'survival',
        players: '2–6P',
        accent: '#f59e0b',
        entryUrl: './games/rail-rush/index.html',
        controllerPath: './games/rail-rush/controller.html',
        tagline: {
            vi: 'Tranh hốc trú ẩn trước khi tàu điện lao qua, húc văng đối thủ ra đường ray!',
            en: 'Scramble into subway alcoves before the train hits — shove rivals out!'
        }
    },
    {
        id: 'bomb-tag',
        title: 'Bomb Tag',
        subtitle: { vi: 'Truyền bom sinh tồn', en: 'Hot Potato Tag' },
        category: 'survival',
        players: '2–6P',
        accent: '#ef4444',
        entryUrl: './games/bomb-tag/index.html',
        controllerPath: './games/bomb-tag/controller.html',
        tagline: {
            vi: 'Đuổi bắt truyền bom qua 4 bản đồ, 3 giây cuối ẩn đồng hồ và rung nhịp tim!',
            en: 'Pass the ticking bomb across 4 arenas with portal/ice traps and hidden final 3s!'
        }
    },
    {
        id: 'ice-sumo',
        title: 'Ice Sumo',
        subtitle: { vi: 'Đấu Sumo đảo băng', en: 'Ice Island Brawler' },
        category: 'arena',
        players: '2–6P',
        accent: '#0ea5e9',
        entryUrl: './games/ice-sumo/index.html',
        controllerPath: './games/ice-sumo/controller.html',
        tagline: {
            vi: 'Tụ lực húc văng đối thủ khỏi tảng băng lục giác đang nứt vỡ dần.',
            en: 'Charge-dash rivals off a cracking hexagonal ice island with billiard physics.'
        }
    },
    {
        id: 'laser-freeze',
        title: 'Laser Freeze',
        subtitle: { vi: 'Đèn đỏ đèn xanh + đẩy', en: 'Red Light Laser' },
        category: 'survival',
        players: '2–6P',
        accent: '#dc2626',
        entryUrl: './games/laser-freeze/index.html',
        controllerPath: './games/laser-freeze/controller.html',
        tagline: {
            vi: 'Đứng im khi tia laser quét đỏ — hoặc lén đẩy đối thủ nhúc nhích vào phút chót!',
            en: 'Freeze on Red Light laser sweeps — or sneakily push rivals right before the scan!'
        }
    },
    {
        id: 'color-panic',
        title: 'Color Panic',
        subtitle: { vi: 'Sàn màu sụp đổ', en: 'Falling Color Grid' },
        category: 'survival',
        players: '2–6P',
        accent: '#a855f7',
        entryUrl: './games/color-panic/index.html',
        controllerPath: './games/color-panic/controller.html',
        tagline: {
            vi: 'Chạy tới ô màu an toàn trước khi cả bàn 6x6 sụp xuống dung nham.',
            en: 'Race to the safe color & symbol tile before the 6x6 floor drops into lava.'
        }
    },
    {
        id: 'crown-keep',
        title: 'Crown Keep',
        subtitle: { vi: 'Cướp vương miện', en: 'King of the Arena' },
        category: 'arena',
        players: '2–6P',
        accent: '#eab308',
        entryUrl: './games/crown-keep/index.html',
        controllerPath: './games/crown-keep/controller.html',
        tagline: {
            vi: 'Hỗn chiến 1vs5 giành Vương Miện qua chốt nảy pinball & 10s cuối x2 điểm!',
            en: 'Chaotic 1v5 chase for the Crown with pinball bumpers and 2x Overtime!'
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
