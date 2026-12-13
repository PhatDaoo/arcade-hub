// Bilingual i18n Dictionary (VI / EN) for Crown Keep
// Syncs with Arcade Hub via localStorage['arcadeHubLang'] and ?lang=vi|en

const HUB_STORAGE_KEY = 'arcadeHubLang';

export const TRANSLATIONS = {
    vi: {
        // Brand & Lobby
        brandSub: 'Cướp Vương Miện (2–6P) • Đấu Trường Săn Đuổi Màn Hình Lớn',
        lobbyTitle: 'Phòng Điện Thoại (2–6P)',
        lobbyHide: 'Ẩn',
        lobbyShow: 'Hiện',
        lobbyWaiting: 'Đang chờ điện thoại (QR)',
        lobbyConnected: 'Đã kết nối:',
        lobbyStarting: 'Đang khởi tạo WebRTC Host...',
        lobbyScanOr: 'Quét QR hoặc',
        lobbyOpenTab: 'mở tab tay cầm',
        lobbyLocalTag: ' (Chế độ Tab nội bộ)',
        scanToJoin: 'QUÉT ĐỂ VÀO',

        // Setup Options
        optMap: 'Đấu trường',
        mapBumper: 'Bumper Arena (Chốt Nảy)',
        mapBoost: 'Boost Circuit (Tăng Tốc)',
        mapMaze: 'Maze Court (Mê Cung)',
        optMode: 'Thời lượng / Mục tiêu',
        mode60s: '60 giây (Nhanh)',
        mode90s: '90 giây (Tiêu chuẩn)',
        modeTarget500: 'Đua 500 điểm',
        modeTarget800: 'Đua 800 điểm',

        // Slots
        typeHuman: 'Người',
        typeBot: 'Bot',
        typeOff: 'Tắt',
        badgePhone: 'PHONE',
        badgeHuman: 'KB / LOCAL',
        badgeBot: 'BOT',
        badgeOff: 'OFF',
        kickBtn: 'Ngắt',
        kbHintP1: 'Phím: WASD + Space',
        kbHintP2: 'Phím: Mũi tên + Enter',
        kbHintPhone: 'Dùng điện thoại (QR)',

        // Rules & Footer
        rulesCore: '<strong>Luật chơi:</strong> Giữ Vương Miện cộng <strong>+10 điểm/giây</strong> nhưng chạy chậm <strong>8%</strong>. 5 người còn lại săn đuổi và bấm <strong>DASH</strong> húc văng vương miện để cướp (có <strong>0.6s miễn nhiễm</strong> sau khi cướp).',
        rulesOvertime: '<strong>Lật kèo phút chót:</strong> 10 giây cuối bật <strong>2x OVERTIME (+20 điểm/giây)</strong>! Tận dụng chốt nảy Bumper, dải tăng tốc Boost (+45%) và góc khuất mê cung để cắt đuôi.',
        btnAddBot: 'Thêm Bot',
        btnReset: 'Đặt lại',
        btnStart: 'BẮT ĐẦU',
        warnMinPlayers: 'Cần tối thiểu 2 người chơi (Người hoặc Bot) để bắt đầu.',

        // Game Top Bar & HUD
        soundOn: 'Âm thanh: BẬT',
        soundOff: 'Âm thanh: TẮT',
        btnSetupEsc: 'Cài đặt (ESC)',
        hudCrownFree: 'VƯƠNG MIỆN TỰ DO',
        hudKing: 'VUA HIỆN TẠI: {name}',
        hudOvertime: '2x OVERTIME',
        hudTarget: 'MỤC TIÊU: {pts} ĐIỂM',
        overlayGetReady: 'SẴN SÀNG TRANH VƯƠNG MIỆN!',
        overlayGo: 'CƯỚP NGAY!',
        toastOvertime: '2x OVERTIME — NHÂN ĐÔI ĐIỂM (+20/GIÂY)!',
        toastCrownClaimed: '{name} ĐÃ ĐỘI VƯƠNG MIỆN!',
        toastCrownStolen: '{name} CƯỚP NGÔI NGOẠN MỤC!',
        toastCrownKnocked: '{name} HÚC VĂNG VƯƠNG MIỆN!',
        floatSteal: 'CƯỚP NGÔI!',
        floatKnocked: 'VĂNG VƯƠNG MIỆN!',
        floatBoost: 'BOOST +45%',
        floatBump: 'BUMP!',
        floatOvertime: '2x ĐIỂM!',

        // Match Over Modal
        winTitle: '{name} ĐĂNG QUANG!',
        winSubScore: 'Vô địch với {score} điểm • Giữ vương miện {sec}s • {steals} pha cướp ngôi',
        winDrawTitle: 'TRẬN ĐẤU HÒA!',
        winDrawSub: 'Cùng dẫn đầu với {score} điểm',
        statPoints: 'điểm',
        statCrownTime: 'Giữ vương miện',
        statSteals: 'Cướp ngôi',
        btnPlayAgain: 'Chơi Lại (R)',
        btnSetup: 'Cài đặt',

        // Controller UI
        ctrlConnecting: 'Đang kết nối tới Host...',
        ctrlConnectedChoose: 'Đã kết nối Host — Chọn Slot của bạn',
        ctrlLostConn: 'Mất kết nối tới Host.',
        ctrlKicked: 'Host đã ngắt kết nối Slot của bạn.',
        ctrlSlotTaken: 'ĐÃ CÓ NGƯỜI',
        ctrlSlotTakenAlert: 'Slot P{slot} đã có người chọn!',
        ctrlWaitDesc: 'Đã vào phòng! Dùng <strong>Joystick</strong> bên trái để chạy và bấm <strong>DASH</strong> bên phải để húc cướp Vương Miện khi trận đấu bắt đầu.',
        ctrlChangeSlot: 'Đổi Slot',
        ctrlKingBanner: 'BẠN LÀ VUA! (+{rate}/s)',
        ctrlHunterBanner: 'SĂN ĐUỔI VƯƠNG MIỆN',
        ctrlOvertimeTag: '2x OVERTIME',
        ctrlScoreLabel: 'ĐIỂM',
        ctrlRankLabel: 'HẠNG',
        ctrlDashBtn: 'DASH',
        ctrlDashSub: 'HÚC CƯỚP',
        ctrlDashReady: 'SẴN SÀNG',
        ctrlDashCd: 'HỒI CHIÊU',
        ctrlStickHint: 'DI CHUYỂN 360°'
    },

    en: {
        // Brand & Lobby
        brandSub: 'Crown Keep (2–6P) • Big-Screen Arena Chase',
        lobbyTitle: 'Phone Lobby (2–6P)',
        lobbyHide: 'Hide',
        lobbyShow: 'Show',
        lobbyWaiting: 'Waiting for phones (QR)',
        lobbyConnected: 'Connected:',
        lobbyStarting: 'Starting WebRTC Host...',
        lobbyScanOr: 'Scan QR or',
        lobbyOpenTab: 'open controller tab',
        lobbyLocalTag: ' (Local Tab Mode)',
        scanToJoin: 'SCAN TO JOIN',

        // Setup Options
        optMap: 'Arena Map',
        mapBumper: 'Bumper Arena (Pinball)',
        mapBoost: 'Boost Circuit (Speed)',
        mapMaze: 'Maze Court (Corners)',
        optMode: 'Duration / Goal',
        mode60s: '60s (Quick)',
        mode90s: '90s (Standard)',
        modeTarget500: 'First to 500 pts',
        modeTarget800: 'First to 800 pts',

        // Slots
        typeHuman: 'Human',
        typeBot: 'Bot',
        typeOff: 'Off',
        badgePhone: 'PHONE',
        badgeHuman: 'KB / LOCAL',
        badgeBot: 'BOT',
        badgeOff: 'OFF',
        kickBtn: 'Kick',
        kbHintP1: 'Keys: WASD + Space',
        kbHintP2: 'Keys: Arrows + Enter',
        kbHintPhone: 'Use Phone (QR)',

        // Rules & Footer
        rulesCore: '<strong>Core Rules:</strong> Holding the Crown earns <strong>+10 pts/sec</strong> but slows you by <strong>8%</strong>. Everyone else chases and uses <strong>DASH</strong> to steal or knock the Crown loose (<strong>0.6s immunity</strong> after stealing).',
        rulesOvertime: '<strong>Clutch Finish:</strong> Final 10 seconds trigger <strong>2x OVERTIME (+20 pts/sec)</strong>! Use Pinball Bumpers, Boost Pads (+45%), and Maze corners to shake off pursuers.',
        btnAddBot: 'Add Bot',
        btnReset: 'Reset',
        btnStart: 'START MATCH',
        warnMinPlayers: 'At least 2 active players (Human or Bot) are required.',

        // Game Top Bar & HUD
        soundOn: 'Sound: ON',
        soundOff: 'Sound: OFF',
        btnSetupEsc: 'Setup (ESC)',
        hudCrownFree: 'CROWN UNCLAIMED',
        hudKing: 'CURRENT KING: {name}',
        hudOvertime: '2x OVERTIME',
        hudTarget: 'TARGET: {pts} PTS',
        overlayGetReady: 'GET READY TO CLAIM THE CROWN!',
        overlayGo: 'CHASE!',
        toastOvertime: '2x OVERTIME — DOUBLE POINTS (+20/SEC)!',
        toastCrownClaimed: '{name} CLAIMED THE CROWN!',
        toastCrownStolen: '{name} STOLE THE CROWN!',
        toastCrownKnocked: '{name} KNOCKED THE CROWN LOOSE!',
        floatSteal: 'STEAL!',
        floatKnocked: 'KNOCKED!',
        floatBoost: 'BOOST +45%',
        floatBump: 'BUMP!',
        floatOvertime: '2x PTS!',

        // Match Over Modal
        winTitle: '{name} WINS THE CROWN!',
        winSubScore: 'Champion with {score} pts • Crown held {sec}s • {steals} steals',
        winDrawTitle: 'IT IS A DRAW!',
        winDrawSub: 'Tied at the top with {score} pts',
        statPoints: 'pts',
        statCrownTime: 'Crown time',
        statSteals: 'Steals',
        btnPlayAgain: 'Play Again (R)',
        btnSetup: 'Setup',

        // Controller UI
        ctrlConnecting: 'Connecting to Host...',
        ctrlConnectedChoose: 'Connected to Host — Pick Your Slot',
        ctrlLostConn: 'Lost connection to Host.',
        ctrlKicked: 'Host disconnected your slot.',
        ctrlSlotTaken: 'TAKEN',
        ctrlSlotTakenAlert: 'Slot P{slot} is already taken!',
        ctrlWaitDesc: 'Connected! Use the left <strong>Joystick</strong> to run and press <strong>DASH</strong> on the right to steal the Crown once the match starts.',
        ctrlChangeSlot: 'Change Slot',
        ctrlKingBanner: 'YOU ARE THE KING! (+{rate}/s)',
        ctrlHunterBanner: 'HUNT THE CROWN',
        ctrlOvertimeTag: '2x OVERTIME',
        ctrlScoreLabel: 'SCORE',
        ctrlRankLabel: 'RANK',
        ctrlDashBtn: 'DASH',
        ctrlDashSub: 'TACKLE STEAL',
        ctrlDashReady: 'READY',
        ctrlDashCd: 'COOLDOWN',
        ctrlStickHint: 'MOVE 360°'
    }
};

function detectInitialLang() {
    if (typeof window !== 'undefined') {
        try {
            const params = new URLSearchParams(window.location.search);
            const qLang = params.get('lang');
            if (qLang === 'vi' || qLang === 'en') {
                return qLang;
            }
        } catch (_) {}
    }
    try {
        if (typeof localStorage !== 'undefined') {
            const saved = localStorage.getItem(HUB_STORAGE_KEY);
            if (saved === 'vi' || saved === 'en') return saved;
        }
    } catch (_) {}
    return 'vi';
}

let currentLang = detectInitialLang();
if (typeof document !== 'undefined') {
    document.documentElement.lang = currentLang;
}

export function getLang() {
    return currentLang;
}

export function setLang(lang) {
    if (lang !== 'vi' && lang !== 'en') return currentLang;
    currentLang = lang;
    try {
        if (typeof localStorage !== 'undefined') {
            localStorage.setItem(HUB_STORAGE_KEY, lang);
        }
    } catch (_) {}
    if (typeof document !== 'undefined') {
        document.documentElement.lang = lang;
    }
    return currentLang;
}

export function t(key, vars = null) {
    const dict = TRANSLATIONS[currentLang] || TRANSLATIONS.vi;
    let val = dict[key];
    if (val === undefined) val = TRANSLATIONS.vi[key] ?? key;
    if (typeof val === 'string' && vars) {
        for (const [k, v] of Object.entries(vars)) {
            val = val.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
        }
    }
    return val;
}
