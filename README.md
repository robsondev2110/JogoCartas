# Salão de cartas

Buraco, pife (cacheta), truco paulista e bisca, no celular e no navegador. Com salas, bots de três níveis, relógio por jogada, dicas, reações, tema claro e escuro e volta automática de quem cai.

| Jogo | Jogadores |
|---|---|
| Buraco (aberto, fechado, STBL) | 2 ou 4 em duplas |
| Pife / cacheta | 2 a 8 |
| Truco paulista | 2, 4 ou 6 em times |
| Bisca | 2, 3 ou 4 |

## Ter o seu link

### Opção 1: GitHub Pages (grátis, sem servidor)

1. Crie um repositório no GitHub e envie esta pasta inteira para a branch `main`.
2. Em **Settings > Pages**, escolha **Source: GitHub Actions**.
3. Espere a ação "Publicar no GitHub Pages" terminar. O link fica assim: `https://SEU-USUARIO.github.io/NOME-DO-REPOSITORIO/`.

Aqui os aparelhos se ligam direto uns nos outros (WebRTC). Quem cria a sala hospeda a mesa:

- se essa pessoa fechar o jogo ou bloquear a tela, a partida pausa e continua quando ela voltar;
- cada sala é independente, então o número de salas não tem limite prático;
- não existe lista de salas abertas: entra-se pelo convite ou pelo código;
- algumas redes (4G de certas operadoras, Wi-Fi de empresa) bloqueiam ligação direta. Nesse caso use a opção 2;
- o primeiro contato entre os aparelhos passa pelo PeerJS, um serviço público e gratuito.

### Opção 2: servidor próprio (melhor para muita gente)

O servidor embaralha, confere cada jogada, manda a cada pessoa só as cartas dela e segura a partida mesmo que alguém caia.

No Render, por exemplo:

1. Envie esta pasta para um repositório no GitHub.
2. No Render, escolha **New > Blueprint** e aponte para o repositório. O arquivo `render.yaml` já tem tudo.
3. O link do serviço já é o jogo. Não precisa do GitHub Pages.

No plano grátis o serviço dorme depois de 15 minutos sem uso, leva cerca de um minuto para acordar e perde as salas guardadas quando reinicia. Enquanto há gente jogando ele não dorme.

Também funciona com `docker build -t salao . && docker run -p 3000:3000 salao`, ou em qualquer máquina com Node 18 ou mais novo.

Quer a página no GitHub Pages e o servidor em outro lugar? Ponha o endereço do servidor em `publico/config.js`.

## Instalar no celular

- **iPhone:** abra o link no Safari, toque em Compartilhar e em **Adicionar à Tela de Início**.
- **Android:** abra no Chrome, toque no menu e em **Instalar app** (ou **Adicionar à tela inicial**).

Depois de aberto uma vez, dá para jogar contra bots sem internet.

## Rodar no computador

```
npm install
npm start          # http://localhost:3000
npm test           # regras + 10 salas cheias com quedas de conexão
node teste/carga.js 60 30   # 60 salas por 30 segundos
```

## Onde está cada coisa

| Arquivo | O que faz |
|---|---|
| `publico/engine.js` | Regras dos quatro jogos, bots e explicações de jogada inválida |
| `publico/sala.js` | Lugares, formações, relógio e quem age quando alguém cai |
| `publico/hospede.js` | Hospeda salas, no servidor ou no aparelho de quem cria |
| `publico/rede.js` | Ligação: sozinho, servidor, direto entre aparelhos ou link do Claude |
| `publico/app.js`, `style.css` | Tela, animações, sons e temas |
| `servidor.js` | Serve a página e as salas por WebSocket |

## Créditos

Figuras das cartas: Adrian Kennard, [me.uk/cards](https://www.me.uk/cards/), domínio público (CC0), com cores ajustadas. Fontes Barlow e Limelight: SIL Open Font License. PeerJS e ws: licença MIT.
