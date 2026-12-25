/* Guarda os arquivos do jogo no aparelho: abre rápido e joga contra bots sem internet. Busca sempre a versão nova quando há rede. */
const NOME = "salao-2", ARQ = ['./', 'index.html', 'style.css', 'config.js', 'engine.js', 'sala.js', 'hospede.js', 'cards.js', 'textos.js', 'rede.js', 'app.js', 'peerjs.min.js', 'app.webmanifest', 'icone-192.png',
  ...'hdsc'.split('').flatMap(n => 'jqk'.split('').map(f => `cartas/${n}${f}.webp`)), 'cartas/verso-vinho.webp', 'cartas/verso-azul.webp',
  'fontes/limelight-latin-400-normal.woff2', 'fontes/barlow-latin-500-normal.woff2', 'fontes/barlow-latin-700-normal.woff2', 'fontes/barlow-condensed-latin-700-normal.woff2'];
self.addEventListener('install', e => { e.waitUntil(caches.open(NOME).then(c => c.addAll(ARQ)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('salao-') && x !== NOME).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.endsWith('/saude')) return;
  const parado = /\.(webp|woff2|png)$/.test(u.pathname), guarda = r => { if (r.ok) { const c = r.clone(); caches.open(NOME).then(x => x.put(e.request, c)); } return r; };
  e.respondWith(parado ? caches.match(e.request).then(r => r || fetch(e.request).then(guarda)) : fetch(e.request).then(guarda).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
});
