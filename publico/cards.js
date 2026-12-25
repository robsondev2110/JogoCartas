/* Desenho das cartas: índice grande no canto para ler a carta encoberta, naipes na disposição de um baralho real
   e figuras clássicas inglesas (arte em domínio público de Adrian Kennard, www.me.uk/cards, CC0). */
(function () {
'use strict';
const { rk, su, RN } = Motor;
const NAIPE = ['copas', 'ouros', 'espadas', 'paus'], VAL = ['', 'Ás', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'Valete', 'Dama', 'Rei'];
const E = 36.500, C = 54, D = 71.500, T = 25, B = 109, M = 67;           // colunas e linhas dos naipes
const LINHAS = { 2: [[C, T], [C, B]], 3: [[C, T], [C, M], [C, B]], 4: [[E, T], [D, T], [E, B], [D, B]], 5: [[E, T], [D, T], [C, M], [E, B], [D, B]], 6: [[E, T], [D, T], [E, M], [D, M], [E, B], [D, B]],
  7: [[E, T], [D, T], [C, 46], [E, M], [D, M], [E, B], [D, B]], 8: [[E, T], [D, T], [C, 46], [E, M], [D, M], [C, 88], [E, B], [D, B]],
  9: [[E, T], [D, T], [E, 53], [D, 53], [C, M], [E, 81], [D, 81], [E, B], [D, B]], 10: [[E, T], [D, T], [C, 39], [E, 53], [D, 53], [E, 81], [D, 81], [C, 95], [E, B], [D, B]] };
const use = (s, cx, cy, t, vira) => `<use href="#n${s}" x="${cx - t / 2}" y="${cy - t / 2}" width="${t}" height="${t}"${vira ? ` transform="rotate(180 ${cx} ${cy})"` : ''}/>`;
function frente(id) {
  const r = rk(id), s = su(id), dez = r === 10; let m;
  if (r > 10) m = `<image href="cartas/${'hdsc'[s]}${'jqk'[r - 11]}.webp" x="27" y="13" width="64" height="108" preserveAspectRatio="none"/><rect x="27" y="13" width="64" height="108" rx="1.500" fill="none" stroke="#23408e" stroke-width=".9"/>`;
  else if (r === 1) m = s === 2 ? `<g fill="none" stroke="currentColor"><use href="#n2" x="28" y="36" width="56" height="62" style="fill:none;stroke:currentColor;stroke-width:.7"/></g>${use(s, 56, 66.5, 46)}<path d="M56 48c3 7 10 10 10 16a5 5 0 0 1-8.500 3.500c.2 3 .8 5 2.500 7h-8c1.700-2 2.300-4 2.500-7A5 5 0 0 1 46 64c0-6 7-9 10-16z" fill="none" stroke="#fffdf6" stroke-width="1"/><circle cx="56" cy="62" r="2.200" fill="#fffdf6"/>` : use(s, 56, 67, 44);
  else { const t = r < 4 ? 19 : r < 9 ? 17 : 16; m = LINHAS[r].map(([x, y]) => use(s, x, y, t, y > M)).join(''); }
  return `<svg viewBox="0 0 96 134" class="face s${s}" aria-hidden="true">${m}<text x="${dez ? 2.500 : 5}" y="35" class="i${dez ? ' dez' : ''}">${RN[r]}</text>${use(s, dez ? 16 : 15.500, 51, 21)}${r > 10 ? '' : `<g transform="rotate(180 48 67)"><text x="${dez ? 3 : 4.500}" y="16" class="p${dez ? ' dez' : ''}">${RN[r]}</text>${use(s, 8, 23, 8)}</g>`}</svg>`;
}
const falada = id => id > 103 ? 'Carta fechada' : `${VAL[rk(id)]} de ${NAIPE[su(id)]}`;
const mini = (id, w = 46, cls = '') => `<span class="mini ${cls}" style="--w:${w}px" title="${id === null ? '' : falada(id)}">${id === null ? '<i class="verso"></i>' : frente(id)}</span>`;
window.Cartas = { frente, falada, mini, NAIPE };
})();
