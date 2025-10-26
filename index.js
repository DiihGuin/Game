// Duelo Z - servidor WebSocket autoritativo (MVP)
// Run: npm install && npm start
const WebSocket = require('ws');
const { v4: uuidv4 } = require('uuid');

const PORT = process.env.PORT ? parseInt(process.env.PORT) : 8080;
const wss = new WebSocket.Server({ port: PORT });
console.log('Duelo Z WebSocket server rodando na porta', PORT);

const waitingQueue = [];
const matches = new Map();

function send(ws, type, data) {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  ws.send(JSON.stringify({ type, data }));
}

function broadcast(match, type, data) {
  [match.blue.ws, match.red.ws].forEach(ws => {
    send(ws, type, data);
  });
}

wss.on('connection', (ws) => {
  ws.id = uuidv4();
  ws.isAlive = true;

  ws.on('message', (msg) => {
    try {
      const { type, data } = JSON.parse(msg);
      handleMessage(ws, type, data);
    } catch (e) {
      console.error('mensagem inválida', e);
      send(ws, 'ERROR', { msg: 'invalid json' });
    }
  });

  ws.on('pong', () => { ws.isAlive = true; });

  send(ws, 'HELLO', { msg: 'welcome', id: ws.id });
});

function handleMessage(ws, type, data) {
  if (type === 'FIND_MATCH') {
    if (waitingQueue.length === 0) {
      waitingQueue.push({ ws, info: data });
      send(ws, 'QUEUED', { msg: 'aguardando oponente' });
    } else {
      const opponent = waitingQueue.shift();
      createMatch(opponent.ws, ws);
    }
  }

  if (type === 'CREATE_MATCH') {
    waitingQueue.push({ ws, info: data, private: true });
    send(ws, 'CREATED', { msg: 'sala criada, aguardando adversário' });
  }

  if (type === 'JOIN_MATCH') {
    const idx = waitingQueue.findIndex(q => q.private);
    if (idx >= 0) {
      const p = waitingQueue.splice(idx,1)[0];
      createMatch(p.ws, ws);
    } else {
      send(ws, 'NO_MATCH', { msg: 'nenhuma sala privada disponível' });
    }
  }

  if (type === 'PING' || type === 'MEASURE_RTT') {
    send(ws, 'PONG', { serverTs: Date.now(), clientTs: data && data.clientTs ? data.clientTs : null });
  }

  if (type === 'PLAYER_READY') {
    const match = matches.get(data.matchId);
    if (!match) return send(ws, 'ERROR', { msg: 'match not found' });
    const player = (match.blue.ws === ws) ? match.blue : (match.red.ws === ws ? match.red : null);
    if (!player) return;
    player.ready = true;
    broadcast(match, 'PLAYER_READY_ACK', { side: player.side });
    if (match.blue.ready && match.red.ready && !match.started) {
      startRound(match);
    }
  }

  if (type === 'PLAYER_INPUT') {
    const match = matches.get(data.matchId);
    if (!match) return;
    const player = (match.blue.ws === ws) ? match.blue : (match.red.ws === ws ? match.red : null);
    if (!player) return;
    const serverReceiveTs = Date.now();
    const estimatedLatency = player.avgRtt || 200;
    const adjusted = serverReceiveTs - Math.round(estimatedLatency/2);
    if (adjusted < match.signalTs) {
      player.falseStart = true;
      player.reaction = Infinity;
    } else {
      player.reaction = adjusted - match.signalTs;
    }
    player.serverReceiveTs = serverReceiveTs;
    if ((match.blue.reaction !== null && match.red.reaction !== null) || Date.now() - match.signalTs > match.roundTimeout) {
      concludeRound(match);
    } else {
      send(player.ws, 'REACTED', { reaction: player.reaction });
    }
  }

  if (type === 'DISCONNECT_ME') {
    ws.terminate();
  }
}

function createMatch(wsA, wsB) {
  const matchId = uuidv4();
  const match = {
    id: matchId,
    blue: { ws: wsA, side: 'blue', ready: false, reaction: null, avgRtt: 200 },
    red: { ws: wsB, side: 'red', ready: false, reaction: null, avgRtt: 200 },
    stake: 1,
    mode: 'best_of_1',
    started: false,
    signalTs: null,
    roundTimeout: 5000,
  };
  matches.set(matchId, match);
  send(wsA, 'MATCH_FOUND', { matchId, side: 'blue' });
  send(wsB, 'MATCH_FOUND', { matchId, side: 'red' });
  return match;
}

function startRound(match) {
  match.started = true;
  match.blue.reaction = null; match.red.reaction = null;
  match.blue.falseStart = false; match.red.falseStart = false;
  broadcast(match, 'ROUND_PREPARE', { msg: 'Preparar-se...', countdown: 1500 });
  setTimeout(() => {
    const offset = Math.floor(800 + Math.random() * 2200);
    setTimeout(() => {
      match.signalTs = Date.now();
      broadcast(match, 'SIGNAL', { signalTs: match.signalTs });
      setTimeout(() => { concludeRound(match); }, match.roundTimeout + 100);
    }, offset);
  }, 1500);
}

function concludeRound(match) {
  if (!match) return;
  const b = match.blue, r = match.red;
  const bVal = (b.falseStart ? Infinity : (b.reaction===null?Infinity:b.reaction));
  const rVal = (r.falseStart ? Infinity : (r.reaction===null?Infinity:r.reaction));
  let winner = null, loser = null;
  if (bVal < rVal) { winner = b; loser = r; }
  else if (rVal < bVal) { winner = r; loser = b; }
  if (winner) {
    broadcast(match, 'ROUND_RESULT', {
      winner: winner.side,
      winnerReaction: winner.reaction,
      loserReaction: loser.reaction
    });
    matches.delete(match.id);
  } else {
    broadcast(match, 'ROUND_RESULT', { winner: null, msg: 'Empate ou ambos false start' });
    matches.delete(match.id);
  }
}

// cleanup heartbeat
setInterval(() => {
  wss.clients.forEach((ws) => {
    if (!ws.isAlive) return ws.terminate();
    ws.isAlive = false;
    ws.ping(() => {});
  });
}, 30000);