/**
 * design/serve.js
 * ================================
 * Крошечный статический сервер без зависимостей.
 * Нужен, чтобы страницы открывались без флагов браузера:
 * ES-модули и fetch по file:// блокируются политикой безопасности.
 *
 *   node design/serve.js
 *   http://localhost:4321/design/preview.html
 */

import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const PORT = Number(process.env.PORT) || 4321;

const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.webmanifest': 'application/manifest+json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.ico': 'image/x-icon',
    '.woff2': 'font/woff2'
};

const server = createServer(async (req, res) => {
    try {
        const url = new URL(req.url, `http://localhost:${PORT}`);
        let pathname = decodeURIComponent(url.pathname);

        if (pathname === '/') {
            pathname = '/design/preview.html';
        }

        // не выпускаем за пределы проекта
        const filePath = join(ROOT, normalize(pathname).replace(/^(\.\.[/\\])+/, ''));

        if (!filePath.startsWith(ROOT)) {
            res.writeHead(403).end('Forbidden');
            return;
        }

        const info = await stat(filePath);

        if (info.isDirectory()) {
            res.writeHead(404).end('Not found');
            return;
        }

        const body = await readFile(filePath);
        res.writeHead(200, {
            'Content-Type': MIME[extname(filePath).toLowerCase()] || 'application/octet-stream',
            'Cache-Control': 'no-store'
        });
        res.end(body);
    } catch {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found');
    }
});

server.listen(PORT, () => {
    console.log(`Trainly: http://localhost:${PORT}/design/preview.html  (превью с моками)`);
    console.log(`Trainly: http://localhost:${PORT}/index.html            (настоящее приложение)`);
});
