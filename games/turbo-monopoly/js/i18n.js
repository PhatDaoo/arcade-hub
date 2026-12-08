// Turbo Monopoly — Bilingual VI / EN Dictionary & Helpers

export const I18N = {
    vi: {
        lobbyTitle: 'Phòng Điện Thoại (1–6P)',
        lobbyHide: 'Ẩn',
        lobbyShow: 'Hiện',
        lobbyWaiting: 'Chờ điện thoại (Quét QR)',
        lobbyConnected: 'Đã nối:',
        lobbyScanQr: 'QUÉT ĐỂ VÀO',
        lobbyNoteInit: 'Đang khởi tạo WebRTC Host...',
        lobbyNoteReady: (url) => `Quét QR hoặc <a href="${url}" target="_blank" rel="noopener">mở tab điện thoại</a>`,
        lobbyOffline: 'PeerJS chưa tải được (chế độ chơi trên TV)',
        lobbyPhoneTag: 'ĐT',
        lobbyTvTag: 'TV',
        lobbyOffTag: 'TẮT',

        brandSub: 'Cờ Tỷ Phú Tốc Độ Cao 2–6P • Đấu Giá Kín • Thẻ Quyền Năng Mật trên Điện Thoại',
        optRounds: 'Số vòng tối đa',
        optTime: 'Thời lượng',
        roundOpt12: '12 Vòng (Siêu tốc)',
        roundOpt20: '20 Vòng (Chuẩn)',
        roundOpt30: '30 Vòng (Dài)',
        minOpt15: '15 Phút',
        minOpt20: '20 Phút',
        minOpt30: '30 Phút',

        btnAddBot: 'Thêm Bot',
        btnReset: 'Đặt lại',
        btnStart: 'BẮT ĐẦU VÁN ĐẤU',
        warnMinPlayers: 'Cần tối thiểu 2 người chơi (hoặc Bot) để bắt đầu!',
        phoneOnline: 'ĐÃ NỐI ĐT',
        phoneOffline: 'CHƯA NỐI ĐT',
        typeHuman: 'NGƯỜI',
        typeBot: 'BOT',
        typeOff: 'TẮT',
        defaultPlayer: (n) => `Người chơi ${n}`,
        defaultBot: (n) => `Bot Tỷ Phú ${n}`,

        roundPill: (r, max) => `VÒNG ${r} / ${max}`,
        clockPill: (t) => `CÒN ${t}`,
        soundOn: 'Âm thanh: BẬT',
        soundOff: 'Âm thanh: TẮT',
        btnEndEarly: 'Tổng kết sớm',
        btnSetup: 'Setup (ESC)',

        panelLeaderboard: 'Bảng Xếp Hạng Tài Sản',
        panelQuickCtrl: 'Điều Khiển Nhanh (TV)',
        panelFeed: 'Nhật Ký Bàn Cờ',
        tagTurn: 'LƯỢT',
        tagJail: 'TÙ',
        lbMeta: (props, cards) => `${props} đất • ${cards} thẻ mật`,
        lbWorth: (w) => `Tổng $${w}`,

        hcSupport: 'TV Hỗ Trợ:',
        hcBotThinking: 'đang hành động...',
        hcRoll: 'TUNG XÚC XẮC',
        hcBail: 'Bảo lãnh $100',
        hcBuy: (p) => `MUA $${p}`,
        hcAuction: 'ĐẤU GIÁ KÍN',
        hcPayRent: (a) => `Trả $${a}`,
        hcEndTurn: 'Kết thúc lượt',
        hcRollAgain: 'Tung tiếp (ĐÔI)',
        hcProcessing: 'Đang xử lý bàn cờ...',
        hcAuctionLabel: 'Đấu giá kín:',
        hcPassAll: 'Bỏ qua nhanh (TV)',

        gameOverTitle: 'BẢNG XẾP HẠNG TỶ PHÚ',
        gameOverBreakdown: (c, l, h) => `Tiền mặt $${c} • Đất $${l} • Nhà $${h}`,
        btnPlayAgain: 'CHƠI LẠI NGAY',
        btnBackSetup: 'Về Setup',
        earlyEndReason: 'Kết thúc sớm theo yêu cầu Host!',

        // Canvas Board
        tileGo: 'BẮT ĐẦU',
        tileJail: 'THĂM TÙ',
        tileJailSub: 'Ở Tù',
        tileFreeParking: 'QUỸ THƯỞNG',
        tileGoToJail: 'VÀO TÙ',
        tileGoToJailSub: 'Đi thẳng',
        tileChance: 'CƠ HỘI',
        tileChest: 'KHÍ VẬN',
        tileDrawSub: 'Rút thẻ',
        tileTaxIncome: 'THUẾ',
        tileTaxLux: 'THUẾ XA XỈ',
        tileMortgaged: 'THẾ CHẤP',
        tileFrozen: (r) => `BĂNG ${r}V`,

        stageTurn: 'LƯỢT:',
        stageRolling: 'ĐANG TUNG XÚC XẮC...',
        stagePromptRoll: 'Lắc điện thoại hoặc bấm TUNG XÚC XẮC',
        stagePromptManage: 'Xây nhà / Dùng Thẻ Mật / Kết thúc lượt',
        stageSum: (s, dbl) => `Tổng: ${s}${dbl ? ' (ĐÔI!)' : ''}`,
        stageFooter: (pool, r, max) => `QUỸ THƯỞNG: $${pool}  •  VÒNG ${r}/${max}`,
        stageBuyPrice: (p) => `GIÁ MUA: $${p}`,
        stageRentLine: (r0, r1, r5) => `Thuê gốc: $${r0}  |  1 Nhà: $${r1}  |  KS: $${r5}`,
        stageHouseCost: (c) => `Giá xây 1 nhà: $${c}`,
        stageBuyHint: (name) => `${name}: chọn MUA hoặc ĐẤU GIÁ trên điện thoại`,
        stageCardTitle: (deck) => `THẺ ${deck}`,
        stageRentTitle: 'THU TIỀN THUÊ ĐẤT!',
        stageRentWait: (s) => `Chờ kích hoạt Thẻ Miễn Tiền Thuê (${s}s)...`,
        stageAucBidding: 'ĐẤU GIÁ KÍN — CHỐT GIÁ TRÊN ĐIỆN THOẠI',
        stageAucReveal: 'LẬT GIÁ ĐỒNG LOẠT!',
        stageAucSub: (name, price, min) => `${name} (Gốc $${price} • Tối thiểu $${min})`,
        stageAucLocked: 'ĐÃ CHỐT KÍN',
        stageAucThinking: 'ĐANG CHỌN...',
        stageAucPass: 'BỎ QUA'
    },
    en: {
        lobbyTitle: 'Phone Lobby (1–6P)',
        lobbyHide: 'Hide',
        lobbyShow: 'Show',
        lobbyWaiting: 'Waiting for phones (QR)',
        lobbyConnected: 'Joined:',
        lobbyScanQr: 'SCAN TO JOIN',
        lobbyNoteInit: 'Starting WebRTC Host...',
        lobbyNoteReady: (url) => `Scan QR or <a href="${url}" target="_blank" rel="noopener">open phone tab</a>`,
        lobbyOffline: 'PeerJS not loaded (TV-only mode)',
        lobbyPhoneTag: 'PHONE',
        lobbyTvTag: 'TV',
        lobbyOffTag: 'OFF',

        brandSub: '2–6P Speed Monopoly • Blind Auctions • Secret Action Cards on Phones',
        optRounds: 'Max Rounds',
        optTime: 'Time Limit',
        roundOpt12: '12 Rounds (Turbo)',
        roundOpt20: '20 Rounds (Standard)',
        roundOpt30: '30 Rounds (Long)',
        minOpt15: '15 Min',
        minOpt20: '20 Min',
        minOpt30: '30 Min',

        btnAddBot: 'Add Bot',
        btnReset: 'Reset',
        btnStart: 'START MATCH',
        warnMinPlayers: 'At least 2 players (or Bots) are required to start!',
        phoneOnline: 'PHONE LINKED',
        phoneOffline: 'NO PHONE',
        typeHuman: 'HUMAN',
        typeBot: 'BOT',
        typeOff: 'OFF',
        defaultPlayer: (n) => `Player ${n}`,
        defaultBot: (n) => `Tycoon Bot ${n}`,

        roundPill: (r, max) => `ROUND ${r} / ${max}`,
        clockPill: (t) => `LEFT ${t}`,
        soundOn: 'Sound: ON',
        soundOff: 'Sound: OFF',
        btnEndEarly: 'Finish Now',
        btnSetup: 'Setup (ESC)',

        panelLeaderboard: 'Net Worth Leaderboard',
        panelQuickCtrl: 'Quick Controls (TV)',
        panelFeed: 'Board Event Log',
        tagTurn: 'TURN',
        tagJail: 'JAIL',
        lbMeta: (props, cards) => `${props} deeds • ${cards} cards`,
        lbWorth: (w) => `Worth $${w}`,

        hcSupport: 'TV Assist:',
        hcBotThinking: 'is thinking...',
        hcRoll: 'ROLL DICE',
        hcBail: 'Pay Bail $100',
        hcBuy: (p) => `BUY $${p}`,
        hcAuction: 'BLIND AUCTION',
        hcPayRent: (a) => `Pay $${a}`,
        hcEndTurn: 'End Turn',
        hcRollAgain: 'Roll Again (DOUBLES)',
        hcProcessing: 'Resolving board...',
        hcAuctionLabel: 'Blind Auction:',
        hcPassAll: 'Quick Pass (TV)',

        gameOverTitle: 'TYCOON PODIUM',
        gameOverBreakdown: (c, l, h) => `Cash $${c} • Land $${l} • Houses $${h}`,
        btnPlayAgain: 'PLAY AGAIN',
        btnBackSetup: 'Back to Setup',
        earlyEndReason: 'Match ended early by Host!',

        // Canvas Board
        tileGo: 'GO',
        tileJail: 'JAIL',
        tileJailSub: 'Visiting',
        tileFreeParking: 'JACKPOT',
        tileGoToJail: 'GO TO JAIL',
        tileGoToJailSub: 'Direct',
        tileChance: 'CHANCE',
        tileChest: 'CHEST',
        tileDrawSub: 'Draw',
        tileTaxIncome: 'TAX',
        tileTaxLux: 'LUXURY TAX',
        tileMortgaged: 'MORTGAGED',
        tileFrozen: (r) => `FROZEN ${r}R`,

        stageTurn: 'TURN:',
        stageRolling: 'ROLLING DICE...',
        stagePromptRoll: 'Shake your phone or tap ROLL DICE',
        stagePromptManage: 'Build / Secret Cards / End Turn',
        stageSum: (s, dbl) => `Total: ${s}${dbl ? ' (DOUBLES!)' : ''}`,
        stageFooter: (pool, r, max) => `JACKPOT POOL: $${pool}  •  ROUND ${r}/${max}`,
        stageBuyPrice: (p) => `BUY PRICE: $${p}`,
        stageRentLine: (r0, r1, r5) => `Base: $${r0}  |  1 House: $${r1}  |  Hotel: $${r5}`,
        stageHouseCost: (c) => `House cost: $${c}`,
        stageBuyHint: (name) => `${name}: choose BUY or AUCTION on phone`,
        stageCardTitle: (deck) => `${deck} CARD`,
        stageRentTitle: 'RENT DUE!',
        stageRentWait: (s) => `Waiting for Rent-Free Card (${s}s)...`,
        stageAucBidding: 'BLIND AUCTION — BID SECRETLY ON PHONE',
        stageAucReveal: 'SIMULTANEOUS BID REVEAL!',
        stageAucSub: (name, price, min) => `${name} (List $${price} • Min $${min})`,
        stageAucLocked: 'LOCKED IN',
        stageAucThinking: 'BIDDING...',
        stageAucPass: 'PASS'
    }
};

let currentLang = (typeof localStorage !== 'undefined' && localStorage.getItem('turbo_monopoly_lang')) || 'vi';

export function getLang() {
    return currentLang === 'en' ? 'en' : 'vi';
}

export function setLang(lang) {
    currentLang = lang === 'en' ? 'en' : 'vi';
    try {
        localStorage.setItem('turbo_monopoly_lang', currentLang);
    } catch (_) {}
    return currentLang;
}

export function t(key, ...args) {
    const dict = I18N[getLang()] || I18N.vi;
    const val = dict[key];
    if (typeof val === 'function') return val(...args);
    return val !== undefined ? val : key;
}
