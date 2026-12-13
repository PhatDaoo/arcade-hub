// Syncs all 8 web games from A:\Game Project\<game> into A:\Game Project\arcade-hub\games\<slug>
// Strips .git, node_modules, local server scripts, .bat files, and PLAN.md for a clean GitHub Pages deploy.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SOURCE_ROOT = path.resolve(__dirname, '..');
const GAMES_DEST_ROOT = path.join(__dirname, 'games');

const GAME_SOURCES = [
    { src: 'curve-neon', dest: 'curve-neon' },
    { src: 'neon-bomber', dest: 'neon-bomber' },
    { src: 'rail-rush', dest: 'rail-rush' },
    { src: 'bomb-tag', dest: 'bomb-tag' },
    { src: 'ice-sumo', dest: 'ice-sumo' },
    { src: 'laser-freeze', dest: 'laser-freeze' },
    { src: 'color-panic', dest: 'color-panic' },
    { src: 'crown-keep', dest: 'crown-keep' },
    { src: 'hidden-crowd', dest: 'hidden-crowd' },
    { src: 'chain-buddies', dest: 'chain-buddies' },
    { src: 'turbo-monopoly', dest: 'turbo-monopoly' },
    { src: 'Tank AZ', dest: 'tank-az' },
    { src: 'fireboy-watergirl', dest: 'fireboy-watergirl' },
    { src: 'gun-mayhem-multiplayer', dest: 'gun-mayhem' }
];

const IGNORE_DIRS = new Set(['.git', 'node_modules', '.venv', '__pycache__', 'tools']);
const IGNORE_FILES = new Set([
    'dev-server.js',
    'server.js',
    'start-local.bat',
    'start.bat',
    'PLAN.md',
    'package.json',
    'package-lock.json',
    '.gitignore',
    '.gitattributes'
]);

function copyRecursive(srcDir, destDir) {
    fs.mkdirSync(destDir, { recursive: true });
    let count = 0;
    for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
        if (entry.isDirectory()) {
            if (IGNORE_DIRS.has(entry.name)) continue;
            count += copyRecursive(path.join(srcDir, entry.name), path.join(destDir, entry.name));
        } else {
            if (IGNORE_FILES.has(entry.name)) continue;
            fs.copyFileSync(path.join(srcDir, entry.name), path.join(destDir, entry.name));
            count++;
        }
    }
    return count;
}

fs.mkdirSync(GAMES_DEST_ROOT, { recursive: true });

let totalFiles = 0;
for (const item of GAME_SOURCES) {
    const srcPath = path.join(SOURCE_ROOT, item.src);
    const destPath = path.join(GAMES_DEST_ROOT, item.dest);
    if (!fs.existsSync(srcPath)) {
        console.error(`[MISSING] ${srcPath}`);
        process.exitCode = 1;
        continue;
    }
    fs.rmSync(destPath, { recursive: true, force: true });
    const n = copyRecursive(srcPath, destPath);
    totalFiles += n;
    console.log(`[SYNCED] ${item.src} -> games/${item.dest} (${n} files)`);
}

console.log(`\nDone! Synced ${GAME_SOURCES.length} games (${totalFiles} files) into arcade-hub/games/.`);
