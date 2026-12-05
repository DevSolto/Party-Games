# Party Games

Jogos de festa para jogar presencialmente. PWA. O site é estático; o Sem Noção e o Golpe de Estado usam o servidor de WebSocket.

- **Amigo Lixo**: uma carta por rodada, todo mundo aponta ao mesmo tempo pra quem é mais capaz daquilo. Quem levar mais dedo leva lixo. Quem chegar primeiro na meta é o Amigo Lixo da noite e paga a prenda. 3+ pessoas.
- **História Cabeluda**: enigmas mórbidos. O narrador lê, o resto pergunta, só vale sim ou não. +18.
- **Sem Noção**: complete a frase com a carta mais sem noção da mão; o juiz da rodada escolhe. Cada um no seu celular, numa sala com código. +18. Usa o servidor (WebSocket, em `server/`).
- **Golpe de Estado**: blefe e dedução social com cargos de um golpe (Presidente, Coronel, Deputado, Espião, Juiz). Cada um tem 2 apoios escondidos, diz ser quem quiser e grita "Fake news!" pra contestar. Na contestação, o contestado escolhe a carta, mostra o celular pra mesa e desliza: direita = verdade, esquerda = blefe. 2 a 10 pessoas, cada um no seu celular. Regras e equivalências com o jogo clássico no botão "Colinha".

## Rodar

```bash
npm install         # instala o site e o servidor
npm run dev         # site :5173 + servidor do Sem Noção :3001 (abre no celular pelo IP da rede)
npm run check       # valida as cartas e as histórias
npm test            # Sem Noção com bots (reconexão, queda rápida) + partidas do Golpe de Estado com bots
npm run build

# Testar o Sem Noção sozinho: crie uma sala e encha de bots
node server/test/fill-room.js CODIGO 2
```

Tudo num processo só (o servidor entrega o site e o WebSocket):

```bash
npm run build && npm start   # http://localhost:3001
```

## Estrutura

- `src/App.tsx`: menu de jogos. Cada jogo abre em `#amigo-lixo` ou `#cabeluda`.
- `src/games/<jogo>/`: cada jogo é autocontido (tela, componentes, dados, localStorage próprio).
- `server/`: servidor dos jogos online (Node + ws). Sem Noção em `game.js`, Golpe de Estado em `golpe.js`. Cada sala guarda o jogo dela; o cliente manda `game: 'golpe'` ao criar/entrar (sem isso é Sem Noção).
- Convites: `/?c=CODIGO` abre o Sem Noção e `/?g=CODIGO` abre o Golpe de Estado, com o código preenchido.
- Novo jogo: crie `src/games/<id>/App.tsx` recebendo `onSair` e adicione em `JOGOS` no `src/App.tsx`.

## Cartas do Amigo Lixo

`src/games/amigo-lixo/cartas.json`: `id`, `tipo` (`aponta` ou `maos`), `texto` (frase inteira), `tags` (zoeira, constrangedora, absurda, picante, pesada), `classificacao` (0, 12, 16, 18). Carta pesada vale 2 de lixo.

Para adicionar frases em lote, coloque arquivos em `frases/*.json` no formato `[{ "texto": "...", "categoria": "zoeira-leve" | "absurdas" | "constrangedoras" | "picante" }]` e rode `npm run frases`. Repetidas são ignoradas.

## Deploy

1. **Servidor (Render)**: New > Blueprint > este repositório. O `render.yaml` sobe só a pasta `server/`. Em `ALLOWED_ORIGINS`, coloque o domínio do site na Vercel.
2. **Site (Vercel)**: importe o repositório. `vercel.json` já define build e cache. Em Environment Variables, crie `VITE_WS_URL` com `wss://<seu-servico>.onrender.com/ws`.

O plano grátis do Render dorme sem uso: a primeira sala do dia pode levar até 1 minuto pra abrir. Os outros jogos não dependem do servidor.
