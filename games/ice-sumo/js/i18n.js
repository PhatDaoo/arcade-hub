// Ice Sumo — Bilingual VI/EN Dictionary & Sync Manager (arcadeHubLang + ?lang=vi|en)

const STORAGE_KEY = 'arcadeHubLang';

export const DICT = {
    vi: {
        // Lobby
        lobbyTitle: 'Phòng Tay Cầm (1–6P)',
        hide: 'Ẩn',
        show: 'Hiện',
        waitingPhones: 'Chờ điện thoại (QR)',
        connectedPrefix: 'Đã kết nối:',
        startingHost: 'Đang khởi tạo phòng...',
        scanOrOpen: 'Quét QR hoặc',
        openControllerTab: 'mở tab tay cầm',
        localFallbackNote: 'Chế độ nội bộ (BroadcastChannel):',
        scanToJoin: 'QUÉT ĐỂ VÀO',
        phoneTag: 'ĐIỆN THOẠI',
        botTag: 'BOT AI',
        offTag: 'TẮT',
        kickBtn: 'Đẩy',

        // Setup
        brandSub: 'Đấu Sumo Đảo Băng 2–6 Người • Giữ CHARGE để Húc Bi-a',
        winScore: 'Điểm thắng',
        optAuto: 'Tự động (N-1)x5',
        opt15: '15 Điểm',
        opt25: '25 Điểm',
        optEndless: 'Vô tận',
        powerupsLabel: 'Vật phẩm',
        addBot: 'Thêm Bot',
        reset: 'Đặt lại',
        startMatch: 'BẮT ĐẦU',
        typeOff: 'TẮT',
        typeHuman: 'NGƯỜI',
        typeAi: 'BOT',
        needTwoPlayers: 'Cần ít nhất 2 người chơi (hoặc Bot) để bắt đầu!',
        readyStatus: 'Sẵn sàng: {n} đấu sĩ | Mục tiêu {target} điểm',
        readyEndless: 'Sẵn sàng: {n} đấu sĩ | Chế độ Vô tận',

        // Arena HUD
        roundLabel: 'HIỆP {n}',
        targetPts: 'MỤC TIÊU: {n} ĐIỂM',
        endlessMode: 'CHẾ ĐỘ VÔ TẬN',
        iceShrinkIn: 'VỠ BĂNG: {s}s',
        iceCracking: 'BĂNG ĐANG NỨT!',
        iceCoreOnly: 'LÕI TRUNG TÂM!',
        legendHeavy: 'Giáp Nặng',
        legendShock: 'Sóng Xung Kích',
        legendAnchor: 'Mỏ Neo',
        soundOn: 'Âm thanh: BẬT',
        soundOff: 'Âm thanh: TẮT',
        setupEsc: 'Cài đặt (ESC)',
        scoreboardTitle: 'BẢNG ĐIỂM',
        aliveCounter: '{alive}/{total} CÒN LẠI',
        scoreboardHint: 'Mỗi khi có người rơi xuống nước, người còn trụ được +1 điểm.',

        // Overlays & Toasts
        getReady: 'CHUẨN BỊ — GIỮ CHARGE ĐỂ TỤ LỰC HÚC!',
        fight: 'HÚC!',
        roundWinner: '{name} TRỤ CUỐI! (BẤM SPACE)',
        roundDraw: 'HÒA HIỆP! (BẤM SPACE)',
        drawTitle: 'HÒA!',
        winsTitle: '{name} CHIẾN THẮNG!',
        victorySub: 'Đạt mốc điểm vô địch trên Đảo Băng!',
        playAgain: 'CHƠI LẠI',
        backToSetup: 'VỀ CÀI ĐẶT',
        ptsSuffix: 'ĐIỂM',

        // Powerups
        buffHeavy: 'GIÁP NẶNG',
        buffShockwave: 'SÓNG XUNG KÍCH',
        buffAnchor: 'MỎ NEO',
        toastHeavy: '{name} nhặt GIÁP NẶNG (x2 khối lượng 5s)!',
        toastShockwave: '{name} kích hoạt SÓNG XUNG KÍCH!',
        toastAnchor: '{name} kích hoạt MỎ NEO (chống trượt 5s)!',
        toastRingCrack: 'CẢNH BÁO: Vòng băng ngoài cùng sắp vỡ!',
        toastRingSunk: 'Vòng băng ngoài đã chìm xuống nước!',
        toastSplash: '{name} đã rơi xuống nước!',

        // Controller
        ctrlConnecting: 'Đang kết nối tới màn hình chính...',
        ctrlConnected: 'Đã kết nối! Chọn vị trí để vào đấu:',
        ctrlDisconnected: 'Mất kết nối. Tải lại trang để kết nối lại.',
        ctrlMissingHost: 'Thiếu mã phòng (?host=...). Quét mã QR trên màn hình chính!',
        ctrlTaken: 'ĐÃ CHỌN',
        ctrlSwitchSlot: 'Đổi Slot',
        ctrlAlive: 'CÒN TRỤ',
        ctrlOut: 'RƠI NƯỚC',
        ctrlCharge: 'HÚC',
        ctrlCharging: 'TỤ LỰC',
        ctrlCooldown: 'HỒI CHIÊU',
        ctrlMoveHint: 'DI CHUYỂN'
    },
    en: {
        // Lobby
        lobbyTitle: 'Phone Lobby (1–6P)',
        hide: 'Hide',
        show: 'Show',
        waitingPhones: 'Waiting for phones (QR)',
        connectedPrefix: 'Connected:',
        startingHost: 'Starting WebRTC Host...',
        scanOrOpen: 'Scan QR or',
        openControllerTab: 'open controller tab',
        localFallbackNote: 'Local mode (BroadcastChannel):',
        scanToJoin: 'SCAN TO JOIN',
        phoneTag: 'PHONE',
        botTag: 'BOT AI',
        offTag: 'OFF',
        kickBtn: 'Kick',

        // Setup
        brandSub: '2–6P Hex Ice Arena • Hold CHARGE to Ram Opponents Off',
        winScore: 'Win Score',
        optAuto: 'Auto (N-1)x5',
        opt15: '15 Points',
        opt25: '25 Points',
        optEndless: 'Endless',
        powerupsLabel: 'Power-ups',
        addBot: 'Add Bot',
        reset: 'Reset',
        startMatch: 'START MATCH',
        typeOff: 'OFF',
        typeHuman: 'HUMAN',
        typeAi: 'BOT',
        needTwoPlayers: 'Need at least 2 players (or Bots) to start!',
        readyStatus: 'Ready: {n} fighters | Target {target} pts',
        readyEndless: 'Ready: {n} fighters | Endless mode',

        // Arena HUD
        roundLabel: 'ROUND {n}',
        targetPts: 'TARGET: {n} PTS',
        endlessMode: 'ENDLESS MODE',
        iceShrinkIn: 'ICE CRACK: {s}s',
        iceCracking: 'ICE CRACKING!',
        iceCoreOnly: 'CENTER CORE!',
        legendHeavy: 'Heavy Armor',
        legendShock: 'Shockwave',
        legendAnchor: 'Anchor',
        soundOn: 'Sound: ON',
        soundOff: 'Sound: OFF',
        setupEsc: 'Setup (ESC)',
        scoreboardTitle: 'SCOREBOARD',
        aliveCounter: '{alive}/{total} ALIVE',
        scoreboardHint: 'Whenever a fighter falls in the water, all survivors gain +1 point.',

        // Overlays & Toasts
        getReady: 'GET READY — HOLD CHARGE TO LUNGE!',
        fight: 'RAM!',
        roundWinner: '{name} SURVIVES! (PRESS SPACE)',
        roundDraw: 'ROUND DRAW! (PRESS SPACE)',
        drawTitle: 'DRAW!',
        winsTitle: '{name} WINS!',
        victorySub: 'Reached target score on the Ice Island!',
        playAgain: 'PLAY AGAIN',
        backToSetup: 'PLAYER SETUP',
        ptsSuffix: 'PTS',

        // Powerups
        buffHeavy: 'HEAVY ARMOR',
        buffShockwave: 'SHOCKWAVE',
        buffAnchor: 'ANCHOR',
        toastHeavy: '{name} got HEAVY ARMOR (2x mass 5s)!',
        toastShockwave: '{name} triggered SHOCKWAVE!',
        toastAnchor: '{name} got ANCHOR (anti-slip 5s)!',
        toastRingCrack: 'WARNING: Outer ice ring cracking!',
        toastRingSunk: 'Outer ice ring sank into the sea!',
        toastSplash: '{name} fell into the water!',

        // Controller
        ctrlConnecting: 'Connecting to Arena Host...',
        ctrlConnected: 'Connected! Pick a slot to join:',
        ctrlDisconnected: 'Disconnected from Host. Reload to reconnect.',
        ctrlMissingHost: 'Missing ?host=... parameter. Scan the QR code on the main screen!',
        ctrlTaken: 'TAKEN',
        ctrlSwitchSlot: 'Switch Slot',
        ctrlAlive: 'ALIVE',
        ctrlOut: 'OUT',
        ctrlCharge: 'CHARGE',
        ctrlCharging: 'CHARGING',
        ctrlCooldown: 'COOLDOWN',
        ctrlMoveHint: 'MOVE'
    }
};

function resolveInitialLang() {
    if (typeof window === 'undefined') return 'vi';
    const p = new URLSearchParams(window.location.search).get('lang');
    if (p === 'en' || p === 'vi') {
        try { localStorage.setItem(STORAGE_KEY, p); } catch (_) {}
        return p;
    }
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved === 'en' || saved === 'vi') return saved;
    } catch (_) {}
    return 'vi';
}

let currentLang = resolveInitialLang();
const listeners = new Set();

export function getLang() {
    return currentLang;
}

export function setLang(lang) {
    if (lang !== 'vi' && lang !== 'en') return;
    if (currentLang === lang) return;
    currentLang = lang;
    try { localStorage.setItem(STORAGE_KEY, lang); } catch (_) {}
    syncLangSwitches();
    applyDomI18n();
    for (const cb of listeners) {
        try { cb(lang); } catch (_) {}
    }
}

export function onLangChange(cb) {
    listeners.add(cb);
    return () => listeners.delete(cb);
}

export function t(key, vars = null, langOverride = null) {
    const lang = langOverride || currentLang;
    const table = DICT[lang] || DICT.vi;
    let str = table[key] ?? DICT.en[key] ?? key;
    if (vars) {
        for (const [k, v] of Object.entries(vars)) {
            str = str.replaceAll(`{${k}}`, String(v));
        }
    }
    return str;
}

export function applyDomI18n(root = document) {
    if (!root) return;
    const nodes = root.querySelectorAll('[data-i18n]');
    for (const el of nodes) {
        const key = el.getAttribute('data-i18n');
        if (key) {
            el.textContent = t(key);
        }
    }
}

export function syncLangSwitches() {
    const switches = document.querySelectorAll('.lang-switch');
    for (const sw of switches) {
        sw.dataset.lang = currentLang;
        const input = sw.querySelector('input[type="checkbox"]');
        if (input) input.checked = currentLang === 'en';
    }
}

export function bindLangSwitches() {
    const switches = document.querySelectorAll('.lang-switch');
    for (const sw of switches) {
        sw.dataset.lang = currentLang;
        const input = sw.querySelector('input[type="checkbox"]');
        if (!input || input.dataset.bound) continue;
        input.dataset.bound = '1';
        input.checked = currentLang === 'en';
        input.addEventListener('change', () => {
            setLang(input.checked ? 'en' : 'vi');
        });
    }
    applyDomI18n();
}
