/* Regras dos jogos. Funções puras: recebem um estado e devolvem outro. Sem tela, sem rede. */
(function (root) {
'use strict';

/* ---------- cartas ----------
   id 0..103: dois baralhos de 52. naipe 0 copas, 1 ouros, 2 espadas, 3 paus. valor 1 (ás) a 13 (rei). */
const rk = id => id % 13 + 1;
const su = id => Math.floor(id % 52 / 13);
const RN = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const SN = ['♥', '♦', '♠', '♣'];
const nome = id => RN[rk(id)] + SN[su(id)];
const cp = o => JSON.parse(JSON.stringify(o));
const erro = m => { throw new Error(m); };

function sorteio(n) {
  const c = root.crypto;
  if (c && c.getRandomValues) {
    const lim = Math.floor(4294967296 / n) * n, a = new Uint32Array(1);
    do c.getRandomValues(a); while (a[0] >= lim);
    return a[0] % n;
  }
  return Math.floor(Math.random() * n);
}
function embaralhar(a) {
  for (let i = a.length - 1; i > 0; i--) { const j = sorteio(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const baralho = n => Array.from({ length: n * 52 }, (_, i) => i);
const novoId = () => Math.floor(Math.random() * 1e9).toString(36);
const tira = (mao, ids) => {
  for (const id of ids) { const i = mao.indexOf(id); if (i < 0) erro('Essa carta não está na sua mão.'); mao.splice(i, 1); }
};
/* acaso fixo dentro da vez: o bot fraco "não vê" a mesma jogada até a vez acabar, em vez de sortear de novo a cada toque */
function acaso(g, p, ...x) { let h = 2166136261; const t = [g.rid, p, g.stock.length, (g.pile || []).length, (g.tricks || []).length, ...x].join('|'); for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; return (h >>> 0) / 4294967296; }

/* cadeiras e times: em dupla, cadeiras alternadas jogam juntas (0 e 2 contra 1 e 3) */
const time = (g, p) => g.duplas ? p % 2 : p;
const nTimes = g => g.duplas ? 2 : g.n;
const depoisDe = (g, p) => (p + 1) % g.n;
const doTime = (g, t) => Array.from({ length: g.n }, (_, p) => p).filter(p => time(g, p) === t);
const zeros = n => Array(n).fill(0);
function base(J, game, opts, ant, duplas) {
  const n = J.formatos.includes(opts.n) ? opts.n : J.formatos[0], dealer = ant ? (ant.dealer + 1) % n : sorteio(n), g = { game, n, duplas: duplas(n), opts: Object.assign({}, J.padrao, opts, { n }), rid: novoId(), round: ant ? ant.round + 1 : 1, dealer, turn: (dealer + 1) % n, res: null, win: null, ev: [{ t: 'deal' }] };
  g.scores = ant ? ant.scores : zeros(nTimes(g)); return g;
}
const dar = (d, n, k) => Array.from({ length: n }, () => d.splice(0, k));
function fecharMao(g, alvo) {
  const m = Math.max(...g.scores), l = g.scores.filter(x => x === m).length;
  g.phase = m >= alvo && l === 1 ? 'fim' : 'end';
  if (g.phase === 'fim') g.win = g.scores.indexOf(m);
}

/* ================= BURACO ================= */
const pontos = id => { const r = rk(id); return r === 1 ? 15 : r === 2 ? 10 : r <= 7 ? 5 : 10; };

/* Sequência: mesmo naipe, no máximo um coringa. O 2 do próprio naipe na posição dele é natural. */
function sequencia(ids) {
  const n = ids.length;
  if (n < 3 || n > 14) return null;
  const dois = ids.filter(i => rk(i) === 2), resto = ids.filter(i => rk(i) !== 2);
  if (!resto.length || dois.length > 2) return null;
  const s = su(resto[0]);
  if (resto.some(i => su(i) !== s)) return null;
  const ases = resto.filter(i => rk(i) === 1), meio = resto.filter(i => rk(i) > 2);
  if (ases.length > 2) return null;
  let melhor = null;
  for (let w = -1; w < dois.length; w++) for (let m = 0; m < (1 << ases.length); m++) {
    const pos = new Map(); let ok = true;
    const por = (p, id) => { if (pos.has(p)) ok = false; else pos.set(p, id); };
    meio.forEach(i => por(rk(i), i));
    ases.forEach((i, k) => por(m >> k & 1 ? 14 : 1, i));
    dois.forEach((i, k) => { if (k !== w) { if (su(i) !== s) ok = false; else por(2, i); } });
    if (!ok) continue;
    let lo = Math.min(...pos.keys()), hi = Math.max(...pos.keys());
    const vazios = hi - lo + 1 - pos.size;
    if (w < 0) { if (vazios) continue; }
    else if (vazios > 1) continue;
    else if (vazios === 1) { for (let p = lo; p <= hi; p++) if (!pos.has(p)) pos.set(p, dois[w]); }
    else if (hi < 14) pos.set(++hi, dois[w]);
    else if (lo > 1) pos.set(--lo, dois[w]);
    else continue;
    const r = { k: 'seq', ids: [...pos.keys()].sort((a, b) => a - b).map(p => pos.get(p)), clean: w < 0, w: w < 0 ? null : dois[w] };
    if (!melhor || (r.clean && !melhor.clean)) melhor = r;
  }
  return melhor;
}
function trinca(ids) {
  if (ids.length < 3) return null;
  const dois = ids.filter(i => rk(i) === 2), nat = ids.filter(i => rk(i) !== 2);
  if (dois.length > 1 || nat.length < 2 || nat.some(i => rk(i) !== rk(nat[0]))) return null;
  nat.sort((a, b) => su(a) - su(b));
  return { k: 'set', ids: nat.concat(dois), clean: !dois.length, w: dois.length ? dois[0] : null };
}
const avaliar = (ids, comTrinca) => sequencia(ids) || (comTrinca ? trinca(ids) : null);
const valorCanastra = m => m.ids.length < 7 ? 0 : !m.clean ? 100 : m.k === 'seq' && m.ids.length >= 14 ? 1000 : m.k === 'seq' && m.ids.length === 13 ? 500 : 200;

const Buraco = {
  nome: 'Buraco',
  formatos: [2, 4],
  valores: { modo: ['aberto', 'fechado', 'stbl'], bater: ['limpa', 'qualquer'], alvo: [1500, 3000, 5000] },
  padrao: { modo: 'aberto', bater: 'limpa', alvo: 3000 },
  trincas: o => o.modo !== 'stbl',
  fechado: o => o.modo !== 'aberto',
  soLimpa: o => o.modo === 'stbl' || o.bater === 'limpa',
  novo(opts, ant) {
    const d = embaralhar(baralho(2)), g = base(this, 'buraco', opts, ant, () => true);
    return Object.assign(g, { phase: 'draw', hands: dar(d, g.n, 11), mortos: dar(d, 2, 11), stock: d, pile: [], melds: [[], []], took: [false, false], naoDescarta: null });
  },
  atores: g => [g.turn],
  temCanastra: (g, p) => g.melds[time(g, p)].some(m => m.ids.length >= 7 && (m.clean || !Buraco.soLimpa(g.opts))),
  temMorto: (g, p) => !g.took[time(g, p)] && g.mortos.length > 0,
  podeBater: (g, p) => !Buraco.temMorto(g, p) && Buraco.temCanastra(g, p),
  pegarMorto(g, p, direto) {
    g.hands[p] = g.mortos.pop(); g.took[time(g, p)] = true;
    g.ev.push({ t: 'morto', p, direto, ids: g.hands[p].slice() });
  },
  faltaPara: g => Buraco.soLimpa(g.opts) ? 'uma canastra limpa' : 'uma canastra',
  depoisDeBaixar(g, p) {
    const h = g.hands[p];
    if (!h.length) {
      if (this.temMorto(g, p)) this.pegarMorto(g, p, true);
      else if (this.podeBater(g, p)) this.fim(g, p);
      else erro('Você ficaria sem cartas, mas para bater precisa de ' + this.faltaPara(g) + '.');
    } else if (h.length === 1 && !this.temMorto(g, p) && !this.podeBater(g, p))
      erro('Guarde pelo menos 2 cartas: para bater você ainda precisa de ' + this.faltaPara(g) + '.');
  },
  marcaCanastra(g, p, antes, m) {
    const v = valorCanastra(m);
    if (v > antes) g.ev.push({ t: 'canastra', p, v, clean: m.clean });
  },
  opcoesLixo(g, p) {
    const topo = g.pile[g.pile.length - 1], out = [], vistos = new Set();
    if (topo === undefined) return out;
    const tr = this.trincas(g.opts), h = g.hands[p], eq = time(g, p);
    const tenta = o => { try { this.act(g, p, Object.assign({ t: 'take' }, o)); return true; } catch (e) { return false; } };
    g.melds[eq].forEach((m, i) => { if (avaliar(m.ids.concat(topo), tr) && tenta({ meld: i, cards: [] })) out.push({ meld: i, cards: [] }); });
    for (let i = 0; i < h.length; i++) for (let j = i + 1; j < h.length; j++) {
      const m = avaliar([topo, h[i], h[j]], tr); if (!m) continue;
      const k = [h[i] % 52, h[j] % 52].sort().join(); if (vistos.has(k)) continue; vistos.add(k);
      if (tenta({ meld: null, cards: [h[i], h[j]] })) out.push({ meld: null, cards: [h[i], h[j]], clean: m.clean });
    }
    return out.sort((a, b) => (b.meld !== null) - (a.meld !== null) || (b.clean ? 1 : 0) - (a.clean ? 1 : 0)).slice(0, 6);
  },
  act(S, p, a) {
    const g = cp(S), tr = this.trincas(g.opts), eq = time(g, p); g.ev = [];
    if (a.t === 'next') { if (g.phase !== 'end') erro('A mão ainda não acabou.'); return this.novo(g.opts, g); }
    if (g.phase === 'end' || g.phase === 'fim') erro('A mão já acabou.');
    if (g.turn !== p) erro('Ainda não é a sua vez.');
    const h = g.hands[p];
    if (a.t === 'draw') {
      if (g.phase !== 'draw') erro('Você já comprou. Agora baixe jogos ou descarte.');
      const c = g.stock.pop(); h.push(c); g.phase = 'play'; g.naoDescarta = null;
      g.ev.push({ t: 'draw', p, id: c });
    } else if (a.t === 'take') {
      if (g.phase !== 'draw') erro('Você já comprou nesta vez.');
      if (!g.pile.length) erro('O lixo está vazio. Compre do monte.');
      const n = g.pile.length, topo = g.pile[n - 1];
      if (this.fechado(g.opts)) {
        const cs = a.cards || [];
        let m;
        if (a.meld !== null && a.meld !== undefined) {
          const alvo = g.melds[eq][a.meld]; if (!alvo) erro('Esse jogo não existe.');
          m = avaliar(alvo.ids.concat(topo, cs), tr); if (!m) erro('A carta de cima do lixo não encaixa nesse jogo.');
          tira(h, cs); const antes = valorCanastra(alvo); g.melds[eq][a.meld] = m; g.ev.push({ t: 'take', p, n, ids: g.pile.slice() }); this.marcaCanastra(g, p, antes, m);
        } else {
          m = avaliar([topo].concat(cs), tr); if (!m) erro('No buraco fechado, só dá para pegar o lixo usando a carta de cima num jogo.');
          tira(h, cs); g.melds[eq].push(m); g.ev.push({ t: 'take', p, n, ids: g.pile.slice() }); this.marcaCanastra(g, p, 0, m);
        }
        g.pile.pop();
      } else g.ev.push({ t: 'take', p, n, ids: g.pile.slice() });
      h.push(...g.pile); g.pile = []; g.phase = 'play';
      g.naoDescarta = n === 1 && !this.fechado(g.opts) ? topo : null;
      this.depoisDeBaixar(g, p);
    } else if (a.t === 'meld' || a.t === 'add') {
      if (g.phase !== 'play') erro('Primeiro compre do monte ou pegue o lixo.');
      if (a.t === 'meld') {
        const m = avaliar(a.cards, tr);
        if (!m) erro(porQueNaoBaixa(a.cards, tr));
        tira(h, a.cards); g.melds[eq].push(m); g.ev.push({ t: 'meld', p, ids: m.ids }); this.marcaCanastra(g, p, 0, m);
      } else {
        const alvo = g.melds[eq][a.meld]; if (!alvo) erro('Esse jogo não existe.');
        const m = avaliar(alvo.ids.concat(a.cards), tr); if (!m) erro(porQueNaoJunta(alvo, a.cards, tr));
        tira(h, a.cards); const antes = valorCanastra(alvo); g.melds[eq][a.meld] = m;
        g.ev.push({ t: 'add', p, ids: a.cards.slice() }); this.marcaCanastra(g, p, antes, m);
      }
      this.depoisDeBaixar(g, p);
    } else if (a.t === 'discard') {
      if (g.phase !== 'play') erro('Primeiro compre do monte ou pegue o lixo.');
      if (a.card === g.naoDescarta && h.length > 1) erro('Você acabou de pegar só essa carta do lixo. Descarte outra.');
      tira(h, [a.card]); g.pile.push(a.card); g.naoDescarta = null;
      g.ev.push({ t: 'discard', p, id: a.card });
      if (!h.length) {
        if (this.temMorto(g, p)) this.pegarMorto(g, p, false);
        else if (this.podeBater(g, p)) { this.fim(g, p); return g; }
        else erro('Para bater você precisa de ' + this.faltaPara(g) + '.');
      }
      if (!g.stock.length) {
        if (g.mortos.length) { g.stock = g.mortos.pop(); g.ev.push({ t: 'mortoMonte' }); }
        else { this.fim(g, null); return g; }
      }
      g.turn = depoisDe(g, p); g.phase = 'draw';
    } else erro('Jogada desconhecida.');
    return g;
  },
  fim(g, bat) {
    const tb = bat === null ? -1 : time(g, bat), det = [0, 1].map(t => {
      const d = { mesa: 0, can: 0, nl: 0, ns: 0, mao: 0, bat: tb === t ? 100 : 0, morto: g.took[t] ? 0 : -100 };
      for (const m of g.melds[t]) {
        d.mesa += m.ids.reduce((s, i) => s + pontos(i), 0);
        const v = valorCanastra(m); d.can += v; if (v) m.clean ? d.nl++ : d.ns++;
      }
      d.mao = -doTime(g, t).reduce((s, q) => s + g.hands[q].reduce((x, i) => x + pontos(i), 0), 0) || 0;
      d.total = d.mesa + d.can + d.mao + d.bat + d.morto; return d;
    });
    g.scores = g.scores.map((s, i) => s + det[i].total);
    g.res = { bat, det }; fecharMao(g, g.opts.alvo);
    g.ev.push(bat === null ? { t: 'acabou' } : { t: 'bateu', p: bat });
  },
  /* nv: 1 tranquilo, 2 esperto, 3 craque. soDescarta: usado quando o tempo acaba */
  bot(g, p, nv = 3, soDescarta = false) {
    const ok = a => { try { this.act(g, p, a); return a; } catch (e) { return null; } };
    const h = g.hands[p], eq = time(g, p), ms = g.melds[eq], tr = this.trincas(g.opts);
    const erra = nv === 1 ? .42 : nv === 2 ? .14 : 0;
    if (g.phase === 'draw') {
      if (soDescarta) return { t: 'draw' };
      if (g.pile.length && (nv === 3 || acaso(g, p, 'lixo') > (nv === 1 ? .55 : .2))) {
        if (this.fechado(g.opts)) {
          const o = this.opcoesLixo(g, p).filter(x => x.meld !== null || x.clean || g.pile.length > 4)[0];
          if (o && (g.pile.length >= 2 || o.meld !== null)) return { t: 'take', meld: o.meld, cards: o.cards };
        } else {
          let u = 0;
          for (const c of g.pile) {
            if (rk(c) === 2) { u += 2; continue; }
            if (ms.some(m => avaliar(m.ids.concat(c), tr))) u += 1.5;
            else if (this.naturais(h.concat(g.pile), tr).some(m => m.includes(c))) u += 1;
          }
          if (g.pile.length === 1) { // só vale a pena se a carta entrar num jogo já nesta vez
            const c = g.pile[0]; if (rk(c) === 2 || u < 1) return { t: 'draw' };
            const d = this.act(g, p, { t: 'take' }), cabe = a => { try { this.act(d, p, a); return true; } catch (e) { return false; } };
            const usa = d.melds[eq].some((m, i) => (avaliar(m.ids.concat(c), tr) || {}).clean === m.clean && cabe({ t: 'add', meld: i, cards: [c] })) || this.naturais(d.hands[p], tr).some(m => m.includes(c) && cabe({ t: 'meld', cards: m }));
            return { t: usa ? 'take' : 'draw' };
          }
          const tarde = g.stock.length < 10 && !g.mortos.length;
          if (u >= (tarde ? g.pile.length * .7 : 1.5) || (!tarde && g.pile.length >= 6 && u >= 1)) return { t: 'take' };
        }
      }
      return { t: 'draw' };
    }
    if (!soDescarta) {
    for (let i = 0; i < ms.length; i++) for (const c of h) {
      if (acaso(g, p, 'junta', c) < erra) continue;
      if (rk(c) === 2 && !(sequencia(ms[i].ids.concat(c)) || {}).clean) continue;
      const m = avaliar(ms[i].ids.concat(c), tr);
      if (m && (m.clean || !ms[i].clean)) { const a = ok({ t: 'add', meld: i, cards: [c] }); if (a) return a; }
    }
    for (const c of this.naturais(h, tr)) { if (acaso(g, p, 'baixa', c[0]) < erra) continue; const a = ok({ t: 'meld', cards: c }); if (a) return a; }
    const curinga = h.find(i => rk(i) === 2);
    if (curinga !== undefined && (nv === 1 ? h.length <= 3 : h.length <= 6 || g.stock.length < 14)) {
      const semLimpaBoa = this.temCanastra(g, p);
      const alvo = ms.map((m, i) => ({ m, i })).filter(x => x.m.w === null && (x.m.ids.length === 6 || h.length <= 3) && (semLimpaBoa || ms.length > 1)).sort((a, b) => b.m.ids.length - a.m.ids.length)[0];
      if (alvo) { const a = ok({ t: 'add', meld: alvo.i, cards: [curinga] }); if (a) return a; }
      for (let i = 0; i < h.length; i++) for (let j = i + 1; j < h.length; j++)
        if (rk(h[i]) !== 2 && rk(h[j]) !== 2 && avaliar([h[i], h[j], curinga], tr)) { const a = ok({ t: 'meld', cards: [h[i], h[j], curinga] }); if (a) return a; }
    }
    }
    const adv = g.melds[1 - eq];
    const guarda = c => {
      if (rk(c) === 2) return 60;
      let v = 0;
      for (const o of h) if (o !== c) {
        if (su(o) === su(c)) { const d = Math.min(Math.abs(rk(o) - rk(c)), rk(c) === 1 || rk(o) === 1 ? Math.abs((rk(o) === 1 ? 14 : rk(o)) - (rk(c) === 1 ? 14 : rk(c))) : 99); v += d === 1 ? 6 : d === 2 ? 3 : d === 0 ? -1 : 0; }
        else if (tr && rk(o) === rk(c)) v += 2;
      }
      if (adv.some(m => avaliar(m.ids.concat(c), tr))) v += nv === 1 ? 0 : nv === 2 ? 4 : 9;
      return v + (rk(c) === 1 ? 1 : 0) + acaso(g, p, 'fora', c) * (nv === 1 ? 13 : nv === 2 ? 4 : 0);
    };
    for (const c of h.slice().sort((a, b) => guarda(a) - guarda(b))) { const a = ok({ t: 'discard', card: c }); if (a) return a; }
    return null;
  },
  /* jogos sem coringa que já existem na mão, do maior para o menor */
  naturais(h, tr) {
    const out = [];
    for (let s = 0; s < 4; s++) {
      const by = {}; h.filter(i => su(i) === s).forEach(i => { by[rk(i)] = i; if (rk(i) === 1) by[14] = i; });
      for (let r = 1; r <= 14; r++) if (by[r] !== undefined && by[r - 1] === undefined) {
        const seq = []; let q = r; while (by[q] !== undefined && !seq.includes(by[q])) seq.push(by[q++]);
        if (seq.length >= 3 && (sequencia(seq) || {}).clean) out.push(seq);
      }
    }
    if (tr) for (let r = 1; r <= 13; r++) if (r !== 2) { const t = h.filter(i => rk(i) === r); if (t.length >= 3 && !out.some(o => o.some(i => t.includes(i)))) out.push(t); }
    return out.sort((a, b) => b.length - a.length);
  }
};

/* ================= PIFE / CACHETA ================= */
/* jogo do pife: trinca de naipes diferentes ou sequência do mesmo naipe */
function jogoPife(ids, cor) {
  const n = ids.length; if (n < 3) return false;
  const cs = ids.filter(i => i % 52 === cor);
  for (let m = 0; m < (1 << cs.length); m++) {
    const livres = cs.filter((_, k) => m >> k & 1), nat = ids.filter(i => !livres.includes(i));
    if (!nat.length) continue;
    if (n <= 4 && nat.every(i => rk(i) === rk(nat[0])) && new Set(nat.map(su)).size === nat.length) return true;
    if (nat.some(i => su(i) !== su(nat[0]))) continue;
    for (const as of [1, 14]) {
      const ps = nat.map(i => rk(i) === 1 ? as : rk(i));
      if (new Set(ps).size !== ps.length) continue;
      if (Math.max(...ps) - Math.min(...ps) + 1 <= n && n <= 13) return true;
    }
  }
  return false;
}
function combina(a, k, f, ini = 0, at = []) {
  if (at.length === k) return f(at);
  for (let i = ini; i <= a.length - (k - at.length); i++) { at.push(a[i]); if (combina(a, k, f, i + 1, at)) return true; at.pop(); }
  return false;
}
function resolver(ids, cor) {
  if (!ids.length) return [];
  const [c, ...r] = ids; let ach = null;
  for (let k = 2; k < ids.length; k++) {
    if (ids.length - k - 1 > 0 && ids.length - k - 1 < 3) continue;
    combina(r, k, at => {
      const j = [c, ...at]; if (!jogoPife(j, cor)) return false;
      const s = resolver(r.filter(i => !at.includes(i)), cor); if (!s) return false;
      ach = [j, ...s]; return true;
    });
    if (ach) return ach;
  }
  return null;
}
/* melhor separação da mão em jogos prontos (para sublinhar e para o robô) */
function cobertura(ids, cor) {
  const js = [];
  for (const k of [3, 4, 5]) if (ids.length >= k) combina(ids, k, at => { if (jogoPife(at, cor)) js.push(at.slice()); return false; });
  let best = [], bn = 0;
  (function f(i, usados, lista, n) {
    if (n > bn) { bn = n; best = lista.slice(); }
    for (let j = i; j < js.length; j++) if (!js[j].some(x => usados.has(x))) {
      js[j].forEach(x => usados.add(x)); lista.push(js[j]); f(j + 1, usados, lista, n + js[j].length); lista.pop(); js[j].forEach(x => usados.delete(x));
    }
  })(0, new Set(), [], 0);
  return { jogos: best, n: bn };
}
const ordenarJogo = (j) => j.slice().sort((a, b) => rk(a) - rk(b) || su(a) - su(b));

const Pife = {
  nome: 'Pife',
  formatos: [2, 3, 4, 5, 6, 7, 8],
  valores: { coringa: ['nao', 'sim'], alvo: [3, 5, 7] },
  padrao: { coringa: 'nao', alvo: 5 },
  novo(opts, ant) {
    const d = embaralhar(baralho(2)), g = base(this, 'pife', opts, ant, () => false);
    Object.assign(g, { phase: 'draw', hands: dar(d, g.n, 9), vira: null, cor: -1, stock: d, pile: [], pego: null });
    if (g.opts.coringa === 'sim') { g.vira = d.pop(); g.cor = su(g.vira) * 13 + rk(g.vira) % 13; }
    return g;
  },
  atores: g => [g.turn],
  podeBater(g, p) {
    if (g.phase !== 'play' || g.turn !== p) return null;
    for (const c of g.hands[p]) { const r = resolver(g.hands[p].filter(i => i !== c), g.cor); if (r) return { card: c, jogos: r }; }
    return null;
  },
  act(S, p, a) {
    const g = cp(S); g.ev = [];
    if (a.t === 'next') { if (g.phase !== 'end') erro('A mão ainda não acabou.'); return this.novo(g.opts, g); }
    if (g.phase === 'end' || g.phase === 'fim') erro('A mão já acabou.');
    if (g.turn !== p) erro('Ainda não é a sua vez.');
    const h = g.hands[p];
    if (a.t === 'draw') {
      if (g.phase !== 'draw') erro('Você já comprou. Agora descarte uma carta.');
      const c = g.stock.pop(); h.push(c); g.phase = 'play'; g.ev.push({ t: 'draw', p, id: c }); g.pego = null;
    } else if (a.t === 'take') {
      if (g.phase !== 'draw') erro('Você já comprou nesta vez.');
      if (!g.pile.length) erro('O lixo está vazio. Compre do monte.');
      const c = g.pile.pop(); h.push(c); g.phase = 'play'; g.pego = c; g.ev.push({ t: 'take', p, n: 1, ids: [c] });
    } else if (a.t === 'discard') {
      if (g.phase !== 'play') erro('Primeiro compre uma carta.');
      if (a.card === g.pego) erro('Você acabou de pegar essa carta do lixo. Descarte outra.');
      tira(h, [a.card]); g.pile.push(a.card); g.ev.push({ t: 'discard', p, id: a.card });
      if (!g.stock.length) { const topo = g.pile.pop(); g.stock = embaralhar(g.pile); g.pile = [topo]; g.ev.push({ t: 'remexe' }); }
      g.turn = depoisDe(g, p); g.phase = 'draw';
    } else if (a.t === 'bat') {
      if (g.phase !== 'play') erro('Primeiro compre uma carta.');
      const resto = h.filter(i => i !== a.card), r = h.includes(a.card) && resolver(resto, g.cor);
      if (!r) erro(porQueNaoBate(resto, g.cor));
      tira(h, [a.card]); g.pile.push(a.card); g.scores[p]++;
      g.res = { bat: p, jogos: r.map(ordenarJogo) }; fecharMao(g, g.opts.alvo); g.ev.push({ t: 'bateu', p });
    } else erro('Jogada desconhecida.');
    return g;
  },
  nota(ids, cor) {
    const c = cobertura(ids, cor), us = new Set(c.jogos.flat()), r = ids.filter(i => !us.has(i)); let v = c.n * 10;
    for (let i = 0; i < r.length; i++) {
      if (r[i] % 52 === cor) v += 6;
      for (let j = i + 1; j < r.length; j++) {
        const a = r[i], b = r[j];
        if (rk(a) === rk(b) && su(a) !== su(b)) v += 3;
        if (su(a) === su(b)) { const d = Math.abs(rk(a) - rk(b)); if (d === 1) v += 3; else if (d === 2) v += 2; else if ((rk(a) === 1 || rk(b) === 1) && d >= 11) v += 2; }
      }
    }
    return v;
  },
  bot(g, p, nv = 3, soDescarta = false) {
    const h = g.hands[p];
    const melhor = (m, veta) => { let b = null, bv = -1; for (const c of m) { if (c === veta) continue; const v = this.nota(m.filter(i => i !== c), g.cor) - (c % 52 === g.cor ? 20 : 0) + acaso(g, p, 'fora', c) * (nv === 1 ? 11 : nv === 2 ? 3 : 0); if (v > bv) { bv = v; b = c; } } return { c: b, v: bv }; };
    if (g.phase === 'draw') {
      if (!soDescarta && g.pile.length && acaso(g, p, 'lixo') >= (nv === 1 ? .5 : nv === 2 ? .15 : 0)) { const t = g.pile[g.pile.length - 1], c0 = cobertura(h, g.cor).n; if (cobertura(h.concat(t), g.cor).n > c0 && melhor(h.concat(t), t).v > this.nota(h, g.cor)) return { t: 'take' }; }
      return { t: 'draw' };
    }
    const b = this.podeBater(g, p); if (b && !(nv === 1 && acaso(g, p, 'bate') < .3)) return { t: 'bat', card: b.card };
    return { t: 'discard', card: melhor(h, g.pego).c };
  }
};

/* ================= TRUCO PAULISTA ================= */
const curto = () => baralho(1).filter(i => rk(i) < 8 || rk(i) > 10);
const TO = [4, 5, 6, 7, 12, 11, 13, 1, 2, 3];        // ordem de força
const TS = [2, 0, 1, 3];                              // naipe da manilha: ouros < espadas < copas < paus
const forca = (id, man) => rk(id) === man ? 100 + TS[su(id)] : TO.indexOf(rk(id));
const PEDIDO = { 1: 3, 3: 6, 6: 9, 9: 12 };
const NOMEP = { 3: 'Truco', 6: 'Seis', 9: 'Nove', 12: 'Doze' };

const Truco = {
  nome: 'Truco',
  formatos: [2, 4, 6],
  valores: { alvo: [12] },
  padrao: { alvo: 12 },
  novo(opts, ant) {
    const d = embaralhar(curto()), g = base(this, 'truco', opts, ant, () => true), sc = g.scores;
    Object.assign(g, { phase: 'play', hands: dar(d, g.n, 3), vira: d.pop(), stock: d, tricks: [], cur: Array(g.n).fill(null), prim: g.turn, value: 1, bid: 0, bidder: null, ult: null, travado: false });
    g.man = TO[(TO.indexOf(rk(g.vira)) + 1) % 10];
    const on = sc.map(s => s === 11);
    if (on[0] && on[1]) g.travado = true;
    else if (on[0] || on[1]) { g.phase = 'onze'; g.timeOnze = on[0] ? 0 : 1; g.travado = true; }
    return g;
  },
  /* em dupla, qualquer um do time pode responder; a ordem começa em quem vem depois */
  atores(g) {
    if (g.phase === 'respond') { const r = []; for (let i = 1; i <= g.n; i++) { const p = (g.bidder + i) % g.n; if (time(g, p) !== time(g, g.bidder)) r.push(p); } return r; }
    if (g.phase === 'onze') { const r = []; for (let i = 0; i < g.n; i++) { const p = (g.turn + i) % g.n; if (time(g, p) === g.timeOnze) r.push(p); } return r; }
    return [g.turn];
  },
  podePedir: (g, p) => g.phase === 'play' && g.turn === p && !g.travado && g.ult !== time(g, p) && g.value < 12,
  ganhou(g) {
    const t = g.tricks.map(x => x.win), w = [t.filter(x => x === 0).length, t.filter(x => x === 1).length];
    if (w[0] === 2) return 0; if (w[1] === 2) return 1;
    if (t.length >= 2) { if (t[0] === -1 && t[1] !== -1) return t[1]; if (t[1] === -1 && t[0] !== -1) return t[0]; }
    if (t.length === 3) { if (t[2] !== -1) return t[2]; return t[0]; }
    return null;
  },
  fim(g, w, porque) {
    if (w >= 0) g.scores[w] = Math.min(12, g.scores[w] + g.value);
    g.res = { win: w, pts: w >= 0 ? g.value : 0, porque }; fecharMao(g, 12);
    g.ev.push({ t: 'maoTruco', eq: w, pts: g.res.pts, porque });
  },
  act(S, p, a) {
    const g = cp(S), eq = time(g, p); g.ev = [];
    if (a.t === 'next') { if (g.phase !== 'end') erro('A mão ainda não acabou.'); return this.novo(g.opts, g); }
    if (g.phase === 'end' || g.phase === 'fim') erro('A mão já acabou.');
    if (!this.atores(g).includes(p)) erro('Ainda não é a sua vez.');
    if (g.phase === 'onze') {
      if (a.t === 'aceita') { g.value = 3; g.phase = 'play'; g.ev.push({ t: 'onze', p, vai: true }); }
      else if (a.t === 'corre') { g.ev.push({ t: 'onze', p, vai: false }); g.value = 1; this.fim(g, 1 - eq, 'correu'); }
      else erro('Decida se joga a mão de onze.');
    } else if (g.phase === 'respond') {
      if (a.t === 'aceita') { g.value = g.bid; g.ult = time(g, g.bidder); g.bid = 0; g.phase = 'play'; g.ev.push({ t: 'aceitou', p, v: g.value }); }
      else if (a.t === 'pede') {
        const prox = PEDIDO[g.bid]; if (!prox) erro('Já vale 12, não dá para aumentar.');
        g.value = g.bid; g.bid = prox; g.bidder = p; g.ev.push({ t: 'pediu', p, v: prox });
      } else if (a.t === 'corre') { g.ev.push({ t: 'correu', p }); this.fim(g, time(g, g.bidder), 'correu'); }
      else erro('Responda ao pedido primeiro.');
    } else if (a.t === 'pede') {
      if (!this.podePedir(g, p)) erro(g.travado ? 'Na mão de onze não se pede truco.' : 'Agora só o outro lado pode aumentar.');
      g.bid = PEDIDO[g.value]; g.bidder = p; g.phase = 'respond'; g.ev.push({ t: 'pediu', p, v: g.bid });
    } else if (a.t === 'play') {
      tira(g.hands[p], [a.card]); g.cur[p] = a.card; g.ev.push({ t: 'play', p, id: a.card });
      if (g.cur.some(c => c === null)) { g.turn = depoisDe(g, p); return g; }
      const f = g.cur.map(c => forca(c, g.man)), m = Math.max(...f), ordem = Array.from({ length: g.n }, (_, i) => (g.prim + i) % g.n), top = ordem.filter(q => f[q] === m);
      const w = top.every(q => time(g, q) === time(g, top[0])) ? time(g, top[0]) : -1;
      g.tricks.push({ c: g.cur.slice(), win: w, gan: w < 0 ? null : top[0], prim: g.prim }); g.cur = Array(g.n).fill(null);
      if (w >= 0) g.prim = top[0]; g.turn = g.prim; g.ev.push({ t: 'vaza', eq: w, p: w < 0 ? null : top[0] });
      const r = this.ganhou(g); if (r !== null) this.fim(g, r, r === -1 ? 'empate' : 'vazas');
    } else erro('Jogada desconhecida.');
    return g;
  },
  bot(g, p, nv = 3, soDescarta = false) {
    const h = g.hands[p], eq = time(g, p), v = c => { const f = forca(c, g.man); return f >= 100 ? .82 + (f - 100) * .055 : f / 14; };
    const minhas = g.tricks.filter(t => t.win === eq).length, tuas = g.tricks.filter(t => t.win === 1 - eq).length;
    const mesa = g.cur.map((c, q) => ({ c, q })).filter(x => x.c !== null), melhor = mesa.reduce((a, x) => !a || forca(x.c, g.man) > forca(a.c, g.man) ? x : a, null), parceiro = melhor && time(g, melhor.q) === eq;
    const hs = h.map(v).concat(g.cur[p] !== null ? [v(g.cur[p])] : []).sort((a, b) => b - a);
    let q = ((hs[0] || 0) * 1.2 + (hs[1] || 0) * .8 + (hs[2] || 0) * .25) / 2 + minhas * .28 - tuas * .16 + (parceiro && v(melhor.c) > .6 ? .12 : 0);
    if (!hs.length) q = minhas > tuas ? .6 : .3;
    q += (Math.random() - .5) * (nv === 1 ? .5 : nv === 2 ? .2 : 0); const r = Math.random();
    if (g.phase === 'onze') return { t: q > .42 ? 'aceita' : 'corre' };
    if (g.phase === 'respond') {
      if (!soDescarta && q > .78 && PEDIDO[g.bid] && r < (nv === 1 ? .2 : .6)) return { t: 'pede' };
      return { t: q > (g.bid >= 9 ? .62 : .46) || r < .1 ? 'aceita' : 'corre' };
    }
    if (!soDescarta && this.podePedir(g, p) && r < (nv === 1 ? .3 : 1) && (q > .74 ? r < .5 : q < .3 ? r < .06 : r < .035)) return { t: 'pede' };
    if (nv < 3 && Math.random() < (nv === 1 ? .5 : .15)) return { t: 'play', card: h[Math.floor(Math.random() * h.length)] };
    const asc = h.slice().sort((a, b) => forca(a, g.man) - forca(b, g.man));
    if (!melhor) return { t: 'play', card: g.tricks.length === 0 && asc.length === 3 ? (hs[0] > .8 ? asc[1] : asc[2]) : minhas ? asc[0] : asc[asc.length - 1] };
    if (parceiro && (mesa.length === g.n - 1 || v(melhor.c) > .75)) return { t: 'play', card: asc[0] };
    const vence = asc.find(c => forca(c, g.man) > forca(melhor.c, g.man));
    return { t: 'play', card: vence !== undefined ? vence : asc[0] };
  }
};

/* ================= BISCA ================= */
const BP = { 1: 11, 7: 10, 13: 4, 11: 3, 12: 2 };
const BO = [2, 3, 4, 5, 6, 12, 11, 13, 7, 1];
const bp = id => BP[rk(id)] || 0;
const Bisca = {
  nome: 'Bisca',
  formatos: [2, 3, 4],
  valores: { alvo: [2, 4, 7] },
  padrao: { alvo: 4 },
  novo(opts, ant) {
    const g = base(this, 'bisca', opts, ant, n => n !== 3), d = embaralhar(g.n === 3 ? curto().filter(i => i !== 1) : curto()); // a três sai o 2 de copas
    return Object.assign(g, { phase: 'play', hands: dar(d, g.n, 3), stock: d, trunfo: d[0], ts: su(d[0]), cur: Array(g.n).fill(null), prim: g.turn, ultima: null, won: Array.from({ length: nTimes(g) }, () => []), pts: zeros(nTimes(g)) });
  },
  atores: g => [g.turn],
  vence(a, b, ts) { // a está ganhando, b vem depois; devolve true se a continua ganhando
    if (su(a) === su(b)) return BO.indexOf(rk(a)) > BO.indexOf(rk(b));
    return su(b) !== ts;
  },
  lider(g) { let b = null; for (let i = 0; i < g.n; i++) { const q = (g.prim + i) % g.n; if (g.cur[q] === null) break; if (b === null || !this.vence(g.cur[b], g.cur[q], g.ts)) b = q; } return b; },
  act(S, p, a) {
    const g = cp(S); g.ev = [];
    if (a.t === 'next') { if (g.phase !== 'end') erro('A partida ainda não acabou.'); return this.novo(g.opts, g); }
    if (g.phase !== 'play') erro('A partida já acabou.');
    if (g.turn !== p) erro('Ainda não é a sua vez.');
    if (a.t !== 'play') erro('Jogada desconhecida.');
    tira(g.hands[p], [a.card]); g.cur[p] = a.card; g.ev.push({ t: 'play', p, id: a.card });
    if (g.cur.some(c => c === null)) { g.turn = depoisDe(g, p); g.ultima = null; return g; }
    const w = this.lider(g), eq = time(g, w), v = g.cur.reduce((s, c) => s + bp(c), 0);
    g.ultima = { c: g.cur.slice(), win: w, prim: g.prim }; g.won[eq].push(...g.cur); g.pts[eq] += v; g.cur = Array(g.n).fill(null); g.turn = g.prim = w;
    g.ev.push({ t: 'vaza', p: w, eq, v });
    if (g.stock.length) { for (let i = 0; i < g.n; i++) g.hands[(w + i) % g.n].push(g.stock.pop()); g.ev.push({ t: 'compram' }); }
    if (g.hands.every(h => !h.length)) {
      const m = Math.max(...g.pts), l = g.pts.filter(x => x === m).length, win = l > 1 ? -1 : g.pts.indexOf(m), capote = win >= 0 && g.pts.length === 2 && g.pts[1 - win] < 30;
      if (win >= 0) g.scores[win] += capote ? 2 : 1;
      g.res = { win, capote }; fecharMao(g, g.opts.alvo); g.ev.push({ t: 'fimBisca', eq: win, capote });
    }
    return g;
  },
  bot(g, p, nv = 3) {
    const h = g.hands[p], custo = c => bp(c) * 3 + BO.indexOf(rk(c)) * .2 + (su(c) === g.ts ? 9 : 0), asc = h.slice().sort((a, b) => custo(a) - custo(b));
    if (nv < 3 && Math.random() < (nv === 1 ? .55 : .2)) return { t: 'play', card: h[Math.floor(Math.random() * h.length)] };
    const l = this.lider(g); if (l === null) return { t: 'play', card: asc[0] };
    const o = g.cur[l], soma = g.cur.reduce((s, c) => s + (c === null ? 0 : bp(c)), 0), ultimo = g.cur.filter(c => c === null).length === 1;
    if (time(g, l) === time(g, p) && (ultimo || su(o) === g.ts)) { const gordas = h.filter(c => su(c) !== g.ts && bp(c)).sort((a, b) => bp(b) - bp(a)); return { t: 'play', card: ultimo && gordas.length ? gordas[0] : asc[0] }; }
    const ganha = h.filter(c => !this.vence(o, c, g.ts));
    const semT = ganha.filter(c => su(c) !== g.ts).sort((a, b) => bp(b) - bp(a));
    if (semT.length && (soma || bp(semT[0])) && (ultimo || bp(semT[0]) < 10)) return { t: 'play', card: semT[0] };
    const comT = ganha.filter(c => su(c) === g.ts).sort((a, b) => custo(a) - custo(b));
    if (comT.length && (soma >= 10 || (soma >= 3 && bp(comT[0]) < 10))) return { t: 'play', card: comT[0] };
    return { t: 'play', card: asc[0] };
  }
};

/* ================= o que cada jogador pode ver =================
   Cartas escondidas viram números sem significado (1000 em diante), só para a tela ter o que desenhar. */
function visao(g, p) {
  const v = cp(g), aberto = g.phase === 'end' || g.phase === 'fim', oculta = (n, b) => Array.from({ length: n }, (_, i) => b + i);
  v.hands = g.hands.map((h, q) => q === p || aberto || (g.phase === 'onze' && p >= 0 && time(g, p) === g.timeOnze && time(g, q) === g.timeOnze) ? h.slice() : oculta(h.length, 1000 * (q + 1)));
  v.stock = oculta(g.stock.length, 20000); if (g.game === 'bisca' && g.stock.length) v.stock[0] = g.trunfo;
  if (g.mortos) v.mortos = g.mortos.map((m, i) => oculta(m.length, 30000 + 1000 * i));
  if (g.won) v.won = g.won.map((w, i) => oculta(w.length, 40000 + 1000 * i));
  v.ev = g.ev.map(e => { const x = Object.assign({}, e); if ((e.t === 'draw' && e.p !== p)) delete x.id; if (e.t === 'morto') delete x.ids; return x; });
  return v;
}

/* ================= por que não pode ================= */
const lista = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' e ' + a[a.length - 1];
function porQueNaoBaixa(ids, tr) {
  if (!ids.length) return 'Toque em 3 ou mais cartas da sua mão para formar um jogo.';
  if (ids.length < 3) return `Um jogo precisa de pelo menos 3 cartas. Você escolheu ${ids.length === 1 ? 'só 1' : '2'}.`;
  const dois = ids.filter(i => rk(i) === 2), nat = ids.filter(i => rk(i) !== 2), vals = [...new Set(nat.map(rk))], nps = [...new Set(nat.map(su))];
  if (!nat.length) return 'Só com 2 não dá para formar jogo: o 2 é coringa e precisa de outras cartas junto.';
  if (vals.length === 1 && nat.length > 1) return !tr ? 'Neste modo não vale trinca, só sequência do mesmo naipe.' : 'Só pode um coringa (2) por jogo, e você escolheu ' + dois.length + '.';
  if (nps.length > 1) return `Os naipes estão misturados: tem ${lista(nps.map(n => SN[n]))}. Sequência é tudo do mesmo naipe${tr ? `, e trinca é tudo do mesmo número (aqui tem ${lista(vals.map(v => RN[v]).slice(0, 4))})` : ''}.`;
  const rep = nat.find((i, k) => nat.some((j, q) => q < k && rk(i) === rk(j) && rk(i) !== 1)); if (rep !== undefined) return `Tem duas cartas ${nome(rep)}. Na sequência, cada número entra uma vez só.`;
  if (dois.length > 1) return 'Só pode um coringa (2) por jogo, e você escolheu ' + dois.length + '.';
  const falta = as => { const v = nat.map(i => rk(i) === 1 ? as : rk(i)).concat(dois.some(i => su(i) === nps[0]) && as === 1 ? [2] : []), f = []; for (let x = Math.min(...v); x <= Math.max(...v); x++) if (!v.includes(x)) f.push(x); return f; };
  const f = [falta(1), falta(14)].sort((a, b) => a.length - b.length)[0], nm = f.slice(0, 4).map(x => RN[x === 14 ? 1 : x] + SN[nps[0]]);
  if (f.length === 1) return `Falta o ${nm[0]} no meio. Com um 2 de coringa também dá para fechar.`;
  return `As cartas não são seguidas: ${f.length > 4 ? 'falta muita carta no meio' : 'faltam ' + lista(nm)}. Um coringa cobre só uma.`;
}
function porQueNaoJunta(jogo, cartas, tr) {
  const cabe = []; for (let i = 0; i < 52; i++) if (rk(i) !== 2 && avaliar(jogo.ids.concat(i), tr)) cabe.push(nome(i));
  const cor = [1, 14, 27, 40].some(i => avaliar(jogo.ids.concat(i), tr)), o = lista(cartas.map(nome));
  return `${o} não ${cartas.length > 1 ? 'entram' : 'entra'} nesse jogo. ${cabe.length ? 'Aqui cabe ' + lista(cabe.slice(0, 5)) + (cor ? ', ou um 2 de coringa.' : '. Ele já tem coringa.') : 'Ele já está completo.'}`;
}
function porQueNaoBate(h, cor) {
  const c = cobertura(h, cor), us = new Set(c.jogos.flat()), r = h.filter(i => !us.has(i));
  return c.n ? `Ainda não dá para bater: ${c.n} das suas cartas já formam jogo, mas ${lista(r.slice(0, 7).map(nome))} ainda ${r.length === 1 ? 'está solta' : 'estão soltas'}.` : 'Ainda não dá para bater: nenhum jogo fechado. Junte trincas de naipes diferentes ou sequências do mesmo naipe.';
}

root.Motor = { porQueNaoBaixa, porQueNaoJunta, porQueNaoBate, rk, su, RN, SN, nome, cp, pontos, sequencia, trinca, avaliar, valorCanastra, cobertura, resolver, jogoPife, forca, bp, PEDIDO, NOMEP, time, nTimes, doTime, visao, jogos: { buraco: Buraco, pife: Pife, truco: Truco, bisca: Bisca } };
if (typeof module !== 'undefined') module.exports = root.Motor;
})(typeof globalThis !== 'undefined' ? globalThis : this);
