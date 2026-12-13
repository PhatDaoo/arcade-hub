// Rail Rush — Bilingual Dictionary (VI / EN) synced with localStorage('arcadeHubLang') & ?lang=vi|en

export const STORAGE_KEY = 'arcadeHubLang';

export const DICT = {
    vi: {
        // Lobby
        lobbyTitle: 'Phòng Tay Cầm (1–6P)',
        hide: 'Ẩn',
        show: 'Hiện',
        waitingPhones: 'Chờ điện thoại quét QR',
        connectedPrefix: 'Đã nối:',
        startingHost: 'Đang khởi tạo phòng WebRTC...',
        scanOrOpen: 'Quét QR hoặc <a href="{url}" target="_blank" rel="noopener">mở tab tay cầm</a>',
        offlineLocal: 'Chế độ nội bộ: <a href="{url}" target="_blank" rel="noopener">mở tab tay cầm</a>',
        scanToJoin: 'QUÉT ĐỂ VÀO',
        phoneTag: 'ĐIỆN THOẠI',

        // Setup
        brandSub: 'Sinh tồn tranh hốc tàu điện 2–6 người • Joystick + Nút HÚC',
        winScore: 'Điểm thắng',
        pts5: '5 Điểm',
        pts10: '10 Điểm',
        pts15: '15 Điểm',
        endless: 'Vô tận',
        chaosModifiers: 'Biến số Hỗn loạn',
        addBot: 'Thêm Bot',
        reset: 'Đặt lại',
        startMatch: 'BẮT ĐẦU',
        needPlayers: 'Cần ít nhất 2 người chơi (hoặc Bot) để bắt đầu!',
        readyStatus: 'Sẵn sàng: {n} người | Mục tiêu {target} điểm',
        readyEndless: 'Sẵn sàng: {n} người | Chế độ Vô tận',
        slotHuman: 'NGƯỜI',
        slotAi: 'BOT',
        slotOff: 'TẮT',
        kickPhone: 'Ngắt ĐT',
        kbLabel: 'Phím',
        phoneConnected: 'Đã nối ĐT',
        phoneReady: 'Tay cầm ĐT',
        botReady: 'Bot Tự động',

        // Game HUD
        roundPill: 'VÒNG {n}',
        targetPill: 'MỤC TIÊU: {n} ĐIỂM',
        endlessPill: 'CHẾ ĐỘ VÔ TẬN',
        soundOn: 'Âm thanh: BẬT',
        soundOff: 'Âm thanh: TẮT',
        setupEsc: 'Cài đặt (ESC)',
        scoreboardTitle: 'BẢNG ĐIỂM',
        aliveCounter: '{alive}/{total} SỐNG',
        scoreboardHint: 'Sống sót qua tàu: <strong>+1 điểm</strong>. Người sống cuối cùng: <strong>+2 điểm</strong>.',
        phaseRoam: 'CHẠY TRÊN RAY',
        phaseScramble: 'TRANH HỐC NGAY!',
        phaseTrain: 'TÀU ĐANG LAO TỚI!',
        phaseResult: 'KẾT QUẢ VÒNG',
        chaosBadgeFake: 'Hốc Giả',
        chaosBadgeOil: 'Vũng Dầu',
        chaosBadgeCrates: 'Thùng Hàng',

        // Overlays & Toasts
        roamTitle: 'CHẠY TỰ DO',
        roamSub: 'CỬA HỐC ĐANG KHÓA — CHỜ ĐÈN XANH!',
        scrambleTitle: 'VÀO HỐC!',
        scrambleSub: 'CHỈ MỞ {n} HỐC — DÙNG HÚC ĐỂ CƯỚP CHỖ!',
        trainTitle: 'TÀU TỚI!',
        trainSub: 'BÁM CHẶT TRONG HỐC AN TOÀN!',
        fakeClosedToast: 'HỐC CAM ĐÓNG SẬP!',
        shoveToast: '{a} HÚC VĂNG {b}!',
        hitByTrainToast: '{name} BỊ TÀU HẤT BAY!',
        roundSurvivorTitle: '{name} SỐNG SÓT CUỐI!',
        roundSurvivorSub: '+2 ĐIỂM THƯỞNG — VÒNG MỚI SAU GIÂY LÁT',
        roundDrawTitle: 'KHÔNG AI SỐNG SÓT!',
        roundDrawSub: 'TẤT CẢ ĐỀU BỊ TÀU CÁN — CHƠI LẠI VÒNG',
        victoryTitle: '{name} CHIẾN THẮNG!',
        victorySub: 'Đạt đủ điểm mục tiêu!',
        playAgain: 'CHƠI LẠI',
        playerSetup: 'CÀI ĐẶT NGƯỜI CHƠI',
        ptsUnit: 'ĐIỂM',
        inAlcoveTag: 'TRONG HỐC',
        stunnedTag: 'CHOÁNG',
        outTag: 'LOẠI',
        shoveWord: 'HÚC!',
        safeWord: 'AN TOÀN',
        koWord: 'BỊ CÁN!',
        fakeWord: 'BẪY!',

        // Controller
        ctrlChooseSlot: 'CHỌN VỊ TRÍ CHƠI',
        ctrlConnecting: 'Đang kết nối tới màn hình chính...',
        ctrlConnectedPick: 'Đã kết nối! Chọn ô người chơi bên dưới',
        ctrlNoHost: 'Không tìm thấy mã phòng (?host=...)',
        ctrlTaken: 'ĐÃ CHỌN',
        ctrlFree: 'TRỐNG',
        ctrlSwitchSlot: 'Đổi ô',
        ctrlShove: 'HÚC',
        ctrlReady: 'SẴN SÀNG',
        ctrlCooldown: 'HỒI CHIÊU',
        ctrlStatusRoam: 'CHẠY TRÊN RAY — CHỜ MỞ HỐC',
        ctrlStatusScramble: 'CHUI VÀO HỐC XANH NGAY!',
        ctrlStatusSafe: 'AN TOÀN TRONG HỐC — COI CHỪNG BỊ HÚC!',
        ctrlStatusTrain: 'TÀU ĐANG LAO QUA!',
        ctrlStatusOut: 'BẠN ĐÃ BỊ TÀU CÁN — CHỜ VÒNG SAU',
        ctrlKicked: 'Bạn đã bị ngắt khỏi vị trí. Hãy chọn lại ô.'
    },
    en: {
        // Lobby
        lobbyTitle: 'Phone Lobby (1–6P)',
        hide: 'Hide',
        show: 'Show',
        waitingPhones: 'Waiting for phones (QR)',
        connectedPrefix: 'Connected:',
        startingHost: 'Starting WebRTC Host...',
        scanOrOpen: 'Scan QR or <a href="{url}" target="_blank" rel="noopener">open controller tab</a>',
        offlineLocal: 'Local mode: <a href="{url}" target="_blank" rel="noopener">open controller tab</a>',
        scanToJoin: 'SCAN TO JOIN',
        phoneTag: 'PHONE',

        // Setup
        brandSub: '2–6P Subway Musical Chairs • 360 Joystick + SHOVE',
        winScore: 'Win Score',
        pts5: '5 Points',
        pts10: '10 Points',
        pts15: '15 Points',
        endless: 'Endless',
        chaosModifiers: 'Chaos Modifiers',
        addBot: 'Add Bot',
        reset: 'Reset',
        startMatch: 'START MATCH',
        needPlayers: 'Need at least 2 players (or AI bots) to start!',
        readyStatus: 'Ready: {n} players | Target {target} pts',
        readyEndless: 'Ready: {n} players | Endless mode',
        slotHuman: 'HUMAN',
        slotAi: 'BOT',
        slotOff: 'OFF',
        kickPhone: 'Disconnect',
        kbLabel: 'Keys',
        phoneConnected: 'Phone Linked',
        phoneReady: 'Phone Slot',
        botReady: 'AI Bot',

        // Game HUD
        roundPill: 'ROUND {n}',
        targetPill: 'TARGET: {n} PTS',
        endlessPill: 'ENDLESS MODE',
        soundOn: 'Sound: ON',
        soundOff: 'Sound: OFF',
        setupEsc: 'Setup (ESC)',
        scoreboardTitle: 'SCOREBOARD',
        aliveCounter: '{alive}/{total} ALIVE',
        scoreboardHint: 'Survive train: <strong>+1 pt</strong>. Last survivor: <strong>+2 pts</strong>.',
        phaseRoam: 'ROAM TRACKS',
        phaseScramble: 'GRAB AN ALCOVE!',
        phaseTrain: 'TRAIN INCOMING!',
        phaseResult: 'ROUND RESULT',
        chaosBadgeFake: 'Fake Alcove',
        chaosBadgeOil: 'Oil Spill',
        chaosBadgeCrates: 'Track Crates',

        // Overlays & Toasts
        roamTitle: 'ROAM TRACKS',
        roamSub: 'SHUTTERS LOCKED — WAIT FOR GREEN LIGHT!',
        scrambleTitle: 'SCRAMBLE!',
        scrambleSub: 'ONLY {n} ALCOVES OPEN — USE SHOVE TO STEAL!',
        trainTitle: 'TRAIN!',
        trainSub: 'HOLD YOUR ALCOVE!',
        fakeClosedToast: 'ORANGE ALCOVE SLAMMED SHUT!',
        shoveToast: '{a} SHOVED {b}!',
        hitByTrainToast: '{name} WIPED OUT BY TRAIN!',
        roundSurvivorTitle: '{name} SURVIVED!',
        roundSurvivorSub: '+2 BONUS PTS — NEXT ROUND SOON',
        roundDrawTitle: 'TOTAL WIPEOUT!',
        roundDrawSub: 'EVERYONE HIT BY TRAIN — RESTARTING ROUND',
        victoryTitle: '{name} WINS!',
        victorySub: 'Reached target score!',
        playAgain: 'PLAY AGAIN',
        playerSetup: 'PLAYER SETUP',
        ptsUnit: 'PTS',
        inAlcoveTag: 'SAFE',
        stunnedTag: 'STUNNED',
        outTag: 'OUT',
        shoveWord: 'SHOVE!',
        safeWord: 'SAFE',
        koWord: 'WIPED!',
        fakeWord: 'TRAP!',

        // Controller
        ctrlChooseSlot: 'CHOOSE YOUR SLOT',
        ctrlConnecting: 'Connecting to main screen...',
        ctrlConnectedPick: 'Connected! Pick a player slot below',
        ctrlNoHost: 'Missing room code (?host=...)',
        ctrlTaken: 'TAKEN',
        ctrlFree: 'OPEN',
        ctrlSwitchSlot: 'Switch Slot',
        ctrlShove: 'SHOVE',
        ctrlReady: 'READY',
        ctrlCooldown: 'COOLDOWN',
        ctrlStatusRoam: 'ROAM TRACKS — WAIT FOR GREEN',
        ctrlStatusScramble: 'GET INTO A GREEN ALCOVE NOW!',
        ctrlStatusSafe: 'SAFE IN ALCOVE — WATCH FOR SHOVE!',
        ctrlStatusTrain: 'TRAIN PASSING THROUGH!',
        ctrlStatusOut: 'ELIMINATED — WAIT FOR NEXT ROUND',
        ctrlKicked: 'You were removed from the slot. Pick another.'
    }
};

let currentLang = detectInitialLang();
const listeners = new Set();

function detectInitialLang() {
    if (typeof window === 'undefined') return 'en';
    const param = new URLSearchParams(window.location.search).get('lang');
    if (param === 'vi' || param === 'en') {
        try { localStorage.setItem(STORAGE_KEY, param); } catch (_) {}
        return param;
    }
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved === 'vi' || saved === 'en') return saved;
    } catch (_) {}
    return 'en';
}

export function getLang() {
    return currentLang;
}

export function setLang(lang) {
    if (lang !== 'vi' && lang !== 'en') return;
    if (lang === currentLang) return;
    currentLang = lang;
    try { localStorage.setItem(STORAGE_KEY, lang); } catch (_) {}
    if (typeof document !== 'undefined') {
        document.documentElement.lang = lang;
    }
    for (const fn of listeners) {
        try { fn(lang); } catch (_) {}
    }
}

export function onLangChange(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
}

export function t(key, vars = null) {
    const pack = DICT[currentLang] || DICT.en;
    let str = pack[key] ?? DICT.en[key] ?? key;
    if (vars) {
        for (const [k, v] of Object.entries(vars)) {
            str = str.replaceAll(`{${k}}`, String(v));
        }
    }
    return str;
}
