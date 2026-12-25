/* Tela: desenha a sala e a mesa, recebe os toques e anima. Regras em engine.js, salas em sala.js, ligação em rede.js. */
(function () {
'use strict';
const { rk, su, nome, valorCanastra, avaliar, cobertura, pontos, time } = Motor, { frente, falada, mini, NAIPE } = Cartas, T = Textos, { guarda: G, Solo, Online: N } = Rede;
const $ = i => document.getElementById(i), lim = (a, b, c) => Math.max(b, Math.min(c, a));
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const calmo = matchMedia('(prefers-reduced-motion:reduce)').matches;
const pref = Object.assign({ som: true, grande: false, cores: 2, mesa: 'verde', tema: 'auto', dicas: true, nome: '', av: T.avatares[0], cfg: {} }, G.le('pref', {}));
pref.cfg = Object.assign({ jogo: 'buraco', forma: 'solo', n: {}, opts: {}, nivel: 1, relogio: 45, queda: 'bot', publica: true }, pref.cfg);
const salvaPref = () => G.poe('pref', pref);
const M = { net: null, s: null, g: null, eu: 0, assiste: false, rid: null, ass: '', ordem: [], grupos: [[]], meu: null, sort: 'naipe', sel: new Set(), dica: new Set(), novas: new Set(), fila: [], ocupado: false, segura: false, pula: false, pend: null, evs: [], tq: 0, passoD: 0 };
const J = () => Motor.jogos[M.g.game], mt = () => time(M.g, M.eu), CORES = ['#b3162c', '#1f5f95', '#c98a1b', '#2b7d4f', '#6b3fa0', '#c2541f', '#16808a', '#7a5230'];

/* ================= sons (sintetizados) ================= */
let ac = null, ruido = null;
addEventListener('pointerdown', () => { if (ac || !pref.som) return; try { ac = new (window.AudioContext || window.webkitAudioContext)(); ruido = ac.createBuffer(1, ac.sampleRate * .3, ac.sampleRate); const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } catch (e) { ac = null; } }, true);
function chiado(t, dur, freq, vol) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = ruido; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = .8; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(f).connect(g).connect(ac.destination); s.start(t, Math.random() * .1, dur); }
function nota(t, f, dur, vol, tipo = 'triangle') { const o = ac.createOscillator(), g = ac.createGain(); o.type = tipo; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur + .02); }
function som(q) {
  if (!pref.som || !ac) return; if (ac.state === 'suspended') ac.resume(); const t = ac.currentTime + .01;
  if (q === 'carta') chiado(t, .07, 2600, .28);
  else if (q === 'baixa') { chiado(t, .06, 1500, .4); nota(t, 130, .09, .2, 'sine'); }
  else if (q === 'riffle') for (let i = 0; i < 16; i++) chiado(t + i * .017, .03, 2400 + i * 90, .16);
  else if (q === 'vez') { nota(t, 660, .16, .14); nota(t + .11, 880, .24, .14); }
  else if (q === 'canastra') [523, 659, 784, 1047].forEach((f, i) => nota(t + i * .075, f, .3, .15));
  else if (q === 'bateu') { nota(t, 90, .3, .5, 'sine'); chiado(t, .16, 500, .7); [523, 659, 784, 1047, 1319].forEach((f, i) => nota(t + .16 + i * .09, f, .5, .16)); }
  else if (q === 'perdeu') { nota(t, 90, .3, .5, 'sine'); chiado(t, .16, 500, .7); [440, 392, 330].forEach((f, i) => nota(t + .2 + i * .16, f, .35, .12)); }
  else if (q === 'truco') { nota(t, 80, .35, .6, 'sine'); chiado(t, .2, 380, .8); nota(t + .05, 220, .3, .14, 'sawtooth'); }
  else if (q === 'plop') { nota(t, 420, .1, .2, 'sine'); chiado(t, .09, 800, .4); }
  else if (q === 'tique') nota(t, 1250, .05, .1, 'square');
  else if (q === 'erro') nota(t, 190, .16, .13, 'square');
}
const vibra = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { /* sem vibração */ } };

/* ================= cartas na tela ================= */
const BW = 96, BH = 134, els = new Map(), camada = $('cartas');
let pos = new Map(), areas = { maos: {} }, arr = null;
function elemento(id) { const e = document.createElement('div'); e.className = 'c'; e.dataset.id = id; e.innerHTML = '<div class="f"><i class="tras"></i></div>'; e._up = false; els.set(id, e); camada.append(e); return e; }
function mostraFrente(e, id, up) { if (up && !e._cheia) { e._cheia = true; e.firstChild.insertAdjacentHTML('beforeend', frente(id)); } e.classList.toggle('up', up); }
function virar(e, id, up, atraso, sem) {
  if (e._up === up) return false; e._up = up;
  if (sem || calmo) { mostraFrente(e, id, up); return true; }
  const f = e.firstChild;
  f.animate([{ transform: 'scale(1,1)' }, { transform: 'scale(0,1.060)' }], { duration: 170, delay: atraso, easing: 'cubic-bezier(.5,0,.9,.6)' }).onfinish = () => { mostraFrente(e, id, e._up); f.animate([{ transform: 'scale(0,1.060)' }, { transform: 'scale(1,1)' }], { duration: 230, easing: 'cubic-bezier(.1,.6,.3,1)' }); };
  return true;
}
const trans = (x, y, r, s) => `translate(${(x - BW / 2).toFixed(1)}px,${(y - BH / 2).toFixed(1)}px) rotate(${r.toFixed(1)}deg) scale(${s.toFixed(3)})`;
/* de onde sai uma carta que acabou de aparecer: do monte, do lixo ou da mão de quem jogou */
function origem(p) {
  const e = M.evs, de = t => e.find(x => t.includes(x.t));
  if (p.zona === 'mao' || p.zona === 'maoOp') { const q = p.zona === 'mao' ? M.eu : p.dono; if (e.some(x => x.t === 'morto' && x.p === q)) return areas.mortoC || areas.monteC; return e.some(x => x.t === 'take' && x.p === q) ? areas.lixoC : areas.monteC; }
  if (p.zona === 'lixo' || p.zona === 'mesa' || p.zona === 'jogo' || p.zona === 'jogoOp') { const x = de(['play', 'discard', 'meld', 'add', 'take', 'bat']); return x && areas.maos[x.p]; }
  return p.zona === 'ganhas' ? areas.mesaC : null;
}
function aplicar(alvo, o = {}) {
  for (const [id, e] of els) if (!alvo.has(id)) { if (!o.sem && e._z === 'mesa' && !calmo) { els.delete(id); e.style.opacity = 0; e.style.transition = 'opacity .3s'; setTimeout(() => e.remove(), 300); } else { e.remove(); els.delete(id); } }
  const novos = []; for (const [id, p] of alvo) if (!els.has(id)) { const e = elemento(id), d = !o.sem && !o.base && origem(p); if (d) { e.style.transition = 'none'; e.style.transform = trans(d.x, d.y, 0, d.s || p.s); e._z = 'fora'; novos.push(e); } }
  if (novos.length) { void camada.offsetWidth; for (const e of novos) e.style.transition = ''; }
  let leva = 0;
  for (const [id, p] of alvo) {
    const e = els.get(id); if (arr && arr.mv && arr.set.has(id)) continue;
    const tr = trans(p.x, p.y, p.r, p.s), mudou = e._tr !== tr, antes = e._z, troca = antes !== undefined && antes !== p.zona && !p.funda;
    let at = o.atraso ? o.atraso.get(id) || 0 : 0; if (!o.atraso && !o.sem && mudou && troca) at = Math.min(leva++, 14) * 32;
    if (o.sem) e.style.transition = 'none';
    e.style.transitionDelay = at ? at + 'ms' : ''; if (mudou) { e._tr = tr; e.style.transform = tr; }
    clearTimeout(e._zt);
    if (mudou && !o.sem && troca) { const sobe = () => { e.style.zIndex = 1000 + p.z; }; at ? setTimeout(sobe, at) : sobe(); e._zt = setTimeout(() => { e.style.zIndex = p.z; }, 480 + at); } else e.style.zIndex = p.z;
    e._z = p.zona;
    if (!virar(e, id, p.up, at + (o.sem ? 0 : 70), o.sem) && mudou && troca && !o.sem && !calmo && leva < 15) e.firstChild.animate([{ transform: 'none' }, { transform: 'translateY(-7px) scale(1.080)', offset: .45 }, { transform: 'none' }], { duration: 520, delay: at, easing: 'ease-in-out' });
    e.className = 'c' + (e.classList.contains('up') ? ' up' : '') + (p.zona === 'mao' && id < 104 ? ' mao' : '') + (p.funda ? ' funda' : '') + (p.cls ? ' ' + p.cls : '') + (M.sel.has(id) ? ' sel' : '') + (M.dica.has(id) ? ' dica' : '') + (M.novas.has(id) ? ' nova' : '');
    if (p.zona === 'mao' && id < 104) { e.setAttribute('role', 'button'); e.setAttribute('aria-label', falada(id) + (M.sel.has(id) ? ', escolhida' : '')); e.tabIndex = 0; } else if (e.tabIndex === 0) { e.removeAttribute('role'); e.removeAttribute('aria-label'); e.removeAttribute('tabindex'); }
  }
  pos = alvo; if (o.sem) { void camada.offsetWidth; for (const e of els.values()) e.style.transition = ''; }
}

/* ================= onde fica cada um e cada carta ================= */
const VOLTA = { 2: [['D', .34], ['E', .34]], 3: [['D', .46], ['T', .5], ['E', .46]], 4: [['D', .52], ['T', .73], ['T', .27], ['E', .52]], 5: [['D', .7], ['D', .2], ['T', .5], ['E', .2], ['E', .7]], 6: [['D', .74], ['D', .28], ['T', .71], ['T', .29], ['E', .28], ['E', .74]], 7: [['D', .78], ['D', .38], ['T', .79], ['T', .5], ['T', .21], ['E', .38], ['E', .78]] };
function cadeiras(g, W, H, yEu) {
  const n = g.n, eu = M.eu, A = {}; A[eu] = { x: 31, y: yEu + 21, hx: W / 2, hy: H - 46, l: Math.min(W * .62, 330) };
  if (n === 2) { A[1 - eu] = { x: 31, y: 28, hx: W - 42, hy: 29, l: W * .5 }; return A; }
  if (g.game === 'buraco') { const c = Math.min(W - 14, 800) / (n - 1), x0 = (W - c * (n - 1)) / 2; for (let r = 1; r < n; r++) { const k = n - 1 - r; A[(eu + r) % n] = { x: x0 + k * c + 27, y: 28, hx: x0 + k * c + 63, hy: 39, vai: 1, l: c - 10, faixa: 1 }; } return A; }
  let m = VOLTA[n - 1]; const larg = Math.min(W, H * 1.55), ex = (W - larg) / 2, lados = m.filter(v => v[0] === 'D').length; if (yEu - 148 < lados * 78 && W > H) m = m.map((_, i) => ['T', 1 - (i + .5) / m.length]); A.topo = m.some(v => v[0] === 'T'); const topos = m.filter(v => v[0] === 'T').length, y0 = topos ? 104 : 46, y1 = yEu - 44;
  m.forEach(([l, f], i) => { const p = (eu + i + 1) % n; if (l === 'T') A[p] = { x: f * W, y: 27, hx: f * W + 27, hy: 30, vai: 1, emb: 1, l: Math.min(120, W / Math.max(topos, 2) - 14) }; else { const x = l === 'D' ? W - ex - 44 : ex + 44, y = y0 + f * (y1 - y0); A[p] = { x, y, hx: x + (l === 'D' ? -29 : 29), hy: y, vai: l === 'D' ? -1 : 1, emb: 1, l: 84 }; } });
  return A;
}
function empacota(js, x0, y0, w, h, sMax, sMin) {
  for (let s = sMax; ; s -= .02) {
    const cw = BW * s, ch = BH * s; let x = 0, y = 0; const ps = [];
    for (const n of js) {
      let st = cw * (n >= 7 ? .33 : .37), l = cw + (n - 1) * st;
      if (l > w) { st = (w - cw) / (n - 1); l = w; }
      if (x > 0 && x + l > w) { x = 0; y += ch + 9; }
      ps.push({ x: x0 + x, y: y0 + y, st, l }); x += l + 9;
    }
    const tot = y + ch;
    if (tot <= h || s <= sMin) { if (tot > h && y > 0) { const f = Math.max(.35, (h - ch) / y); ps.forEach(p => { p.y = y0 + (p.y - y0) * f; }); } return { s, ps, cw, ch }; }
  }
}
function posicoes(g) {
  const W = $('tampo').clientWidth, H = $('tampo').clientHeight, m = new Map(), marcas = [], zonas = [], eu = M.eu, n = g.n, op = (eu + 1) % n, te = time(g, eu), to = g.duplas ? 1 - te : op;
  const deitado = W > H * 1.15, k = deitado ? lim(H / 560, .62, 1.3) : lim(Math.min(W / 385, H / 560), .78, 1.5), fim = g.phase === 'end' || g.phase === 'fim';
  const por = (id, x, y, s, z, o) => m.set(id, Object.assign({ x, y, s, z, r: 0, up: false, zona: '', cls: '' }, o));
  areas = { k, jogos: [], maos: {} };
  /* minha mão, na frente */
  const poucas = g.game === 'truco' || g.game === 'bisca', mao = M.ordem, q0 = mao.length, larg = Math.min(W - 26, 980), pronto = fim ? null : new Set(g.game === 'pife' && M.cob && M.sort !== 'manual' ? M.cob.jogos.flat() : M.grupos.filter(vale).flat());
  let sh = .7 * k * (pref.grande ? 1.16 : 1) * (poucas ? 1.28 : 1), lin, cw, ch, linhas; const maxL = H < 520 ? 2 : 3, solta = M.sort === 'manual' ? .3 : 0;
  if (arr && arr.mv) { ({ sh, lin } = arr); cw = BW * sh; ch = BH * sh; linhas = arr.prev; }
  else for (; ; sh *= .93) { cw = BW * sh; ch = BH * sh; linhas = emLinhas(M.grupos, cw, larg, cw * solta); lin = linhas.length; if (lin <= maxL || sh < .3) break; }
  if (!(arr && arr.mv)) M.linhas = linhas; const passoL = ch * .49, hm = q0 ? ch * (poucas ? .97 : .9) + (lin - 1) * passoL + 14 : 40; M.mm = { W, H, cw, ch, sh, larg, lin, k, passoL, poucas };
  if (q0) { const md = medeMao(linhas, lin); md.linhas.forEach((L, l) => L.cartas.forEach((c, i) => por(c.id, c.x + cw / 2, c.y - (M.sel.has(c.id) && !(arr && arr.mv) ? (lin > 1 ? 9 : 17) * k : 0), sh, 400 + l * 60 + i, { r: c.r, up: c.id < 104, zona: 'mao', cls: pronto && pronto.has(c.id) ? 'pronta' : '' })));
    if (arr && arr.mv) { arr.ids.forEach((id, i) => { if (!m.has(id)) por(id, W / 2, H - ch * .4, sh, 900 + i, { up: true, zona: 'mao' }); }); if (!poucas) { arr.vg = { x: W - 152, y: H - hm - 47, w: 138, h: 42 }; zonas.push({ ...arr.vg, cls: 'traco vaga' + (arr.novo ? ' alvo' : ''), t: 'Novo grupo' }); } }
    if (!poucas && !fim && ((arr && arr.mv) || M.sort === 'manual' || M.sort === 'jogos')) md.linhas.forEach((L, l) => linhas[l].forEach((sg, si) => { const cs = L.cartas.filter(c => c.s === si), pr = L.cartas.find(c => c.s === si + 1); if (!cs.length) return; const x0 = cs[0].x + 2, x1 = pr ? Math.min(cs[cs.length - 1].x + cw, pr.x - 7) : L.fim - 2, t = arr && arr.mv && arr.tg; marcas.push({ x: (x0 + x1) / 2, y: L.y - ch / 2 - 7, w: x1 - x0, t: '', cls: 'aba' + (vale(arr && arr.mv ? sg.ids : M.grupos[sg.g] || []) ? ' ok' : '') + (t && t.l === l && (t.novo !== undefined ? t.novo : t.s) === si ? ' alvo' : '') }); })); }
  areas.mao = { x: -40, y: H - hm - 8, w: W + 80, h: hm + 90 }; const yEu = H - hm - 46, yTop = 54, A = areas.gente = cadeiras(g, W, H, yEu);
  /* mãos dos outros, fechadas */
  for (let p = 0; p < n; p++) {
    const a = A[p]; areas.maos[p] = { x: a.hx, y: a.hy, s: .3 }; if (p === eu) { areas.maos[p].s = sh; continue; } const h = g.hands[p]; if (g.game === 'pife' && fim && g.res.bat === p) continue;
    if (n === 2) { if (g.game === 'pife' && fim) continue; const so = .27 * lim(k, .9, 1.2), wo = BW * so, st = h.length > 1 ? Math.min(wo * .5, (W * .44 - wo) / (h.length - 1)) : 0; h.forEach((id, i) => por(id, W - 14 - wo / 2 - (h.length - 1 - i) * st, 29, so, 10 + i, { up: id < 104 && g.game === 'buraco', zona: 'maoOp', dono: p })); continue; }
    const ve = g.phase === 'onze' && h.some(i => i < 104), so = ve ? .4 * k : a.faixa ? .145 : .17 * lim(k, .95, 1.25), st = ve ? 24 * k : 3.3;
    h.forEach((id, i) => { const j = Math.min(i, 5); por(id, a.hx + (a.vai || 1) * (ve ? i * st + 10 : j * st), a.hy, so, 10 + i, { up: ve, zona: 'maoOp', dono: p, funda: i > 5 }); });
  }
  const pilha = (ids, x, y, s, z, o = {}) => ids.forEach((id, i) => { const d = ids.length - 1 - i; por(id, x + (d < 4 ? (3 - d) * .8 : 0), y - (d < 4 ? (3 - d) * 1.2 : 0), s, z + i, Object.assign({ funda: d > 3 }, o)); });
  const num = (x, y, t, cls = '') => marcas.push({ x, y, t, cls }), meioY = (yTop + yEu) / 2;

  if (g.game === 'buraco') {
    const s = .52 * k, c = BW * s, hC = BH * s, faixa = hC + 26; let F, B, yM, xIni, xFim;
    if (deitado) { const wc = 250 * k, wl = (W - wc) / 2 - 22; F = { x: 14, y: yTop, w: wl, h: yEu - yTop - 6 }; B = { x: W - 14 - wl, y: yTop, w: wl, h: yEu - yTop - 6 }; yM = meioY; xIni = (W - wc) / 2 + 4; xFim = (W + wc) / 2 - 4; }
    else { const a = (yEu - yTop - faixa) / 2; F = { x: 12, y: yTop, w: W - 24, h: a }; yM = yTop + a + faixa / 2; B = { x: 12, y: yTop + a + faixa, w: W - 24, h: a }; xIni = 14; xFim = W - 14; }
    areas.meus = B;
    [[to, F, 'jogoOp'], [te, B, 'jogo']].forEach(([t, Z, zona]) => {
      const js = g.melds[t], e = empacota(js.map(j => j.ids.length), Z.x + 2, Z.y + 6, Z.w - 4, Z.h - 12, .5 * k, .24), meu = t === te;
      zonas.push({ ...Z, cls: 'traco' + (meu && M.alvoMeus ? ' alvo' : ''), t: js.length ? '' : meu ? (n > 2 ? 'Jogos da sua dupla' : 'Seus jogos aparecem aqui') : esc(n > 2 ? 'Jogos da outra dupla' : 'Jogos ' + dele(op)) });
      js.forEach((j, ji) => {
        const q = e.ps[ji], serve = meu && M.servem && M.servem.includes(ji); if (meu) areas.jogos.push({ x: q.x, y: q.y, w: q.l, h: e.ch, i: ji });
        j.ids.forEach((id, i) => por(id, q.x + e.cw / 2 + i * q.st, q.y + e.ch / 2, e.s, 60 + ji * 20 + i, { up: true, zona, ji, cls: serve ? 'serve' : '' }));
        const v = valorCanastra(j); if (v) num(q.x + q.l / 2, q.y + e.ch - 3, j.clean ? 'Limpa ' + v : 'Suja 100', j.clean ? 'limpa' : 'suja');
      });
      if (n > 2 && g.took[t]) num(Z.x + Z.w - 62, Z.y + Z.h - 3, 'Já com o morto');
    });
    const yD = deitado ? yM - hC * .62 : yM - 2, yL = deitado ? yM + hC * .62 : yM - 2, xD = xIni + c / 2 + 2;
    pilha(g.stock, xD, yD, s, 20, { zona: 'monte' }); num(xD, yD + hC / 2 - 1, g.stock.length); areas.monteC = { x: xD, y: yD, s };
    const sm = s * .72, cm = BW * sm, xm = xFim - cm / 2 - 8; areas.mortoC = { x: xm, y: yD, s: sm };
    g.mortos.forEach((mo, i) => pilha(mo, xm - (deitado ? i * (cm + 12) : 0) + (deitado ? 0 : i * 7 - 4), yD + (deitado ? 0 : i * 9 - 6), sm, 130 + i * 20, { zona: 'morto', r: i ? 9 : -8 }));
    if (g.mortos.length) num(xm - (deitado && g.mortos.length > 1 ? (cm + 12) / 2 : 0), yD + hC / 2 - 1, g.mortos.length === 2 ? '2 mortos' : '1 morto');
    const lx = deitado ? xIni : xD + c / 2 + 14, lw = (deitado ? xFim : xm - cm / 2 - 16) - lx, vis = Math.min(g.pile.length, Math.max(1, Math.floor((lw - c) / (c * .3)) + 1)), st = vis > 1 ? Math.min(c * .42, (lw - c) / (vis - 1)) : 0;
    areas.lixo = { x: lx - 4, y: yL - hC / 2 - 4, w: lw + 8, h: hC + 8 }; areas.lixoC = { x: lx + c / 2, y: yL, s }; zonas.push({ ...areas.lixo, cls: 'traco' + (M.alvoLixo ? ' alvo' : ''), t: g.pile.length ? '' : 'Lixo' });
    g.pile.forEach((id, i) => { const j = i - (g.pile.length - vis); por(id, lx + c / 2 + Math.max(0, j) * st, yL, s, 40 + i, { up: true, zona: 'lixo', funda: j < -1 }); });
    if (g.pile.length > 1) num(lx + (c + (vis - 1) * st) / 2, yL + hC / 2 - 1, 'Lixo ' + g.pile.length);
  }
  const volta = n > 2, topo = volta && A.topo ? 92 : yTop, cx = W / 2, cy = volta ? (topo + yEu - 4) / 2 : meioY;
  if (g.game === 'pife') {
    const s = volta ? Math.min(.66 * k, (W - 190) / 2.6 / BW, (yEu - topo) / BH * .5) : Math.min(.95 * k, (yEu - yTop - 40) / BH), c = BW * s, hC = BH * s, xD = cx - c * .62, xL = cx + c * .62;
    if (fim) {
      const jb = g.res.jogos, w = Math.min(volta ? W - 130 : W - 40, 520), e = empacota(jb.map(j => j.length), cx - w / 2, (volta ? topo : yTop) + 34, w, cy - topo + 40, .62 * k, .3), ja = new Set();
      jb.forEach((j, ji) => j.forEach((id, i) => { ja.add(id); por(id, e.ps[ji].x + e.cw / 2 + i * e.ps[ji].st, e.ps[ji].y + e.ch / 2, e.s, 300 + ji * 10 + i, { up: true, zona: 'fim' }); }));
      num(cx, (volta ? topo : yTop) + 16, g.res.bat === eu ? 'Seu jogo' : 'Jogo ' + dele(g.res.bat));
      if (n === 2 && g.res.bat === eu) g.hands[op].forEach((id, i) => por(id, cx + (i - 4) * Math.min(30 * k, (W - 90) / 9), yEu - BH * .22 * k, .42 * k, 320 + i, { up: true, zona: 'fim' }));
      g.stock.concat(g.pile, g.vira !== null ? [g.vira] : []).forEach(id => { if (!m.has(id)) por(id, cx, cy, .2, 5, { funda: true }); });
    } else {
      if (g.vira !== null) { por(g.vira, xD - c * .56, cy, s * .9, 5, { up: true, r: -90, zona: 'vira' }); num(cx, cy - hC / 2 - 20, 'Coringa: ' + nome(g.cor)); }
      pilha(g.stock, xD, cy, s, 20, { zona: 'monte' }); num(xD, cy + hC / 2 + 2, g.stock.length); areas.monteC = { x: xD, y: cy, s }; areas.lixoC = { x: xL, y: cy, s };
      areas.lixo = { x: xL - c / 2 - 5, y: cy - hC / 2 - 5, w: c + 10, h: hC + 10 }; zonas.push({ ...areas.lixo, cls: 'traco' + (M.alvoLixo ? ' alvo' : ''), t: g.pile.length ? '' : 'Lixo' });
      g.pile.forEach((id, i) => { const d = g.pile.length - 1 - i; por(id, xL + (d ? (id % 7 - 3) : 0), cy + (d ? id % 5 - 2 : 0), s, 140 + i, { r: d ? id % 9 - 4 : 0, up: true, zona: 'lixo', funda: d > 2 }); });
    }
  }
  if (poucas) {
    const s = volta ? Math.min((n > 4 ? .5 : .6) * k, (yEu - topo) / BH * .3) : Math.min(.98 * k, (yEu - yTop + (deitado ? 56 : 0)) / BH * .64), c = BW * s, hC = BH * s, xc = volta ? cx : W / 2 + (deitado ? 0 : 14 * k), rx = Math.min(W * .2, H * .32, 200 * k), ry = Math.min((yEu - topo) * .33, 160 * k);
    const onde = p => { if (!volta) return p === eu ? { x: xc + 16 * k, y: cy + .24 * hC, r: 5 } : { x: xc - 16 * k, y: cy - .24 * hC, r: -7 }; if (p === eu) return { x: cx, y: cy + ry, r: 2 }; const a = A[p], ux = (a.x - cx) / (Math.min(W, H * 1.55) / 2), uy = (a.y - cy) / ((yEu - topo) / 2 + 24), d = Math.hypot(ux, uy) || 1; return { x: cx + ux / d * rx, y: cy + uy / d * ry, r: ux * 7 }; };
    const mesa = (cs, prim, venc) => cs.forEach((id, p) => { if (id === null) return; const o = onde(p); por(id, o.x, o.y, s, 200 + ((p - prim + n) % n), { r: o.r, up: true, zona: 'mesa', cls: venc !== null && venc !== undefined && venc !== p ? 'apaga' : '' }); });
    areas.mesa = volta ? { x: cx - rx - c / 2, y: cy - ry - hC / 2, w: rx * 2 + c, h: ry * 2 + hC } : { x: xc - c, y: cy - hC, w: c * 2, h: hC * 2 }; areas.mesaC = { x: xc, y: cy, s };
    zonas.push({ x: volta ? cx - c * .62 : xc - c * .95, y: volta ? cy + ry - hC * .56 : cy - hC * .82, w: volta ? c * 1.24 : c * 1.9, h: volta ? hC * 1.12 : hC * 1.64, cls: 'traco' + (M.alvoLixo ? ' alvo' : ''), t: '' });
    const sb = volta ? s * .78 : Math.min(.62 * k, s * .75), xb = volta ? cx - BW * sb * .16 : deitado ? W / 2 - c * 2.3 : 14 + BW * sb / 2, temCur = g.cur.some(x => x !== null); areas.monteC = { x: xb, y: cy, s: sb };
    const canto = volta ? { x: W - 44, y: yEu + 12 } : null;
    if (g.game === 'truco') {
      pilha(g.stock, xb, cy, sb, 20, { zona: 'monte' }); por(g.vira, xb + BW * sb * .34, cy + BH * sb * (volta ? .12 : .5), sb, 60, { up: true, zona: 'vira', r: 6 }); num(xb + (volta ? BW * sb * .16 : 12 * k), cy + BH * sb * (volta ? .64 : 1) + 12, 'Manilha: ' + Motor.RN[g.man]);
      const ult = g.tricks.length - 1;
      g.tricks.forEach((t, i) => { if (i === ult && !temCur && (M.segura || fim)) { mesa(t.c, t.prim, t.gan); return; } if (volta) { t.c.forEach(id => por(id, cx, cy, .2, 1, { up: true, funda: true })); return; }
        const st = Math.min(.36 * k, s * .5), x = W - 16 - BW * st * .8, y = cy + (i - 1) * BH * st * .95; t.c.forEach((id, p) => por(id, x + (p === eu ? 9 : -9) * k, y + (p === eu ? 5 : -5), st, 30 + i * 4 + (t.gan === p ? 2 : 1), { up: true, zona: 'velha', cls: t.gan !== null && t.gan !== p ? 'apaga' : '' })); });
      mesa(g.cur, g.prim, null); const pd = g.phase === 'respond';
      marcas.push({ x: canto ? canto.x : deitado ? xb - BW * sb * .5 - 44 : xb, y: canto ? canto.y : deitado ? cy : cy - BH * sb * .5 - 42, html: `<small>${pd ? 'pediu' : 'vale'}</small>${pd ? +g.bid : +g.value}`, cls: 'vale' });
    } else {
      if (g.stock.length) { por(g.trunfo, xb + BW * sb * .54, cy, sb, 15, { up: true, zona: 'vira', r: 90 }); pilha(g.stock.slice(1), xb, cy, sb, 20, { zona: 'monte' }); num(xb, cy + BH * sb / 2 + 12, g.stock.length); }
      marcas.push({ x: canto ? canto.x + 8 : deitado ? xb - BW * sb * .5 - 34 : xb, y: canto ? canto.y + 6 : deitado ? cy : cy - BH * sb / 2 - 30, html: `<svg class="face s${+g.ts}" viewBox="0 0 24 24" role="img" aria-label="Trunfo: ${NAIPE[g.ts]}"><use href="#n${+g.ts}"/></svg>`, cls: 'naipe' });
      const na = M.segura && g.ultima; g.won.forEach((w, t) => { const ids = na && time(g, g.ultima.win) === t ? w.slice(0, -n) : w;
        if (volta) { const dono = na || !g.ultima || time(g, g.ultima.win) !== t ? Motor.doTime(g, t)[0] : g.ultima.win, a = A[dono]; ids.forEach(id => por(id, a.x, a.y, .14, 5, { zona: 'ganhas', cls: 'some' })); return; }
        const sw = Math.min(.42 * k, s * .55), xw = W - 14 - BW * sw / 2, y = cy + (t === te ? 1 : -1) * BH * sw * .72; pilha(ids, xw, y, sw, 20 + (t === te ? 60 : 0), { zona: 'ganhas' }); num(xw, y + BH * sw / 2, g.pts[t]); });
      if (na) mesa(g.ultima.c, g.ultima.prim, g.ultima.win); else mesa(g.cur, g.prim, null);
    }
  }
  document.documentElement.style.setProperty('--tb', H - yEu + $('rodape').offsetHeight + 8 + 'px'); return { m, marcas, zonas };
}
function sublinhas(marcas, zonas) {
  const z = $('zonas'), h = zonas.map(a => `<div style="left:${a.x}px;top:${a.y}px;width:${a.w}px;height:${a.h}px">${a.t}</div>`).join(''); if (h !== M.zh) { M.zh = h; z.innerHTML = h; } zonas.forEach((a, i) => { z.children[i].className = a.cls; });
  const q = marcas.map(a => `<span class="${a.cls}" style="left:${a.x}px;top:${a.y}px${a.w ? `;width:${a.w}px` : ''}">${a.html || esc(a.t)}</span>`).join(''); if (q !== M.mh) { M.mh = q; $('marcas').innerHTML = q; }
}
const naMesa = () => !$('jogo').hidden;
function desenhar(o) { if (!M.g || !naMesa()) return; calcServem(); const d = posicoes(M.g); aplicar(d.m, o); sublinhas(d.marcas, d.zonas); barra(); }

/* ================= pessoas em volta da mesa ================= */
const perfil = p => (M.s && M.s.lug[p] && M.s.lug[p].t !== 'x' ? M.s.lug[p] : { nome: 'Lugar vazio', av: '·', vivo: true });
const quem = p => p === M.eu && !M.assiste ? 'Você' : perfil(p).nome, dele = p => 'de ' + perfil(p).nome, nc = n => n === 1 ? '1 carta' : n + ' cartas';
const corDe = p => M.g.duplas ? CORES[time(M.g, p)] : CORES[p % 8];
function pessoas() {
  const g = M.g, A = areas.gente, box = $('gente'); if (!A) return; if (box.children.length !== g.n) box.innerHTML = Array(g.n).fill('<div class="jogador"><span class="ficha"></span><b></b><small></small></div>').join('');
  const at = g.phase === 'end' || g.phase === 'fim' ? [] : J().atores(g);
  for (let p = 0; p < g.n; p++) {
    const e = box.children[p], a = A[p], f = perfil(p), [ic, b, sm] = e.children, fora = f.t === 'h' && !f.vivo;
    const cls = 'jogador' + (a.emb ? ' emb' : a.faixa ? ' faixaJ' : '') + (at.includes(p) ? ' vez' : '') + (fora ? ' fora' : '') + (M.tempo && M.tempo.p === p ? ' conta' : ''); if (e.className !== cls) e.className = cls;
    e.style.cssText = `--l:${Math.round(a.l)}px;left:${a.emb ? a.x : a.x - 19}px;top:${a.y - 19}px;--cf:${corDe(p)};${e.dataset.r || ''}`;
    let t = ''; const h = g.hands[p].length;
    if (g.game === 'buraco' && g.n > 2 && p !== M.eu) t = String(h); else if (g.game === 'buraco') t = nc(h) + (g.n === 2 && g.took[p] ? ' · já com o morto' : ''); else if (g.game === 'bisca') t = `${g.pts[time(g, p)]} pontos`; else if (g.game === 'pife') t = g.n > 2 ? `${g.scores[p]} ${g.scores[p] === 1 ? 'ponto' : 'pontos'}` : nc(h); else if (g.n === 2) t = g.tricks.map(x => x.win === p ? '●' : x.win < 0 ? '◐' : '○').join(' ');
    if (fora) t = a.faixa ? 'caiu' : 'caiu, lugar guardado'; const nm = p === M.eu && !M.assiste ? pref.nome || 'Você' : f.nome;
    if (ic.textContent !== f.av) ic.textContent = f.av; if (b.textContent !== nm) b.textContent = nm; if (sm.textContent !== t) sm.textContent = t;
  }
}
function placar() {
  const g = M.g, a = mt(), rod = g.tricks && g.n > 2 ? 'rodadas ' + (g.tricks.map(t => t.win === a ? '●' : t.win < 0 ? '◐' : '○').join('') || '–') : null, meio = { buraco: `até ${+g.opts.alvo}<br>mão ${+g.round}`, pife: `até ${+g.opts.alvo}<br>mão ${+g.round}`, truco: 'até 12' + (rod ? '<br>' + rod : ''), bisca: `até ${+g.opts.alvo}<br>partida ${+g.round}` }[g.game];
  let e1 = M.assiste ? quem(0) : g.duplas && g.n > 2 ? 'Nós' : 'Você', n1 = g.scores[a], e2, n2;
  if (g.scores.length === 2) { e2 = g.n > 2 ? 'Eles' : quem(1 - M.eu); n2 = g.scores[1 - a]; } else { const o = g.scores.map((s, i) => ({ s, i })).filter(x => x.i !== M.eu).sort((x, y) => y.s - x.s)[0]; e2 = quem(o.i); n2 = o.s; }
  const h = `<div><small>${esc(e1)}</small><b>${+n1}</b></div><span>${meio}</span><div><small>${esc(e2)}</small><b>${+n2}</b></div>`; if (h !== M.ph) { M.ph = h; $('placar').innerHTML = h; }
  pessoas();
}
/* ================= mão: ordenar e escolher ================= */
const ordN = [2, 1, 3, 0].reduce((a, s, i) => (a[s] = i, a), []), alto = id => rk(id) === 1 ? 14 : rk(id);
/* a mão é uma lista de grupos; entre um grupo e outro fica um espaço */
const poe = gs => { M.grupos = gs.filter(x => x.length); if (!M.grupos.length) M.grupos = [[]]; M.ordem = M.grupos.flat(); };
const vale = gr => { const g = M.g; if (!g || gr.length < 3 || gr.some(i => i > 103)) return false; return g.game === 'buraco' ? !!avaliar(gr, J().trincas(g.opts)) : g.game === 'pife' && Motor.jogoPife(gr, g.cor); };
function agrupa(ids) {
  const g = M.g; if (ids.some(i => i > 103)) return [ids];
  if (g.game === 'truco') return [ids.slice().sort((a, b) => Motor.forca(a, g.man) - Motor.forca(b, g.man))];
  if (g.game === 'bisca') return [ids.slice().sort((a, b) => (su(a) === g.ts) - (su(b) === g.ts) || su(a) - su(b) || Motor.bp(a) - Motor.bp(b))];
  const cor = g.game === 'buraco' ? i => rk(i) === 2 : i => i % 52 === g.cor, naipe = (a, b) => cor(a) - cor(b) || ordN[su(a)] - ordN[su(b)] || alto(a) - alto(b), valor = (a, b) => cor(a) - cor(b) || alto(a) - alto(b) || ordN[su(a)] - ordN[su(b)];
  if (M.sort === 'valor') return [ids.slice().sort(valor)];
  const porNaipe = l => { const o = l.slice().sort(naipe), gs = []; o.forEach((id, i) => { if (!i || cor(id) !== cor(o[i - 1]) || (!cor(id) && su(id) !== su(o[i - 1]))) gs.push([]); gs[gs.length - 1].push(id); }); return gs; };
  if (M.sort !== 'jogos') return porNaipe(ids);
  const us = new Set(), js = []; for (const j of g.game === 'pife' ? (M.cob ? M.cob.jogos : []) : J().naturais(ids, J().trincas(g.opts))) if (!j.some(i => us.has(i))) { j.forEach(i => us.add(i)); js.push(g.game === 'pife' ? j.slice().sort((a, b) => rk(a) - rk(b)) : j.slice()); }
  return js.concat(porNaipe(ids.filter(i => !us.has(i))));
}
const arruma = () => { if (M.sort === 'manual' && M.meu) poe(M.meu.map(g => g.slice())); else poe(agrupa(M.ordem)); };
const guardaMao = () => { if (M.meu && M.g) G.poe('mao', { rid: M.g.rid, eu: M.eu, gs: M.meu, manual: M.sort === 'manual' }); };
/* distribui os grupos em linhas, sem partir um grupo que cabe inteiro, e equilibra as linhas */
function emLinhas(gs, cw, larg, folga) {
  const min = cw * .345, cap = Math.max(1, Math.floor((larg - cw) / min) + 1);
  const faz = lg => { const cabe = (q, k) => cw + (q - 1) * min + (k - 1) * folga <= lg + .5, L = [[]]; gs.forEach((ids, g) => { let r = ids.slice(); while (r.length) { const o = L[L.length - 1], q = o.reduce((s, x) => s + x.ids.length, 0); if (cabe(q + r.length, o.length + 1)) { o.push({ g, ids: r }); r = []; } else if (q && r.length <= cap) L.push([]); else { let c = Math.min(r.length, cap - q); while (c > 0 && !cabe(q + c, o.length + 1)) c--; if (!q && c < 1) c = 1; if (c > 0) { o.push({ g, ids: r.slice(0, c) }); r = r.slice(c); } L.push([]); } } }); return L.filter(o => o.length); };
  let m = faz(larg); if (m.length > 1) for (let f = .95; f > .5; f -= .05) { const t = faz(larg * f); if (t.length !== m.length) break; m = t; } return m.length ? m : [[]];
}
/* posição de cada carta da mão; durante o arrasto abre mais espaço e mostra a vaga de grupo novo */
function medeMao(linhas, lin) {
  const { W, H, cw, ch, larg, k, passoL, poucas } = M.mm, out = { linhas: [] }, ini = lin - linhas.length;
  linhas.forEach((segs, l) => {
    const q = segs.reduce((s, x) => s + x.ids.length, 0), n = segs.length, jeito = M.sort === 'manual', res = 0, av = larg, gm = cw * (jeito ? .55 : .34), mn = cw * .335;
    let st = q > 1 ? Math.min(cw * (q <= 4 ? 1.03 : .8), (av - cw - (n - 1) * gm) / (q - 1)) : 0, gap = gm; if (q > 1 && st < mn) { st = mn; gap = n > 1 ? Math.max(0, (av - cw - (q - 1) * mn) / (n - 1)) : 0; if (cw + (q - 1) * st > av) st = (av - cw) / (q - 1); }
    const w = q ? cw + (q - 1) * st + (n - 1) * gap : 0, y0 = H - ch * (poucas ? .47 : .4) - (lin - 1 - l - ini) * passoL, x0 = W / 2 - (w + res) / 2, L = { y: y0, st, gap, cartas: [] }; let x = x0, i = 0;
    segs.forEach((sg, si) => { if (si) x += gap; sg.ids.forEach((id, ii) => { const t = q > 1 ? i / (q - 1) * 2 - 1 : 0, a = lin === 1 && !jeito ? 1 : 0; L.cartas.push({ id, x, y: y0 + a * t * t * 9 * k, r: a * t * Math.min(7, q * .7), s: si, i: ii }); x += st || cw; i++; }); });
    L.fim = q ? L.cartas[q - 1].x + cw : x0; out.linhas.push(L);
  });
  return out;
}
function acertaMao(primeira) {
  const g = M.g, h = g.hands[M.eu], tem = new Set(h), novas = h.filter(i => !M.ordem.includes(i)), aberta = h.every(i => i < 104);
  if (arr && arr.mv && (novas.length || M.ordem.some(i => !tem.has(i)))) { arr.e.classList.remove('pega'); arr = null; }
  M.cob = g.game === 'pife' && aberta ? cobertura(h, g.cor) : null;
  if (primeira) { M.meu = null; M.gn = null; const v = G.le('mao', null); if (v && v.rid === g.rid && v.eu === M.eu && Array.isArray(v.gs) && aberta) { M.meu = v.gs; if (v.manual) M.sort = 'manual'; } }
  if (M.meu) { const la = new Set(M.meu.flat()), nv = h.filter(i => !la.has(i)); M.meu = M.meu.map(x => x.filter(i => tem.has(i))).filter(x => x.length); /* cartas novas entram num grupo à parte, no fim */
    if (nv.length) { const u = M.meu[M.meu.length - 1]; if (u && M.gn && u.every(i => M.gn.has(i))) u.push(...nv); else { M.meu.push(nv); M.gn = new Set(); } nv.forEach(i => M.gn.add(i)); } guardaMao(); }
  poe([M.ordem.filter(i => tem.has(i)).concat(novas)]); if (!primeira) arruma();
  M.novas = new Set(primeira || novas.length > 12 ? [] : novas); clearTimeout(M.nt); if (M.novas.size) M.nt = setTimeout(() => M.novas.clear(), 1800);
  for (const i of M.sel) if (!tem.has(i)) M.sel.delete(i);
}
const viva = g => g.phase !== 'end' && g.phase !== 'fim', minhaVez = () => !!M.g && !M.assiste && viva(M.g) && J().atores(M.g).includes(M.eu);
function calcServem() {
  M.servem = null; M.podeNovo = false; const g = M.g; if (g.game !== 'buraco' || !M.sel.size || g.phase !== 'play' || g.turn !== M.eu || M.assiste) return;
  const s = [...M.sel], tr = J().trincas(g.opts); M.podeNovo = s.length >= 3 && !!avaliar(s, tr); M.servem = g.melds[mt()].map((j, i) => avaliar(j.ids.concat(s), tr) ? i : -1).filter(i => i >= 0);
}
const espereVez = () => { const a = J().atores(M.g)[0]; explica(`Agora é a vez ${dele(a)}. Enquanto espera, você pode organizar suas cartas.`); };

/* ================= jogar ================= */
async function pedir(p) { try { await M.net.pedir(p); return true; } catch (e) { explica(e.message); return false; } }
function jogar(a) {
  if (!M.g || M.assiste) return false; if (!minhaVez()) { espereVez(); return false; } if (M.ocupado) { M.pend = a; return true; } if (M.enviando) return true;
  try { J().act(M.g, M.eu, a); } catch (e) { explica(e.message); som('erro'); desenhar(); return false; }
  M.sel.clear(); M.dica.clear(); M.enviando = true; const ass = M.ass; pedir({ t: 'jogar', a: { ...a, rid: M.g.rid } }).then(ok => { M.enviando = false; if (!ok && M.ass === ass) desenhar(); }); return true;
}
function proxima() { fechaFolha(); if (!M.assiste) pedir({ t: 'proxima', rid: M.g.rid }); }
const espera = ms => new Promise(r => { if (M.pula || calmo) ms = Math.min(ms, 40); const t = setTimeout(f, ms); function f() { M.acorda = null; clearTimeout(t); r(); } M.acorda = f; });
function receber(s) { M.fila.push(s); processa(); }
async function processa() {
  if (M.ocupado) return; M.ocupado = true;
  try { while (M.fila.length) await passo(M.fila.shift(), M.fila.length > 1); } catch (e) { console.error(e); }
  M.ocupado = false; M.pula = false; depois();
}
const saiu = () => !naMesa() || !M.g;
async function passo(s, rapido) {
  const ant = M.s, era = M.g && naMesa() && minhaVez(); M.s = s; M.assiste = s.eu < 0; M.eu = Math.max(0, s.eu);
  if (ant && ant.cod === s.cod && s.lug.length === ant.lug.length) s.lug.forEach((l, i) => { const a = ant.lug[i], C1 = M.caidos || (M.caidos = new Set()); if (l.t !== 'h' || a.t !== 'h' || i === s.eu || a.vivo === l.vivo || !s.st) return; if (l.vivo ? !C1.delete(i) : (C1.add(i), false)) return; toast(l.vivo ? `${l.nome} voltou para a mesa.` : `${l.nome} perdeu a conexão. O lugar está guardado${s.queda === 'bot' && s.st ? ' e um bot joga se a volta demorar' : ''}.`, 4200); });
  marcaTempo(s.tempo); if (!s.st) { mostraSala(); return; }
  const st = s.st, ass = JSON.stringify(st); if (ass === M.ass && naMesa()) { placar(); barra(); return; }
  if (st.phase === 'fim' && M.visto === st.rid && !naMesa()) { mostraSala(); return; }
  M.ass = ass; M.g = st; M.evs = st.ev; if (!naMesa()) { abreMesa(); M.rid = null; M.sort = st.game === 'pife' ? 'jogos' : 'naipe'; }
  if (st.rid !== M.rid) {
    const nova = M.rid !== null || st.ev.some(e => e.t === 'deal'); M.rid = st.rid; M.ordem = []; M.sel.clear(); if (M.sort === 'manual') M.sort = M.g.game === 'pife' ? 'jogos' : 'naipe'; if (M.fl === 'fim') fechaFolha(); M.log = '';
    if (nova && st.ev.some(e => e.t === 'deal') && !rapido) await distribuir(st); else { acertaMao(true); arruma(); desenhar({ sem: true }); if (!viva(st)) { M.visto = st.rid; if (!(st.game === 'truco' && st.phase === 'end')) resultado(st); } }
  } else {
    const vaza = st.ev.some(e => e.t === 'vaza'); M.segura = vaza; acertaMao(); desenhar(); sonsDe(st.ev); const outro = st.ev.some(e => e.p !== undefined && e.p !== null && e.p !== M.eu);
    await espera(rapido ? 60 : outro ? 470 : 260);
    for (const e of st.ev) { if (saiu()) return; await efeito(e, rapido); } if (saiu()) return;
    if (vaza) { await espera(rapido ? 200 : 900); M.segura = false; if (saiu()) return; if (viva(st)) desenhar(); }
    if (!viva(st)) { await acabou(st); return; }
  }
  if (saiu()) return; if (!era && minhaVez()) { som('vez'); vibra(40); M.tq = Date.now(); M.passoD = 0; }
}
function depois() {
  if (saiu()) return; desenhar(); document.title = minhaVez() ? 'Sua vez! Salão de cartas' : 'Salão de cartas';
  if (M.pend) { const a = M.pend; M.pend = null; if (minhaVez()) jogar(a); } if (M.net) M.net.calmo();
}

/* ================= relógio e dicas automáticas ================= */
function marcaTempo(t) {
  const a = M.tempo; if (!t) { M.tempo = null; return; } M.tempo = { ...t, fim: Date.now() + t.resta };
  if ((!a || a.vez !== t.vez) && t.nota && naMesa()) { const { i, d } = t.nota, A = areas.gente && areas.gente[i]; if (A) { const b = document.createElement('div'); b.className = 'bonus' + (d < 0 ? ' menos' : ''); b.textContent = (d > 0 ? '+' : '−') + Math.abs(Math.round(d)) + ' s'; b.style.left = lim(A.x - 26, 6, $('tampo').clientWidth - 70) + 'px'; b.style.top = A.y - 14 + 'px'; $('efeitos').append(b); setTimeout(() => b.remove(), 2200); }
    if (i === M.eu && !M.assiste && Math.round(d)) d > 0 ? M.avisoT = [`Jogou rápido: +${Math.round(d)} s para a próxima vez`, Date.now() + 2600] : toast(`Seu tempo acabou e o app jogou por você. A próxima vez tem ${Math.abs(Math.round(d))} s a menos.`, 5200); }
}
setInterval(() => {
  if (!M.g || !naMesa() || M.dist) return; const t = M.tempo, vez = minhaVez() && !M.ocupado, box = $('gente'); $('tempo').hidden = !(t && vez);
  if (t) { const resta = t.fim - Date.now(), r = lim(resta / t.total, 0, 1), cor = resta < 6000 ? '#ff5a4d' : r < .5 ? '#ffb648' : '#ffe08a', e = box.children[t.p]; if (e) { e.dataset.r = `--r:${r.toFixed(3)};--ct:${cor}`; e.style.setProperty('--r', r.toFixed(3)); e.style.setProperty('--ct', cor); }
    if (vez) { $('tempo').firstChild.style.transform = `scaleX(${r})`; $('tempo').style.setProperty('--ct', cor); const s = Math.ceil(resta / 1000); if (s <= 5 && s > 0 && s !== M.ts) { M.ts = s; som('tique'); if (s === 5) vibra(60); } } }
  if (vez && pref.dicas && $('folha').hidden) { const p = Date.now() - M.tq, L = t ? t.total : 6e4; if (M.passoD === 0 && p > Math.min(9000, L * .35)) { M.passoD = 1; toast(comecoDica(), 4600); } else if (M.passoD === 1 && p > Math.min(19000, L * .68)) { M.passoD = 2; dica(true); } }
}, 200);
function comecoDica() {
  const g = M.g, h = g.hands[M.eu];
  if (g.game === 'buraco') return g.phase === 'draw' ? `Comece comprando do monte${g.pile.length ? ', ou pegue o lixo se ele ajudar' : ''}.` : J().naturais(h, J().trincas(g.opts)).length ? 'Você já tem um jogo pronto na mão. Toque nas cartas dele e depois em Baixar.' : 'Escolha uma carta que não combina com as outras e descarte.';
  if (g.game === 'pife') return g.phase === 'draw' ? 'Comece comprando do monte, ou pegue a carta do lixo se ela fechar um jogo.' : J().podeBater(g, M.eu) ? 'Suas cartas fecharam. Pode bater!' : 'Descarte a carta que está mais longe de formar jogo.';
  if (g.game === 'truco') return g.phase === 'respond' ? 'Com manilha ou 3 na mão, costuma valer aceitar.' : g.phase === 'onze' ? 'Só jogue a mão de onze se tiver carta forte.' : 'Toque numa carta e toque de novo para jogar. Com mão forte, peça truco.';
  return g.cur.some(c => c !== null) ? 'Tem ponto na mesa? Tente ganhar. Se não, solte uma carta que não vale nada.' : 'Saia com uma carta baixa que não seja trunfo.';
}
const LISTA = a => a.map(nome).join(' ');
function dica(auto) {
  const g = M.g, a = J().bot(g, M.eu, 3); if (!a) return; M.sel.clear(); const cs = a.cards || (a.card !== undefined ? [a.card] : []); M.dica = new Set(cs); M.tq = Date.now(); M.passoD = 2;
  const c = a.card !== undefined ? nome(a.card) : '', t = { draw: 'compre do monte.', take: g.game === 'pife' ? `pegue ${nome(g.pile[g.pile.length - 1])} do lixo, que fecha jogo com as suas.` : 'pegue o lixo, tem carta que serve para você.', meld: `baixe ${LISTA(cs)}, que já forma um jogo.`, add: `junte ${LISTA(cs)} a um jogo que já está na mesa.`, discard: `descarte ${c}, é a que menos ajuda você.`, bat: 'pode bater!', play: `jogue ${c}.`, pede: 'sua mão é boa para pedir aumento.', aceita: 'dá para aceitar.', corre: 'melhor correr desta.' }[a.t];
  toast((auto ? 'Precisa de ajuda? ' : 'Dica: ') + (auto ? t[0].toUpperCase() + t.slice(1) : t), 5200); desenhar();
}
for (const q of ['pointerdown', 'keydown']) addEventListener(q, () => { if (minhaVez()) M.tq = Date.now(); }, true);

/* ================= embaralhar e distribuir ================= */
async function distribuir(g) {
  acertaMao(true); const fim = posicoes(g), W = $('tampo').clientWidth, H = $('tampo').clientHeight, k = areas.k, cx = W / 2, cy = H * .4, s = .72 * k;
  const ids = [...fim.m.keys()].filter(i => !fim.m.get(i).cls.includes('some')), monte = ids.map((id, i) => [id, i]), base = (dx, dy, r, t) => new Map(monte.map(([id, i]) => { const topo = i >= ids.length - 26, d = topo ? (i % 2 ? 1 : -1) : 0, j = ids.length - 1 - i; return [id, { x: cx + d * dx * t, y: cy + Math.min(j, 6) * .6 + (topo ? (j % 13) * dy * t : 0), r: d * r * t, s, z: i, up: false, zona: 'baralho', funda: !topo, cls: '' }]; }));
  sublinhas([], []); $('aviso').textContent = 'Embaralhando… toque na mesa para pular'; $('acoes').innerHTML = M.barraH = ''; placar();
  M.dist = true; aplicar(base(0, 0, 0, 0), { sem: true });
  if (!calmo) {
    camada.style.setProperty('--dur', '.26s'); await espera(160);
    for (let v = g.round === 1 ? 0 : g.game === 'truco' ? 2 : 1; v < 3 && !M.pula; v++) {
      aplicar(base(58 * k, -1.6, 9, 1), { base: 1 }); await espera(270);
      const at = new Map(monte.map(([id, i]) => [id, i >= ids.length - 26 ? (i - ids.length + 26) * 9 : 0])); som('riffle'); aplicar(base(0, 0, 0, 0), { atraso: at, base: 1 }); await espera(500);
    }
    camada.style.setProperty('--dur', '.42s'); const at = new Map(), h = g.hands, a = (g.dealer + 1) % g.n, mx = Math.max(...h.map(x => x.length)), tot = mx * g.n, ritmo = tot > 12 ? Math.min(78, 3400 / tot) : 170; let t = 0;
    for (let i = 0; i < mx; i++) for (let q = 0; q < g.n; q++) { const id = h[(a + q) % g.n][i]; if (id === undefined) continue; at.set(id, t); if (!M.pula) setTimeout(() => { if (M.dist && !M.pula) som('carta'); }, t); t += ritmo; }
    (g.mortos || []).forEach(mo => { mo.forEach(id => at.set(id, t)); t += 160; }); for (const id of ids) if (!at.has(id)) at.set(id, t);
    if (!M.pula && !saiu()) { aplicar(fim.m, { atraso: at, base: 1 }); await espera(t + 480); }
    camada.style.removeProperty('--dur');
  }
  M.dist = false; M.pula = false; if (saiu()) return; arruma(); desenhar({}); await espera(260);
  if (!M.assiste && !G.le('arrastou', false)) setTimeout(() => { if (!saiu()) toast('Aperte uma carta e arraste para arrumar a mão do seu jeito.', 4600); }, 500);
}
$('tampo').addEventListener('pointerdown', () => { if (M.dist) { M.pula = true; if (M.acorda) M.acorda(); } });

/* ================= efeitos ================= */
function faixa(t, sub, cls, ms) { if (calmo) { M.log = t + (sub ? ': ' + sub : ''); return; } const d = document.createElement('div'); d.className = 'faixa ' + (cls || ''); d.style.setProperty('--t', ms + 'ms'); d.innerHTML = `${/raia/.test(cls) ? '<div class="raios"></div>' : ''}<strong>${esc(t)}</strong>${sub ? `<span>${esc(sub)}</span>` : ''}`; $('efeitos').append(d); setTimeout(() => d.remove(), ms); }
function treme(f = 1) { if (calmo) return; $('tampo').animate([0, -7, 6, -5, 4, -2, 0].map((x, i) => ({ transform: `translate(${x * f}px,${(i % 2 ? 4 : -3) * f * (x ? 1 : 0)}px)` })), { duration: 380 }); }
function sonsDe(ev) { for (const e of ev) { if (e.t === 'draw' || e.t === 'discard' || e.t === 'take') som('carta'); else if (e.t === 'meld' || e.t === 'add' || e.t === 'play') som('baixa'); } }
const nossa = q => !M.assiste && q === mt(), lado = q => M.g.n > 2 && M.g.duplas ? (nossa(q) ? 'Nossa dupla' : 'A outra dupla') : nossa(q) ? 'Você' : quem(Motor.doTime(M.g, q)[0]);
async function efeito(e, rapido) {
  const g = M.g, tem = e.p !== undefined && e.p !== null, q = tem ? quem(e.p) : '', eu = tem && e.p === M.eu && !M.assiste, bom = e.eq !== undefined ? nossa(e.eq) : tem && nossa(time(g, e.p)), L = t => { M.log = t; };
  switch (e.t) {
    case 'esgotou': if (!eu) L(`Acabou o tempo ${dele(e.p)}`); break;
    case 'draw': L(q + ' comprou do monte'); break;
    case 'take': L(q + (e.n > 1 ? ` pegou o lixo (${e.n} cartas)` : ` pegou ${nome(e.ids[0])} do lixo`)); break;
    case 'meld': L(`${q} baixou ${LISTA(e.ids)}`); break;
    case 'add': L(`${q} juntou ${LISTA(e.ids)}`); break;
    case 'discard': L(`${q} descartou ${nome(e.id)}`); break;
    case 'desfez': L(`${q} desfez a jogada`); break;
    case 'morto': L(`${q} pegou o morto`); faixa('Morto!', eu ? 'Mais 11 cartas para você' : q + ' pegou o morto', 'media', 1500); som('riffle'); await espera(rapido ? 50 : 700); break;
    case 'mortoMonte': L('O monte acabou: um morto virou monte'); toast('O monte acabou. Um morto virou o novo monte.'); break;
    case 'remexe': toast('O monte acabou. O lixo foi embaralhado de novo.'); break;
    case 'canastra': L(`${q}: canastra ${e.clean ? 'limpa' : 'suja'}`); som('canastra'); faixa(e.v >= 1000 ? 'Ás a ás!' : e.clean ? 'Canastra limpa!' : 'Canastra suja', `${q} +${e.v}`, 'media' + (e.clean ? ' raia' : ''), 1900); if (e.clean && bom) confete(60); await espera(rapido ? 50 : 1000); break;
    case 'bateu': som(bom ? 'bateu' : 'perdeu'); vibra([60, 40, 120]); treme(1.6); faixa('Bateu!', eu ? 'Você fechou a mão' : q + ' fechou a mão', 'raia', 2500); if (bom) confete(170); await espera(2100); break;
    case 'acabou': faixa('Fim da mão', 'O monte acabou', 'media', 1700); await espera(1500); break;
    case 'pediu': som('truco'); vibra([80, 50, 80]); treme(2); faixa(Motor.NOMEP[e.v] + '!', q, 'pedido', 1700); L(`${q} pediu ${Motor.NOMEP[e.v].toLowerCase()}`); await espera(rapido ? 50 : 900); break;
    case 'aceitou': faixa('Caiu!', `${q} aceitou. Vale ${e.v}`, 'media', 1300); L(`${q} aceitou`); som('baixa'); await espera(600); break;
    case 'correu': L(`${q} correu`); break;
    case 'onze': L(e.vai ? `${q} vai jogar a mão de onze` : `${q} correu da mão de onze`); break;
    case 'vaza': L(!tem ? 'Empatou a rodada' : `${q} ${g.game === 'bisca' ? 'levou a vaza' + (e.v ? ` (${e.v} pontos)` : '') : 'levou a rodada'}`); if (bom) som('plop'); break;
    case 'maoTruco': if (g.phase !== 'fim') { faixa(e.eq < 0 ? 'Empate' : lado(e.eq) === 'Você' ? 'Sua mão!' : 'Mão ganha', e.eq < 0 ? 'Ninguém pontua' : `${lado(e.eq)} +${e.pts}${e.porque === 'correu' ? ', o outro lado correu' : ''}`, 'media', 1900); som(bom ? 'canastra' : 'plop'); await espera(1100); } break;
  }
  barra();
}
/* confete: naipes, fichas e papel */
function confete(n) {
  if (calmo) return; const c = $('confete'), W = c.clientWidth, H = c.clientHeight, d = Math.min(devicePixelRatio || 1, 2); c.width = W * d; c.height = H * d; const x = c.getContext('2d'); x.scale(d, d);
  const cor = ['#f6d582', '#e2394d', '#fff8e8', '#e2b04a', '#39c08b'], f = [new Path2D('M0 8C-6 3-9 0-9-4A4.600 4.600 0 0 1 0-6 4.600 4.600 0 0 1 9-4C9 0 6 3 0 8z'), new Path2D('M0-10L7 0 0 10-7 0z')];
  const ps = Array.from({ length: n }, () => ({ x: W / 2 + (Math.random() - .5) * W * .5, y: H * .42, vx: (Math.random() - .5) * 13, vy: -Math.random() * 13 - 3, r: Math.random() * 7, vr: (Math.random() - .5) * .3, k: Math.floor(Math.random() * 4), c: cor[Math.floor(Math.random() * 5)], s: .6 + Math.random() * .7 }));
  let t0 = null, ant = 0; const id = M.cf = Math.random();
  (function q(t) { if (M.cf !== id) return; if (t0 === null) { t0 = ant = t; } const dt = Math.min(2.5, (t - ant) / 16.7); ant = t; x.clearRect(0, 0, W, H); if (t - t0 > 2800) return;
    for (const p of ps) { p.vy += .34 * dt; p.vx *= .99; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt; x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.scale(p.s, p.s); x.globalAlpha = lim((2800 - t + t0) / 600, 0, 1); x.fillStyle = p.c; if (p.k < 2) x.fill(f[p.k]); else if (p.k === 2) x.fillRect(-4, -8, 8, 16); else { x.beginPath(); x.arc(0, 0, 8, 0, 7); x.fill(); x.lineWidth = 2; x.strokeStyle = '#2a0d10'; x.setLineDash([4, 4]); x.stroke(); } x.restore(); }
    requestAnimationFrame(q); })(performance.now());
}

/* ================= toques e arrasto ================= */
const dentro = (a, x, y) => a && x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h;
const largaCarta = () => { if (!arr) return; clearTimeout(arr.lp); for (const id of arr.set) { const e = els.get(id); if (e) { e.classList.remove('pega', 'pegando'); e._tr = ''; } } };
camada.addEventListener('pointerdown', e => {
  const el = e.target.closest('.c'); if (!el || M.dist || arr) return; const id = +el.dataset.id, p = pos.get(id); if (!p) return;
  const r = $('tampo').getBoundingClientRect(); arr = { id, e: el, p, pid: e.pointerId, x: e.clientX, y: e.clientY, ox: r.left, oy: r.top, mv: false, set: new Set([id]), ids: [id] }; try { el.setPointerCapture(e.pointerId); } catch (x) { /* ok */ }
  if (p.zona === 'mao' && id < 104 && !M.assiste) arr.lp = setTimeout(() => { if (arr && arr.e === el && !arr.mv) { el.classList.add('pegando'); vibra(12); } }, 170);
});
$('tampo').addEventListener('contextmenu', e => e.preventDefault());
function comecaArrasto() {
  clearTimeout(arr.lp); $('toast').classList.remove('on'); arr.ids = M.sel.has(arr.id) && M.sel.size > 1 ? M.ordem.filter(i => M.sel.has(i)) : [arr.id]; arr.set = new Set(arr.ids); arr.pi = arr.ids.indexOf(arr.id); arr.sh = M.mm.sh; const lin = arr.lin = M.mm.lin;
  arr.base = M.linhas.map(o => o.map(q => ({ g: q.g, ids: q.ids.filter(i => !arr.set.has(i)) })).filter(q => q.ids.length)); arr.prev = arr.base; arr.mv = true; arr.md = medeMao(arr.base, lin);
  arr.ids.forEach((id, i) => { const x = els.get(id); x.classList.remove('pegando'); x.classList.add('pega'); x.style.transitionDelay = ''; x.style.zIndex = 3000 + i; });
}
/* onde a carta cairia: dentro de um grupo, no espaço entre dois (grupo novo) ou na vaga do fim */
function alvoMao(x, y) {
  const { ch } = M.mm, L = arr.md.linhas; let l = 0; L.forEach((o, i) => { if (y > o.y - ch / 2 - 4) l = i; }); const o = L[l], c = o.cartas; if (!c.length) return { l, novo: 0 };
  let k = 0; while (k < c.length && c[k].x + (o.st || M.mm.cw) / 2 < x) k++;
  if (k === c.length) { const u = c[k - 1]; return x > o.fim + 2 && !M.mm.poucas ? { l, novo: u.s + 1 } : { l, s: u.s, i: u.i + 1 }; }
  const b = c[k], a = c[k - 1]; if (!a || a.s === b.s) return { l, s: b.s, i: b.i }; const de = a.x + (o.st || 0) / 2, ate = b.x + (o.st || 0) / 2, f = (x - de) / (ate - de); return f < .38 ? { l, s: a.s, i: a.i + 1 } : f > .66 ? { l, s: b.s, i: b.i } : { l, novo: b.s };
}
camada.addEventListener('pointermove', e => {
  if (!arr || e.pointerId !== arr.pid) return; const dx = e.clientX - arr.x, dy = e.clientY - arr.y;
  if (!arr.mv) { if (arr.p.zona !== 'mao' || arr.id > 103 || M.assiste || Math.hypot(dx, dy) < 7) return; comecaArrasto(); }
  const x = e.clientX - arr.ox, y = e.clientY - arr.oy, g = M.g; arr.lx = x; arr.ly = y; arr.ids.forEach((id, i) => { const d = i - arr.pi; els.get(id).style.transform = trans(x + d * M.mm.cw * .36, y - 30 + Math.abs(d) * 2, d * 3, arr.sh * 1.09); });
  const cs = M.sel.has(arr.id) ? [...M.sel] : [arr.id], vez = minhaVez() && g.phase === 'play', l = vez && (dentro(areas.lixo, x, y) || dentro(areas.mesa, x, y)), me = vez && g.game === 'buraco' && dentro(areas.meus, x, y) && (cs.length >= 3 || g.melds[mt()].length > 0), vg = dentro(arr.vg, x, y), na = vg || dentro(areas.mao, x, y);
  const ul = arr.base.length - 1, t = vg ? { l: ul, novo: arr.base[ul].length } : na ? alvoMao(x, y) : null, ch = JSON.stringify([t, l, me]); if (ch === arr.ch) return; arr.ch = ch; M.alvoLixo = l; M.alvoMeus = me; arr.tg = t; arr.novo = !!t && t.novo !== undefined;
  arr.prev = !t ? arr.base : arr.base.map((o, i) => { if (i !== t.l) return o; const c = o.map(q => ({ g: q.g, ids: q.ids.slice() })); if (arr.novo) c.splice(t.novo, 0, { g: 'n', ids: arr.ids.slice() }); else c[t.s].ids.splice(t.i, 0, ...arr.ids); return c; }); arr.na = na;
  const d = posicoes(g); aplicar(d.m); sublinhas(d.marcas, d.zonas);
});
const solta = e => {
  if (!arr || e.pointerId !== arr.pid) return; largaCarta(); const a = arr; arr = null; M.alvoLixo = M.alvoMeus = false;
  if (!a.mv) { if (e.type === 'pointerup') toque(a.id, a.p); else desenhar(); return; }
  const g = M.g, x = a.lx, y = a.ly, cs = M.sel.has(a.id) ? [...M.sel] : [a.id];
  if (e.type === 'pointerup' && a.na) { const gs = new Map(); a.prev.forEach(o => o.forEach(q => gs.set(q.g, (gs.get(q.g) || []).concat(q.ids)))); M.meu = [...gs.values()].filter(q => q.length); M.gn = null; M.sort = 'manual'; if (a.ids.length > 1) M.sel.clear(); G.poe('arrastou', true); arruma(); guardaMao(); som('carta'); M.barraH = ''; }
  else if (e.type === 'pointerup') {
    if (dentro(areas.lixo, x, y)) { if (cs.length > 1) explica('Descarte uma carta de cada vez.'); else descartar(a.id); }
    else if (dentro(areas.mesa, x, y)) jogar({ t: 'play', card: a.id });
    else if (g.game === 'buraco' && dentro(areas.meus, x, y)) { const j = areas.jogos.find(q => dentro({ x: q.x - 6, y: q.y - 6, w: q.w + 12, h: q.h + 12 }, x, y)); if (j) jogar({ t: 'add', meld: j.i, cards: cs }); else jogar({ t: 'meld', cards: cs }); }
  }
  desenhar();
};
camada.addEventListener('pointerup', solta); camada.addEventListener('pointercancel', solta);
camada.addEventListener('keydown', e => { if (e.key !== 'Enter' && e.key !== ' ') return; const el = e.target.closest('.c'); if (el) { e.preventDefault(); const id = +el.dataset.id; toque(id, pos.get(id)); } });
function descartar(id) {
  if (M.g.game === 'pife' && minhaVez() && M.g.phase === 'play' && Motor.resolver(M.g.hands[M.eu].filter(i => i !== id), M.g.cor)) return jogar({ t: 'bat', card: id });
  return jogar({ t: 'discard', card: id });
}
function toque(id, p) {
  const g = M.g; if (!g || !p) return;
  if (p.zona === 'mao') {
    if (M.assiste || id > 103) return; M.dica.clear();
    if (g.game === 'truco' || g.game === 'bisca') { if (M.sel.has(id)) { if (minhaVez() && g.phase === 'play') jogar({ t: 'play', card: id }); else { M.sel.clear(); desenhar(); if (viva(g)) minhaVez() ? explica('Primeiro responda ao pedido.') : espereVez(); } } else { M.sel.clear(); M.sel.add(id); som('carta'); desenhar(); } return; }
    if (g.game === 'pife' && !M.sel.has(id)) M.sel.clear(); M.sel.has(id) ? M.sel.delete(id) : M.sel.add(id); som('carta'); desenhar(); return;
  }
  if (p.zona === 'monte') { if (g.game === 'buraco' || g.game === 'pife') jogar({ t: 'draw' }); else explica(g.game === 'bisca' ? 'As cartas são compradas sozinhas no fim de cada vaza.' : 'No truco não se compra carta: são só as três da mão.'); return; }
  if (p.zona === 'lixo') { if (g.game === 'pife') { if (minhaVez() && g.phase === 'play' && M.sel.size === 1) descartar([...M.sel][0]); else jogar({ t: 'take' }); } else if (minhaVez() && g.phase === 'play' && M.sel.size === 1) descartar([...M.sel][0]); else verLixo(); return; }
  if (p.zona === 'jogo' && M.sel.size) { jogar({ t: 'add', meld: p.ji, cards: [...M.sel] }); return; }
  if (p.zona === 'jogo' || p.zona === 'jogoOp') { verJogos(p.zona === 'jogo'); return; }
  if (p.zona === 'morto') explica(`O morto é de quem ficar sem cartas primeiro. ${g.n > 2 ? 'Cada dupla' : 'Cada pessoa'} pega só um.`);
  if (p.zona === 'vira') explica(g.game === 'truco' ? `Esta é a vira. As manilhas são as cartas ${Motor.RN[g.man]}.` : g.game === 'bisca' ? `Trunfo é ${NAIPE[g.ts]}: ganha de qualquer outro naipe.` : `O coringa é a carta seguinte: ${nome(g.cor)}.`);
  if (p.zona === 'mesa' && M.sel.size) jogar({ t: 'play', card: [...M.sel][0] });
}
$('tampo').addEventListener('click', e => { if (e.target.closest('.c') || !M.g || !M.sel.size || M.dist) return; const r = $('tampo').getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; if (minhaVez() && dentro(areas.lixo, x, y) && M.sel.size === 1) descartar([...M.sel][0]); else if (minhaVez() && dentro(areas.meus, x, y) && M.sel.size > 2) jogar({ t: 'meld', cards: [...M.sel] }); else { M.sel.clear(); desenhar(); } });

/* ================= barra de ações: o que não dá para fazer explica o porquê ================= */
const IC = { ord: '<path d="M4 7h10M4 12h7M4 17h4M17 6v12M14 15l3 3 3-3"/>', dica: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.600 10.800c.7.6 1.100 1.300 1.100 2.200h5c0-.9.4-1.600 1.100-2.200A6 6 0 0 0 12 3z"/>', volta: '<path d="M4 9h10a5 5 0 0 1 0 10H8M8 5L4 9l4 4"/>' };
const ico = (id, i, t, lig) => `<button class="ic ${lig ? 'lig' : ''}" id="${id}" aria-label="${t}" title="${t}"><svg viewBox="0 0 24 24">${IC[i]}</svg></button>`;
function barra() {
  const g = M.g; if (!g || M.dist || !naMesa()) return; placar(); const vez = minhaVez(), b = []; let av = ''; M.pq = {};
  const B = (id, t, c = 'ouro', pq) => { if (pq) M.pq[id] = pq; b.push(`<button class="bt ${c}${pq ? ' apagado' : ''}" id="${id}">${t}</button>`); }, log = M.log ? M.log + '. ' : '', S = [...M.sel], fim = !viva(g);
  if (!M.assiste && (g.game === 'buraco' || g.game === 'pife')) b.push(ico('aOrd', 'ord', 'Ordenar as cartas')); if (vez) b.push(ico('aDica', 'dica', 'Dica de jogada')); if (vez && M.s.undo) b.push(ico('aVolta', 'volta', 'Desfazer', true));
  if (fim) { B('aProx', g.phase === 'fim' ? 'Ver resultado' : g.game === 'truco' && !M.assiste ? 'Próxima mão' : 'Ver pontos'); av = g.phase === 'fim' ? 'Partida encerrada' : log + 'Fim da mão'; }
  else if (M.assiste) { const bot = M.s.lug.findIndex(l => l.t === 'b'); av = log + 'Você está assistindo'; if (bot >= 0) B('aSenta', 'Entrar no lugar de um bot'); else B('aNada', 'Mesa cheia', 'linha', 'Todos os lugares têm gente. Se alguém sair, um bot assume e você pode entrar no lugar dele.'); }
  else if (!vez) { const a = J().atores(g)[0]; av = log + 'Vez ' + dele(a); B('aNada', `Vez ${esc(dele(a))}…`, 'linha', `Agora é a vez ${dele(a)}. Enquanto espera, você pode organizar suas cartas.`); }
  else if (g.phase === 'draw') { const l = g.pile.length; B('aCompra', 'Comprar'); B('aLixo', g.game === 'pife' && l ? 'Pegar ' + nome(g.pile[l - 1]) : l ? `Pegar lixo (${l})` : 'Lixo vazio', 'linha', l ? '' : 'O lixo ainda não tem carta. Compre do monte.'); av = log + 'Sua vez'; }
  else if (g.game === 'buraco') {
    const junta = M.servem && M.servem.length && !M.podeNovo, um = S.length === 1, gp = M.podeNovo || junta || S.length > 1 ? null : M.grupos.find(q => vale(q) && (!um || q.includes(S[0]))); M.gp = gp; if (gp) B('aGrupo', um ? 'Escolher o grupo' : 'Escolher jogo pronto'); else B('aBaixa', junta ? 'Juntar ao jogo' : S.length > 2 ? `Baixar ${S.length} cartas` : 'Baixar jogo', M.podeNovo || junta ? 'ouro' : 'linha', M.podeNovo || junta ? '' : um && g.melds[mt()].length ? `${nome(S[0])} não entra em nenhum jogo da mesa. Para baixar um jogo novo, escolha 3 ou mais cartas.` : Motor.porQueNaoBaixa(S, J().trincas(g.opts)));
    B('aDesc', 'Descartar', um ? 'verm' : 'linha', um ? '' : S.length ? `Você escolheu ${S.length} cartas, mas só se descarta uma por vez.` : 'Primeiro toque na carta que quer descartar.');
    av = gp && !um ? 'Você tem um grupo que já forma jogo' : !S.length ? 'Escolha cartas para baixar, juntar ou descartar' : junta && M.servem.length > 1 ? 'Toque no jogo aceso onde quer juntar' : um ? falada(S[0]) : `${S.length} cartas escolhidas`;
  } else if (g.game === 'pife') {
    const pb = J().podeBater(g, M.eu); M.pb2 = pb; B('aBate', 'Bater', pb ? 'ouro' : 'linha', pb ? '' : Motor.porQueNaoBate(g.hands[M.eu], g.cor)); B('aDesc', 'Descartar', S.length && !pb ? 'verm' : 'linha', S.length ? '' : 'Primeiro toque na carta que quer descartar.'); av = pb ? 'Suas cartas fecharam. Pode bater!' : 'Escolha uma carta para descartar';
  } else if (g.game === 'truco' && g.phase !== 'play') {
    B('aAceita', g.phase === 'onze' ? 'Jogar (vale 3)' : 'Aceitar'); if (g.phase === 'respond' && Motor.PEDIDO[g.bid]) B('aPede', 'Pedir ' + Motor.NOMEP[Motor.PEDIDO[g.bid]].toLowerCase(), 'verm'); B('aCorre', 'Correr', 'linha'); av = g.phase === 'onze' ? 'Mão de onze: vai jogar?' : `${quem(g.bidder)} pediu ${Motor.NOMEP[g.bid].toLowerCase()}. E agora?`;
  } else {
    if (g.game === 'truco') { const p = J().podePedir(g, M.eu); B('aPede', (Motor.NOMEP[Motor.PEDIDO[g.value]] || 'Doze') + '!', p ? 'verm' : 'linha', p ? '' : g.travado ? 'Na mão de onze ninguém pede truco.' : g.value >= 12 ? 'A mão já vale 12, o máximo.' : 'Seu lado pediu por último. Agora só o outro lado pode aumentar.'); }
    B('aJoga', 'Jogar', S.length ? 'ouro' : 'linha', S.length ? '' : 'Primeiro toque na carta que quer jogar.'); av = S.length ? 'Toque de novo na carta para jogar' : log + 'Sua vez';
  }
  if (M.avisoT && M.avisoT[1] > Date.now()) av = M.avisoT[0]; const h = b.join(''); if (h !== M.barraH) { M.barraH = h; $('acoes').innerHTML = h; } if ($('aviso').textContent !== av) $('aviso').textContent = av;
}
$('acoes').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; if (M.pq && M.pq[b.id]) { explica(M.pq[b.id]); som('erro'); return; } const s = [...M.sel], g = M.g;
  ({ aOrd() { const f = ['naipe', 'valor', ...(g.game === 'buraco' || g.game === 'pife' ? ['jogos'] : []), ...(M.meu ? ['manual'] : [])]; M.sort = f[(f.indexOf(M.sort) + 1) % f.length]; M.sel.clear(); arruma(); guardaMao(); som('carta'); toast({ naipe: 'Separadas por naipe', valor: 'Em ordem de número', jogos: 'Jogos prontos primeiro', manual: 'Do seu jeito' }[M.sort], 1400); desenhar(); },
    aGrupo() { M.sel = new Set(M.gp); som('carta'); desenhar(); },
    aDica() { dica(); }, aVolta() { M.sel.clear(); pedir({ t: 'desfazer' }); }, aCompra() { jogar({ t: 'draw' }); }, aLixo() { g.game === 'pife' ? jogar({ t: 'take' }) : verLixo(); },
    aBaixa() { M.podeNovo ? jogar({ t: 'meld', cards: s }) : jogar({ t: 'add', meld: M.servem[0], cards: s }); }, aDesc() { descartar(s[0]); }, aBate() { jogar({ t: 'bat', card: M.pb2.card }); }, aJoga() { jogar({ t: 'play', card: s[0] }); },
    aPede() { jogar({ t: 'pede' }); }, aAceita() { jogar({ t: 'aceita' }); }, aCorre() { jogar({ t: 'corre' }); }, aSenta() { sentar(M.s.lug.findIndex(l => l.t === 'b')); }, aProx() { g.phase === 'end' && g.game === 'truco' && !M.assiste ? proxima() : resultado(g); } }[b.id] || (() => {}))();
});
let tt; function toast(t, ms = 2800) { const e = $('toast'); e.classList.toggle('naMesa', naMesa()); e.textContent = t; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), ms); }
const explica = t => toast(t, Math.max(3200, t.length * 62));
/* ================= folhas ================= */
let aoFechar = null, foco = null, fs = 0;
function folha(t, h, f) { clearTimeout(fs); if ($('folha').hidden) foco = document.activeElement; $('folha').classList.remove('sai'); $('folhaT').textContent = t; $('folhaC').innerHTML = h; $('folhaC').scrollTop = 0; $('folha').hidden = $('veu').hidden = false; aoFechar = f || null; M.fl = ''; $('folhaX').focus({ preventScroll: true }); }
function fechaFolha() { if ($('folha').hidden || $('folha').classList.contains('sai')) return; $('veu').hidden = true; M.fl = ''; const f = aoFechar; aoFechar = null; $('folha').classList.add('sai'); fs = setTimeout(() => { $('folha').hidden = true; $('folha').classList.remove('sai'); }, calmo ? 0 : 240); if (f) f(); if (foco && foco.isConnected) foco.focus({ preventScroll: true }); }
$('folhaX').onclick = $('veu').onclick = fechaFolha; addEventListener('keydown', e => { if (e.key === 'Escape') fechaFolha(); });
const monte = (ids, w = 54) => `<div class="monte">${ids.map(i => mini(i, w)).join('')}</div>`, bots = a => `<div class="lista">${a.map(([c, t, k]) => `<button class="bt ${c}" data-a="${k}">${t}</button>`).join('')}</div>`;
function verLixo() {
  const g = M.g; if (!g.pile.length) { explica('O lixo está vazio.'); return; } const pode = minhaVez() && g.phase === 'draw', fech = J().fechado(g.opts), topo = g.pile[g.pile.length - 1]; let h = '';
  if (pode && !fech) h = `<button class="bt ouro grande" id="lPega">Pegar ${g.pile.length === 1 ? 'esta carta' : `as ${g.pile.length} cartas`}</button>`;
  else if (pode) { const o = M.ol = J().opcoesLixo(g, M.eu); h = o.length ? `<p>Para pegar o lixo, use ${nome(topo)} agora:</p><div class="lista">${o.map((x, i) => `<button class="op" data-l="${i}">${x.meld !== null ? monte(g.melds[mt()][x.meld].ids.slice(-4).concat(topo), 34) + '<span>Juntar</span>' : monte([...x.cards, topo], 34) + `<span>Baixar${x.clean ? '' : ' (suja)'}</span>`}</button>`).join('')}</div>` : `<p><b>Não dá para pegar agora.</b> A carta de cima, ${nome(topo)}, não encaixa em nenhum jogo seu, e neste modo você precisa usá-la na hora.</p>`; }
  else if (minhaVez()) h = '<p>Você já comprou nesta vez. O lixo volta a ficar disponível na próxima.</p>';
  folha(`Lixo: ${nc(g.pile.length)}`, h + '<p>Da mais nova para a mais antiga</p>' + monte(g.pile.slice().reverse(), 56));
}
function verJogos(meus) {
  const g = M.g, js = g.melds[meus ? mt() : 1 - mt()]; folha(meus ? (g.n > 2 ? 'Jogos da sua dupla' : 'Seus jogos') : g.n > 2 ? 'Jogos da outra dupla' : 'Jogos ' + dele((M.eu + 1) % g.n), js.map(j => { const v = valorCanastra(j), s = j.ids.reduce((a, i) => a + pontos(i), 0); return `<div><p><b>${v ? (j.clean ? 'Canastra limpa' : 'Canastra suja') + ' +' + v : j.ids.length + ' cartas, faltam ' + (7 - j.ids.length) + ' para canastra'}</b> · ${s} pontos${j.clean ? '' : ' · tem coringa'}</p>${monte(j.ids, 48)}</div>`; }).join(''));
}
$('folhaC').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (b.id === 'lPega') { fechaFolha(); jogar({ t: 'take' }); }
  else if (d.l) { const o = M.ol[+d.l]; fechaFolha(); jogar({ t: 'take', meld: o.meld, cards: o.cards }); }
  else if (d.e) { reagir('emoji', d.e); fechaFolha(); } else if (d.v) { reagir('voa', d.v); fechaFolha(); } else if (d.f) { falar(d.f); fechaFolha(); }
  else if (d.seg) { const v = d.val === 'true' ? true : d.val === 'false' ? false : isNaN(d.val) ? d.val : +d.val; if (d.seg in pref) { pref[d.seg] = v; salvaPref(); mexeSeg(b); vestir(); M.barraH = ''; desenhar(); } }
  else if (d.a) (ACOES[d.a] || (() => {}))();
});
const ACOES = {
  proxima, fecha: fechaFolha, revanche() { fechaFolha(); pedir({ t: 'comecar' }); }, verSala() { fechaFolha(); M.visto = M.g && M.g.rid; if (M.net === Solo) deixar(); else mostraSala(); }, regras() { regras(M.g ? M.g.game : pref.cfg.jogo); }, ajustes, placar: historico,
  sairMesa() {
    if (M.net === Solo) { deixar(); fechaFolha(); return; } if (M.assiste) { fechaFolha(); deixar(); return; }
    const casa = N.casa; folha('Sair da mesa?', (casa ? '<p>Esta sala está hospedada neste aparelho. Se você sair, a partida para para todos até você voltar.</p>' : `<p>Num intervalo, seu lugar fica guardado${M.s.queda === 'bot' ? ' e um bot joga se a sua vez demorar' : ' e a partida espera'}.</p>`) + bots([['ouro', 'Só um intervalo, guardar meu lugar', 'pausa'], ['linha', casa ? 'Fechar a sala' : 'Sair de vez, um bot fica no meu lugar', 'sairSim'], ['linha', 'Continuar jogando', 'fecha']]));
  },
  pausa() { fechaFolha(); G.poe('sala', M.s.cod); const c = M.s.cod; if (N.casa) { mostraInicio(); return; } deixar(); G.poe('sala', c); inicio(); },
  async sairSim() { fechaFolha(); if (!N.casa) await pedir({ t: 'levantar' }); deixar(); }, encerra() { folha('Encerrar a partida?', '<p>Os pontos desta partida se perdem para todos. As vitórias já contadas continuam no placar da sala.</p>' + bots([['verm', 'Encerrar', 'encerraSim'], ['linha', 'Continuar jogando', 'fecha']])); },
  async encerraSim() { fechaFolha(); if (await pedir({ t: 'encerrar' }) && M.net === Solo) { G.poe('solo', null); deixar(); } }
};
/* seletor deslizante: muda no lugar, para a pastilha poder deslizar */
const seg = (k, t, ops, val, dica) => { const i = ops.findIndex(o => o[0] === val); return `<div class="linhaAj"><span>${t}</span><div class="seg" style="--n:${ops.length};--i:${Math.max(0, i)}" ${i < 0 ? 'data-nada' : ''}>${ops.map(([v, n]) => `<button type="button" data-seg="${k}" data-val="${v}" aria-pressed="${v === val}">${n}</button>`).join('')}</div>${dica ? `<p>${dica}</p>` : ''}</div>`; };
function mexeSeg(b, dica) { const s = b.parentNode; s.removeAttribute('data-nada'); [...s.children].forEach((x, i) => { x.setAttribute('aria-pressed', x === b); if (x === b) s.style.setProperty('--i', i); }); const p = s.nextElementSibling; if (p && dica) p.textContent = dica; }
function regras(j) { folha('Como se joga ' + T.jogos[j].nome.toLowerCase(), T.regras[j] + '<h3>Arrumar a mão</h3><p>Aperte uma carta e arraste para onde quiser. Solte em Novo grupo, ou entre dois grupos, para separar um jogo que você está montando. A barrinha em cima mostra cada grupo e fica dourada quando ele já vale. Para mover várias de uma vez, toque nelas e arraste uma.  O botão de ordenar alterna entre naipe, número, jogos prontos e o seu jeito, sem perder o que você arrumou.</p><h3>Relógio</h3><p>Com relógio ligado, quem joga na primeira metade do tempo ganha 8 segundos para a próxima vez. Quem deixa o tempo acabar perde 10, e o app joga uma carta por essa pessoa.</p>'); }
function ajustes() {
  folha('Aparência e som', monte([12, 24, 36, 47, 22], 56) + seg('tema', 'Tema', [['auto', 'Automático'], ['claro', 'Claro'], ['escuro', 'Escuro']], pref.tema) + seg('mesa', 'Mesa', [['verde', 'Verde'], ['vinho', 'Vinho'], ['azul', 'Azul']], pref.mesa) + seg('cores', 'Cores dos naipes', [[2, 'Tradicional'], [4, 'Uma por naipe']], pref.cores) + seg('grande', 'Cartas na mão', [[false, 'Normais'], [true, 'Maiores']], pref.grande) + seg('dicas', 'Dicas quando eu demorar', [[true, 'Ligadas'], [false, 'Desligadas']], pref.dicas) + seg('som', 'Som', [[true, 'Ligado'], [false, 'Desligado']], pref.som));
}
function historico() {
  const s = M.s, p = s ? s.placar : {}, l = Object.keys(T.jogos).filter(k => p[k]); if (!l.length) { folha('Placar da sala', '<p>Ninguém ganhou uma partida nesta sala ainda. A primeira aparece aqui.</p>'); return; }
  folha('Placar da sala', l.map(k => { const n = s.lug.length, dp = p[k].length < n; return `<h3>${T.jogos[k].nome}</h3><table>${p[k].map((v, i) => `<tr><td>${esc(s.lug.map((x, q) => q).filter(q => (dp ? q % 2 : q) === i).map(q => q === s.eu ? 'Você' : s.lug[q].nome || '').filter(Boolean).join(' e '))}</td><td>${+v}</td></tr>`).join('')}</table>`; }).join(''));
}
$('menuBt').onclick = () => { const l = [['', 'Como se joga', 'regras'], ['', 'Aparência e som', 'ajustes'], ['', 'Placar da sala', 'placar'], ['', M.net === Solo ? 'Voltar ao salão' : 'Sair da mesa', 'sairMesa']]; if (!M.assiste) l.push(['linha', 'Encerrar partida', 'encerra']); folha(M.net === Solo ? 'Menu' : 'Sala ' + M.s.cod, bots(l)); };

async function acabou(g) {
  M.visto = g.rid; if (g.game === 'truco' && g.phase === 'end') return; const v = g.phase === 'fim' ? g.win : g.game === 'bisca' ? g.res.win : null;
  if (v !== null) { const bom = v >= 0 && nossa(v); som(bom ? 'bateu' : 'perdeu'); faixa(v < 0 ? 'Empate' : bom ? 'Vitória!' : `${lado(v)} ganhou`, '', bom ? 'raia' : 'media', 2300); if (bom) confete(200); await espera(1900); } else await espera(g.game === 'pife' ? 1500 : 200);
  if (!saiu()) resultado(g);
}
function resultado(g) {
  const fim = g.phase === 'fim', nt = g.scores.length, a = mt(), sg = n => (n = +n || 0, n < 0 ? '−' + -n : String(n)), nm = t => { const l = lado(t); return l === 'Nossa dupla' ? 'Nós' : l === 'A outra dupla' ? 'Eles' : l; }; let h = '';
  if (nt === 2) {
    const b = 1 - a, L = (t, x, y, c = '') => `<tr class="${c}"><td>${t}</td><td>${sg(x)}</td><td>${sg(y)}</td></tr>`, cab = `<tr><th></th><th>${esc(nm(a))}</th><th>${esc(nm(b))}</th></tr>`; h = cab;
    if (g.game === 'buraco') { const x = g.res.det[a], y = g.res.det[b]; h += L('Cartas na mesa', x.mesa, y.mesa) + L('Canastras', x.can, y.can) + L('Batida', x.bat, y.bat) + L('Não pegou o morto', x.morto, y.morto) + L('Cartas na mão', x.mao, y.mao) + L('Nesta mão', x.total, y.total, 'tot'); }
    if (g.game === 'bisca') h += L('Pontos das vazas', g.pts[a], g.pts[b]); h += L('Placar', g.scores[a], g.scores[b], 'tot');
  } else { const o = g.scores.map((s, i) => ({ s, i })).sort((x, y) => y.s - x.s); h = `<tr><th></th>${g.game === 'bisca' ? '<th>Vazas</th>' : ''}<th>Placar</th></tr>` + o.map(x => `<tr class="${x.i === M.eu && !M.assiste ? 'tot' : ''}"><td>${esc(quem(x.i))}</td>${g.game === 'bisca' ? `<td>${sg(g.pts[x.i])}</td>` : ''}<td>${sg(x.s)}</td></tr>`).join(''); }
  const venc = t => { const l = lado(t); return l === 'Você' ? 'Você ganhou' : l + ' ganhou'; }, bat = p => p === M.eu && !M.assiste ? 'Você bateu!' : quem(p) + ' bateu';
  const t = fim ? venc(g.win) + ' a partida' : g.game === 'buraco' ? (g.res.bat === null ? 'O monte acabou' : bat(g.res.bat)) : g.game === 'bisca' ? (g.res.win < 0 ? 'Empate' : venc(g.res.win) + ' esta') : g.game === 'pife' ? bat(g.res.bat) : 'Fim da mão';
  folha(t, `<table>${h}</table>${g.game === 'bisca' && g.res.capote ? '<p>Capote: um lado ficou abaixo de 30, então valeu 2.</p>' : ''}` + (M.assiste ? bots([['linha', 'Ver a mesa', 'fecha']]) : fim ? bots([['ouro', 'Revanche', 'revanche'], ['linha', M.net === Solo ? 'Escolher outro jogo' : 'Voltar para a sala', 'verSala']]) : bots([['ouro', 'Dar a próxima mão', 'proxima'], ['linha', 'Ver a mesa', 'fecha']]))); M.fl = 'fim';
}

/* ================= conversa e reações ================= */
const falas = [];
$('falaBt').onclick = () => {
  $('naoLidas').hidden = true; if (M.assiste) { explica('Sente-se à mesa para conversar.'); return; }
  folha('Falar com a mesa', `<div class="emos">${T.emojis.map(e => `<button data-e="${e}">${e}</button>`).join('')}</div><h3>Jogar em alguém da mesa</h3><div class="emos q">${T.voa.map(([e, n]) => `<button data-v="${e}">${e}<small>${n}</small></button>`).join('')}</div><h3>Frases</h3><div class="fr">${T.frases.map(f => `<button class="bt" data-f="${esc(f)}">${esc(f)}</button>`).join('')}</div>` + (M.net !== Solo ? `<form id="falaF"><input id="falaTx" maxlength="120" autocomplete="off" placeholder="Escreva uma mensagem" aria-label="Mensagem"><button class="bt ouro">Enviar</button></form><div class="conv" id="conv">${falas.map(linhaFala).join('')}</div>` : ''));
  const f = $('falaF'); if (f) f.onsubmit = e => { e.preventDefault(); const v = $('falaTx').value.trim(); if (v) { falar(v); fechaFolha(); } }; const c = $('conv'); if (c) c.scrollTop = 1e6;
};
const linhaFala = m => `<p><b>${esc(m.n)}:</b> ${esc(m.x)}</p>`, anota = (n, x) => { falas.push({ n, x }); if (falas.length > 40) falas.shift(); };
function falar(x) { balao(M.eu, x); anota('Você', x); M.net.diz('frase', x); }
function reagir(k, x) { let al = null; if (k === 'voa') { const o = M.s.lug.map((_, i) => i).filter(i => i !== M.eu); al = M.g.duplas ? o.filter(i => time(M.g, i) !== mt())[0] : o[Math.floor(Math.random() * o.length)]; } mostraReacao(M.eu, k, x, al); M.net.diz(k, x); }
function mostraReacao(l, k, x, al) { if (!naMesa()) { toast(`${perfil(l).nome}: ${x}`); return; } if (k === 'voa' && T.voa.some(v => v[0] === x)) voa(l, x, al === null || al === undefined ? (M.g.duplas && time(M.g, l) === mt() ? (l + 1) % M.g.n : M.eu) : al); else if (T.emojis.includes(x)) balao(l, x, true); }
function balao(l, x, em) {
  if (!naMesa()) { toast(`${perfil(l).nome}: ${x}`); return; } const p = areas.gente && areas.gente[l], W = $('tampo').clientWidth; if (!p) return; const d = document.createElement('div'); d.className = 'balao' + (em ? ' em' : ''); d.textContent = x;
  if (p.x > W * .6) { d.style.right = W - p.x + 24 + 'px'; d.style.transformOrigin = '100% 50%'; } else { d.style.left = p.x + 24 + 'px'; d.style.transformOrigin = '0 50%'; } if (l === M.eu) d.style.bottom = `calc(100% - ${p.y - 6}px)`; else d.style.top = p.y + 4 + 'px';
  $('efeitos').append(d); som('plop'); setTimeout(() => d.remove(), 3400);
}
function voa(l, x, al) {
  const a = areas.gente && areas.gente[l], b = areas.gente && areas.gente[al]; if (!a || !b || l === al) return; if (calmo) { balao(l, x, true); return; }
  const W = $('tampo').clientWidth, d = document.createElement('div'); d.className = 'voa'; d.textContent = x; $('efeitos').append(d); const cx = Math.abs(a.x - b.x) < 60 ? W * .62 : (a.x + b.x) / 2, my = (a.y + b.y) / 2 - (Math.abs(a.x - b.x) < 60 ? 0 : 70), P = t => { const u = 1 - t; return [u * u * a.x + 2 * u * t * cx + t * t * b.x, u * u * a.y + 2 * u * t * my + t * t * b.y]; };
  d.animate(Array.from({ length: 13 }, (_, i) => { const t = i / 12, [px, py] = P(t); return { transform: `translate(${px - 26}px,${py - 26}px) rotate(${t * 720}deg) scale(${1 + Math.sin(t * 3.14) * .7})` }; }), { duration: 820, easing: 'linear' }).onfinish = () => {
    d.remove(); som('plop'); const alvo = $('gente').children[al]; if (alvo) alvo.firstChild.animate([{ transform: 'none' }, { transform: 'translate(-7px,3px) rotate(-9deg)' }, { transform: 'translate(7px,-2px) rotate(7deg)' }, { transform: 'none' }], { duration: 320 }); if (al === M.eu) { vibra(50); if (x === '💣' || x === '🥊') treme(1.4); }
    const g = document.createElement('div'); g.className = 'voa'; g.textContent = x === '💣' ? '💥' : x; $('efeitos').append(g); const t = `translate(${b.x - 26}px,${b.y - 26}px) `; g.animate([{ transform: t + 'scale(1)' }, { transform: t + 'scale(2.100,1.600)', offset: .12 }, { transform: t + 'scale(1.800,1.500)', offset: .7, opacity: 1 }, { transform: t + 'translateY(24px) scale(1.800,1.700)', opacity: 0 }], { duration: 1500 }).onfinish = () => g.remove();
    for (let i = 0; i < 7; i++) { const s = document.createElement('div'); s.className = 'voa'; s.textContent = x === '💣' ? '🔥' : x; s.style.fontSize = '20px'; $('efeitos').append(s); const an = i / 7 * 6.28, r = 46 + Math.random() * 34, t2 = (q, z) => `translate(${b.x - 10 + Math.cos(an) * r * q}px,${b.y - 10 + Math.sin(an) * r * q + q * 14}px) rotate(${q * 200}deg) scale(${z})`; s.animate([{ transform: t2(0, 1) }, { transform: t2(1, .3), opacity: 0 }], { duration: 750, easing: 'ease-out' }).onfinish = () => s.remove(); }
  };
}

/* ================= trocar de tela ================= */
let trava = null; const acordado = async liga => { try { if (liga && !trava && navigator.wakeLock) { trava = await navigator.wakeLock.request('screen'); trava.addEventListener('release', () => { trava = null; }); } else if (!liga && trava) { const t = trava; trava = null; t.release(); } } catch (e) { trava = null; } };
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && naMesa()) acordado(true); });
function abreMesa() { $('salao').hidden = true; $('jogo').hidden = false; M.barraH = M.zh = M.mh = M.ph = null; $('toast').classList.remove('on'); fechaFolha(); scrollTo(0, 0); acordado(true); }
function fechaMesa() { if (!naMesa()) return; $('jogo').hidden = true; $('salao').hidden = false; for (const e of els.values()) e.remove(); els.clear(); $('efeitos').innerHTML = ''; M.g = null; M.rid = null; M.ass = ''; M.fila = []; M.pula = true; if (M.acorda) M.acorda(); document.title = 'Salão de cartas'; acordado(false); scrollTo(0, 0); }
function mostraSala() { fechaMesa(); $('cInicio').hidden = $('cJogo').hidden = true; $('cSala').hidden = false; salaDeEspera(); }
function mostraInicio() { fechaMesa(); $('cInicio').hidden = $('cJogo').hidden = false; $('cSala').hidden = true; M.fora = true; inicio(); }
function deixar() { const n = M.net; M.net = null; M.s = null; if (n) n.sair(); if (n !== Solo) G.poe('sala', null); mostraInicio(); }

/* ================= salão ================= */
$('leque').innerHTML = [9, 10, 11, 12, 0].map((i, k) => mini(i, 92).replace('style="', `style="transform:rotate(${(k - 2) * 15}deg);`)).join('');
$('avatares').innerHTML = T.avatares.map(a => `<button class="ficha" data-av="${a}" aria-label="Avatar ${a}">${a}</button>`).join('');
const NIVEL = [[1, 'Tranquilo'], [2, 'Esperto'], [3, 'Craque']], NIVELD = { 1: 'Erra bastante e deixa jogos passarem. Bom para aprender.', 2: 'Joga direito, mas comete alguns erros.', 3: 'Aproveita quase tudo e guarda o que você precisa.' }, TEMPO = [[0, 'Sem'], [20, '20 s'], [45, '45 s'], [90, '90 s']], tempoD = v => v ? 'Jogar rápido dá mais tempo na próxima vez; deixar acabar tira.' : 'Cada pessoa joga no seu ritmo.';
const servem = j => Object.keys(Sala.FORMAS).filter(f => !Sala.FORMAS[f].so || Sala.FORMAS[f].so(j)), comN = (c) => { const f = Motor.jogos[c.jogo].formatos; return c.forma === 'solo' ? f : c.forma === 'cheia' ? f.filter(n => n > 2) : []; };
const nDe = c => { const f = comN(c), v = c.n[c.jogo + c.forma]; return f.includes(v) ? v : c.forma === 'solo' ? 2 : f[f.length - 1] || 2; }, optsDe = c => Object.assign({}, Motor.jogos[c.jogo].padrao, c.opts[c.jogo]), cfgDe = c => ({ jogo: c.jogo, forma: c.forma, n: nDe(c), opts: optsDe(c), nivel: c.nivel, relogio: c.relogio, queda: c.queda, publica: c.publica });
function desenhoForma(f) { const P = { solo: 'hb', um: 'hh', dupla: 'hbhb', cruzada: 'hhbb', cheia: 'hhhhhh' }[f], n = P.length; return `<svg viewBox="0 0 58 40" aria-hidden="true"><ellipse cx="29" cy="20" rx="17" ry="10" fill="currentColor" opacity=".18"/>${[...P].map((t, i) => { const a = Math.PI / 2 - i / n * 6.283, x = 29 + Math.cos(a) * 23, y = 20 + Math.sin(a) * 15; return t === 'h' ? `<circle cx="${x}" cy="${y}" r="4.600" fill="currentColor"/>` : `<circle cx="${x}" cy="${y}" r="3.900" fill="none" stroke="currentColor" stroke-width="1.500" stroke-dasharray="2.400 1.800"/>`; }).join('')}</svg>`; }
let C = pref.cfg, alvoC = 'novo';
function blocoVaria() {
  const o = optsDe(C), ns = comN(C), on = C.forma !== 'solo'; let h = ''; if (ns.length > 1) h += seg('n', C.forma === 'solo' ? 'Lugares na mesa' : 'Quantas pessoas', ns.map(n => [n, n]), nDe(C));
  h += seg('nivel', 'Nível dos bots', NIVEL, C.nivel, NIVELD[C.nivel]); h += seg('relogio', 'Tempo por jogada', TEMPO, C.relogio, tempoD(C.relogio));
  for (const [k, t, vs, ex] of T.opcoes[C.jogo]) if (!(k === 'bater' && o.modo === 'stbl')) h += seg('o.' + k, t, vs, o[k], ex && ex[o[k]]);
  if (on) h += seg('queda', 'Se alguém cair da conexão', [['bot', 'Bot joga na vez'], ['espera', 'Partida espera']], C.queda, 'O lugar fica guardado nos dois casos.'); if (on && N.lista && alvoC === 'novo') h += seg('publica', 'Quem encontra a sala', [[true, 'Aparece na lista'], [false, 'Só com código']], C.publica); return h;
}
function montaJogo(el, c, alvo) {
  C = c; alvoC = alvo; el.innerHTML = `${alvo === 'novo' ? '<h2>Escolha o jogo</h2>' : ''}<div class="jogos">${Object.entries(T.jogos).map(([k, j]) => `<button type="button" class="jogoT" data-j="${k}" aria-pressed="${k === c.jogo}"><span class="trio">${j.cartas.map((x, i) => mini(x, 42).replace('style="', `style="left:${i * 20}px;transform:rotate(${(i - 1) * 10}deg);`)).join('')}</span><b>${j.nome}</b><small>${j.resumo}</small></button>`).join('')}</div><h2>${alvo === 'novo' ? 'Com quem você vai jogar?' : 'Formação'}</h2><div class="formas"></div><div class="opcoes"></div><button type="button" class="bt ouro grande" data-vai></button>${alvo === 'novo' ? '<button type="button" class="bt linha" id="retomar" hidden></button>' : ''}`; montaForma(el);
}
function montaForma(el) { const l = servem(C.jogo).filter(f => alvoC === 'novo' || f !== 'solo'); if (!l.includes(C.forma)) C.forma = l[0]; el.querySelector('.formas').innerHTML = l.map(f => `<button type="button" class="formaT" data-fo="${f}" aria-pressed="${f === C.forma}">${desenhoForma(f)}<span><b>${T.formas[f][0]}</b><small>${T.formas[f][1]}</small></span></button>`).join(''); montaVaria(el); }
function montaVaria(el) { el.querySelector('.opcoes').innerHTML = blocoVaria(); el.querySelector('[data-vai]').textContent = alvoC === 'sala' ? 'Usar nesta sala' : C.forma === 'solo' ? 'Dar as cartas' : 'Criar sala'; retomada(); }
function cliqueMonta(el, e) {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.j) { C.jogo = d.j; el.querySelectorAll('.jogoT').forEach(x => x.setAttribute('aria-pressed', x === b)); montaForma(el); } else if (d.fo) { C.forma = d.fo; el.querySelectorAll('.formaT').forEach(x => x.setAttribute('aria-pressed', x === b)); montaVaria(el); }
  else if (d.seg) { const v = d.val === 'true' ? true : d.val === 'false' ? false : isNaN(d.val) ? d.val : +d.val, k = d.seg; let ex; if (k === 'n') C.n[C.jogo + C.forma] = v; else if (k.startsWith('o.')) { const q = k.slice(2); C.opts[C.jogo] = Object.assign({}, C.opts[C.jogo], { [q]: v }); const def = T.opcoes[C.jogo].find(x => x[0] === q); ex = def[3] && def[3][v]; if (q === 'modo') { const tinha = !!el.querySelector('[data-seg="o.bater"]'); if (tinha !== (v !== 'stbl')) { mexeSeg(b, ex); setTimeout(() => montaVaria(el), 380); if (alvoC === 'novo') salvaPref(); return; } } } else { C[k] = v; ex = k === 'nivel' ? NIVELD[v] : k === 'relogio' ? tempoD(v) : null; } mexeSeg(b, ex); som('carta'); }
  else if ('vai' in d) { if (alvoC === 'sala') { const c = cfgDe(C); fechaFolha(); pedir({ t: 'config', cfg: c }); } else comecar(); return; } else return; if (alvoC === 'novo') salvaPref();
}
$('monta').addEventListener('click', e => { if (e.target.closest('#retomar')) { M.net = Solo; M.visto = null; if (!Solo.retoma()) { M.net = null; retomada(); } return; } C = pref.cfg; alvoC = 'novo'; cliqueMonta($('monta'), e); });
function retomada() { const r = $('retomar'); if (!r) return; const s = G.le('solo', null), ok = s && s.st && s.st.phase !== 'fim' && Motor.jogos[s.jogo]; r.hidden = !ok; if (ok) r.textContent = 'Continuar a partida de ' + T.jogos[s.jogo].nome.toLowerCase(); }
const eu = () => ({ nome: pref.nome || 'Jogador', av: pref.av });
async function comecar() {
  if (C.forma === 'solo') { M.net = Solo; M.visto = null; Solo.comeca(cfgDe(C), eu()); return; } if (!podeOnline()) return; if (!pref.nome) { pedeNome(comecar); return; }
  const b = $('monta').querySelector('[data-vai]'); b.disabled = true; b.textContent = 'Abrindo a sala…'; try { M.net = N; M.visto = null; const c = await N.criar(cfgDe(C), eu()); G.poe('sala', c); } catch (e) { M.net = null; explica(e.message); } b.disabled = false; montaVaria($('monta'));
}
function podeOnline() { const m = N.falhou === 'local' ? 'Para jogar online, abra o jogo pelo link. Aqui dá para jogar sozinho contra bots.' : N.falhou === 'semdb' ? 'Para jogar online neste link, entre na sua conta Claude e abra a página de novo.' : N.escreve === false ? 'Neste link você só pode assistir. Peça a quem criou a página para convidar o seu e-mail como Editor.' : N.falhou === 'caiu' ? 'A ligação caiu. Abra a página de novo; a partida está guardada.' : !N.pronto ? 'Ainda estou conectando. Tente em alguns segundos.' : ''; if (m) explica(m); return !m; }
function pedeNome(f) { folha('Como quer aparecer?', '<form id="nF" class="cod"><div><input id="nT" maxlength="14" autocomplete="off" placeholder="Seu nome" aria-label="Seu nome"><button class="bt ouro">Pronto</button></div></form>'); $('nT').style.textTransform = 'none'; $('nT').style.letterSpacing = '0'; $('nT').focus(); $('nF').onsubmit = e => { e.preventDefault(); const v = $('nT').value.trim(); if (!v) return; pref.nome = v; $('nome').value = v; salvaPref(); fechaFolha(); f(); }; }
async function entrar(cod) { cod = cod.trim().toUpperCase(); if (!/^[A-Z]{4}$/.test(cod)) { explica('O código da sala tem 4 letras.'); return; } if (!podeOnline()) return; const a = M.net; try { M.net = N; M.visto = null; $('estado').textContent = `Procurando a sala ${cod}…`; await N.entrar(cod); G.poe('sala', cod); } catch (e) { M.net = a === N ? null : a; explica(e.message); inicio(); } }
$('codF').onsubmit = e => { e.preventDefault(); entrar($('cod').value); };
$('salas').onclick = e => { const b = e.target.closest('[data-cod]'); if (b) entrar(b.dataset.cod); };
function inicio() {
  if (naMesa() || !$('cSala').hidden) return; $('avatarBt').textContent = pref.av; retomada(); const g = G.le('sala', null), S = T.jogos;
  $('estado').textContent = N.falhou === 'local' ? 'O jogo online funciona pelo link. Aqui dá para jogar sozinho contra bots.' : N.falhou === 'semdb' ? 'Para criar ou entrar em salas neste link, entre na sua conta Claude.' : N.falhou === 'caiu' ? 'A ligação caiu. Abra a página de novo; a partida está guardada.' : N.escreve === false ? 'Neste link você só pode assistir. Para jogar, peça o convite como Editor.' : N.tipo === 'servidor' && !N.ligado ? 'Conectando ao salão. Se ele estava dormindo, pode levar um minuto.' : N.lento ? 'Está demorando para conectar. Veja se a internet está boa.' : !N.pronto ? 'Conectando…' : N.tipo === 'direto' ? 'Crie uma sala e mande o código, ou digite o código que você recebeu.' : '';
  const volta = g && M.net !== N ? `<button class="salaI" data-cod="${esc(g)}"><b>${esc(g)}</b><span>Sua sala. O lugar está guardado.</span><span class="bt ouro" style="flex:none;display:grid;place-items:center">Voltar</span></button>` : '', l = (M.lista || []).filter(s => s.cod !== g);
  $('salas').innerHTML = volta || l.length || N.lista ? `<div class="salaL">${volta}${N.lista && N.pronto ? `<h3>Salas abertas</h3>${l.length ? l.map(s => `<button class="salaI" data-cod="${esc(s.cod)}"><b>${esc(s.cod)}</b><span>${S[s.jogo] ? S[s.jogo].nome : ''} · ${esc(s.gente.map(p => p.nome).join(', '))}<br>${s.jogando ? 'Jogando agora' : s.livres ? `${+s.livres} ${s.livres === 1 ? 'lugar livre' : 'lugares livres'}` : 'Mesa completa'}${s.bots ? `, ${+s.bots} ${s.bots === 1 ? 'bot' : 'bots'}` : ''}</span></button>`).join('') : '<p class="estado">Nenhuma sala aberta agora. Crie a primeira.</p>'}` : ''}</div>` : '';
}
let lt = 0; async function buscaSalas() { clearTimeout(lt); if (N.lista && N.pronto && N.ligado !== false && !naMesa() && $('cSala').hidden && document.visibilityState === 'visible') { try { M.lista = await N.lista(); inicio(); } catch (e) { /* tenta na próxima */ } } lt = setTimeout(buscaSalas, N.tipo === 'link' ? 25000 : 6000); }

/* ---------- sala de espera ---------- */
function salaDeEspera() {
  const s = M.s; if (!s || !naSala()) return; const dp = s.jogo !== 'pife' && !(s.jogo === 'bisca' && s.lug.length === 3) && s.lug.length > 2, livres = s.lug.filter(l => l.t === 'x').length, jogando = s.st && s.st.phase !== 'fim', J0 = T.jogos[s.jogo], o = s.opts;
  const det = [T.formas[s.forma][0], ...T.opcoes[s.jogo].filter(([k]) => !(k === 'bater' && o.modo === 'stbl')).map(([k, t, vs]) => { const v = vs.find(x => x[0] === o[k]); return v ? `${t.toLowerCase()} ${String(v[1]).toLowerCase()}` : ''; }), s.relogio ? `${s.relogio} s por jogada` : 'sem relógio', s.lug.some(l => l.t === 'b') || livres ? 'bots no nível ' + NIVEL[s.nivel - 1][1].toLowerCase() : ''].filter(Boolean).join(' · ');
  const lugar = (l, i) => { const cf = dp ? CORES[i % 2] : CORES[i % 8], eu = i === s.eu; if (l.t === 'x') return `<div class="lugar vazio" style="--cf:${cf}">Lugar livre${s.eu < 0 || !jogando ? `<button class="bt ouro" data-sen="${i}">${s.eu < 0 ? 'Sentar aqui' : 'Mudar para cá'}</button>` : ''}${s.souDono ? `<button class="bt linha" data-bot="${i}">Pôr um bot</button>` : ''}</div>`; return `<div class="lugar${l.vivo ? '' : ' fora'}" style="--cf:${cf}"><span class="ficha">${esc(l.av)}</span>${esc(l.nome)}<small>${eu ? 'Você' : l.t === 'b' ? 'Bot' : l.vivo ? 'Na sala' : 'Caiu, lugar guardado'}${l.dono ? ', criou a sala' : ''}</small>${l.t === 'b' && s.souDono && !jogando ? `<button class="bt linha" data-tira="${i}">Tirar bot</button>` : ''}${l.t === 'b' && s.eu < 0 && (jogando || !livres) ? `<button class="bt ouro" data-sen="${i}">Entrar aqui</button>` : ''}</div>`; };
  const h = `<div class="codigo"><div><small>Código da sala</small><b>${esc(s.cod)}</b></div><div class="par" style="flex:1 1 200px"><button class="bt ouro" data-a="convida">Convidar</button>${N.tipo === 'link' ? '<claude-share hidden><button class="bt linha">Dar acesso</button></claude-share>' : ''}</div></div>
<div><h2>${J0.nome}</h2><p class="estado" style="margin-top:6px">${esc(det)}</p></div>${dp ? '<p class="estado">As cores mostram os times. Quem está frente a frente joga junto.</p>' : ''}<div class="lugares">${s.lug.map(lugar).join('')}</div>
${jogando ? '<button class="bt ouro grande" data-a="volta">Ir para a mesa</button>' : s.eu < 0 ? '<p class="estado">Escolha um lugar para sentar.</p>' : `<button class="bt ouro grande" data-a="comeca">${livres && s.souDono ? 'Completar com bots e começar' : livres ? `Esperando ${livres === 1 ? 'mais 1 pessoa' : `mais ${livres} pessoas`}` : 'Dar as cartas'}</button>`}
<div class="par">${s.souDono && !jogando ? '<button class="bt linha" data-a="troca">Trocar jogo ou regras</button>' : ''}<button class="bt linha" data-a="regrasS">Como se joga</button><button class="bt linha" data-a="placar">Placar</button><button class="bt linha" data-a="sairS">Sair da sala</button></div>`;
  if (h !== M.sh) { M.sh = h; $('sala').innerHTML = h; }
}
const naSala = () => !$('cSala').hidden;
async function sentar(i) { if (!pref.nome) { pedeNome(() => sentar(i)); return; } await pedir({ t: 'sentar', i, ...eu() }); }
$('sala').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset, s = M.s; if (d.sen) sentar(+d.sen); else if (d.bot) pedir({ t: 'botar', i: +d.bot }); else if (d.tira) pedir({ t: 'tirar', i: +d.tira });
  else ({ convida, volta() { M.visto = null; receber(s); }, comeca() { const l = s.lug.filter(x => x.t === 'x').length; if (l && !s.souDono) explica(`Ainda ${l === 1 ? 'falta 1 pessoa' : `faltam ${l} pessoas`}. Quem criou a sala também pode completar com bots.`); else pedir({ t: 'comecar' }); }, regrasS() { regras(s.jogo); }, placar: historico,
    troca() { const c = { jogo: s.jogo, forma: s.forma, n: { [s.jogo + s.forma]: s.opts.n }, opts: { [s.jogo]: { ...s.opts } }, nivel: s.nivel, relogio: s.relogio, queda: s.queda, publica: s.publica }; folha('Jogo e regras', '<div id="mS" style="display:grid;gap:14px"></div>'); montaJogo($('mS'), c, 'sala'); $('mS').onclick = e => { e.stopPropagation(); cliqueMonta($('mS'), e); }; },
    async sairS() { if (s.eu >= 0 && !N.casa) await pedir({ t: 'levantar' }); $('cSala').hidden = true; deixar(); } }[d.a] || (() => {}))();
};
async function convida() {
  const s = M.s, link = N.tipo === 'link' ? '' : location.href.split('#')[0] + '#sala-' + s.cod.toLowerCase(), tx = `Vem jogar ${T.jogos[s.jogo].nome.toLowerCase()} comigo! Sala ${s.cod}`;
  if (link && navigator.share) { try { await navigator.share({ title: 'Salão de cartas', text: tx, url: link }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(link ? `${tx}\n${link}` : s.cod); toast(link ? 'Convite copiado. É só colar na conversa.' : `Código ${s.cod} copiado. A outra pessoa abre este mesmo link e digita o código.`, 5200); } catch (e) { folha('Convide com este código', `<p style="font:400 54px/1.100 Limelight,serif">${esc(s.cod)}</p><p style="overflow-wrap:anywhere">${esc(link)}</p>`); }
}

/* ---------- perfil e botões ---------- */
$('nome').value = pref.nome; let ntm; const mudaPerfil = () => { if (M.net === N && M.s && M.s.eu >= 0) pedir({ t: 'perfil', ...eu() }); };
$('nome').oninput = e => { pref.nome = e.target.value.trim(); salvaPref(); clearTimeout(ntm); ntm = setTimeout(mudaPerfil, 700); };
$('avatarBt').onclick = () => { $('avatares').hidden = !$('avatares').hidden; };
$('avatares').onclick = e => { const b = e.target.closest('[data-av]'); if (!b) return; pref.av = b.dataset.av; salvaPref(); $('avatares').hidden = true; $('avatarBt').textContent = pref.av; mudaPerfil(); };
$('regrasL').onclick = () => regras(pref.cfg.jogo); $('ajustesL').onclick = ajustes;

/* ---------- ligação ---------- */
const ao = net => ({
  estado() { if (M.net === N && net === N && naMesa()) { $('rede').hidden = N.ligado !== false && N.falhou !== 'caiu'; $('rede').textContent = N.falhou === 'caiu' ? 'A ligação caiu. Abra a página de novo.' : N.tipo === 'direto' && !N.casa ? 'Sem ligação com quem criou a sala. Tentando voltar…' : 'Sem conexão. Voltando…'; } inicio(); if (N.pronto && !M.lista) buscaSalas(); },
  sala(s) { if (M.net !== net) { if (net !== N || M.net) return; M.net = N; } if (net === N) G.poe('sala', s.cod); const p = M.s && M.s.eu; if (naSala() && s.st && s.st.phase !== 'fim' && M.s && s.eu < 0 && p < 0) { M.s = s; salaDeEspera(); if (!M.viuJogo) { M.viuJogo = 1; receber(s); } return; } if (!naMesa() && $('cSala').hidden) { $('cInicio').hidden = $('cJogo').hidden = true; } receber(s); $('rede').hidden = true; },
  diz(l, k, x, al) { if (M.net !== net || !M.s || !M.s.lug[l]) return; if (k === 'frase') { balao(l, x); anota(perfil(l).nome, x); if ($('folha').hidden) $('naoLidas').hidden = false; } else mostraReacao(l, k, x, al); },
  fora(m) { if (M.net === N) { M.net = null; M.s = null; mostraInicio(); } explica(m); }
});
Solo.ao = ao(Solo); N.ao = ao(N);

/* ---------- aparência ---------- */
const mq = matchMedia('(prefers-color-scheme:light)');
function vestir() { const r = document.documentElement, t = pref.tema !== 'auto' ? pref.tema : r.dataset.theme === 'light' ? 'claro' : r.dataset.theme === 'dark' ? 'escuro' : mq.matches ? 'claro' : 'escuro'; if (r.dataset.modo !== t) { r.dataset.modo = t; const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = t === 'claro' ? '#efe2cb' : '#2a0d10'; } r.dataset.mesa = pref.mesa; r.dataset.cores = pref.cores; }
mq.addEventListener('change', vestir); new MutationObserver(vestir).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
(function feltro() { const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d'), d = x.createImageData(96, 96); for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() < .5 ? 0 : 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = Math.random() * 15; } x.putImageData(d, 0, 0); document.documentElement.style.setProperty('--ruido', `url(${c.toDataURL()})`); })();
new ResizeObserver(() => { if (M.g && naMesa() && !M.dist) desenhar({ sem: true }); }).observe($('tampo'));
vestir(); montaJogo($('monta'), pref.cfg, 'novo'); inicio();
const hs = () => { const m = /^#sala-([a-z]{4})$/i.exec(location.hash); return m && m[1].toUpperCase(); }; N.cod = hs() || (N.tipo === 'direto' && G.le('casa', null) ? G.le('casa', null).cod : G.le('sala', null)); addEventListener('hashchange', () => { const c = hs(); if (c && !(M.s && M.net === N && M.s.cod === c)) entrar(c); }); N.iniciar(); buscaSalas();
if ('serviceWorker' in navigator && !(window.claude && window.claude.use) && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {});
if (window.__teste) window.__mesa = { M, N, Solo, jogar, pedir, receber, posicoes: () => pos };
})();
