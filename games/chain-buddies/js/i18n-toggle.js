// Chain Buddies — Bilingual VI/EN Toggle Switch (Fixed-Frame Zero-Flicker, Arial Bold 700)

const STORAGE_KEY = 'arcadeHubLang';

const EXACT_VI = {
    'Co-op Puzzle Platformer (2–6 Players) • Stack, Push, Tether & Escape Together': 'Giải đố Co-op (2–6 người) • Xếp chồng, đẩy khối, buộc dây & vượt cửa',
    'Open Map Editor': 'Mở Trình Tạo Map',
    'Sound ON': 'Âm thanh BẬT',
    'Sound OFF': 'Âm thanh TẮT',
    'Team Size': 'Số người chơi',
    'R: Quick Reset': 'R: Chơi lại nhanh',
    'Campaign (10 Màn)': 'Chiến dịch (10 Màn)',
    'Quick Play': 'Chơi nhanh',
    'Menu': 'Menu',
    'Reset (R)': 'Chơi lại (R)',
    'Editor': 'Tạo Map',
    'ON': 'BẬT',
    'OFF': 'TẮT',
    'SCAN TO PLAY': 'QUÉT ĐỂ CHƠI',
    'Hide': 'Ẩn',
    'Show': 'Hiện',
    'Next Level': 'Màn Tiếp Theo',
    'Replay': 'Chơi Lại',
    'Back to Menu': 'Về Menu',
    // Map Editor
    'Test Immediately': 'Chơi Thử Ngay',
    'Save Local': 'Lưu Bản Đồ',
    'JSON': 'JSON',
    'Clear': 'Xóa Trắng',
    'Rope Tether Mode': 'Chế độ Buộc Dây',
    // Controller
    'JUMP': 'NHẢY',
    'PING': 'RA HIỆU',
    'RESET': 'CHƠI LẠI'
};

const EXACT_EN = {
    'Campaign (10 Màn)': 'Campaign (10 Levels)'
};

const PATTERN_VI = [
    [/^My Maps \((\d+)\)$/i, 'Map Của Tôi ($1)'],
    [/^(\d+)\s+Players$/i, '$1 Người chơi']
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
    if (lang === 'en') {
        if (EXACT_EN[trimmed]) return raw.replace(trimmed, EXACT_EN[trimmed]);
        return raw;
    }
    if (EXACT_VI[trimmed]) return raw.replace(trimmed, EXACT_VI[trimmed]);
    for (const [re, rep] of PATTERN_VI) {
        if (re.test(trimmed)) return raw.replace(trimmed, trimmed.replace(re, rep));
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
            if (!origTextMap.has(node)) origTextMap.set(node, node.nodeValue);
            const next = translateString(origTextMap.get(node), currentLang);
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
        /* Fixed-width frames to prevent flicker on toggle */
        .menu-actions .btn { min-width: 148px; white-space: nowrap; justify-content: center; }
        .tab-btn { min-width: 175px; white-space: nowrap; justify-content: center; }
        #btn-play-next { min-width: 136px; white-space: nowrap; justify-content: center; }
    `;
    document.head.appendChild(st);
}

function mountToggle() {
    const container = document.querySelector('.menu-actions') || document.querySelector('.editor-actions') || document.getElementById('slot-screen');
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
