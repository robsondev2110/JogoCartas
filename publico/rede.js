/* Três jeitos de ligar uma sala, com a mesma cara para a tela:
   Solo (neste aparelho, contra bots), Servidor (WebSocket) e Link (página do Claude, base partilhada). */
(function () {
'use strict';
const guarda = { le(k, d) { try { const v = localStorage.getItem('salao:' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, poe(k, v) { try { v === null || v === undefined ? localStorage.removeItem('salao:' + k) : localStorage.setItem('salao:' + k, JSON.stringify(v)); } catch (e) { /* sem armazenamento */ } } };
const nada = () => {}, dorme = ms => new Promise(r => setTimeout(r, ms)), falha = m => { throw new Error(m); };

/* ---------- sozinho ---------- */
const Solo = {
  tipo: 'solo', s: null, ao: null, tm: 0,
  comeca(cfg, perfil) { this.s = Sala.pedir(Sala.nova({ ...cfg, forma: 'solo', queda: 'espera' }, { tk: 'eu', ...perfil }, Date.now()), 'eu', { t: 'comecar' }, Date.now()); this.manda(); },
  retoma() { const s = guarda.le('solo', null); if (!s || !s.st || !Motor.jogos[s.jogo]) return false; this.s = s; this.manda(); return true; },
  manda() { guarda.poe('solo', this.s); this.ao.sala(Sala.visaoSala(this.s, 'eu', () => true)); },
  async pedir(p) { const n = Sala.pedir(this.s, 'eu', p, Date.now()); if (n !== this.s) { clearTimeout(this.tm); this.s = n; this.manda(); } },
  calmo() { clearTimeout(this.tm); const s = this.s; if (!s) return; const c = Sala.condutor(s, () => 0); if (!c) return; this.tm = setTimeout(() => { if (this.s !== s) return; try { this.s = Sala.pedir(s, null, c.p, Date.now()); this.manda(); } catch (e) { console.error(e); } }, c.p.t === 'segue' ? 2400 : c.p.t === 'esgotou' ? c.ms : 420 + Math.random() * 480); if (c.p.t === 'segue' && s.jogo !== 'truco') clearTimeout(this.tm); },
  diz(k, x) { if (Math.random() > .75) return; const l = this.s.lug.map((_, i) => i).filter(i => i !== Sala.lugarDe(this.s, 'eu')), q = l[Math.floor(Math.random() * l.length)], T = Textos; setTimeout(() => { if (this.s) k === 'voa' ? this.ao.diz(q, 'voa', T.voa[Math.floor(Math.random() * T.voa.length)][0], Sala.lugarDe(this.s, 'eu')) : this.ao.diz(q, 'emoji', T.emojis[Math.floor(Math.random() * T.emojis.length)]); }, 1400); },
  sair() { clearTimeout(this.tm); this.s = null; }
};
/* sozinho, o relógio para quando o app sai da tela */
let sumiu = 0; document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { sumiu = Date.now(); clearTimeout(Solo.tm); } else if (sumiu && Solo.s) { const t = Solo.s.tempo; if (t) t.desde += Date.now() - sumiu; sumiu = 0; Solo.manda(); } });

/* o que vem da base é dado de outra pessoa: textos passam sem sinais de marcação */
const limpa = o => typeof o === 'string' ? Sala.texto(o, 60) : Array.isArray(o) ? o.map(limpa) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).filter(([k]) => /^\w{1,24}$/.test(k)).map(([k, v]) => [k, limpa(v)])) : o;
/* ---------- por conexão: servidor próprio, ou direto com o aparelho de quem criou a sala ---------- */
const SEMREDE = 'Sem conexão. Estou tentando voltar.';
const Conexao = {
  ligado: false, pronto: false, cod: null, id: 0, esp: new Map(), espera: 300, ao: null, w: null, calmo: nada,
  vigia() {
    const ja = () => { if (!this.quer()) return; if (!this.ligado && document.visibilityState === 'visible') { clearTimeout(this.rt); this.espera = 300; this.liga(); } else if (this.ligado) this.pulso(); };
    addEventListener('online', ja); document.addEventListener('visibilitychange', ja); addEventListener('pageshow', ja); setInterval(() => this.ligado && this.w && this.pulso(), 9000);
  },
  pulso() { const w = this.w; if (!w) return; clearTimeout(this.pt); try { w.send('{"t":"ping"}'); } catch (e) { nada(); } this.pt = setTimeout(() => { if (this.w === w) { w.onclose = null; try { w.close(); } catch (e) { nada(); } this.cai(); } }, 6000); },
  liga() {
    if (this.w && this.w.readyState < 2) return; const w = this.w = this.soquete();
    w.onopen = () => w.send(JSON.stringify({ t: 'ola', tk: guarda.le('tk', null) })); w.onclose = () => { if (this.w === w) this.cai(); };
    w.onmessage = async e => {
      clearTimeout(this.pt); let m; try { m = JSON.parse(e.data); } catch (x) { return; }
      if (m.t === 'ola') {
        if (typeof m.tk === 'string') guarda.poe('tk', m.tk); this.ligado = true; this.espera = 300;
        if (this.cod) { try { await this.fala({ t: 'entrar', cod: this.cod }); } catch (x) { if (this.ligado && this.w === w) { this.cod = null; guarda.poe('sala', null); this.ao.fora(x.message); } } }
        this.pronto = true; if (this.aoLigar) { this.aoLigar(); this.aoLigar = null; } this.ao.estado();
      } else if (m.t === 'r') { const q = this.esp.get(m.id); this.esp.delete(m.id); if (q) m.erro ? q[1](new Error(m.erro)) : q[0](m); }
      else if (m.t === 'sala') { if (this.cod === m.s.cod || this.entrando) this.ao.sala(limpa(m.s)); }
      else if (m.t === 'diz') this.ao.diz(m.l, m.k, Sala.texto(m.x, 120));
    };
  },
  cai() { this.ligado = false; clearTimeout(this.pt); for (const q of this.esp.values()) q[1](new Error(SEMREDE)); this.esp.clear(); this.ao.estado(); clearTimeout(this.rt); if (!this.quer()) return; this.rt = setTimeout(() => this.liga(), this.espera + Math.random() * 200); this.espera = Math.min(this.espera * 1.7, 5000); },
  fala(m) { return new Promise((a, b) => { if (!this.w || this.w.readyState !== 1) { b(new Error(SEMREDE)); return; } const id = ++this.id; this.esp.set(id, [a, b]); this.w.send(JSON.stringify({ ...m, id })); }); },
  async junto(m) { this.entrando = true; try { const r = await this.fala(m); this.cod = r.cod; return r.cod; } finally { this.entrando = false; } },
  pedir(p) { return this.fala({ t: 'pedir', p }); },
  diz(k, x) { try { this.w.send(JSON.stringify({ t: 'diz', k, x })); } catch (e) { nada(); } }
};
const Servidor = Object.assign(Object.create(Conexao), {
  tipo: 'servidor', esp: new Map(), quer: () => true, iniciar() { this.vigia(); this.liga(); },
  soquete() { const u = window.MESA_SERVIDOR === true ? location.origin : String(window.MESA_SERVIDOR); return new WebSocket(u.replace(/^http/, 'ws').replace(/\/$/, '') + '/ws'); },
  criar(cfg, p) { return this.junto({ t: 'criar', cfg, nome: p.nome, av: p.av }); }, entrar(cod) { return this.junto({ t: 'entrar', cod }); }, async lista() { return (await this.fala({ t: 'lista' })).salas; },
  sair() { this.cod = null; this.fala({ t: 'sairSala' }).catch(nada); }
});

/* sem servidor: o aparelho de quem cria a sala hospeda a mesa e os outros se ligam direto nele (WebRTC).
   O aviso inicial entre aparelhos passa pelo PeerJS, um serviço público e gratuito. */
const PREF = 'salao-de-cartas-', soqueteLocal = casa => { const w = { readyState: 1, close() { if (w.readyState === 3) return; w.readyState = 3; c.fecha(); w.onclose && w.onclose(); }, send(t) { const m = JSON.parse(t); setTimeout(() => c.recebe(m), 0); } }, c = casa.conecta(m => { const d = JSON.stringify(m); setTimeout(() => w.readyState === 1 && w.onmessage({ data: d }), 0); }); setTimeout(() => w.onopen(), 0); return w; };
const Direto = Object.assign(Object.create(Conexao), {
  tipo: 'direto', esp: new Map(), casa: null, quer() { return !!(this.cod || this.alvo); },
  async iniciar() {
    this.vigia(); this.pronto = true; const h = guarda.le('casa', null);
    if (h && this.cod === h.cod) { try { await this.hospeda(h.cod, h); this.liga(); } catch (e) { this.cod = null; this.ao.fora('Não consegui reabrir a sala. Tente de novo daqui a um minuto.'); } } else if (this.cod) { this.alvo = this.cod; this.liga(); } this.ao.estado();
  },
  lib() { return window.Peer ? Promise.resolve() : this.lp || (this.lp = new Promise((a, b) => { const s = document.createElement('script'); s.src = 'peerjs.min.js'; s.onload = a; s.onerror = () => { this.lp = null; b(new Error('Não consegui carregar a ligação entre aparelhos.')); }; document.head.append(s); })); },
  par(id) { const o = Object.assign({ debug: 0 }, window.MESA_PEER || {}); return new Promise((a, b) => { const p = id ? new Peer(id, o) : new Peer(o), t = setTimeout(() => { p.destroy(); b(new Error(SEMREDE)); }, 15000); p.on('open', () => { clearTimeout(t); a(p); }); p.on('error', e => { clearTimeout(t); if (!p.open) { p.destroy(); b(e); } }); }); },
  async hospeda(cod, salva) {
    await this.lib(); let p; for (let i = 0; ; i++) { try { p = await this.par(PREF + cod); break; } catch (e) { if (e.type === 'unavailable-id' && salva && i < 8) { await dorme(4000); continue; } throw e.type === 'unavailable-id' ? e : new Error(SEMREDE); } }
    this.peer = p; const casa = this.casa = Hospedeiro({ max: 1, codFixo: cod, aoMudar: s => guarda.poe('casa', s) }); if (salva) casa.carrega([salva]);
    p.on('connection', d => { const c = casa.conecta(m => { if (d.open) d.send(JSON.stringify(m)); }); let cota = 60; const tq = setInterval(() => { cota = Math.min(60, cota + 25); }, 1000); d.on('data', t => { if (--cota < 0 || typeof t !== 'string' || t.length > 8192) return; try { c.recebe(JSON.parse(t)); } catch (e) { nada(); } }); const f = () => { clearInterval(tq); c.fecha(); }; d.on('close', f); d.on('error', f); });
    p.on('disconnected', () => { if (!p.destroyed) setTimeout(() => { try { p.reconnect(); } catch (e) { nada(); } }, 1500); });
  },
  soquete() {
    if (this.casa) return soqueteLocal(this.casa);
    const w = { readyState: 0, send(t) { if (w.d && w.d.open) w.d.send(t); }, close() { fim(); } }, fim = () => { if (w.readyState === 3) return; w.readyState = 3; clearTimeout(t); try { w.d && w.d.close(); } catch (e) { nada(); } w.onclose && w.onclose(); }, t = setTimeout(fim, 15000);
    (async () => { await this.lib(); if (!this.peer || this.peer.destroyed || this.peer.disconnected) { if (this.peer) this.peer.destroy(); this.peer = await this.par(); } const p = this.peer, e1 = e => { if (e.type === 'peer-unavailable' && this.primeira) this.falta = true; fim(); }; p.once('error', e1); const d = w.d = p.connect(PREF + (this.cod || this.alvo), { reliable: true, serialization: 'raw' }); d.on('open', () => { clearTimeout(t); p.off('error', e1); if (w.readyState) { d.close(); return; } w.readyState = 1; w.onopen(); }); d.on('data', x => w.onmessage({ data: x })); d.on('close', fim); d.on('error', fim); })().catch(fim); return w;
  },
  async criar(cfg, perfil) { let c; for (let i = 0; ; i++) { c = Sala.codigo(); try { await this.hospeda(c); break; } catch (e) { if (e.type !== 'unavailable-id' || i > 4) throw e.type ? new Error(SEMREDE) : e; } } await this.abre(); return this.junto({ t: 'criar', cfg, nome: perfil.nome, av: perfil.av }); },
  abre() { return new Promise((a, b) => { const t = setTimeout(() => { this.aoLigar = null; this.primeira = false; b(new Error(this.falta ? 'Não achei essa sala. Confira o código e se quem criou está com o jogo aberto.' : 'Não consegui ligar os dois aparelhos. Tente em outra rede.')); }, 20000); this.primeira = true; this.falta = false; this.aoLigar = () => { clearTimeout(t); this.primeira = false; a(); }; const v = setInterval(() => { if (!this.primeira) clearInterval(v); else if (this.falta) { clearInterval(v); clearTimeout(t); this.primeira = false; this.aoLigar = null; b(new Error('Não achei essa sala. Confira o código e se quem criou está com o jogo aberto.')); } }, 200); this.liga(); }); },
  async entrar(cod) { cod = String(cod).toUpperCase(); if (!/^[A-Z]{4}$/.test(cod)) falha('O código tem 4 letras.'); const h = guarda.le('casa', null); if (h && h.cod === cod && !this.casa) await this.hospeda(cod, h); this.alvo = cod; try { if (!this.ligado) await this.abre(); return await this.junto({ t: 'entrar', cod }); } catch (e) { this.solta(); throw e; } },
  solta() { clearTimeout(this.rt); this.cod = this.alvo = null; const w = this.w; this.w = null; this.ligado = false; if (w) { w.onclose = null; try { w.close(); } catch (e) { nada(); } } if (this.casa) { this.casa.para(); this.casa = null; } if (this.peer) { this.peer.destroy(); this.peer = null; } },
  sair() { if (this.casa) guarda.poe('casa', null); this.fala({ t: 'sairSala' }).catch(nada); this.solta(); }, lista: null
});

/* ---------- link do Claude: um documento por sala ---------- */
const Link = {
  tipo: 'link', ligado: false, pronto: false, cod: null, s: null, vivos: new Set(), ao: null, fila: Promise.resolve(), pend: 0, tm: 0,
  async iniciar() {
    let tk = guarda.le('dev', null); if (!tk) { tk = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2); guarda.poe('dev', tk); } this.tk = tk;
    if (!window.claude || !claude.use) { this.falhou = 'local'; this.ao.estado(); return; }
    const lento = setTimeout(() => { this.lento = true; this.ao.estado(); }, 10000);
    const [db, user] = await Promise.all([claude.use('db').catch(() => null), claude.use('user').catch(() => null)]); clearTimeout(lento); this.lento = false;
    if (!db) { this.falhou = 'semdb'; this.ao.estado(); return; } this.db = db;
    if (user) { try { this.escreve = await user.can('data.write'); } catch (e) { nada(); } }
    this.ligado = this.pronto = true;
    claude.use('room').then(r => { this.room = r; if (r && this.cod) this.junta(); }).catch(nada);
    if (this.cod) { const c = this.cod; this.cod = null; try { await this.entrar(c); } catch (e) { guarda.poe('sala', null); this.ao.fora(e.message); } }
    this.ao.estado();
  },
  ref(c) { return this.db.doc('salas/' + c); },
  valida(d) { if (!d || !d.v || !Motor.jogos[d.jogo] || !Array.isArray(d.lug)) return null; const s = limpa(d); s.undo = s.undo || []; s.placar = s.placar || {}; s.st = s.st || null; return s; },
  async junta() {
    const c = this.cod; if (!this.room) return; try { const q = await this.room.join('s-' + c.toLowerCase()); if (this.cod !== c) { q.leave(); return; } this.q = q;
      q.onPeers(x => { this.vivos = new Set(x.peers.map(p => p.presence && p.presence.lugar).filter(i => Number.isInteger(i))); this.caiu = this.caiu || {}; if (this.s) this.s.lug.forEach((l, i) => { if (l.t === 'h') { if (this.vivos.has(i)) delete this.caiu[i]; else if (!this.caiu[i]) this.caiu[i] = Date.now(); } }); this.mostra(); this.conduz(); }, () => { this.q = null; });
      q.on('reacao', m => { const d = m.data; if (!m.sameTab && d && Number.isInteger(d.l) && typeof d.x === 'string') this.ao.diz(d.l, d.k, Sala.texto(d.x, 120)); }, nada); this.anuncia();
    } catch (e) { this.q = null; }
  },
  anuncia() { if (this.q && this.s) { const i = Sala.lugarDe(this.s, this.tk); if (this.anun !== i) { this.anun = i; this.q.presence({ lugar: i < 0 ? null : i }).catch(nada); } } },
  fora() { return i => { if (this.s.lug[i].t !== 'h' || Sala.lugarDe(this.s, this.tk) === i) return 0; if (this.q && this.q.connected()) return this.vivos.has(i) ? 0 : Math.max(1, Date.now() - ((this.caiu && this.caiu[i]) || Date.now())); const d = Date.now() - this.s.mexida; return d > 90000 ? d : 0; }; },
  /* relógios de celulares diferentes não batem: cada um conta o tempo desde que a vez chegou aqui */
  hora() { const t = this.s && this.s.tempo; if (!t) return Date.now(); if (!this.cheg || this.cheg.v !== t.vez) this.cheg = { v: t.vez, t: Date.now() }; return Date.now() - this.cheg.t + Math.min(t.desde, t.desde - 300); },
  mostra() { if (this.s) { const f = this.fora(); this.ao.sala(Sala.visaoSala(this.s, this.tk, i => !f(i), this.hora())); } },
  adota(s) { this.s = s; this.anuncia(); this.mostra(); this.conduz(); },
  observa(c) {
    if (this.para) this.para(); this.para = this.ref(c).onSnapshot(x => { const s = this.valida(x.exists ? x.data() : null); if (!s || this.cod !== c) return; if (!this.s || s.v > this.s.v || (s.v === this.s.v && s.k !== this.s.k && !this.pend && !x.metadata.fromCache)) this.adota(s); }, () => { this.ligado = false; this.falhou = 'caiu'; this.ao.estado(); });
  },
  async criar(cfg, p) {
    if (this.escreve === false) falha('Peça a quem criou esta página para convidar o seu e-mail como Editor.'); let c; do c = Sala.codigo(); while ((await this.ref(c).get()).exists && (await this.ref(c).get()).data().v);
    const s = Sala.nova({ ...cfg, cod: c }, { tk: this.tk, ...p }, Date.now()); s.k = c; try { await this.ref(c).set(s); } catch (e) { if (e && e.code === 'invalid_argument') { this.escreve = false; this.ao.estado(); falha('Você só pode assistir. Peça o convite como Editor para jogar.'); } falha('Não consegui criar a sala. Tente de novo.'); }
    this.cod = c; this.vivos = new Set(); this.anun = undefined; this.adota(s); this.observa(c); this.junta(); this.faxina(); return c;
  },
  async entrar(cod) {
    cod = String(cod).toUpperCase(); if (!/^[A-Z]{4}$/.test(cod)) falha('O código tem 4 letras.'); const x = await this.ref(cod).get(), s = this.valida(x.exists ? x.data() : null); if (!s) falha('Não achei essa sala. Confira o código.');
    this.cod = cod; this.s = null; this.vivos = new Set(); this.anun = undefined; this.adota(s); this.observa(cod); this.junta(); return cod;
  },
  /* jogadas aparecem na hora e são gravadas em seguida; o que duas pessoas podem disputar passa por uma trava */
  async pedir(p) {
    const base = this.s, disputa = p.t !== 'jogar' && p.t !== 'desfazer', c = this.cod, marca = n => { n.k = Math.random().toString(36).slice(2, 9); return n; }; let n = Sala.pedir(base, this.tk, p, Date.now(), base.tempo ? this.hora() - base.tempo.desde : undefined); if (n === base) return; marca(n);
    if (!disputa) this.adota(n); this.pend++;
    const faz = async () => {
      const ref = this.ref(c);
      if (disputa) for (let i = 0; ; i++) { let q; try { q = await ref.acquire({ holder: this.tk, ttlMs: 1000 }); } catch (e) { if (e && e.code === 'invalid_argument') { this.escreve = false; falha('Você só pode assistir. Peça o convite como Editor para jogar.'); } if (i > 6) falha('Sem conexão. Tente de novo.'); await dorme(400); continue; } if (q.acquired) break; if (i > 8) falha('A mesa está ocupada. Tente de novo.'); await dorme(260 + Math.random() * 200); }
      let atual; for (let i = 0; ; i++) { try { const x = await ref.get(); atual = this.valida(x.exists ? x.data() : null); break; } catch (e) { this.ligado = false; this.ao.estado(); if (i > 60) falha('Sem conexão.'); await dorme(Math.min(4000, 400 * (i + 1))); } }
      if (!atual) falha('Essa sala não existe mais.');
      if (disputa) { const m = Sala.pedir(atual, this.tk, p, Date.now(), 0); if (m === atual) { this.adota(atual); return; } n = marca(m); }
      else if (atual.v !== base.v || atual.k !== base.k) { this.adota(atual); falha('A mesa mudou enquanto você jogava. Veja como ficou.'); }
      for (let i = 0; ; i++) { try { await ref.set(n); break; } catch (e) { if (e && (e.code === 'invalid_argument' || e.code === 'revoked' || e.code === 'not_granted')) { this.escreve = false; this.adota(atual); falha('Você só pode assistir. Peça o convite como Editor para jogar.'); } this.ligado = false; this.ao.estado(); if (i > 60) falha('Sem conexão.'); await dorme(Math.min(4000, 400 * (i + 1))); } }
      if (!this.ligado) { this.ligado = true; this.ao.estado(); } if (disputa && this.cod === c) this.adota(n);
    };
    const r = this.fila.then(faz); this.fila = r.catch(nada); try { await r; } finally { this.pend--; }
  },
  /* cada pessoa na mesa pode mover os bots; quem senta primeiro tenta primeiro, os outros só se ela falhar */
  conduz() {
    clearTimeout(this.tm); const s = this.s; if (!s || !this.db || this.escreve === false) return; const eu = Sala.lugarDe(s, this.tk); if (eu < 0) return; const f = this.fora(), c = Sala.condutor(s, f, this.hora()); if (!c) return;
    const vez = s.lug.map((l, i) => l.t === 'h' && !f(i) ? i : -1).filter(i => i >= 0).indexOf(eu);
    this.tm = setTimeout(() => { if (this.s !== s || this.pend) return; const d = Sala.condutor(s, this.fora(), this.hora()); if (!d || d.p.t !== c.p.t || d.p.i !== c.p.i || d.ms > 1500 && d.p.t === 'esgotou') { this.conduz(); return; } this.pedir(c.p).catch(nada); }, c.ms + Math.max(0, vez) * 3000);
  },
  async lista() { const q = await this.db.collection('salas').get(), t = Date.now(); return q.docs.map(d => this.valida(d.data())).filter(s => s && s.publica && t - s.mexida < 6 * 3600e3 && s.lug.some(l => l.t === 'h')).map(s => Sala.resumo(s, () => true)).sort((a, b) => b.livres - a.livres || b.mexida - a.mexida).slice(0, 40); },
  async faxina() { try { const q = await this.db.collection('salas').get(); for (const d of q.docs) { const x = d.data(); if (x && x.mexida && Date.now() - x.mexida > 3 * 864e5) await this.ref(d.id).delete(); } } catch (e) { nada(); } },
  diz(k, x) { const l = Sala.lugarDe(this.s, this.tk); if (this.q && l >= 0) this.q.emit('reacao', { l, k, x }).catch(nada); }, calmo: nada,
  sair() { clearTimeout(this.tm); if (this.para) { this.para(); this.para = null; } if (this.q) { this.q.leave().catch(nada); this.q = null; } this.cod = null; this.s = null; }
};
window.Rede = { guarda, Solo, Online: window.claude && window.claude.use ? Link : window.MESA_SERVIDOR ? Servidor : Direto };
})();
