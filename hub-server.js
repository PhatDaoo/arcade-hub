// Zero-dependency Local Static Server for Tabletop Arcade Hub (GitHub Pages preview)
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const PORT = Number(process.env.PORT) || 3080;
const ROOT_DIR = __dirname;

const MIME_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.mjs': 'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.ico': 'image/x-icon',
    '.wasm': 'application/wasm',
    '.swf': 'application/x-shockwave-flash'
};

function getLanIp() {
    const nets = os.networkInterfaces();
    for (const name of Object.keys(nets)) {
        for (const net of nets[name] || []) {
            if (net.family === 'IPv4' && !net.internal) return net.address;
        }
    }
    return 'localhost';
}

const server = http.createServer((req, res) => {
    const rawUrl = (req.url || '/').split('?')[0];
    let cleanUrl;
    try {
        cleanUrl = decodeURIComponent(rawUrl);
    } catch {
        res.writeHead(400);
        res.end('Bad Request');
        return;
    }

    let relPath = cleanUrl === '/' ? '/index.html' : cleanUrl;
    if (relPath.endsWith('/')) relPath += 'index.html';
    const filePath = path.resolve(ROOT_DIR, '.' + relPath);

    if (!filePath.startsWith(ROOT_DIR)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
    }

    fs.readFile(filePath, (err, content) => {
        if (err) {
            res.writeHead(404);
            res.end('Not Found');
            return;
        }
        const ext = path.extname(filePath).toLowerCase();
        res.writeHead(200, {
            'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
            'Cache-Control': 'no-cache'
        });
        res.end(content);
    });
});

server.listen(PORT, '0.0.0.0', () => {
    const lan = getLanIp();
    console.log('====================================================');
    console.log(`  TABLETOP ARCADE HUB (Local): http://localhost:${PORT}`);
    console.log(`  LAN (Scan QR on Wi-Fi):      http://${lan}:${PORT}`);
    console.log('====================================================');
});
