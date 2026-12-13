// Tabletop Arcade Hub — Bilingual VI / EN Dictionary & Fixed-Frame Helpers

const STORAGE_KEY = 'arcadeHubLang';

export const HUB_I18N = {
    vi: {
        brandSub: 'Quét 1 mã QR — Chơi trọn bộ 14 tựa game màn hình lớn',
        fullscreen: 'Toàn màn hình',
        roomTitle: 'Phòng Tay Cầm Chung',
        phoneCount: (n) => `${n} máy`,
        stagePhones: (n) => `${n} điện thoại`,
        qrCaption: 'Quét QR 1 Lần Duy Nhất',
        qrInit: 'Đang khởi tạo WebRTC Hub...',
        qrReady: (url) => `Sẵn sàng! Quét QR hoặc <a href="${url}" target="_blank">mở tab tay cầm (Test)</a>`,
        connectedHeading: 'Điện thoại trong phòng',
        emptyPhones: 'Chưa có điện thoại nào kết nối. Quét mã QR phía trên hoặc mở tab tay cầm để test.',
        remoteTip: '<strong>Hub Remote:</strong> Điện thoại có thể dùng D-pad và nút PLAY để lướt chọn game trực tiếp trên TV. Khi mở game, mọi tay cầm sẽ tự động chuyển theo game đó.',
        backToHub: 'Về Hub',
        reload: 'Tải lại',
        bridgeWait: 'Đang đồng bộ tay cầm...',
        bridgeReady: 'Tay cầm đã đồng bộ',
        bridgeEditor: 'Chế độ Editor (Dùng chuột PC)',
        bridgeOffline: 'Chế độ Offline / Local',
        btnPlay: 'CHƠI',
        catAll: 'Tất cả (14)',
        catSurvival: 'Sinh tồn',
        catArena: 'Đối kháng',
        catCoop: 'Co-op',
        catStrategy: 'Đấu trí & Bàn cờ',
        catClassic: 'Kinh điển'
    },
    en: {
        brandSub: 'Scan 1 QR Code — Play all 14 Big-Screen Party Games',
        fullscreen: 'Fullscreen',
        roomTitle: 'Shared Phone Room',
        phoneCount: (n) => `${n} online`,
        stagePhones: (n) => `${n} phones`,
        qrCaption: 'Scan QR Once To Play All',
        qrInit: 'Starting WebRTC Hub...',
        qrReady: (url) => `Ready! Scan QR or <a href="${url}" target="_blank">open controller tab</a>`,
        connectedHeading: 'Connected Phones',
        emptyPhones: 'No phones connected yet. Scan the QR code above or open a controller tab to test.',
        remoteTip: '<strong>Hub Remote:</strong> Phones can use the D-pad and PLAY button to pick games from the couch. Controllers switch automatically for every game.',
        backToHub: 'Back to Hub',
        reload: 'Reload',
        bridgeWait: 'Syncing controllers...',
        bridgeReady: 'Controllers synced',
        bridgeEditor: 'Editor Mode (PC Mouse)',
        bridgeOffline: 'Offline / Local Mode',
        btnPlay: 'PLAY',
        catAll: 'All (14)',
        catSurvival: 'Survival',
        catArena: 'Arena',
        catCoop: 'Co-op',
        catStrategy: 'Strategy & Board',
        catClassic: 'Classics'
    }
};

let currentLang = (() => {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved === 'en' || saved === 'vi') return saved;
    } catch (_) {}
    return 'vi';
})();

export function getHubLang() {
    return currentLang;
}

export function setHubLang(lang) {
    currentLang = lang === 'en' ? 'en' : 'vi';
    try { localStorage.setItem(STORAGE_KEY, currentLang); } catch (_) {}
    return currentLang;
}

export function ht(key, ...args) {
    const dict = HUB_I18N[currentLang] || HUB_I18N.vi;
    const val = dict[key] ?? HUB_I18N.vi[key] ?? key;
    return typeof val === 'function' ? val(...args) : val;
}
