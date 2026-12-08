// Curve Clash — Bilingual VI/EN Toggle Switch (Fixed-Frame Zero-Flicker, Arial Bold 700)

const STORAGE_KEY = 'arcadeHubLang';

const EXACT_VI = {
    '2–8 Player Party Arena • 2-Button Phone Controls': 'Đấu trường 2–8 người • Tay cầm điện thoại 2 nút',
    'Win Score': 'Điểm thắng',
    'Auto (N-1)x10': 'Tự động (N-1)x10',
    '20 Points': '20 Điểm',
    '40 Points': '40 Điểm',
    'Endless': 'Vô tận',
    'Power-ups': 'Vật phẩm',
    'Add Bot': 'Thêm Bot',
    'Reset': 'Đặt lại',
    'START MATCH': 'BẮT ĐẦU',
    'Self Buff': 'Tự cường hóa',
    'Enemy Debuff': 'Gây rối địch',
    'Global': 'Toàn sân',
    'AI Rays: OFF': 'Tia AI: TẮT',
    'AI Rays: ON': 'Tia AI: BẬT',
    'Sound: ON': 'Âm thanh: BẬT',
    'Sound: OFF': 'Âm thanh: TẮT',
    'Setup (ESC)': 'Cài đặt (ESC)',
    'ENDLESS MODE': 'CHẾ ĐỘ VÔ TẬN',
    'GET READY — AIM YOUR ARROW': 'CHUẨN BỊ — CHỈNH HƯỚNG MŨI TÊN',
    'AIM YOUR ARROW - TRAILS START SOON': 'CHỈNH HƯỚNG — SẮP BẮT ĐẦU VẼ ĐUÔI',
    'ROUND SURVIVOR! (PRESS SPACE)': 'SỐNG SÓT CUỐI CÙNG! (BẤM SPACE)',
    'ALL PLAYERS CRASHED (PRESS SPACE)': 'TẤT CẢ ĐỀU VA CHẠM (BẤM SPACE)',
    'DRAW!': 'HÒA!',
    'PLAY AGAIN': 'CHƠI LẠI',
    'BACK TO SETUP': 'VỀ CÀI ĐẶT',
    'SCAN TO JOIN': 'QUÉT ĐỂ VÀO',
    'Phone Controllers': 'Phòng Tay Cầm',
    'Hide': 'Ẩn',
    'Show': 'Hiện',
    'Need at least 2 players (or AI bots) to start!': 'Cần ít nhất 2 người chơi (hoặc Bot) để bắt đầu!',
    'OFF': 'TẮT',
    'HUMAN': 'NGƯỜI',
    'AI': 'BOT',
    // Controller
    'CHOOSE YOUR SLOT': 'CHỌN VỊ TRÍ CHƠI',
    'LEFT': 'TRÁI',
    'RIGHT': 'PHẢI',
    'ALIVE': 'CÒN SỐNG',
    'OUT': 'BỊ LOẠI',
    'Switch Slot': 'Đổi Slot',
    'TAKEN': 'ĐÃ CHỌN',
    'REVERSED CONTROLS!': 'ĐẢO NGƯỢC ĐIỀU KHIỂN!'
};

const PATTERN_VI = [
    [/^ROUND\s+(\d+)$/i, 'HIỆP $1'],
    [/^TARGET:\s*(\d+)\s*PTS$/i, 'MỤC TIÊU: $1 ĐIỂM'],
    [/^(\d+)\/(\d+)\s+ALIVE$/i, '$1/$2 CÒN SỐNG'],
    [/^Ready:\s*(\d+)\s+players\s*\|\s*Target\s*(\d+)\s*pts$/i, 'Sẵn sàng: $1 người | Mục tiêu $2 điểm'],
    [/^Ready:\s*(\d+)\s+players\s*\|\s*Endless mode$/i, 'Sẵn sàng: $1 người | Chế độ Vô tận'],
    [/^(.+)\s+WINS!$/i, '$1 CHIẾN THẮNG!'],
    [/^(\d+)\s*PTS$/i, '$1 ĐIỂM']
];

function getInitialLang() {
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

let currentLang = getInitialLang();
const origTextMap = new WeakMap();
let isApplying = false;

function translateString(raw, lang) {
    const trimmed = raw.trim();
    if (!trimmed) return raw;
    if (lang === 'en') return raw;
    if (EXACT_VI[trimmed]) {
        return raw.replace(trimmed, EXACT_VI[trimmed]);
    }
    for (const [re, rep] of PATTERN_VI) {
        if (re.test(trimmed)) {
            return raw.replace(trimmed, trimmed.replace(re, rep));
        }
    }
    return raw;
}

function applyTranslations(root = document.body) {
    if (!root || isApplying) return;
    isApplying = true;
    try {
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        let node;
        while ((node = walker.nextNode())) {
            const parent = node.parentElement;
            if (!parent || parent.tagName === 'SCRIPT' || parent.tagName === 'STYLE' || parent.closest('.lang-switch')) continue;
            if (!origTextMap.has(node)) {
                origTextMap.set(node, node.nodeValue);
            }
            const orig = origTextMap.get(node);
            const next = translateString(orig, currentLang);
            if (node.nodeValue !== next) node.nodeValue = next;
        }
    } finally {
        isApplying = false;
    }
}

function injectStyles() {
    if (document.getElementById('i18n-toggle-style')) return;
    const st = document.createElement('style');
    st.id = 'i18n-toggle-style';
    st.textContent = `
        body, button, input, select { font-family: Arial, Helvetica, sans-serif !important; }
        .lang-switch {
            display: inline-flex; align-items: center; gap: 7px;
            background: #1b1f28; border: 2.5px solid #11141b; border-radius: 99px;
            box-shadow: 0 3px 0 #11141b; padding: 4px 10px; cursor: pointer;
            user-select: none; flex-shrink: 0;
        }
        .lang-switch input { display: none; }
        .lang-code { font-size: 11px; font-weight: 700; letter-spacing: 0.6px; color: #9aa4b8; }
        .lang-switch[data-lang="vi"] .lang-code-vi,
        .lang-switch[data-lang="en"] .lang-code-en { color: #f59e0b; }
        .lang-track {
            position: relative; width: 36px; height: 18px;
            background: #303746; border: 2px solid #11141b; border-radius: 99px;
        }
        .lang-thumb {
            position: absolute; top: 1px; left: 1px; width: 12px; height: 12px;
            border-radius: 50%; background: #f59e0b; border: 1.5px solid #11141b;
            transition: transform 0.18s cubic-bezier(0.25, 0.9, 0.35, 1.2);
        }
        .lang-switch[data-lang="en"] .lang-thumb { transform: translateX(18px); background: #0ea5e9; }
        /* Fixed-width frames to prevent flicker/shift on language toggle */
        .btn-secondary { min-width: 112px; white-space: nowrap; }
        .btn-start { min-width: 168px; white-space: nowrap; }
        .hud-btn { min-width: 116px; white-space: nowrap; justify-content: center; }
        .hud-pill { min-width: 108px; text-align: center; white-space: nowrap; }
        .type-btn { min-width: 54px; white-space: nowrap; }
    `;
    document.head.appendChild(st);
}

function mountToggle() {
    const container = document.querySelector('.match-options') || document.querySelector('.setup-header') || document.getElementById('slot-screen');
    if (!container || document.getElementById('game-lang-switch')) return;

    const label = document.createElement('label');
    label.id = 'game-lang-switch';
    label.className = 'lang-switch';
    label.dataset.lang = currentLang;
    label.innerHTML = `
        <input id="game-lang-input" type="checkbox" ${currentLang === 'en' ? 'checked' : ''} />
        <span class="lang-code lang-code-vi">VI</span>
        <span class="lang-track"><span class="lang-thumb"></span></span>
        <span class="lang-code lang-code-en">EN</span>
    `;

    const input = label.querySelector('input');
    input.addEventListener('change', () => {
        currentLang = input.checked ? 'en' : 'vi';
        label.dataset.lang = currentLang;
        try { localStorage.setItem(STORAGE_KEY, currentLang); } catch (_) {}
        applyTranslations(document.body);
    });

    container.appendChild(label);
}

function boot() {
    injectStyles();
    mountToggle();
    applyTranslations(document.body);

    const obs = new MutationObserver((mutations) => {
        if (isApplying) return;
        for (const m of mutations) {
            if (m.type === 'characterData' && m.target.nodeType === Node.TEXT_NODE) {
                origTextMap.set(m.target, m.target.nodeValue);
            }
            if (m.addedNodes && m.addedNodes.length) {
                m.addedNodes.forEach((n) => {
                    if (n.nodeType === Node.ELEMENT_NODE) applyTranslations(n);
                });
            }
        }
        applyTranslations(document.body);
    });
    obs.observe(document.body, { childList: true, subtree: true, characterData: true });
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
