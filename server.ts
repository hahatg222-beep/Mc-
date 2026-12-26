import http from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';

const PORT = Number(process.env.PORT || 10000);

type RoomPlayer = {
  id: string;
  name: string;
  x: number;
  y: number;
  mode: string;
};

type Room = {
  code: string;
  mode: string;
  players: Map<string, RoomPlayer>;
};

const rooms = new Map<string, Room>();

function makeCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', 'http://localhost');
  if (url.pathname === '/' || url.pathname === '/health') {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('ws server running');
    return;
  }
  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Not found');
});

const wss = new WebSocketServer({ noServer: true });

server.on('upgrade', (req, socket, head) => {
  const url = new URL(req.url || '/', 'http://localhost');
  if (url.pathname !== '/ws') {
    socket.write('HTTP/1.1 404 Not Found\r\n\r\n');
    socket.destroy();
    return;
  }

  const origin = req.headers.origin;
  const allowed =
    !origin ||
    origin.startsWith('capacitor://') ||
    origin.startsWith('http://localhost') ||
    origin.startsWith('https://localhost') ||
    origin.endsWith('.onrender.com');

  if (!allowed) {
    socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
    socket.destroy();
    return;
  }

  wss.handleUpgrade(req, socket, head, (ws) => {
    wss.emit('connection', ws, req);
  });
});

type ClientMeta = {
  id: string;
  name: string;
  roomCode: string | null;
  ws: WebSocket;
};

const wssClients = new Map<string, ClientMeta>();
let nextId = 1;

function broadcastRoom(room: Room, payload: unknown, excludeId?: string) {
  const raw = JSON.stringify(payload);
  for (const [id, client] of wssClients.entries()) {
    if (id === excludeId) continue;
    if (client.roomCode === room.code && client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(raw);
    }
  }
}

wss.on('connection', (ws) => {
  const id = `p_${nextId++}`;
  const meta: ClientMeta = { id, name: 'Người chơi', roomCode: null, ws };
  wssClients.set(id, meta);

  ws.send(JSON.stringify({ type: 'connected', id }));

  ws.on('message', (data) => {
    let msg: any;
    try {
      msg = JSON.parse(String(data));
    } catch {
      return;
    }

    if (msg.type === 'create_room') {
      const code = makeCode();
      const room: Room = {
        code,
        mode: msg.mode || 'survival',
        players: new Map(),
      };
      meta.name = String(msg.name || 'Người chơi').slice(0, 24);
      meta.roomCode = code;
      room.players.set(id, { id, name: meta.name, x: 0, y: 0, mode: room.mode });
      rooms.set(code, room);

      ws.send(
        JSON.stringify({
          type: 'room_created',
          code,
          players: Array.from(room.players.values()),
        })
      );
      return;
    }

    if (msg.type === 'join_room') {
      const code = String(msg.code || '').toUpperCase();
      const room = rooms.get(code);
      if (!room) {
        ws.send(JSON.stringify({ type: 'error', message: 'Không tìm thấy phòng.' }));
        return;
      }
      meta.name = String(msg.name || 'Người chơi').slice(0, 24);
      meta.roomCode = code;
      room.players.set(id, { id, name: meta.name, x: 0, y: 0, mode: room.mode });

      ws.send(
        JSON.stringify({
          type: 'room_joined',
          code,
          players: Array.from(room.players.values()),
        })
      );
      broadcastRoom(room, { type: 'player_joined', player: room.players.get(id) }, id);
      return;
    }

    if (msg.type === 'state' && meta.roomCode) {
      const room = rooms.get(meta.roomCode);
      const player = room?.players.get(id);
      if (room && player) {
        player.x = Number(msg.x ?? player.x);
        player.y = Number(msg.y ?? player.y);
        broadcastRoom(room, { type: 'state', id, x: player.x, y: player.y }, id);
      }
      return;
    }

    if (msg.type === 'chat' && meta.roomCode) {
      const room = rooms.get(meta.roomCode);
      if (room) {
        broadcastRoom(room, {
          type: 'chat',
          id,
          name: meta.name,
          text: String(msg.text || '').slice(0, 200),
        });
      }
    }
  });

  ws.on('close', () => {
    const code = meta.roomCode;
    if (code) {
      const room = rooms.get(code);
      if (room) {
        room.players.delete(id);
        broadcastRoom(room, { type: 'player_left', id });
        if (room.players.size === 0) {
          rooms.delete(code);
        }
      }
    }
    wssClients.delete(id);
  });
});

server.listen(PORT, () => {
  console.log(`Server listening on :${PORT}`);
});
