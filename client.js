
// client.js - Duelo Z (frontend de teste)
// Use ws://<host>:8080 como serverUrl no campo na página.
let ws = null;
let matchId = null;
let mySide = null;
let lastRtt = null;
const logEl = document.getElementById('log');

function log(...args){ logEl.innerHTML += '<div>'+args.join(' ')+'</div>'; logEl.scrollTop = logEl.scrollHeight; }

document.getElementById('connect').onclick = () => {
  const serverUrl = document.getElementById('serverUrl').value.trim();
  if (!serverUrl) { log('Informe serverUrl'); return; }
  if (ws && ws.readyState === WebSocket.OPEN) { log('Já conectado'); return; }
  ws = new WebSocket(serverUrl);
  ws.onopen = () => { log('Conectado ao servidor'); send('PING', {}); };
  ws.onmessage = (m) => {
    const { type, data } = JSON.parse(m.data);
    handleMsg(type, data);
  };
  ws.onclose = () => log('Desconectado');
  ws.onerror = (e) => log('Erro socket', e);
};

document.getElementById('find').onclick = () => {
  if (!ws) { log('Conecte-se primeiro'); return; }
  send('FIND_MATCH', {});
  log('Procurando partida rápida...');
};
document.getElementById('create').onclick = () => {
  if (!ws) { log('Conecte-se primeiro'); return; }
  send('CREATE_MATCH', {});
  log('Criou sala privada (MVP)');
};
document.getElementById('join').onclick = () => {
  if (!ws) { log('Conecte-se primeiro'); return; }
  send('JOIN_MATCH', {});
  log('Tentando entrar em sala privada (MVP)');
};

document.getElementById('reactBtn').onclick = () => {
  if (!matchId) { log('Sem partida'); return; }
  const clientInputTs = performance.now();
  send('PLAYER_INPUT', { matchId, clientInputTs, clientSendTs: Date.now() });
  log('Enviado input para servidor (client ts):', Math.round(clientInputTs));
};

document.getElementById('measure').onclick = measureRtt;

function send(type, data) {
  if (!ws || ws.readyState !== WebSocket.OPEN) { log('Socket fechado'); return; }
  ws.send(JSON.stringify({ type, data }));
}

function measureRtt() {
  const clientSentTs = Date.now();
  send('MEASURE_RTT', { clientTs: clientSentTs });
}

// handler
function handleMsg(type, data) {
  log('<<', type, JSON.stringify(data));
  if (type === 'HELLO') {
    // optional display
    log('ID do socket:', data.id);
  }
  if (type === 'PONG') {
    if (data.clientTs) {
      const rtt = Date.now() - data.clientTs;
      lastRtt = rtt;
      document.getElementById('rtt').innerText = 'RTT: ' + rtt + ' ms';
      log('RTT estimado:', rtt, 'ms (aprox)');
    }
  }
  if (type === 'MATCH_FOUND') {
    matchId = data.matchId;
    mySide = data.side;
    document.getElementById('matchInfo').innerText = 'Match: ' + matchId + ' | Você: ' + mySide;
    send('PLAYER_READY', { matchId, side: mySide });
  }
  if (type === 'QUEUED' || type === 'CREATED') {
    // show status
    log(data.msg || '');
  }
  if (type === 'ROUND_PREPARE') {
    document.getElementById('signal').style.background = '#222';
    document.getElementById('signal').innerText = 'Preparar...';
  }
  if (type === 'SIGNAL') {
    document.getElementById('signal').style.background = '#ffdd57';
    document.getElementById('signal').innerText = 'BIP!';
  }
  if (type === 'REACTED') {
    log('Você reagiu (servidor):', data.reaction);
  }
  if (type === 'ROUND_RESULT') {
    if (data.winner) {
      document.getElementById('signal').style.background = data.winner === mySide ? '#0f0' : '#800';
      document.getElementById('signal').innerText = data.winner === mySide ? 'VOCÊ VENCEU!' : 'VOCÊ PERDEU';
    } else {
      document.getElementById('signal').style.background = '#444';
      document.getElementById('signal').innerText = 'EMPATE';
    }
    matchId = null;
    mySide = null;
    setTimeout(()=>{ document.getElementById('signal').style.background='#222'; document.getElementById('signal').innerText='Aguardando...'; document.getElementById('matchInfo').innerText=''; }, 2500);
  }
}
