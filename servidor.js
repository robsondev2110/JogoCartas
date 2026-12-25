/* Salão de Cartas: serve a página e hospeda as salas por WebSocket. Quem cai volta para o mesmo lugar pela chave guardada no aparelho. */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), { WebSocketServer } = require('ws');
const Hospedeiro = require('./publico/hospede.js');
const PORTA = process.env.PORT || 3000, DADOS = process.env.DADOS || path.join(__dirname, 'dados', 'salas.json'), VIDA = 24 * 3600e3;
const PUB = path.join(__dirname, 'publico'), TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };

let sujo = false, gravando = false;
const casa = Hospedeiro({ max: +process.env.MAX_SALAS || 300, aoMudar: () => { sujo = true; } });
try { casa.carrega(JSON.parse(fs.readFileSync(DADOS, 'utf8'))); } catch (e) { /* primeira vez */ }
async function grava() {
  if (!sujo || gravando) return; sujo = false; gravando = true;
  try { await fs.promises.mkdir(path.dirname(DADOS), { recursive: true }); await fs.promises.writeFile(DADOS + '.tmp', JSON.stringify([...casa.salas.values()])); await fs.promises.rename(DADOS + '.tmp', DADOS); } catch (e) { console.error('não gravou:', e.message); }
  gravando = false;
}
setInterval(grava, 2000).unref(); setInterval(() => { if (casa.limpa(VIDA)) sujo = true; }, 600e3).unref();

const servidor = http.createServer((q, r) => {
  let u; try { u = decodeURIComponent((q.url || '/').split('?')[0]); } catch (e) { r.writeHead(400); r.end(); return; }
  if (u === '/saude') { r.writeHead(200, { 'content-type': 'application/json' }); r.end(JSON.stringify({ ok: true, salas: casa.salas.size, conectados: wss.clients.size })); return; }
  const f = path.normalize(path.join(PUB, u === '/' ? 'index.html' : u)); if (!f.startsWith(PUB + path.sep) || !TIPOS[path.extname(f)]) { r.writeHead(404); r.end('Não encontrado'); return; }
  fs.readFile(f, (e, b) => {
    if (e) { r.writeHead(404); r.end('Não encontrado'); return; }
    if (f.endsWith('config.js')) b = Buffer.from('window.MESA_SERVIDOR = true;');
    r.writeHead(200, { 'content-type': TIPOS[path.extname(f)], 'cache-control': /\.(woff2|webp|png)$/.test(f) ? 'public,max-age=604800' : 'no-cache', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer' }); r.end(b);
  });
});
const wss = new WebSocketServer({ server: servidor, path: '/ws', maxPayload: 8192 });
wss.on('connection', w => {
  const c = casa.conecta(m => { if (w.readyState === 1) w.send(JSON.stringify(m)); }); w.vivo = true; w.cota = 40;
  w.on('pong', () => { w.vivo = true; }); w.on('error', () => {}); w.on('close', () => c.fecha());
  w.on('message', d => { w.vivo = true; if (--w.cota < 0) { if (w.cota < -200) w.terminate(); return; } let m; try { m = JSON.parse(d); } catch (e) { return; } c.recebe(m); });
});
setInterval(() => { for (const w of wss.clients) w.cota = Math.min(40, w.cota + 20); }, 1000).unref();
setInterval(() => { for (const w of wss.clients) { if (!w.vivo) { w.terminate(); continue; } w.vivo = false; w.ping(); } }, 15000).unref();
for (const q of ['SIGTERM', 'SIGINT']) process.on(q, async () => { sujo = true; await grava(); process.exit(0); });
servidor.listen(PORTA, () => console.log('Salão de Cartas em http://localhost:' + servidor.address().port));
