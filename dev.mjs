import { watch } from 'node:fs';
import { readFile, realpath } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, isAbsolute, relative, resolve } from 'node:path';
import { build } from './build.mjs';

const output = resolve('dist');
const types = {
  '.html':'text/html; charset=utf-8', '.css':'text/css', '.js':'text/javascript',
  '.png':'image/png', '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.svg':'image/svg+xml',
  '.gif':'image/gif', '.webp':'image/webp', '.avif':'image/avif', '.bmp':'image/bmp',
  '.ico':'image/x-icon', '.woff':'font/woff', '.woff2':'font/woff2', '.ttf':'font/ttf',
};

let builds = Promise.resolve();
let timer;
function rebuild() {
  builds = builds.then(async () => {
    try {
      console.log('Built %d post(s) into dist/.', await build());
    } catch (error) {
      console.error('Build failed:', error.message);
    }
  });
}
for (const folder of ['posts', 'public']) {
  watch(folder, { recursive: true }, () => {
    clearTimeout(timer);
    timer = setTimeout(rebuild, 150);
  });
}
rebuild();

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    const path = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
    await builds;
    const file = await realpath(resolve(output, '.' + path));
    const local = relative(output, file);
    if (local.startsWith('..') || isAbsolute(local)) throw Error();
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': types[extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end('Not found');
  }
});
server.on('error', error => { console.error(error.message); process.exit(1); });
server.listen(Number(process.env.PORT || 5173), '127.0.0.1', () => {
  console.log('Local preview: http://127.0.0.1:%d/', server.address().port);
});
