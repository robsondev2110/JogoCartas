/* Partidas simuladas em todas as formações: nenhuma carta some, ninguém trava, e a visão não entrega cartas dos outros. */
const M = require('../publico/engine.js');
const todas = g => [...g.hands.flat(), ...(g.stock || []), ...(g.pile || []), ...(g.mortos || []).flat(), ...(g.melds || []).flat().flatMap(m => m.ids), ...(g.won || []).flat(), ...(g.cur || []).filter(x => x !== null), ...(g.tricks || []).flatMap(t => t.c), ...(g.vira !== null && g.vira !== undefined ? [g.vira] : [])];
const falha = (m, g) => { console.error('FALHOU: ' + m); if (g) console.error(JSON.stringify(g).slice(0, 1500)); process.exit(1); };
function partida(nome, opts) {
  const J = M.jogos[nome]; let g = J.novo(opts), n = 0; const tot = nome === 'buraco' || nome === 'pife' ? 104 : nome === 'bisca' && opts.n === 3 ? 39 : 40, vez = new Set();
  while (g.phase !== 'fim') {
    if (++n > 40000) falha('partida sem fim em ' + nome, g);
    if (g.phase === 'end') { g = J.act(g, 0, { t: 'next' }); continue; }
    const at = J.atores(g), p = at[Math.floor(Math.random() * at.length)]; vez.add(p);
    const v = M.visao(g, p); // o robô joga só com o que aquele lugar vê
    v.hands.forEach((h, q) => { if (q !== p && g.phase !== 'onze' && h.some(i => i < 104)) falha('a visão mostra a mão de outro', g); });
    const a = J.bot(v, p, opts.nv ? opts.nv[M.time(g, p) % 2] : 3); if (!a) falha('robô travou em ' + nome, g);
    let k; try { k = J.act(g, p, a); } catch (e) { falha('robô fez jogada inválida em ' + nome + ': ' + e.message + ' ' + JSON.stringify(a), g); } g = k;
    const t = todas(g); if (t.length !== tot || new Set(t).size !== tot) falha(`cartas erradas em ${nome}: ${t.length}`, g);
  }
  if (vez.size !== opts.n) falha('algum lugar nunca jogou em ' + nome); return n;
}
const casos = [['buraco', 2, {}, 30], ['buraco', 4, {}, 30], ['buraco', 4, { modo: 'fechado' }, 30], ['buraco', 4, { modo: 'stbl', alvo: 1500 }, 30], ['truco', 2, {}, 200], ['truco', 4, {}, 200], ['truco', 6, {}, 200], ['bisca', 2, {}, 100], ['bisca', 3, {}, 100], ['bisca', 4, {}, 100],
  ...[2, 3, 4, 5, 6, 7, 8].map(n => ['pife', n, { coringa: n % 2 ? 'sim' : 'nao', alvo: 3 }, 6])];
for (const [j, n, o, k] of casos) { let t = 0; const i = Date.now(); for (let x = 0; x < k; x++) t += partida(j, { ...o, n }); console.log(`${j} com ${n}: ${k} partidas, ${Math.round(t / k)} jogadas em média, ${Date.now() - i} ms`); }
/* os níveis precisam ser mesmo diferentes: craque contra tranquilo e contra esperto */
const forca = {}; { const J = M.jogos; for (const [j, n, k, al] of [['buraco', 2, 60, 1500], ['pife', 2, 14, 5], ['truco', 2, 300, 12], ['bisca', 2, 200, 4]]) for (const [a, b] of [[3, 1], [3, 2], [2, 1]]) { let v = 0; for (let x = 0; x < k; x++) { let g = J[j].novo({ n, alvo: al }), c = 0; while (g.phase !== 'fim' && c++ < 40000) { if (g.phase === 'end') { g = J[j].act(g, 0, { t: 'next' }); continue; } const p = J[j].atores(g)[0]; g = J[j].act(g, p, J[j].bot(M.visao(g, p), p, p ? b : a)); } if (g.win === 0) v++; } forca[`${j} ${a}x${b}`] = Math.round(v / k * 100) + '%'; } }
console.log('vitórias do mais forte:', forca);
console.log('regras ok');
