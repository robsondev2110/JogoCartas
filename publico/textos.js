/* Textos: jogos, opções, regras e frases */
window.Textos = {
  formas: {
    solo: ['Sozinho contra bots', 'Você e a máquina, sem esperar ninguém'],
    um: ['Um contra um', 'Duas pessoas, frente a frente'],
    dupla: ['Em dupla contra bots', 'Duas pessoas no mesmo time'],
    cruzada: ['Um em cada dupla, com bots', 'Duas pessoas em times opostos'],
    cheia: ['Mesa cheia', 'Só pessoas, até o máximo do jogo']
  },
  jogos: {
    buraco: { nome: 'Buraco', resumo: '2 ou 4 jogadores', cartas: [18, 19, 20], chave: 'modo' },
    pife: { nome: 'Pife', resumo: '2 a 8 jogadores', cartas: [8, 21, 34] },
    truco: { nome: 'Truco', resumo: '2, 4 ou 6 jogadores', cartas: [39, 13, 41] },
    bisca: { nome: 'Bisca', resumo: '2, 3 ou 4 jogadores', cartas: [26, 32, 38] }
  },
  opcoes: {
    buraco: [
      ['modo', 'Tipo', [['aberto', 'Aberto'], ['fechado', 'Fechado'], ['stbl', 'STBL']], { aberto: 'Pega o lixo quando quiser. Vale sequência e trinca.', fechado: 'Só pega o lixo usando a carta de cima na hora. Vale sequência e trinca.', stbl: 'Fechado, sem trinca, e só bate com canastra limpa.' }],
      ['bater', 'Para bater', [['limpa', 'Canastra limpa'], ['qualquer', 'Qualquer canastra']]],
      ['alvo', 'Vai até', [[1500, '1500'], [3000, '3000'], [5000, '5000']]]
    ],
    pife: [
      ['coringa', 'Coringa', [['nao', 'Sem (pife)'], ['sim', 'Com (cacheta)']], { nao: 'Só trincas de naipes diferentes e sequências.', sim: 'A carta seguinte à vira, no mesmo naipe, serve de coringa.' }],
      ['alvo', 'Ganha quem bater', [[3, '3 vezes'], [5, '5 vezes'], [7, '7 vezes']]]
    ],
    truco: [],
    bisca: [['alvo', 'Vai até', [[2, '2 pontos'], [4, '4 pontos'], [7, '7 pontos']]]]
  },
  regras: {
    buraco: `<p>Ganha quem chegar primeiro aos pontos combinados, formando canastras: jogos de 7 ou mais cartas.</p>
<h3>A sua vez</h3><ol><li>Compre do monte ou pegue o lixo inteiro.</li><li>Se quiser, baixe jogos novos ou junte cartas aos seus.</li><li>Descarte uma carta.</li></ol>
<h3>Jogos que valem</h3><ul><li><b>Sequência:</b> 3 ou mais cartas seguidas do mesmo naipe. O ás vale antes do 2 ou depois do rei.</li><li><b>Trinca:</b> 3 ou mais cartas do mesmo número, de qualquer naipe (menos no STBL).</li><li><b>Coringa:</b> todo 2 substitui qualquer carta, no máximo um por jogo. No lugar dele, na sequência do próprio naipe, o 2 é carta normal e não suja.</li></ul>
<h3>Morto e batida</h3><ul><li>Ficou sem cartas? Você pega um morto, com 11 cartas novas. Se foi baixando tudo, continua jogando; se foi no descarte, usa na próxima vez.</li><li>Para bater, você já pegou o morto e tem uma canastra (limpa, se a mesa combinou assim).</li><li>Se o monte acaba, um morto que sobrou vira monte. Sem morto, a mão termina ali.</li></ul>
<h3>Em duplas</h3><p>Com 4 jogadores, quem está à sua frente é seu par. Os jogos na mesa são dos dois, e cada dupla pega só um morto.</p><h3>Pontos</h3><table><tr><td>Canastra limpa</td><td>200</td></tr><tr><td>Canastra suja</td><td>100</td></tr><tr><td>Sequência limpa de 13 cartas</td><td>500</td></tr><tr><td>Sequência limpa de ás a ás</td><td>1000</td></tr><tr><td>Bater</td><td>100</td></tr><tr><td>Não pegar o morto</td><td>−100</td></tr><tr><td>Ás</td><td>15</td></tr><tr><td>8 ao rei, e o 2</td><td>10</td></tr><tr><td>3 ao 7</td><td>5</td></tr></table><p>Cartas na mesa somam, cartas na mão descontam.</p>`,
    pife: `<p>Cada um tem 9 cartas. Bate quem juntar as 9 em trincas e sequências.</p>
<h3>A sua vez</h3><ol><li>Compre do monte ou pegue a carta de cima do lixo.</li><li>Descarte uma carta, ou bata se as outras 9 já estiverem fechadas.</li></ol>
<h3>Jogos que valem</h3><ul><li><b>Trinca:</b> 3 ou 4 cartas do mesmo número, com naipes diferentes.</li><li><b>Sequência:</b> 3 ou mais seguidas do mesmo naipe. O ás vale antes do 2 ou depois do rei.</li><li><b>Cacheta:</b> com coringa ligado, a carta seguinte à vira, no mesmo naipe, substitui qualquer uma.</li></ul><p>Na sua mão, os jogos já prontos aparecem com uma linha dourada. Cada batida vale 1 ponto, e com mais gente na mesa cada um joga por si.</p>`,
    truco: `<p>Truco paulista, até 12 pontos. Cada mão tem 3 cartas e ganha quem levar 2 das 3 rodadas.</p>
<h3>Força das cartas</h3><p>Da mais fraca para a mais forte: 4, 5, 6, 7, Q, J, K, A, 2, 3.</p><p>As <b>manilhas</b> ganham de todas: são as cartas do número seguinte à vira. Entre elas, ouros perde para espadas, que perde para copas, que perde para paus (o zap).</p>
<h3>Empate</h3><p>Empatou a primeira, decide a segunda. Empatou depois, ganha quem levou a primeira. Tudo empatado, ninguém pontua.</p>
<h3>Aumentar</h3><p>Na sua vez, peça truco: a mão passa a valer 3. O outro aceita, corre ou pede 6, depois 9, depois 12. Quem corre entrega o valor anterior.</p>
<h3>Em times</h3><p>Com 4 ou 6 jogadores, os lugares alternam os times. Vale a maior carta da mesa, e qualquer pessoa do time responde ao truco.</p><h3>Mão de onze</h3><p>Quem tem 11 decide se joga (vale 3) ou corre (o outro ganha 1), e ninguém pede truco. Com 11 a 11, a mão decide a partida.</p>`,
    bisca: `<p>40 cartas, 3 na mão. Ganha a partida quem fizer mais dos 120 pontos.</p>
<h3>Vazas</h3><ul><li>Cada um joga uma carta. Se forem do mesmo naipe, ganha a mais forte.</li><li>Se o naipe for outro, ganha quem saiu, a não ser que a segunda carta seja trunfo.</li><li>Não precisa acompanhar o naipe. Quem ganha compra primeiro e sai na próxima.</li></ul>
<h3>Força e pontos</h3><table><tr><td>Ás</td><td>11</td></tr><tr><td>7</td><td>10</td></tr><tr><td>Rei</td><td>4</td></tr><tr><td>Valete</td><td>3</td></tr><tr><td>Dama</td><td>2</td></tr><tr><td>6, 5, 4, 3, 2</td><td>0</td></tr></table><p>Cada partida vale 1 ponto, ou 2 se o outro lado ficar abaixo de 30. Com 4 pessoas joga-se em duplas; com 3, cada um por si e sem o 2 de copas.</p>`
  },
  avatares: ['🦊', '🐼', '🦁', '🐰', '🐨', '🐯', '🦄', '🐸', '🐙', '🦉', '🐶', '🐱'],
  emojis: ['😘', '😂', '😍', '😱', '😭', '😡', '🤔', '👏', '🔥', '❤️'],
  voa: [['🍅', 'Tomate'], ['🌹', 'Rosa'], ['💋', 'Beijo'], ['🍾', 'Champanhe'], ['🥊', 'Soco'], ['🍀', 'Sorte'], ['💣', 'Bomba'], ['🥧', 'Torta']],
  frases: ['Boa jogada!', 'Vai logo!', 'Que sorte, hein?', 'Hoje eu ganho!', 'Te amo', 'Cadê meu morto?', 'Só no blefe…', 'Revanche!']
};
