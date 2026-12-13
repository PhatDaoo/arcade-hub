// Laser Freeze — Bilingual VI / EN Dictionary & Sync (arcadeHubLang + ?lang=vi|en)

export const STORAGE_KEY = 'arcadeHubLang';

export const DICT = {
    vi: {
        // Lobby
        lobbyTitle: 'Phòng Tay Cầm (1–6P)',
        hide: 'Ẩn',
        show: 'Hiện',
        waitingPhones: 'Đang chờ điện thoại (QR)',
        connectedPhones: 'Đã kết nối:',
        startingHost: 'Đang khởi tạo phòng...',
        scanToJoin: 'QUÉT ĐỂ VÀO',
        scanOrOpen: 'Quét QR hoặc',
        openControllerTab: 'mở tab tay cầm',
        localFallbackReady: 'Chế độ nội bộ sẵn sàng —',
        phoneBadge: 'ĐIỆN THOẠI',
        kickTitle: 'Ngắt kết nối',

        // Setup
        brandSub: 'Đèn Đỏ Đèn Xanh + Đẩy Nhau (2–6 Người) • Tay cầm Joystick + PUSH',
        trackLabel: 'Đường đua',
        trackClassic: '1. Trụ Đá Cổ Điển',
        trackMud: '2. Đầm Lầy Trơn',
        trackIce: '3. Sân Băng Nguy Hiểm',
        targetLabel: 'Điểm thắng',
        target10: '10 Điểm',
        target15: '15 Điểm',
        target20: '20 Điểm',
        targetEndless: 'Vô tận',
        ruleGreen: 'ĐÈN XANH: Chạy hết tốc lực',
        ruleYellow: 'ĐÈN VÀNG: Phanh gấp 0.65s',
        ruleRed: 'ĐÈN ĐỎ: Đứng yên hoặc núp sau cột!',
        rulePush: 'PUSH: Đẩy đối thủ trượt đúng lúc Đèn Đỏ!',
        addBot: 'Thêm Bot',
        reset: 'Đặt lại',
        startMatch: 'BẮT ĐẦU',
        slotOff: 'TẮT',
        slotHuman: 'NGƯỜI',
        slotAi: 'BOT',
        needTwoPlayers: 'Cần ít nhất 2 người chơi (hoặc Bot) để bắt đầu!',
        readyStatus: 'Sẵn sàng: {n} người | Mục tiêu: {t}',
        endlessShort: 'Vô tận',
        ptsShort: '{n} điểm',
        kbP1: 'WASD + Space',
        kbP2: 'Mũi tên + Enter',
        kbPhoneOnly: 'Điện thoại',

        // Game Top Bar & HUD
        roundPill: 'HIỆP {n}',
        targetPill: 'MỤC TIÊU: {n} ĐIỂM',
        targetEndlessPill: 'VÔ TẬN',
        soundOn: 'Âm thanh: BẬT',
        soundOff: 'Âm thanh: TẮT',
        backSetup: 'Cài đặt (ESC)',
        lightGreen: 'ĐÈN XANH — CHẠY!',
        lightYellow: 'CẢNH BÁO — PHANH!',
        lightRed: 'ĐÈN ĐỎ — ĐỨNG YÊN!',
        lightReady: 'CHUẨN BỊ...',

        // Scoreboard
        scoreboardTitle: 'BẢNG ĐIỂM',
        aliveCounter: '{a}/{t} SỐNG',
        statusRunning: 'CHẠY',
        statusCover: 'NÚP CỘT',
        statusFinished: 'VỀ ĐÍCH',
        statusEliminated: 'BỊ BẮN',
        scoreboardHint: 'Về đích: Hạng 1 (+3), Hạng 2 (+2), Hạng 3 (+1) • Sống sót duy nhất (+3).',

        // Overlays & Toasts
        readySub: 'CHUẨN BỊ XUẤT PHÁT — GIỮ BÌNH TĨNH',
        goText: 'CHẠY!',
        goSub: 'LAO VỀ VẠCH ĐÍCH BÊN PHẢI!',
        roundOver: 'HẾT HIỆP!',
        roundWinnerSub: '{name} về nhất! (Bấm SPACE để tiếp tục)',
        lastSurvivorSub: '{name} sống sót duy nhất (+3)! (Bấm SPACE)',
        allEliminatedSub: 'Tất cả đã bị bắn loại! (Bấm SPACE)',
        nextRoundAuto: 'Hiệp tiếp theo sau giây lát...',
        toastElimMove: '{name} nhúc nhích khi Đèn Đỏ!',
        toastElimPushRed: '{name} bấm PUSH lúc Đèn Đỏ và bị bắn!',
        toastPushed: '{pusher} đẩy mạnh {victim}!',
        toastFinished: '{name} về đích hạng #{rank} (+{pts})!',
        victoryWins: '{name} CHIẾN THẮNG!',
        victorySub: 'Đạt mốc điểm thắng sau {rounds} hiệp!',
        playAgain: 'CHƠI LẠI',
        playerSetup: 'CÀI ĐẶT',
        ptsUnit: 'ĐIỂM',

        // Canvas labels
        canvasStart: 'XUẤT PHÁT',
        canvasFinish: 'ĐÍCH',
        canvasCover: 'CHE',
        canvasMud: 'BÙN',
        canvasIce: 'BĂNG',
        canvasSafe: 'AN TOÀN',
        canvasPushed: 'BỊ ĐẨY!',

        // Controller
        ctrlSubtitle: 'Tay cầm Joystick 360° + ĐẨY',
        ctrlChooseSlot: 'CHỌN VỊ TRÍ CHƠI (P1–P6)',
        ctrlConnecting: 'Đang kết nối với Màn hình lớn...',
        ctrlConnected: 'Đã kết nối! Chọn 1 vị trí để vào sân.',
        ctrlNoHost: 'Không tìm thấy mã phòng! Hãy quét lại mã QR.',
        ctrlDisconnected: 'Mất kết nối với Màn hình lớn.',
        ctrlSlotTaken: 'ĐÃ CHỌN',
        ctrlSlotOpen: 'TRỐNG',
        ctrlSwitchSlot: 'Đổi Slot',
        ctrlPushBtn: 'ĐẨY',
        ctrlPushReady: 'SẴN SÀNG',
        ctrlPushDanger: 'CẤM ĐẨY!',
        ctrlStateAlive: 'CÒN SỐNG',
        ctrlStateFinished: 'ĐÃ VỀ ĐÍCH',
        ctrlStateOut: 'BỊ LOẠI',
        ctrlProgress: 'TIẾN ĐỘ',
        ctrlKicked: 'Bạn đã bị ngắt kết nối khỏi vị trí.',
        ctrlJoyHint: 'KÉO ĐỂ CHẠY'
    },
    en: {
        // Lobby
        lobbyTitle: 'Phone Lobby (1–6P)',
        hide: 'Hide',
        show: 'Show',
        waitingPhones: 'Waiting for phones (QR)',
        connectedPhones: 'Connected:',
        startingHost: 'Starting Host...',
        scanToJoin: 'SCAN TO JOIN',
        scanOrOpen: 'Scan QR or',
        openControllerTab: 'open controller tab',
        localFallbackReady: 'Local mode ready —',
        phoneBadge: 'PHONE',
        kickTitle: 'Disconnect',

        // Setup
        brandSub: 'Red Light, Green Light + Shove (2–6 Players) • Joystick + PUSH',
        trackLabel: 'Track',
        trackClassic: '1. Stone Pillars',
        trackMud: '2. Muddy Marsh',
        trackIce: '3. Slippery Ice',
        targetLabel: 'Win Score',
        target10: '10 Points',
        target15: '15 Points',
        target20: '20 Points',
        targetEndless: 'Endless',
        ruleGreen: 'GREEN: Sprint to finish',
        ruleYellow: 'YELLOW: Brake in 0.65s',
        ruleRed: 'RED: Freeze or hide in cover!',
        rulePush: 'PUSH: Shove rivals into Red Light!',
        addBot: 'Add Bot',
        reset: 'Reset',
        startMatch: 'START MATCH',
        slotOff: 'OFF',
        slotHuman: 'HUMAN',
        slotAi: 'BOT',
        needTwoPlayers: 'Need at least 2 players (or Bots) to start!',
        readyStatus: 'Ready: {n} players | Target: {t}',
        endlessShort: 'Endless',
        ptsShort: '{n} pts',
        kbP1: 'WASD + Space',
        kbP2: 'Arrows + Enter',
        kbPhoneOnly: 'Phone',

        // Game Top Bar & HUD
        roundPill: 'ROUND {n}',
        targetPill: 'TARGET: {n} PTS',
        targetEndlessPill: 'ENDLESS',
        soundOn: 'Sound: ON',
        soundOff: 'Sound: OFF',
        backSetup: 'Setup (ESC)',
        lightGreen: 'GREEN LIGHT — RUN!',
        lightYellow: 'WARNING — BRAKE!',
        lightRed: 'RED LIGHT — FREEZE!',
        lightReady: 'GET READY...',

        // Scoreboard
        scoreboardTitle: 'SCOREBOARD',
        aliveCounter: '{a}/{t} ALIVE',
        statusRunning: 'RUN',
        statusCover: 'COVER',
        statusFinished: 'FINISH',
        statusEliminated: 'OUT',
        scoreboardHint: 'Finish: 1st (+3), 2nd (+2), 3rd (+1) • Last survivor (+3).',

        // Overlays & Toasts
        readySub: 'GET READY — HOLD YOUR NERVE',
        goText: 'GO!',
        goSub: 'SPRINT TO THE FINISH LINE ON THE RIGHT!',
        roundOver: 'ROUND OVER!',
        roundWinnerSub: '{name} finished 1st! (Press SPACE)',
        lastSurvivorSub: '{name} is the last survivor (+3)! (Press SPACE)',
        allEliminatedSub: 'Everyone got zapped! (Press SPACE)',
        nextRoundAuto: 'Next round starting soon...',
        toastElimMove: '{name} moved on Red Light!',
        toastElimPushRed: '{name} pushed during Red Light and got zapped!',
        toastPushed: '{pusher} shoved {victim}!',
        toastFinished: '{name} finished #{rank} (+{pts})!',
        victoryWins: '{name} WINS!',
        victorySub: 'Reached target score in {rounds} rounds!',
        playAgain: 'PLAY AGAIN',
        playerSetup: 'SETUP',
        ptsUnit: 'PTS',

        // Canvas labels
        canvasStart: 'START',
        canvasFinish: 'FINISH',
        canvasCover: 'COVER',
        canvasMud: 'MUD',
        canvasIce: 'ICE',
        canvasSafe: 'SAFE',
        canvasPushed: 'PUSHED!',

        // Controller
        ctrlSubtitle: '360° Joystick + PUSH Controller',
        ctrlChooseSlot: 'CHOOSE YOUR SLOT (P1–P6)',
        ctrlConnecting: 'Connecting to Big Screen...',
        ctrlConnected: 'Connected! Pick a slot to join.',
        ctrlNoHost: 'No room ID found! Scan the QR code again.',
        ctrlDisconnected: 'Disconnected from Big Screen.',
        ctrlSlotTaken: 'TAKEN',
        ctrlSlotOpen: 'OPEN',
        ctrlSwitchSlot: 'Switch Slot',
        ctrlPushBtn: 'PUSH',
        ctrlPushReady: 'READY',
        ctrlPushDanger: 'DO NOT PUSH!',
        ctrlStateAlive: 'ALIVE',
        ctrlStateFinished: 'FINISHED',
        ctrlStateOut: 'ELIMINATED',
        ctrlProgress: 'PROGRESS',
        ctrlKicked: 'You were disconnected from this slot.',
        ctrlJoyHint: 'DRAG TO RUN'
    }
};

function detectInitialLang() {
    try {
        const param = new URLSearchParams(window.location.search).get('lang');
        if (param === 'vi' || param === 'en') {
            localStorage.setItem(STORAGE_KEY, param);
            return param;
        }
    } catch (_) {}
    try {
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

export function setLang(lang, { notify = true } = {}) {
    if (lang !== 'vi' && lang !== 'en') return;
    if (lang === currentLang && notify) {
        syncSwitchElements();
        applyDomTranslations();
        return;
    }
    currentLang = lang;
    try {
        localStorage.setItem(STORAGE_KEY, lang);
    } catch (_) {}
    syncSwitchElements();
    applyDomTranslations();
    if (notify) {
        for (const fn of listeners) fn(currentLang);
    }
}

export function onLangChange(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
}

export function t(key, vars = null) {
    const table = DICT[currentLang] || DICT.vi;
    let text = table[key] ?? DICT.en[key] ?? key;
    if (vars) {
        for (const [k, v] of Object.entries(vars)) {
            text = text.replaceAll(`{${k}}`, String(v));
        }
    }
    return text;
}

export function applyDomTranslations(root = document) {
    const nodes = root.querySelectorAll('[data-i18n]');
    for (const el of nodes) {
        const key = el.getAttribute('data-i18n');
        if (key) el.textContent = t(key);
    }
}

export function syncSwitchElements() {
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
        const input = sw.querySelector('input[type="checkbox"]');
        if (!input || input.dataset.bound === '1') continue;
        input.dataset.bound = '1';
        input.addEventListener('change', () => {
            setLang(input.checked ? 'en' : 'vi');
        });
    }
    syncSwitchElements();
    applyDomTranslations();
}
