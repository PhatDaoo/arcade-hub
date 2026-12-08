// Bilingual i18n Dictionary (Vietnamese / English) for Hidden Crowd

const STORAGE_KEY = 'hiddenCrowdLang';

export const TRANSLATIONS = {
    vi: {
        // Brand & Lobby
        brandSub: 'Ẩn Vai Trà Trộn (2–6P) • Màn Hình Chung + Điện Thoại Mật',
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

        // Setup options
        optMode: 'Chế độ chơi',
        modeAssassin: 'Mode A: Assassin Brawl',
        modeSniper: 'Mode B: Sniper vs Spies',
        optSniper: 'Chọn Sniper',
        sniperRandom: 'Ngẫu nhiên',
        sniperRotate: 'Xoay vòng',
        optNpc: 'Đám đông NPC',
        optMap: 'Bản đồ',
        mapPlaza: 'Quảng Trường',
        mapMuseum: 'Bảo Tàng',
        mapGala: 'Tiệc Dạ Hội',

        // Slots & Rules
        typeHuman: 'Người',
        typeBot: 'Bot',
        typeOff: 'Tắt',
        badgePhone: 'PHONE',
        badgeHuman: 'ACTIVE',
        badgeBot: 'BOT',
        badgeOff: 'OFF',
        rulesModeA: '<strong>Mode A — Assassin Brawl:</strong> Mọi người hòa lẫn đám đông, hoàn thành 3 nhiệm vụ mật hoặc dùng <strong>STRIKE</strong> hạ gục đối thủ. Đánh nhầm NPC bị lộ vòng đỏ 2.5s và khóa STRIKE 8s.',
        rulesModeB: '<strong>Mode B — Sniper vs Spies:</strong> 1 Sniper dùng Trackpad ngắm bắn (có <strong>MARK</strong> &amp; <strong>ZOOM 1.5x</strong>). Phe Spies giữ <strong>DO TASK</strong> hoàn thành nhiệm vụ mật trước khi hết 90 giây.',
        btnAddBot: 'Thêm Bot',
        btnReset: 'Đặt lại',
        btnStart: 'BẮT ĐẦU',
        warnMinPlayers: 'Cần tối thiểu 2 người chơi (2–6P) để bắt đầu.',

        // Game Top Bar & Overlays
        soundOn: 'Âm thanh: BẬT',
        soundOff: 'Âm thanh: TẮT',
        btnSetupEsc: 'Cài đặt (ESC)',
        hudTasks: 'NHIỆM VỤ',
        hudAmmo: 'ĐẠN',
        hudSpies: 'SPIES',
        hudAgentsAlive: 'CÒN SỐNG',
        hudGoalAssassin: 'MỤC TIÊU: 3 NHIỆM VỤ HOẶC SỐNG CUỐI',
        overlayIdentify: 'KIỂM TRA ĐIỆN THOẠI — NHẬN DIỆN NHÂN VẬT CỦA BẠN',
        toastMatchStart: 'TRẬN ĐẤU BẮT ĐẦU — HÒA VÀO ĐÁM ĐÔNG!',
        toastAssassinated: 'MỘT ĐIỆP VIÊN VỪA BỊ ÁM SÁT!',
        toastWrongStrike: 'ĐÁNH NHẦM DÂN THƯỜNG — LỘ VÒNG ĐỎ 2.5S!',
        toastSpyEliminated: 'TRÚNG MỤC TIÊU! {name} BỊ LOẠI!',
        toastCivilianHit: 'CIVILIAN HIT — BẮN NHẦM DÂN THƯỜNG!',
        toastMiss: 'BẮN TRƯỢT!',
        floatExposed: 'LỘ DIỆN!',
        floatEliminated: 'BỊ LOẠI!',
        floatSpyDown: 'HẠ GỤC ({name})',
        floatCivilianHit: 'BẮN NHẦM DÂN!',
        floatMiss: 'TRƯỢT',

        // Reveal Screen
        btnPlayAgain: 'Chơi Lại',
        btnInspectMap: 'Soi Bản Đồ Reveal',
        btnSetup: 'Cài đặt',
        btnShowResults: 'Hiện Bảng Kết Quả',
        statKills: 'Hạ gục',
        statAmmoLeft: 'Đạn còn',
        statTasks: 'Nhiệm vụ',
        statEliminatedBy: 'Bị loại bởi',
        statSurvived: 'Sống sót',

        // Win/Loss Titles
        winPlayerTitle: '{name} THẮNG!',
        winAssassinTasksSub: 'Hoàn thành đủ {total} nhiệm vụ mật',
        winAssassinLastSub: 'Điệp viên cuối cùng còn sống sót',
        winDrawTitle: 'HÒA!',
        winDrawNoSurvivor: 'Không còn điệp viên nào sống sót',
        winTimeoutPlayerTitle: 'HẾT GIỜ — {name} THẮNG!',
        winTimeoutPlayerSub: '{done}/{total} nhiệm vụ • {kills} hạ gục',
        winTimeoutDrawTitle: 'HẾT GIỜ!',
        winTimeoutDrawSub: 'Trận đấu kết thúc hòa',
        winSniperTitle: 'SNIPER ({name}) THẮNG!',
        winSniperElimSub: 'Đã tiêu diệt toàn bộ điệp viên trong đám đông',
        winSpiesTitle: 'PHE SPIES THẮNG!',
        winSpiesTasksSub: 'Hoàn thành đủ {total} nhiệm vụ mật trước giờ G',
        winSpiesAmmoSub: 'Sniper đã hết đạn trong khi còn {alive} Spy sống sót',
        winSniperTimeoutTitle: 'HẾT GIỜ — SNIPER ({name}) THẮNG!',
        winSniperTimeoutSub: 'Spies chỉ kịp hoàn thành {done}/{total} nhiệm vụ',

        // Controller UI
        ctrlConnecting: 'Đang kết nối tới Host...',
        ctrlConnectedChoose: 'Đã kết nối Host (Chọn Slot của bạn)',
        ctrlLostConn: 'Mất kết nối tới Host.',
        ctrlWaitingHost: 'Đang chờ Host phản hồi...',
        ctrlSlotTaken: 'ĐÃ CÓ NGƯỜI',
        ctrlSlotTakenAlert: 'Slot P{slot} đã có người chọn!',
        ctrlWaitDesc: 'Đã kết nối! Giữ màn hình điện thoại kín đáo — vai trò và nhiệm vụ mật sẽ hiện ở đây khi Host bấm <strong>BẮT ĐẦU</strong>.',
        ctrlChangeSlot: 'Đổi Slot',
        ctrlSecretMissions: 'NHIỆM VỤ MẬT',
        ctrlStatusInCrowd: 'TRONG ĐÁM ĐÔNG',
        ctrlStatusExposed: 'BỊ LỘ DIỆN!',
        ctrlStatusEliminated: 'ĐÃ BỊ LOẠI',
        ctrlDoTask: 'DO TASK',
        ctrlDoTaskNear: 'GIỮ NGAY (2.0S)',
        ctrlDoTaskFar: 'ĐỨNG TẠI LANDMARK',
        ctrlStrike: 'STRIKE',
        ctrlStrikeSub: 'ÁM SÁT TẦM GẦN',
        ctrlStrikeLock: 'KHÓA {sec}s',
        ctrlSmoke: 'SMOKE',
        ctrlSmokeLeft: 'CÒN {n} LẦN',
        ctrlSmokeEmpty: 'ĐÃ DÙNG',
        ctrlTrackpadSens: 'ĐỘ NHẠY TRACKPAD',
        ctrlTrackpadHint: 'VUỐT ĐỂ DI CHUYỂN TÂM NGẮM TRÊN TV',
        ctrlShoot: 'SHOOT',
        ctrlBullets: '{n} VIÊN',
        ctrlMark: 'MARK',
        ctrlMarkSub: 'NGHI NGỜ',
        ctrlZoom: 'ZOOM',
        ctrlIdentifyTitle: 'NHẬN DIỆN NHÂN VẬT CỦA BẠN',
        ctrlIdentifyNote: 'Ghi nhớ vị trí chấm đỏ và trang phục của bạn. Mini-map sẽ tự ẩn sau 4 giây để tránh bị nhìn trộm.',
        ctrlIdentifyHide: 'Đã Nhớ — Ẩn Ngay',
        ctrlVictory: 'CHIẾN THẮNG!',
        ctrlMatchOver: 'KẾT THÚC TRẬN',
        ctrlClose: 'Đóng',

        // Task Verbs
        taskVerbs: [
            'Gắn bọ nghe lén tại',
            'Chụp mật thư ở',
            'Trao đổi tín hiệu tại',
            'Đánh tráo tài liệu ở',
            'Thu thập manh mối tại',
            'Giải mã ký hiệu ở',
            'Đặt dấu liên lạc tại',
            'Kiểm tra két mật ở'
        ]
    },

    en: {
        // Brand & Lobby
        brandSub: 'Social Stealth Party (2–6P) • Shared Big Screen + Secret Phone',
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

        // Setup options
        optMode: 'Game Mode',
        modeAssassin: 'Mode A: Assassin Brawl',
        modeSniper: 'Mode B: Sniper vs Spies',
        optSniper: 'Sniper Slot',
        sniperRandom: 'Random',
        sniperRotate: 'Rotate',
        optNpc: 'NPC Crowd',
        optMap: 'Map',
        mapPlaza: 'Grand Plaza',
        mapMuseum: 'Royal Museum',
        mapGala: 'Grand Gala',

        // Slots & Rules
        typeHuman: 'Human',
        typeBot: 'Bot',
        typeOff: 'Off',
        badgePhone: 'PHONE',
        badgeHuman: 'ACTIVE',
        badgeBot: 'BOT',
        badgeOff: 'OFF',
        rulesModeA: '<strong>Mode A — Assassin Brawl:</strong> Blend into the crowd, finish 3 secret missions, or use <strong>STRIKE</strong> to eliminate rivals. Hitting an NPC exposes you with a red ring for 2.5s and locks STRIKE for 8s.',
        rulesModeB: '<strong>Mode B — Sniper vs Spies:</strong> 1 Sniper tracks the crowd with a Trackpad (<strong>MARK</strong> &amp; <strong>ZOOM 1.5x</strong>). Spies hold <strong>DO TASK</strong> to finish secret missions before 90 seconds run out.',
        btnAddBot: 'Add Bot',
        btnReset: 'Reset',
        btnStart: 'START MATCH',
        warnMinPlayers: 'At least 2 players (2–6P) are required to start.',

        // Game Top Bar & Overlays
        soundOn: 'Sound: ON',
        soundOff: 'Sound: OFF',
        btnSetupEsc: 'Setup (ESC)',
        hudTasks: 'TASKS',
        hudAmmo: 'AMMO',
        hudSpies: 'SPIES',
        hudAgentsAlive: 'ALIVE',
        hudGoalAssassin: 'GOAL: 3 TASKS OR LAST STANDING',
        overlayIdentify: 'CHECK YOUR PHONE — IDENTIFY YOUR AGENT',
        toastMatchStart: 'MATCH STARTED — BLEND INTO THE CROWD!',
        toastAssassinated: 'AN AGENT HAS BEEN ASSASSINATED!',
        toastWrongStrike: 'WRONG HIT ON CIVILIAN — EXPOSED FOR 2.5S!',
        toastSpyEliminated: 'TARGET HIT! {name} ELIMINATED!',
        toastCivilianHit: 'CIVILIAN HIT — INNOCENT NPC SHOT!',
        toastMiss: 'SHOT MISSED!',
        floatExposed: 'EXPOSED!',
        floatEliminated: 'ELIMINATED!',
        floatSpyDown: 'SPY DOWN ({name})',
        floatCivilianHit: 'CIVILIAN HIT!',
        floatMiss: 'MISS',

        // Reveal Screen
        btnPlayAgain: 'Play Again',
        btnInspectMap: 'Inspect Reveal Map',
        btnSetup: 'Setup',
        btnShowResults: 'Show Results',
        statKills: 'Kills',
        statAmmoLeft: 'Ammo left',
        statTasks: 'Tasks',
        statEliminatedBy: 'Eliminated by',
        statSurvived: 'Survived',

        // Win/Loss Titles
        winPlayerTitle: '{name} WINS!',
        winAssassinTasksSub: 'Completed all {total} secret missions',
        winAssassinLastSub: 'Last surviving agent in the crowd',
        winDrawTitle: 'DRAW!',
        winDrawNoSurvivor: 'No agents survived',
        winTimeoutPlayerTitle: 'TIME UP — {name} WINS!',
        winTimeoutPlayerSub: '{done}/{total} tasks • {kills} kills',
        winTimeoutDrawTitle: 'TIME UP!',
        winTimeoutDrawSub: 'Match ended in a draw',
        winSniperTitle: 'SNIPER ({name}) WINS!',
        winSniperElimSub: 'Eliminated every spy in the crowd',
        winSpiesTitle: 'SPIES WIN!',
        winSpiesTasksSub: 'Completed all {total} secret missions in time',
        winSpiesAmmoSub: 'Sniper ran out of ammo with {alive} Spy alive',
        winSniperTimeoutTitle: 'TIME UP — SNIPER ({name}) WINS!',
        winSniperTimeoutSub: 'Spies only completed {done}/{total} missions',

        // Controller UI
        ctrlConnecting: 'Connecting to Host...',
        ctrlConnectedChoose: 'Connected to Host (Pick your Slot)',
        ctrlLostConn: 'Disconnected from Host.',
        ctrlWaitingHost: 'Waiting for Host response...',
        ctrlSlotTaken: 'TAKEN',
        ctrlSlotTakenAlert: 'Slot P{slot} is already taken!',
        ctrlWaitDesc: 'Connected! Keep your phone hidden — your secret role and missions will appear here when Host clicks <strong>START MATCH</strong>.',
        ctrlChangeSlot: 'Switch Slot',
        ctrlSecretMissions: 'SECRET MISSIONS',
        ctrlStatusInCrowd: 'IN CROWD',
        ctrlStatusExposed: 'EXPOSED!',
        ctrlStatusEliminated: 'ELIMINATED',
        ctrlDoTask: 'DO TASK',
        ctrlDoTaskNear: 'HOLD NOW (2.0S)',
        ctrlDoTaskFar: 'STAND AT LANDMARK',
        ctrlStrike: 'STRIKE',
        ctrlStrikeSub: 'MELEE ASSASSINATE',
        ctrlStrikeLock: 'LOCKED {sec}s',
        ctrlSmoke: 'SMOKE',
        ctrlSmokeLeft: '{n} LEFT',
        ctrlSmokeEmpty: 'USED',
        ctrlTrackpadSens: 'TRACKPAD SENSITIVITY',
        ctrlTrackpadHint: 'SWIPE TO AIM RETICLE ON BIG SCREEN',
        ctrlShoot: 'SHOOT',
        ctrlBullets: '{n} ROUNDS',
        ctrlMark: 'MARK',
        ctrlMarkSub: 'SUSPECT',
        ctrlZoom: 'ZOOM',
        ctrlIdentifyTitle: 'IDENTIFY YOUR AGENT',
        ctrlIdentifyNote: 'Memorize your red spawn dot and outfit. Mini-map auto-hides in 4 seconds to prevent peeking.',
        ctrlIdentifyHide: 'Got It — Hide Now',
        ctrlVictory: 'VICTORY!',
        ctrlMatchOver: 'MATCH OVER',
        ctrlClose: 'Close',

        // Task Verbs
        taskVerbs: [
            'Plant listening bug at',
            'Photograph intel at',
            'Exchange signal at',
            'Swap secret dossier at',
            'Collect dead drop at',
            'Decode cipher at',
            'Leave contact mark at',
            'Inspect hidden safe at'
        ]
    }
};

let currentLang = 'vi';
try {
    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
    if (saved === 'en' || saved === 'vi') currentLang = saved;
} catch (_) {}

export function getLang() {
    return currentLang;
}

export function setLang(lang) {
    if (lang !== 'vi' && lang !== 'en') return currentLang;
    currentLang = lang;
    try {
        if (typeof localStorage !== 'undefined') localStorage.setItem(STORAGE_KEY, lang);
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
