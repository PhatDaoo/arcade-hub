// Color Panic — Bilingual VI/EN Dictionary & Sync Helper (Arial Bold 700, arcadeHubLang)

export const STORAGE_KEY = 'arcadeHubLang';

export const COLOR_PALETTE = [
    {
        id: 'red',
        hex: '#dc2626',
        darkHex: '#991b1b',
        lightHex: '#fca5a5',
        tileHex: '#e38b91',
        tileRimHex: '#b2555c',
        shapeFill: 'rgba(136, 19, 25, 0.28)',
        shape: 'circle',
        name: { vi: 'ĐỎ', en: 'RED' },
        shapeName: { vi: 'TRÒN', en: 'CIRCLE' }
    },
    {
        id: 'blue',
        hex: '#2563eb',
        darkHex: '#1d4ed8',
        lightHex: '#93c5fd',
        tileHex: '#86b4eb',
        tileRimHex: '#4f7cb5',
        shapeFill: 'rgba(23, 58, 128, 0.26)',
        shape: 'square',
        name: { vi: 'XANH DƯƠNG', en: 'BLUE' },
        shapeName: { vi: 'VUÔNG', en: 'SQUARE' }
    },
    {
        id: 'yellow',
        hex: '#eab308',
        darkHex: '#a16207',
        lightHex: '#fef08a',
        tileHex: '#f2e285',
        tileRimHex: '#c2ae48',
        shapeFill: 'rgba(133, 92, 8, 0.28)',
        shape: 'triangle',
        name: { vi: 'VÀNG', en: 'YELLOW' },
        shapeName: { vi: 'TAM GIÁC', en: 'TRIANGLE' }
    },
    {
        id: 'green',
        hex: '#16a34a',
        darkHex: '#15803d',
        lightHex: '#86efac',
        tileHex: '#8ad4a0',
        tileRimHex: '#529c68',
        shapeFill: 'rgba(16, 94, 46, 0.26)',
        shape: 'diamond',
        name: { vi: 'XANH LÁ', en: 'GREEN' },
        shapeName: { vi: 'THOI', en: 'DIAMOND' }
    },
    {
        id: 'purple',
        hex: '#9333ea',
        darkHex: '#6b21a8',
        lightHex: '#d8b4fe',
        tileHex: '#c29be8',
        tileRimHex: '#895eb5',
        shapeFill: 'rgba(88, 28, 135, 0.26)',
        shape: 'plus',
        name: { vi: 'TÍM', en: 'PURPLE' },
        shapeName: { vi: 'DẤU CỘNG', en: 'PLUS' }
    },
    {
        id: 'orange',
        hex: '#ea580c',
        darkHex: '#9a3412',
        lightHex: '#fdba74',
        tileHex: '#f2ad74',
        tileRimHex: '#bf753c',
        shapeFill: 'rgba(148, 52, 12, 0.26)',
        shape: 'star',
        name: { vi: 'CAM', en: 'ORANGE' },
        shapeName: { vi: 'SAO', en: 'STAR' }
    }
];

export const DICT = {
    vi: {
        // Brand & Lobby
        title: 'COLOR PANIC',
        subtitle: 'Sàn Màu Sụp Đổ 2–6 Người • Tay Cầm Điện Thoại + Nút SHOVE',
        lobbyTitle: 'Phòng Tay Cầm (1–6P)',
        hide: 'Ẩn',
        show: 'Hiện',
        waitingPhones: 'Chờ điện thoại (QR)',
        connectedPhones: 'Đã kết nối:',
        startingHost: 'Đang khởi tạo Host WebRTC...',
        scanOrOpen: 'Quét QR hoặc',
        openControllerTab: 'mở tab Tay cầm',
        localFallbackReady: 'Sẵn sàng Local + WebRTC',
        scanToJoin: 'QUÉT ĐỂ VÀO',
        phoneBadge: 'ĐIỆN THOẠI',

        // Setup Options & Slots
        winRounds: 'Thắng trận',
        rounds3: '3 Hiệp',
        rounds5: '5 Hiệp',
        rounds7: '7 Hiệp',
        endless: 'Vô tận',
        trapMode: 'Mẹo màu (L6+)',
        addBot: 'Thêm Bot',
        reset: 'Đặt lại',
        startMatch: 'BẮT ĐẦU',
        slotOff: 'TẮT',
        slotHuman: 'NGƯỜI',
        slotBot: 'BOT',
        kickPhone: 'Ngắt ĐT',
        needPlayers: 'Cần ít nhất 2 người chơi (hoặc Bot) để bắt đầu!',
        readySummary: 'Sẵn sàng: {n} người | Mục tiêu {t} điểm',
        readyEndless: 'Sẵn sàng: {n} người | Chế độ Vô tận',
        keysLabel: 'Phím',
        botLabel: 'Bot AI',
        offLabel: 'Chưa dùng',

        // Game HUD
        roundLabel: 'HIỆP {n}',
        turnLabel: 'LƯỢT {n}',
        targetPts: 'MỤC TIÊU: {n} ĐIỂM',
        endlessMode: 'CHẾ ĐỘ VÔ TẬN',
        soundOn: 'Âm thanh: BẬT',
        soundOff: 'Âm thanh: TẮT',
        setupEsc: 'Cài đặt (ESC)',
        scoreboardTitle: 'BẢNG ĐIỂM',
        aliveCount: '{a}/{t} CÒN SỐNG',
        scoreboardHint: 'Người sống sót cuối mỗi hiệp được <strong>+1 điểm</strong>. Dùng <strong>SHOVE</strong> đẩy đối thủ khỏi ô an toàn!',

        // Target Banner & Phases
        phaseReady: 'CHUẨN BỊ VÀO SÀN',
        phaseAnnounce: 'CHẠY TỚI MÀU NÀY!',
        phaseDrop: 'SÀN SỤP! GIỮ CHỖ!',
        phaseRestore: 'HỒI PHỤC SÀN...',
        trapHint: 'MẸO MÀU! NHÌN MÀU NỀN & HÌNH!',
        safeTilesCount: '{a}/36 Ô SÀN • {n} AN TOÀN',
        countdownSub: 'DI CHUYỂN + DÙNG SHOVE ĐỂ ĐẨY ĐỐI THỦ',
        roundWinner: '{name} THẮNG HIỆP!',
        roundDraw: 'HÒA HIỆP — TẤT CẢ CÙNG RƠI!',
        nextRoundHint: 'Chuẩn bị sang hiệp tiếp theo...',
        matchWinner: '{name} VÔ ĐỊCH!',
        matchWinnerSub: 'Đạt đủ điểm chiến thắng chung cuộc!',
        playAgain: 'CHƠI LẠI',
        backToSetup: 'VỀ CÀI ĐẶT',
        shoveText: 'ĐẨY!',
        fallText: 'RƠI!',
        ptsShort: 'ĐIỂM',

        // Controller
        ctrlChooseSlot: 'CHỌN VỊ TRÍ CHƠI',
        ctrlConnecting: 'Đang kết nối tới màn hình chính...',
        ctrlConnected: 'Đã kết nối! Chọn 1 ô trống bên dưới.',
        ctrlDisconnected: 'Mất kết nối — Đang thử kết nối lại...',
        ctrlMissingHost: 'Thiếu mã phòng (?host=...) — Hãy quét lại mã QR.',
        ctrlSlotTaken: 'Vị trí P{n} đã có người chọn!',
        ctrlKicked: 'Bạn đã được chuyển ra khỏi vị trí.',
        ctrlTaken: 'ĐÃ CHỌN',
        ctrlOpen: 'SẴN SÀNG',
        ctrlAlive: 'CÒN SỐNG',
        ctrlOut: 'BỊ LOẠI',
        ctrlSwitchSlot: 'Đổi Slot',
        ctrlTarget: 'MÀU MỤC TIÊU',
        ctrlWaiting: 'CHỜ LƯỢT MỚI...',
        ctrlShove: 'SHOVE',
        ctrlReady: 'SẴN SÀNG',
        ctrlMoveHint: 'KÉO ĐỂ DI CHUYỂN'
    },
    en: {
        // Brand & Lobby
        title: 'COLOR PANIC',
        subtitle: '2–6P Collapsing Color Grid • Phone Joystick + SHOVE',
        lobbyTitle: 'Phone Lobby (1–6P)',
        hide: 'Hide',
        show: 'Show',
        waitingPhones: 'Waiting for phones (QR)',
        connectedPhones: 'Connected:',
        startingHost: 'Starting WebRTC Host...',
        scanOrOpen: 'Scan QR or',
        openControllerTab: 'open controller tab',
        localFallbackReady: 'Local + WebRTC Ready',
        scanToJoin: 'SCAN TO JOIN',
        phoneBadge: 'PHONE',

        // Setup Options & Slots
        winRounds: 'Win Score',
        rounds3: '3 Points',
        rounds5: '5 Points',
        rounds7: '7 Points',
        endless: 'Endless',
        trapMode: 'Trap Text (T6+)',
        addBot: 'Add Bot',
        reset: 'Reset',
        startMatch: 'START MATCH',
        slotOff: 'OFF',
        slotHuman: 'HUMAN',
        slotBot: 'BOT',
        kickPhone: 'Kick',
        needPlayers: 'Need at least 2 players (or AI bots) to start!',
        readySummary: 'Ready: {n} players | Target {t} pts',
        readyEndless: 'Ready: {n} players | Endless mode',
        keysLabel: 'Keys',
        botLabel: 'Bot AI',
        offLabel: 'Unused',

        // Game HUD
        roundLabel: 'ROUND {n}',
        turnLabel: 'TURN {n}',
        targetPts: 'TARGET: {n} PTS',
        endlessMode: 'ENDLESS MODE',
        soundOn: 'Sound: ON',
        soundOff: 'Sound: OFF',
        setupEsc: 'Setup (ESC)',
        scoreboardTitle: 'SCOREBOARD',
        aliveCount: '{a}/{t} ALIVE',
        scoreboardHint: 'Last survivor each round gains <strong>+1 point</strong>. Use <strong>SHOVE</strong> to knock rivals off safe tiles!',

        // Target Banner & Phases
        phaseReady: 'GET READY',
        phaseAnnounce: 'GET TO THIS COLOR!',
        phaseDrop: 'FLOOR DROPPED! HOLD ON!',
        phaseRestore: 'RESTORING FLOOR...',
        trapHint: 'TRAP TEXT! MATCH COLOR & SHAPE!',
        safeTilesCount: '{a}/36 TILES • {n} SAFE',
        countdownSub: 'MOVE + USE SHOVE TO PUSH RIVALS OFF',
        roundWinner: '{name} WINS ROUND!',
        roundDraw: 'DRAW ROUND — EVERYONE FELL!',
        nextRoundHint: 'Preparing next round...',
        matchWinner: '{name} WINS!',
        matchWinnerSub: 'Reached the target victory score!',
        playAgain: 'PLAY AGAIN',
        backToSetup: 'BACK TO SETUP',
        shoveText: 'SHOVE!',
        fallText: 'OUT!',
        ptsShort: 'PTS',

        // Controller
        ctrlChooseSlot: 'CHOOSE YOUR SLOT',
        ctrlConnecting: 'Connecting to Host screen...',
        ctrlConnected: 'Connected! Tap an open slot below.',
        ctrlDisconnected: 'Disconnected — Reconnecting...',
        ctrlMissingHost: 'Missing host ID (?host=...) — Please rescan QR.',
        ctrlSlotTaken: 'Slot P{n} is already taken!',
        ctrlKicked: 'You were removed from the slot.',
        ctrlTaken: 'TAKEN',
        ctrlOpen: 'OPEN',
        ctrlAlive: 'ALIVE',
        ctrlOut: 'OUT',
        ctrlSwitchSlot: 'Switch Slot',
        ctrlTarget: 'TARGET COLOR',
        ctrlWaiting: 'WAITING...',
        ctrlShove: 'SHOVE',
        ctrlReady: 'READY',
        ctrlMoveHint: 'DRAG TO MOVE'
    }
};

export function detectInitialLang() {
    try {
        const param = new URLSearchParams(window.location.search).get('lang');
        if (param === 'vi' || param === 'en') {
            localStorage.setItem(STORAGE_KEY, param);
            return param;
        }
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved === 'vi' || saved === 'en') return saved;
    } catch (_) {}
    return 'vi';
}

let currentLang = detectInitialLang();
const listeners = new Set();

export function getLang() {
    return currentLang;
}

export function setLang(lang) {
    if (lang !== 'vi' && lang !== 'en') return;
    currentLang = lang;
    try {
        localStorage.setItem(STORAGE_KEY, lang);
    } catch (_) {}
    document.documentElement.lang = lang;
    for (const cb of listeners) {
        try { cb(lang); } catch (_) {}
    }
}

export function onLangChange(cb) {
    listeners.add(cb);
    return () => listeners.delete(cb);
}

export function t(key, vars = null) {
    const table = DICT[currentLang] || DICT.vi;
    let str = table[key] ?? DICT.en[key] ?? key;
    if (vars) {
        for (const [k, v] of Object.entries(vars)) {
            str = str.replaceAll(`{${k}}`, String(v));
        }
    }
    return str;
}

export function getColorLabel(colorObj, lang = currentLang) {
    if (!colorObj) return '';
    return colorObj.name[lang] || colorObj.name.en;
}

export function getShapeLabel(colorObj, lang = currentLang) {
    if (!colorObj) return '';
    return colorObj.shapeName[lang] || colorObj.shapeName.en;
}
