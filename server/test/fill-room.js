// Uso: node server/test/fill-room.js CODIGO [quantos] [porta]
// Entra bots numa sala para testar no celular/navegador. Eles jogam sozinhos.
import WebSocket from 'ws';

const [code, count = '2', port = '3001'] = process.argv.slice(2);
if (!code) {
  console.error('Informe o código da sala.');
  process.exit(1);
}
const names = ['Robô Tarado', 'Bot Cancelado', 'Tia do Zap', 'Coach Quântico', 'Primo Bêbado'];

for (let i = 0; i < Number(count); i++) {
  const ws = new WebSocket(`ws://localhost:${port}/ws`);
  const send = (o) => ws.send(JSON.stringify(o));
  let busy = false;
  ws.on('open', () => send({ t: 'join', code, name: names[i % names.length] }));
  ws.on('message', (raw) => {
    const m = JSON.parse(raw);
    if (m.t === 'error') console.log(names[i], 'erro:', m.msg);
    if (m.t !== 'state' || busy) return;
    const delay = 1500 + Math.random() * 3000;
    if (m.phase === 'submitting' && !m.me.isJudge && !m.me.submitted) {
      busy = true;
      setTimeout(() => {
        const ids = [...m.me.hand].sort(() => Math.random() - 0.5).slice(0, m.black.lacunas).map((c) => c.id);
        send({ t: 'submit', cards: ids });
        busy = false;
      }, delay);
    } else if (m.phase === 'judging' && m.me.isJudge) {
      busy = true;
      setTimeout(() => {
        send({ t: 'pick', index: Math.floor(Math.random() * m.subs.length) });
        busy = false;
      }, delay + 2000);
    }
  });
  ws.on('close', () => console.log(names[i], 'saiu'));
}
