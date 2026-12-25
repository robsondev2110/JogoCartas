/* Sobe o servidor e enche salas com jogadores diferentes, com quedas de conexão no meio das partidas.
   Uso: node teste/carga.js [salas] [segundos]   (padrão: 10 salas, 60 s) */
const { spawn } = require('child_process'), path = require('path'), os = require('os'), WebSocket = require('ws');
const M = require('../publico/engine.js');
const N = +process.argv[2] || 10, SEG = +process.argv[3] || 60, PORTA = 4100 + Math.floor(Math.random() * 800), dorme = ms => new Promise(r => setTimeout(r, ms));
const MESAS = [['pife', 8], ['buraco', 4], ['truco', 6], ['bisca', 4], ['pife', 8], ['buraco', 4], ['truco', 4], ['bisca', 3], ['buraco', 2], ['pife', 6]];
const st = { jogadas: 0, partidas: 0, maos: 0, quedas: 0, voltas: 0, lat: [], erros: [], vazou: 0, lugarPerdido: 0 };
class Jogador {
  constructor(nome) { this.nome = nome; this.id = 0; this.esp = new Map(); this.tk = null; this.cod = null; this.lugar = null; }
  liga() {
    return new Promise(ok => {
      const w = this.w = new WebSocket(`ws://127.0.0.1:${PORTA}/ws`); w.on('error', () => {});
      w.on('open', () => w.send(JSON.stringify({ t: 'ola', tk: this.tk })));
      w.on('message', async d => {
        const m = JSON.parse(d);
        if (m.t === 'ola') { if (this.tk && this.tk !== m.tk) st.erros.push('chave trocada'); this.tk = m.tk; if (this.cod) { const r = await this.fala({ t: 'entrar', cod: this.cod }); if (r.erro) st.erros.push(r.erro); } ok(); }
        else if (m.t === 'r') { const f = this.esp.get(m.id); this.esp.delete(m.id); f && f(m); }
        else if (m.t === 'sala') this.ve(m.s);
      });
    });
  }
  fala(m) { return new Promise(r => { const id = ++this.id; this.esp.set(id, r); this.w.send(JSON.stringify({ ...m, id })); }); }
  ve(s) {
    this.s = s; if (this.lugar !== null && s.eu !== this.lugar) { st.lugarPerdido++; st.erros.push(`${this.nome} perdeu o lugar`); }
    const g = s.st; if (!g) return;
    if (g.phase !== 'end' && g.phase !== 'fim' && g.phase !== 'onze') { g.hands.forEach((h, q) => { if (q !== s.eu && h.some(i => i < 104)) st.vazou++; }); if (g.stock.some((i, k) => i < 104 && !(g.game === 'bisca' && k === 0)) || (g.mortos || []).flat().some(i => i < 104)) st.vazou++; }
    if (this.t0 && s.v > this.v0) { st.lat.push(Date.now() - this.t0); this.t0 = 0; }
    clearTimeout(this.tm); this.tm = setTimeout(() => this.age().catch(e => st.erros.push(e.message)), 8 + Math.random() * 25);
  }
  async age() {
    const s = this.s, g = s.st; if (!g || this.w.readyState !== 1 || s.eu < 0) return;
    if (g.phase === 'fim') { if (s.lug[s.eu].dono) { st.partidas++; const r = await this.fala({ t: 'pedir', p: { t: 'comecar' } }); if (r.erro) st.erros.push(r.erro); } return; }
    if (g.phase === 'end') { if (s.lug[s.eu].dono) { st.maos++; await this.fala({ t: 'pedir', p: { t: 'proxima', rid: g.rid } }); } return; }
    const J = M.jogos[g.game]; if (J.atores(g)[0] !== s.eu) return;
    const a = J.bot(g, s.eu); if (!a) { st.erros.push('sem jogada'); return; } this.t0 = Date.now(); this.v0 = s.v; st.jogadas++;
    const r = await this.fala({ t: 'pedir', p: { t: 'jogar', a: { ...a, rid: g.rid } } }); if (r.erro) st.erros.push(g.game + ': ' + r.erro);
  }
}
(async () => {
  const srv = spawn(process.execPath, [path.join(__dirname, '..', 'servidor.js')], { env: { ...process.env, PORT: PORTA, DADOS: path.join(os.tmpdir(), `salas-${PORTA}.json`) }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise(r => srv.stdout.once('data', r)); const todos = [], salas = [];
  for (let i = 0; i < N; i++) {
    const [jogo, n] = MESAS[i % MESAS.length], gente = Array.from({ length: n }, (_, k) => new Jogador(`S${i}J${k}`)); await Promise.all(gente.map(g => g.liga()));
    const c = await gente[0].fala({ t: 'criar', nome: gente[0].nome, cfg: { jogo, forma: n === 2 ? 'um' : 'cheia', n, opts: { alvo: jogo === 'buraco' ? 1500 : 3 } } });
    if (c.erro) throw new Error(c.erro); for (const [k, g] of gente.entries()) { g.cod = c.cod; if (k) { let r = await g.fala({ t: 'entrar', cod: c.cod }); if (!r.erro) r = await g.fala({ t: 'pedir', p: { t: 'sentar', i: k, nome: g.nome } }); if (r.erro) throw new Error(r.erro); } g.lugar = k; }
    salas.push({ cod: c.cod, jogo, n }); todos.push(...gente);
  }
  console.log(`${N} salas, ${todos.length} jogadores diferentes, ${new Set(todos.map(t => t.tk)).size} chaves`);
  await Promise.all(todos.filter(g => g.lugar === 0).map(async g => { const r = await g.fala({ t: 'pedir', p: { t: 'comecar' } }); if (r.erro) throw new Error(r.erro); }));
  const fim = Date.now() + SEG * 1000;
  while (Date.now() < fim) { await dorme(400); const g = todos[Math.floor(Math.random() * todos.length)]; if (g.w.readyState !== 1) continue; st.quedas++; g.t0 = 0; g.w.terminate(); setTimeout(() => g.liga().then(() => { st.voltas++; }), 200 + Math.random() * 2500); }
  await dorme(3500);
  const m = await (await fetch(`http://127.0.0.1:${PORTA}/saude`)).json(), l = st.lat.sort((a, b) => a - b), pc = p => l[Math.floor(l.length * p)], mem = require('fs').readFileSync(`/proc/${srv.pid}/status`, 'utf8').match(/VmRSS:\s+(\d+)/);
  const semJogo = todos.filter(g => !g.s || !g.s.st || g.s.eu !== g.lugar).length;
  console.log(`${st.jogadas} jogadas, ${st.maos} mãos e ${st.partidas} partidas terminadas em ${SEG} s`); console.log(`${st.quedas} quedas, ${st.voltas} voltas, ${st.lugarPerdido} lugares perdidos, ${semJogo} fora da partida no fim`);
  console.log(`resposta: metade em ${pc(.5)} ms, 95% em ${pc(.95)} ms, pior ${l[l.length - 1]} ms · conectados ${m.conectados} · memória ${mem ? Math.round(mem[1] / 1024) : '?'} MB`); console.log(`cartas de outros vazadas: ${st.vazou} · erros: ${st.erros.length}`, [...new Set(st.erros)].slice(0, 6));
  todos.forEach(g => g.w.terminate()); srv.kill('SIGTERM'); const ruim = st.vazou || st.lugarPerdido || semJogo || st.erros.length || st.quedas !== st.voltas || !st.partidas; console.log(ruim ? 'REPROVADO' : 'carga ok'); setTimeout(() => process.exit(ruim ? 1 : 0), 300);
})().catch(e => { console.error('REPROVADO', e); process.exit(1); });
