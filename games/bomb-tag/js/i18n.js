// Bomb Tag — Bilingual VI / EN Dictionary & Sync Manager (arcadeHubLang + ?lang=vi|en)

const STORAGE_KEY = 'arcadeHubLang';

export const DICT = {
    vi: {
        // Brand & Lobby
        brandSub: 'Đấu trường 2–6 người • Truyền bom sinh tồn • Tay cầm điện thoại',
        lobbyTitle: 'Phòng Tay Cầm (1–6P)',
        lobbyHide: 'Ẩn',
        lobbyShow: 'Hiện',
        lobbyWaiting: 'Đang chờ điện thoại (QR)',
        lobbyConnectedCount: 'Đã kết nối: {list}',
        lobbyStarting: 'Đang khởi tạo máy chủ P2P...',
        lobbyOffline: 'Chế độ nội bộ (BroadcastChannel)',
        lobbyScanOrOpen: 'Quét QR hoặc <a href="{url}" target="_blank" rel="noopener">mở tab tay cầm</a>',
        scanToJoin: 'QUÉT ĐỂ VÀO',

        // Setup Options
        mapLabel: 'Bản đồ',
        map_warehouse: 'Nhà Kho',
        map_portal_lab: 'Phòng Thí Nghiệm',
        map_factory: 'Nhà Máy',
        map_ice_rink: 'Sân Băng',
        targetScore: 'Điểm thắng',
        targetAuto: 'Tự động',
        targetPts: '{n} Điểm',
        targetEndless: 'Vô tận',
        doubleBomb: 'Bom Đôi (5–6P)',
        doubleBombHint: '2 bom song song vòng đầu',

        // Slots
        slotHuman: 'NGƯỜI',
        slotAI: 'BOT',
        slotOff: 'TẮT',
        devicePhone: 'ĐIỆN THOẠI',
        deviceBot: 'AI BOT',
        deviceOff: 'TRỐNG',
        kickBtn: 'Đẩy ra',
        addBot: 'Thêm Bot',
        resetSlots: 'Đặt lại',
        startMatch: 'BẮT ĐẦU',
        warnMinPlayers: 'Cần ít nhất 2 người chơi (hoặc Bot) để bắt đầu!',
        readySummary: 'Sẵn sàng: {n} người | Mục tiêu: {target} điểm',
        readyEndless: 'Sẵn sàng: {n} người | Chế độ Vô tận',

        // Game HUD
        roundPill: 'VÒNG {n}',
        targetPill: 'MỤC TIÊU: {n} ĐIỂM',
        endlessPill: 'CHẾ ĐỘ VÔ TẬN',
        soundOn: 'Âm thanh: BẬT',
        soundOff: 'Âm thanh: TẮT',
        backSetup: 'Cài đặt (ESC)',
        scoreboardTitle: 'BẢNG ĐIỂM',
        aliveCounter: '{alive}/{total} SỐNG',
        scoreboardHint: 'Mỗi khi bom nổ, tất cả người sống sót nhận <strong>+1 điểm</strong>.',
        statusHolder: 'GIỮ BOM',
        statusDashReady: 'DASH SẴN',
        statusOut: 'BỊ LOẠI',

        // Arena Overlays & Toasts
        getReady: 'CHUẨN BỊ — NÉ BOM HOẶC TRUYỀN NGAY!',
        goBanner: 'CHẠY!',
        doubleBombToast: 'CHẾ ĐỘ BOM ĐÔI ĐÃ KÍCH HOẠT!',
        bombAssignedToast: '{name} ĐANG CẦM BOM!',
        explodedToast: '{name} ĐÃ NỔ TUNG!',
        roundWinnerTitle: '{name} THẮNG VÒNG!',
        roundWinnerSub: 'Sống sót cuối cùng! (+1 điểm thưởng) — Bấm SPACE hoặc đợi vòng mới',
        roundDrawTitle: 'HÒA VÒNG!',
        roundDrawSub: 'Không còn ai sống sót — Chuẩn bị vòng tiếp theo',
        victoryTitle: '{name} CHIẾN THẮNG!',
        victorySub: 'Đạt mốc điểm chiến thắng sau {rounds} vòng!',
        playAgain: 'CHƠI LẠI',
        playerSetup: 'VỀ CÀI ĐẶT',
        ptsUnit: 'ĐIỂM',
        urgentHint: 'SẮP NỔ!',

        // Controller
        ctrlSubtitle: 'Tay cầm truyền bom 360°',
        ctrlChooseSlot: 'CHỌN VỊ TRÍ CHƠI (1–6)',
        ctrlConnecting: 'Đang kết nối tới màn hình chính...',
        ctrlConnected: 'Đã kết nối! Chọn 1 vị trí trống bên dưới.',
        ctrlLocalMode: 'Kết nối nội bộ (Cùng trình duyệt)',
        ctrlTaken: 'ĐÃ CHỌN',
        ctrlFree: 'TRỐNG',
        ctrlSwitchSlot: 'Đổi Slot',
        ctrlAlive: 'AN TOÀN',
        ctrlOut: 'ĐÃ NỔ',
        ctrlHasBomb: 'TRUYỀN BOM NGAY!',
        ctrlUrgent: 'SẮP NỔ! CHẠY MAU!',
        ctrlDash: 'DASH',
        ctrlDashCd: 'HỒI CHIÊU',
        ctrlScore: '{n} ĐIỂM',
        ctrlDisconnected: 'Mất kết nối máy chủ. Hãy tải lại trang.',
        ctrlKicked: 'Bạn đã được đưa ra khỏi vị trí này.'
    },
    en: {
        // Brand & Lobby
        brandSub: '2–6 Player Hot Potato Arena • 360° Phone Controls',
        lobbyTitle: 'Phone Lobby (1–6P)',
        lobbyHide: 'Hide',
        lobbyShow: 'Show',
        lobbyWaiting: 'Waiting for phones (QR)',
        lobbyConnectedCount: 'Connected: {list}',
        lobbyStarting: 'Starting P2P Host...',
        lobbyOffline: 'Local Mode (BroadcastChannel)',
        lobbyScanOrOpen: 'Scan QR or <a href="{url}" target="_blank" rel="noopener">open controller tab</a>',
        scanToJoin: 'SCAN TO JOIN',

        // Setup Options
        mapLabel: 'Arena Map',
        map_warehouse: 'Warehouse',
        map_portal_lab: 'Portal Lab',
        map_factory: 'Factory',
        map_ice_rink: 'Ice Rink',
        targetScore: 'Win Score',
        targetAuto: 'Auto',
        targetPts: '{n} Points',
        targetEndless: 'Endless',
        doubleBomb: 'Double Bomb (5–6P)',
        doubleBombHint: '2 bombs in opening wave',

        // Slots
        slotHuman: 'HUMAN',
        slotAI: 'BOT',
        slotOff: 'OFF',
        devicePhone: 'PHONE',
        deviceBot: 'AI BOT',
        deviceOff: 'EMPTY',
        kickBtn: 'Kick',
        addBot: 'Add Bot',
        resetSlots: 'Reset',
        startMatch: 'START MATCH',
        warnMinPlayers: 'Need at least 2 players (or Bots) to start!',
        readySummary: 'Ready: {n} players | Target: {target} pts',
        readyEndless: 'Ready: {n} players | Endless mode',

        // Game HUD
        roundPill: 'ROUND {n}',
        targetPill: 'TARGET: {n} PTS',
        endlessPill: 'ENDLESS MODE',
        soundOn: 'Sound: ON',
        soundOff: 'Sound: OFF',
        backSetup: 'Setup (ESC)',
        scoreboardTitle: 'SCOREBOARD',
        aliveCounter: '{alive}/{total} ALIVE',
        scoreboardHint: 'Every time a bomb explodes, all survivors gain <strong>+1 point</strong>.',
        statusHolder: 'HOLDING',
        statusDashReady: 'DASH OK',
        statusOut: 'OUT',

        // Arena Overlays & Toasts
        getReady: 'GET READY — DODGE OR PASS THE BOMB!',
        goBanner: 'RUN!',
        doubleBombToast: 'DOUBLE BOMB MODE ACTIVE!',
        bombAssignedToast: '{name} HAS THE BOMB!',
        explodedToast: '{name} EXPLODED!',
        roundWinnerTitle: '{name} WINS THE ROUND!',
        roundWinnerSub: 'Last survivor! (+1 bonus pt) — Press SPACE or wait',
        roundDrawTitle: 'ROUND DRAW!',
        roundDrawSub: 'No survivors left — Starting next round',
        victoryTitle: '{name} WINS!',
        victorySub: 'Reached target score in {rounds} rounds!',
        playAgain: 'PLAY AGAIN',
        playerSetup: 'PLAYER SETUP',
        ptsUnit: 'PTS',
        urgentHint: 'CRITICAL!',

        // Controller
        ctrlSubtitle: '360° Hot Potato Controller',
        ctrlChooseSlot: 'CHOOSE YOUR SLOT (1–6)',
        ctrlConnecting: 'Connecting to Host screen...',
        ctrlConnected: 'Connected! Pick an available slot below.',
        ctrlLocalMode: 'Local Bridge (Same Browser)',
        ctrlTaken: 'TAKEN',
        ctrlFree: 'OPEN',
        ctrlSwitchSlot: 'Switch Slot',
        ctrlAlive: 'SAFE',
        ctrlOut: 'BLASTED',
        ctrlHasBomb: 'PASS THE BOMB!',
        ctrlUrgent: 'CRITICAL! RUN!',
        ctrlDash: 'DASH',
        ctrlDashCd: 'COOLDOWN',
        ctrlScore: '{n} PTS',
        ctrlDisconnected: 'Disconnected from Host. Please reload.',
        ctrlKicked: 'You were removed from this slot.'
    }
};

function detectInitialLang() {
    try {
        const p = new URLSearchParams(window.location.search).get('lang');
        if (p === 'en' || p === 'vi') {
            localStorage.setItem(STORAGE_KEY, p);
            return p;
        }
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved === 'en' || saved === 'vi') return saved;
    } catch (_) {}
    return 'en';
}

let currentLang = detectInitialLang();
const listeners = new Set();

export function getLang() {
    return currentLang;
}

export function setLang(lang, silent = false) {
    if (lang !== 'vi' && lang !== 'en') return;
    if (currentLang === lang && silent) return;
    currentLang = lang;
    try {
        localStorage.setItem(STORAGE_KEY, lang);
    } catch (_) {}
    document.documentElement.lang = lang;
    syncSwitchElements();
    applyDomTranslations();
    if (!silent) {
        listeners.forEach((cb) => cb(currentLang));
    }
}

export function onLangChange(cb) {
    listeners.add(cb);
    return () => listeners.delete(cb);
}

export function t(key, vars = null) {
    const table = DICT[currentLang] || DICT.en;
    let str = table[key] ?? DICT.en[key] ?? key;
    if (vars) {
        for (const [k, v] of Object.entries(vars)) {
            str = str.replaceAll(`{${k}}`, String(v));
        }
    }
    return str;
}

export function applyDomTranslations(root = document) {
    const nodes = root.querySelectorAll('[data-i18n]');
    nodes.forEach((el) => {
        const key = el.getAttribute('data-i18n');
        if (!key) return;
        const val = t(key);
        if (el.hasAttribute('data-i18n-html')) {
            el.innerHTML = val;
        } else {
            el.textContent = val;
        }
    });
}

function syncSwitchElements() {
    document.querySelectorAll('.lang-switch').forEach((sw) => {
        sw.dataset.lang = currentLang;
        const input = sw.querySelector('input[type="checkbox"]');
        if (input) input.checked = currentLang === 'en';
    });
}

export function initLangSwitches() {
    document.documentElement.lang = currentLang;
    document.querySelectorAll('.lang-switch').forEach((sw) => {
        sw.dataset.lang = currentLang;
        const input = sw.querySelector('input[type="checkbox"]');
        if (!input) return;
        input.checked = currentLang === 'en';
        input.addEventListener('change', () => {
            setLang(input.checked ? 'en' : 'vi');
        });
    });
    applyDomTranslations();
}
