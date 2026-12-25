/* Quem hospeda as salas: guarda o estado, confere os pedidos, move bots e relógio, e manda a cada um só o que ele pode ver.
   É o mesmo código no servidor (Node) e no aparelho de quem cria a sala no modo direto (GitHub Pages). */
(function (root) {
'use strict';
const Sala = root.Sala || require('./sala.js');
const erro = m => { throw new Error(m); };
const chave = () => { const a = new Uint8Array(16); root.crypto.getRandomValues(a); return Array.from(a, x => x.toString(16).padStart(2, '0')).join(''); };

function Hospedeiro({ max = 300, aoMudar = () => {}, codFixo = null } = {}) {
  const salas = new Map(), relogios = new Map(), caiu = new Map(), porSala = new Map();
  const presente = (s, tk) => { for (const c of porSala.get(s.cod) || []) if (c.tk === tk) return true; return false; };
  const vivo = s => i => s.lug[i].t === 'h' && presente(s, s.lug[i].tk);
  const fora = s => i => vivo(s)(i) ? 0 : Math.max(1, Date.now() - (caiu.get(s.cod + ':' + s.lug[i].tk) || Date.now()));
  const mostra = (s, c) => c.manda({ t: 'sala', s: Sala.visaoSala(s, c.tk, vivo(s)) });
  const difunde = s => { for (const c of porSala.get(s.cod) || []) mostra(s, c); };
  const muda = s => { salas.set(s.cod, s); aoMudar(s); difunde(s); agenda(s.cod); };
  function agenda(cod) {
    clearTimeout(relogios.get(cod)); const s = salas.get(cod); if (!s) return; const c = Sala.condutor(s, fora(s)); if (!c) return;
    relogios.set(cod, setTimeout(() => {
      const a = salas.get(cod); if (!a) return; if (a.v !== s.v) { agenda(cod); return; }
      const d = Sala.condutor(a, fora(a)); if (!d || d.p.t !== c.p.t || d.p.i !== c.p.i || (d.ms > 1500 && d.p.t === 'esgotou')) { agenda(cod); return; }
      try { muda(Sala.pedir(a, null, c.p, Date.now())); } catch (e) { console.error('condutor', cod, e.message); }
    }, c.ms));
  }
  const sai = c => { if (!c.cod) return; const g = porSala.get(c.cod); if (g) { g.delete(c); if (!g.size) porSala.delete(c.cod); } const s = salas.get(c.cod); c.cod = null; if (s) { if (!presente(s, c.tk)) caiu.set(s.cod + ':' + c.tk, Date.now()); difunde(s); agenda(s.cod); } };
  const entra = (c, s) => { if (c.cod === s.cod) return; sai(c); c.cod = s.cod; if (!porSala.has(s.cod)) porSala.set(s.cod, new Set()); porSala.get(s.cod).add(c); caiu.delete(s.cod + ':' + c.tk); };
  const lista = () => [...salas.values()].filter(s => s.publica).map(s => Sala.resumo(s, vivo(s))).filter(r => r.vivos > 0).sort((a, b) => b.livres - a.livres || b.mexida - a.mexida).slice(0, 60);

  function trata(c, m) {
    if (m.t === 'ping') { c.manda({ t: 'pong' }); return; }
    if (m.t === 'ola') { c.tk = typeof m.tk === 'string' && /^[a-f0-9]{32}$/.test(m.tk) ? m.tk : chave(); c.manda({ t: 'ola', tk: c.tk }); return; }
    if (!c.tk) return; const resp = x => c.manda({ t: 'r', id: m.id, ...x });
    try {
      if (m.t === 'lista') { resp({ salas: lista() }); return; }
      if (m.t === 'criar') {
        if (salas.size >= max) erro('O salão está cheio agora. Tente daqui a pouco.');
        let s; do s = Sala.nova({ ...m.cfg, cod: codFixo }, { tk: c.tk, nome: m.nome, av: m.av }, Date.now()); while (!codFixo && salas.has(s.cod));
        entra(c, s); muda(s); resp({ cod: s.cod }); return;
      }
      if (m.t === 'entrar') { const s = salas.get(String(m.cod || '').toUpperCase()); if (!s) erro('Não achei essa sala. Confira o código.'); entra(c, s); resp({ cod: s.cod }); difunde(s); agenda(s.cod); return; }
      if (m.t === 'sairSala') { sai(c); resp({}); return; }
      const s = salas.get(c.cod); if (!s) erro('Essa sala não existe mais.');
      if (m.t === 'diz') { const i = Sala.lugarDe(s, c.tk); if (i < 0) return; const k = ['emoji', 'voa', 'frase'].includes(m.k) ? m.k : 'frase', x = Sala.texto(m.x, 120); if (x) for (const o of porSala.get(s.cod) || []) if (o !== c) o.manda({ t: 'diz', l: i, k, x }); return; }
      if (m.t === 'pedir') { const p = m.p || {}; if (['piloto', 'segue', 'esgotou'].includes(p.t)) erro('Pedido inválido.'); const n = Sala.pedir(s, c.tk, p, Date.now()); if (p.t === 'levantar') caiu.delete(s.cod + ':' + c.tk); if (n !== s) muda(n); resp({}); }
    } catch (e) { resp({ erro: e.message || 'Não deu certo.' }); const s = salas.get(c.cod); if (s && m.t === 'pedir') mostra(s, c); }
  }
  return {
    salas,
    conecta(manda) { const c = { manda, tk: null, cod: null }; return { recebe: m => { if (m && typeof m === 'object') trata(c, m); }, fecha: () => sai(c) }; },
    carrega(l) { for (const s of l) if (s && s.cod) { salas.set(s.cod, s); if (s.tempo) s.tempo.desde = Date.now(); s.lug.forEach(x => x.t === 'h' && caiu.set(s.cod + ':' + x.tk, Date.now())); agenda(s.cod); } },
    limpa(vida) { const t = Date.now(); let n = 0; for (const [cod, s] of salas) if (t - s.mexida > vida && !(porSala.get(cod) || { size: 0 }).size) { salas.delete(cod); clearTimeout(relogios.get(cod)); relogios.delete(cod); s.lug.forEach(l => caiu.delete(cod + ':' + l.tk)); n++; } return n; },
    para() { for (const t of relogios.values()) clearTimeout(t); relogios.clear(); }
  };
}
root.Hospedeiro = Hospedeiro;
if (typeof module !== 'undefined') module.exports = Hospedeiro;
})(typeof globalThis !== 'undefined' ? globalThis : this);
