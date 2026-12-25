/* Sala: quem está sentado, a partida e os pedidos que cada um pode fazer. Função pura, usada igual no servidor, no link e no modo sozinho. */
(function (root) {
'use strict';
const { jogos, cp, visao } = root.Motor || require('./engine.js');
const erro = m => { throw new Error(m); };
const LET = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const codigo = () => Array.from({ length: 4 }, () => LET[Math.floor(Math.random() * LET.length)]).join('');
const texto = (s, n) => String(s === undefined || s === null ? '' : s).replace(/[<>&"'`\u0000-\u001f\u200b-\u200f\u2028-\u202e]/g, '').trim().slice(0, n);
const BOTS = ['Dona Zefa', 'Seu Nico', 'Tia Lu', 'Beto', 'Nina', 'Zeca', 'Duda', 'Vó Cida'];

/* formações: x = lugar para uma pessoa, b = bot */
const FORMAS = {
  solo: { n: f => f, lug: n => ['x', ...Array(n - 1).fill('b')] },
  um: { n: () => 2, lug: () => ['x', 'x'] },
  dupla: { n: () => 4, lug: () => ['x', 'b', 'x', 'b'], so: j => jogos[j].formatos.includes(4) && j !== 'pife' },
  cruzada: { n: () => 4, lug: () => ['x', 'x', 'b', 'b'], so: j => jogos[j].formatos.includes(4) && j !== 'pife' },
  cheia: { n: f => f, lug: n => Array(n).fill('x') }
};
function ajustaCfg(c) {
  const jogo = jogos[c.jogo] ? c.jogo : 'buraco', J = jogos[jogo], forma = FORMAS[c.forma] && (!FORMAS[c.forma].so || FORMAS[c.forma].so(jogo)) ? c.forma : 'um', max = Math.max(...J.formatos), pedido = J.formatos.includes(c.n) ? c.n : max;
  const n = FORMAS[forma].n(pedido), opts = { n }; for (const k in J.valores) opts[k] = J.valores[k].includes((c.opts || {})[k]) ? c.opts[k] : J.padrao[k];
  return { jogo, forma, opts };
}
const botPara = lug => { const usados = lug.map(l => l.nome), livre = BOTS.filter(b => !usados.includes(b)); return { t: 'b', nome: livre[Math.floor(Math.random() * livre.length)] || 'Bot', av: '🤖' }; };
/* relógio da vez: quem joga na primeira metade ganha tempo para a próxima; quem estoura perde */
const TEMPOS = [0, 20, 45, 90], GANHA = 8000, PERDE = 10000, MINIMO = 12000;
const animacao = st => st.ev.some(e => e.t === 'deal') ? 3300 + Math.min(3600, st.hands.flat().length * 78) : st.ev.some(e => e.t === 'morto' || e.t === 'canastra' || e.t === 'pediu' || e.t === 'vaza') ? 1300 : 300;
const ativo = st => !!st && st.phase !== 'end' && st.phase !== 'fim';
const naVez = s => { const a = jogos[s.st.game].atores(s.st); const h = a.find(i => s.lug[i].t === 'h'); return h === undefined ? a[0] : h; };
function relogio(s, antes, agora, como, gasto) {
  const t = s.tempo, st = s.st; if (!t) return;
  if (!ativo(st)) { t.p = null; t.vez++; return; }
  const mesma = ativo(antes) && antes.rid === st.rid && (st.game === 'buraco' || st.game === 'pife') && antes.turn === st.turn && t.p !== null; if (mesma) return;
  t.nota = null;
  if (ativo(antes) && t.p !== null && t.base) {
    const i = t.p, d = t.saldo[i], e = gasto === undefined ? agora - t.desde : gasto;
    if (como === 'esgotou') { t.saldo[i] = Math.max(MINIMO, Math.min(d, t.base) - PERDE); t.nota = { i, d: (t.saldo[i] - d) / 1000 }; }
    else if (como === 'pessoa') { const x = e <= d / 2 ? Math.min(t.base * 2, d + GANHA) : d < t.base ? Math.min(t.base, d + 5000) : Math.max(t.base, d - 5000); t.saldo[i] = x; if (x > d && e <= d / 2) t.nota = { i, d: (x - d) / 1000 }; }
  }
  t.p = naVez(s); t.vez++; t.desde = agora + animacao(st);
}
const zera = s => { const base = (TEMPOS.includes(s.relogio) ? s.relogio : 45) * 1000; s.tempo = { base, saldo: s.lug.map(() => base), p: null, desde: 0, vez: ((s.tempo || {}).vez || 0) + 1, nota: null }; };

function montaLugares(cfg, antes) { const lug = []; for (const t of FORMAS[cfg.forma].lug(cfg.opts.n)) lug.push(t === 'b' ? botPara(lug.concat(antes || [])) : { t: 'x' }); return lug; }

function nova(cfg, dono, agora) {
  const c = ajustaCfg(cfg), s = { cod: cfg.cod || codigo(), v: 1, ...c, queda: cfg.queda === 'espera' ? 'espera' : 'bot', nivel: [1, 2, 3].includes(cfg.nivel) ? cfg.nivel : 1, relogio: TEMPOS.includes(cfg.relogio) ? cfg.relogio : 45, tempo: null, publica: cfg.publica !== false, dono: dono.tk, st: null, undo: [], placar: {}, criada: agora, mexida: agora };
  s.lug = montaLugares(c); const i = s.lug.findIndex(l => l.t === 'x'); s.lug[i] = { t: 'h', tk: dono.tk, nome: texto(dono.nome, 14) || 'Jogador', av: texto(dono.av, 8) }; return s;
}
const lugarDe = (s, tk) => s.lug.findIndex(l => l.t === 'h' && l.tk === tk);
const emJogo = s => !!s.st && s.st.phase !== 'fim';

function pedir(S, tk, p, agora, gasto) {
  const s = cp(S), i = lugarDe(s, tk), J = s.st && jogos[s.st.game], souDono = s.dono === tk; s.v++; s.mexida = agora;
  const sentado = () => { if (i < 0) erro('Sente-se à mesa primeiro.'); };
  const soDono = () => { if (!souDono) erro('Só quem criou a sala pode mudar isso.'); };
  const semJogo = () => { if (emJogo(s)) erro('Espere a partida acabar.'); };
  const avanca = (st, como) => { s.st = st; relogio(s, S.st, agora, como, gasto); if (st.phase === 'fim' && S.st.phase !== 'fim') { const q = s.placar[s.jogo] && s.placar[s.jogo].length === st.scores.length ? s.placar[s.jogo] : Array(st.scores.length).fill(0); q[st.win]++; s.placar[s.jogo] = q; } };
  switch (p.t) {
    case 'sentar': {
      const l = s.lug[p.i]; if (!l) erro('Esse lugar não existe.'); if (i === p.i) return S;
      if (l.t === 'h') erro('Alguém já está sentado aí.');
      if (l.t === 'b' && !emJogo(s) && i < 0 && s.lug.some(x => x.t === 'x')) erro('Esse lugar é de um bot. Escolha um lugar livre.');
      if (i >= 0) { if (emJogo(s)) erro('Não dá para trocar de lugar no meio da partida.'); s.lug[p.i] = s.lug[i]; s.lug[i] = l; }
      else s.lug[p.i] = { t: 'h', tk, nome: texto(p.nome, 14) || 'Jogador', av: texto(p.av, 8) };
      if (lugarDe(s, s.dono) < 0) s.dono = tk; break;
    }
    case 'levantar': sentado(); s.lug[i] = emJogo(s) ? botPara(s.lug) : { t: 'x' }; if (souDono) { const o = s.lug.find(l => l.t === 'h'); s.dono = o ? o.tk : null; } break;
    case 'perfil': sentado(); s.lug[i].nome = texto(p.nome, 14) || 'Jogador'; s.lug[i].av = texto(p.av, 8); break;
    case 'botar': soDono(); if (!s.lug[p.i] || s.lug[p.i].t !== 'x') erro('Esse lugar não está livre.'); s.lug[p.i] = botPara(s.lug); break;
    case 'tirar': soDono(); semJogo(); if (!s.lug[p.i] || s.lug[p.i].t !== 'b') erro('Aí não tem bot.'); s.lug[p.i] = { t: 'x' }; break;
    case 'config': {
      soDono(); semJogo(); const c = ajustaCfg({ jogo: s.jogo, forma: s.forma, n: s.opts.n, opts: s.opts, ...p.cfg }), gente = s.lug.filter(l => l.t === 'h'), muda = c.forma !== s.forma || c.opts.n !== s.opts.n;
      if (muda) { const l = montaLugares(c); for (const g of gente) { let k = l.findIndex(x => x.t === 'x'); if (k < 0) k = l.findIndex(x => x.t === 'b'); if (k < 0) erro('Tem mais gente sentada do que lugares nessa formação.'); l[k] = g; } s.lug = l; }
      Object.assign(s, c); if (p.cfg && p.cfg.queda) s.queda = p.cfg.queda === 'espera' ? 'espera' : 'bot'; if (p.cfg && typeof p.cfg.publica === 'boolean') s.publica = p.cfg.publica; if (p.cfg && [1, 2, 3].includes(p.cfg.nivel)) s.nivel = p.cfg.nivel; if (p.cfg && TEMPOS.includes(p.cfg.relogio)) s.relogio = p.cfg.relogio; s.st = null; s.undo = []; break;
    }
    case 'comecar': sentado(); semJogo(); if (s.lug.some(l => l.t === 'x')) { if (!souDono) erro('Faltam pessoas. Quem criou a sala pode completar com bots.'); s.lug.forEach((l, k) => { if (l.t === 'x') s.lug[k] = botPara(s.lug); }); } s.st = jogos[s.jogo].novo(s.opts); s.undo = []; zera(s); relogio(s, null, agora); break;
    case 'jogar': {
      sentado(); if (!s.st) erro('A partida ainda não começou.'); const a = p.a || {};
      if (a.t === 'next') erro('Pedido inválido.');
      if (a.rid && a.rid !== s.st.rid) erro('Essa mão já acabou.');
      const antes = S.st; avanca(J.act(antes, i, a), 'pessoa');
      if (s.st.game === 'buraco' && (a.t === 'meld' || a.t === 'add') && !s.st.ev.some(e => e.t === 'morto' || e.t === 'bateu')) s.undo = S.undo.concat([antes]).slice(-6); else s.undo = []; break;
    }
    case 'desfazer': { sentado(); const u = s.undo.pop(); if (!u || !s.st || s.st.turn !== i) erro('Não há jogada para desfazer.'); u.ev = [{ t: 'desfez', p: i }]; s.st = u; break; }
    case 'proxima': sentado(); if (!s.st || s.st.phase !== 'end') erro('A mão ainda não acabou.'); if (p.rid && p.rid !== s.st.rid) return S; avanca(J.act(s.st, 0, { t: 'next' })); s.undo = []; break;
    case 'encerrar': sentado(); if (!souDono && s.lug.filter(l => l.t === 'h').length > 2) erro('Só quem criou a sala pode encerrar.'); s.st = null; s.undo = []; break;
    /* pedidos do condutor: bots e quem caiu */
    case 'piloto': { const a = s.st && J.atores(s.st).includes(p.i) && J.bot(visao(s.st, p.i), p.i, s.lug[p.i].t === 'b' ? s.nivel : 2); if (!a) erro('Sem jogada.'); avanca(J.act(S.st, p.i, a), 'bot'); s.undo = s.st.turn === S.st.turn ? s.undo : []; break; }
    /* o tempo acabou: compra se preciso e solta a carta menos útil (no truco, joga ou responde sem aumentar) */
    case 'esgotou': {
      if (!ativo(s.st) || !s.tempo || p.vez !== s.tempo.vez) return S; const q = s.tempo.p; let st = S.st;
      for (let k = 0; k < 3; k++) { const a = J.bot(visao(st, q), q, 2, true); if (!a) erro('Sem jogada.'); const ev = k ? st.ev : []; st = J.act(st, q, a); st.ev = ev.concat(st.ev); if (st.phase === 'end' || st.phase === 'fim' || a.t !== 'draw') break; }
      st.ev.unshift({ t: 'esgotou', p: q }); avanca(st, 'esgotou'); s.undo = []; break;
    }
    case 'segue': if (!s.st || s.st.phase !== 'end' || (p.rid && p.rid !== s.st.rid)) return S; avanca(J.act(s.st, 0, { t: 'next' })); s.undo = []; break;
    default: erro('Pedido desconhecido.');
  }
  return s;
}

/* quem deve agir sozinho agora, e daqui a quanto tempo. fora(i) = há quantos ms aquele lugar está sem ninguém conectado (0 = está na mesa) */
function condutor(s, fora, agora) {
  const g = s.st; if (!g || g.phase === 'fim') return null;
  if (!s.lug.some((l, i) => l.t === 'h' && !fora(i))) return null; // mesa vazia: espera alguém voltar
  const dist = g.ev.some(e => e.t === 'deal') ? animacao(g) : 0;
  if (g.phase === 'end') return { ms: g.game === 'truco' ? 4600 : 45000, p: { t: 'segue', rid: g.rid } };
  const at = jogos[g.game].atores(g), gente = at.filter(i => s.lug[i].t === 'h' && !fora(i));
  if (gente.length) { const t = s.tempo; if (!t || !t.base) return null; return { ms: Math.max(200, t.desde + t.saldo[t.p] - (agora || Date.now()) + 400), p: { t: 'esgotou', vez: t.vez } }; }
  const bot = at.find(i => s.lug[i].t === 'b'), peso = g.ev.some(e => e.t === 'morto' || e.t === 'canastra' || e.t === 'pediu') ? 1300 : g.ev.some(e => e.t === 'vaza') ? 1300 : 0;
  if (bot !== undefined) return { ms: 900 + dist + peso + Math.random() * 500, p: { t: 'piloto', i: bot } };
  if (s.queda !== 'bot') return null;
  const i = at[0], f = fora(i), t = s.tempo; if (t && t.base && f < 60000) return { ms: Math.max(1500, t.desde + t.saldo[t.p] - (agora || Date.now()) + 400), p: { t: 'esgotou', vez: t.vez } }; return { ms: Math.max(1500 + dist, 25000 - f), p: { t: 'piloto', i } };
}

function visaoSala(s, tk, vivo, agora) {
  const t = s.tempo, tempo = t && t.base && t.p !== null && ativo(s.st) ? { p: t.p, vez: t.vez, total: t.saldo[t.p], resta: t.desde + t.saldo[t.p] - (agora || Date.now()), base: t.base, nota: t.nota } : null;
  const eu = lugarDe(s, tk);
  return { cod: s.cod, v: s.v, jogo: s.jogo, forma: s.forma, opts: s.opts, queda: s.queda, nivel: s.nivel, relogio: s.relogio, tempo, publica: s.publica, souDono: s.dono === tk, eu, undo: s.st && s.st.turn === eu ? s.undo.length : 0, placar: s.placar,
    lug: s.lug.map((l, i) => l.t === 'x' ? { t: 'x' } : { t: l.t, nome: l.nome, av: l.av, vivo: l.t === 'b' || !!vivo(i), dono: l.t === 'h' && l.tk === s.dono }), st: s.st ? visao(s.st, eu) : null };
}
const resumo = (s, vivo) => ({ cod: s.cod, jogo: s.jogo, opts: s.opts, forma: s.forma, jogando: emJogo(s), total: s.lug.length, livres: s.lug.filter(l => l.t === 'x').length, bots: s.lug.filter(l => l.t === 'b').length, gente: s.lug.filter(l => l.t === 'h').map(l => ({ nome: l.nome, av: l.av })), vivos: s.lug.filter((l, i) => l.t === 'h' && vivo(i)).length, mexida: s.mexida });

root.Sala = { TEMPOS, nova, pedir, condutor, visaoSala, resumo, lugarDe, emJogo, codigo, texto, ajustaCfg, FORMAS };
if (typeof module !== 'undefined') module.exports = root.Sala;
})(typeof globalThis !== 'undefined' ? globalThis : this);
