const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const swaggerUi = require('swagger-ui-express');
const path = require('path');
const swaggerDocument = require('./swagger.json');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] }
});

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ─── Swagger ──────────────────────────────────────────────────────────────────
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));

// ─── In-memory store ──────────────────────────────────────────────────────────
const rooms = new Map();

// ─── Constantes ───────────────────────────────────────────────────────────────
const ACTION_PREFIXES = {
  ISOLATE_NETWORK:    'ISO',
  DECRYPT_FILES:      'DEC',
  BLOCK_PORTS:        'BLK',
  EMERGENCY_SHUTDOWN: 'EMR'
};

const ACTION_EFFECTS = {
  ISOLATE_NETWORK:    { maliciousTraffic: -28, encryptedFiles: 0,   failedLogins: -100 },
  DECRYPT_FILES:      { maliciousTraffic: -5,  encryptedFiles: -35, failedLogins: 0    },
  BLOCK_PORTS:        { maliciousTraffic: -10, encryptedFiles: 0,   failedLogins: -600 },
  EMERGENCY_SHUTDOWN: { maliciousTraffic: -45, encryptedFiles: -20, failedLogins: -300 }
};

const ACTION_MESSAGES = {
  ISOLATE_NETWORK:    '🛡️  Protocolo de aislamiento de red ejecutado. Tráfico malicioso reducido.',
  DECRYPT_FILES:      '🔑 Llave de desencriptación generada. Archivos recuperados.',
  BLOCK_PORTS:        '🔒 Puertos IP bloqueados. Intentos de intrusión detenidos.',
  EMERGENCY_SHUTDOWN: '⛔ Apagado de emergencia activado. Impacto total en el sistema.'
};

// ─── Helpers ──────────────────────────────────────────────────────────────────
function generateCode(prefix) {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${num}`;
}

function generateAllCodes() {
  const codes = {};
  for (const [action, prefix] of Object.entries(ACTION_PREFIXES)) {
    codes[action] = generateCode(prefix);
  }
  return codes;
}

function computeCrisis(metrics) {
  const t = Math.min(metrics.maliciousTraffic, 100);
  const e = Math.min(metrics.encryptedFiles, 100);
  const l = Math.min(metrics.failedLogins / 10, 100); // 1000 logins → 100%
  return Math.min(100, Math.round(t * 0.4 + e * 0.4 + l * 0.2));
}

function timestamp() {
  return new Date().toLocaleTimeString('es-CO', { hour12: false });
}

function createRoom(roomId) {
  return {
    roomId,
    phase: 'waiting', // waiting | playing | gameover | won
    metrics: {
      maliciousTraffic: 12,
      encryptedFiles: 8,
      failedLogins: 180,
      crisisLevel: 0
    },
    actionCodes: generateAllCodes(),
    players: { monitor: null, technician: null },
    logs: [`[${timestamp()}] 🟡 Sala ${roomId} creada. Esperando jugadores...`],
    intervalId: null
  };
}

function emitState(roomId) {
  const room = rooms.get(roomId);
  if (!room) return;
  io.to(roomId).emit('state-update', {
    metrics: room.metrics,
    phase: room.phase,
    logs: room.logs.slice(-30),
    actionCodes: room.actionCodes
  });
}

// ─── Ciclo de Degradación ─────────────────────────────────────────────────────
function startDegradation(roomId) {
  const room = rooms.get(roomId);
  if (!room || room.intervalId) return;

  room.intervalId = setInterval(() => {
    const r = rooms.get(roomId);
    if (!r || r.phase !== 'playing') {
      clearInterval(r?.intervalId);
      return;
    }

    // Empeoramiento gradual de métricas
    r.metrics.maliciousTraffic = Math.min(100, r.metrics.maliciousTraffic + (0.6 + Math.random() * 0.6));
    r.metrics.encryptedFiles   = Math.min(100, r.metrics.encryptedFiles   + (0.4 + Math.random() * 0.5));
    r.metrics.failedLogins     = Math.min(9999, r.metrics.failedLogins    + Math.floor(4 + Math.random() * 8));
    r.metrics.crisisLevel      = computeCrisis(r.metrics);

    // Condición de derrota
    if (r.metrics.crisisLevel >= 100) {
      r.phase = 'gameover';
      clearInterval(r.intervalId);
      r.intervalId = null;
      r.logs.push(`[${timestamp()}] 💀 SISTEMA COMPROMETIDO. El ransomware tomó el control total.`);
      io.to(roomId).emit('game-over', {
        message: 'El sistema fue completamente comprometido. El ransomware ganó.'
      });
    }

    emitState(roomId);
  }, 1000);
}

// ─── REST API ─────────────────────────────────────────────────────────────────

/**
 * @swagger GET /api/rooms
 */
app.get('/api/rooms', (req, res) => {
  const list = Array.from(rooms.values()).map(r => ({
    roomId: r.roomId,
    phase: r.phase,
    players: {
      monitor:    r.players.monitor    ? 'conectado' : 'esperando',
      technician: r.players.technician ? 'conectado' : 'esperando'
    },
    metrics: r.metrics
  }));
  res.json({ total: list.length, rooms: list });
});

app.post('/api/rooms', (req, res) => {
  const roomId = (req.body.roomId || Math.random().toString(36).substring(2, 8)).toUpperCase();
  if (rooms.has(roomId)) {
    return res.status(409).json({ error: 'La sala ya existe', roomId });
  }
  const room = createRoom(roomId);
  rooms.set(roomId, room);
  res.status(201).json({ roomId, message: 'Sala creada exitosamente', phase: room.phase });
});

app.get('/api/rooms/:roomId', (req, res) => {
  const room = rooms.get(req.params.roomId.toUpperCase());
  if (!room) return res.status(404).json({ error: 'Sala no encontrada' });
  res.json({
    roomId:  room.roomId,
    phase:   room.phase,
    metrics: room.metrics,
    players: {
      monitor:    room.players.monitor    ? 'conectado' : 'esperando',
      technician: room.players.technician ? 'conectado' : 'esperando'
    },
    logs: room.logs.slice(-20)
  });
});

app.delete('/api/rooms/:roomId', (req, res) => {
  const room = rooms.get(req.params.roomId.toUpperCase());
  if (!room) return res.status(404).json({ error: 'Sala no encontrada' });
  if (room.intervalId) clearInterval(room.intervalId);
  rooms.delete(req.params.roomId.toUpperCase());
  res.json({ message: `Sala ${req.params.roomId} eliminada correctamente` });
});

app.post('/api/rooms/:roomId/reset', (req, res) => {
  const roomId = req.params.roomId.toUpperCase();
  const old = rooms.get(roomId);
  if (!old) return res.status(404).json({ error: 'Sala no encontrada' });
  if (old.intervalId) clearInterval(old.intervalId);
  const fresh = createRoom(roomId);
  fresh.players = old.players; // conserva los jugadores conectados
  rooms.set(roomId, fresh);
  io.to(roomId).emit('game-reset', { message: 'La sala fue reiniciada.' });
  emitState(roomId);
  res.json({ message: 'Sala reiniciada', roomId });
});

// ─── Socket.io ────────────────────────────────────────────────────────────────
io.on('connection', (socket) => {
  console.log(`[+] Socket conectado: ${socket.id}`);

  // ── join-room ──────────────────────────────────────────────────────────────
  socket.on('join-room', ({ roomId, role }) => {
    const rid = (roomId || '').toUpperCase();
    if (!rid || !['monitor', 'technician'].includes(role)) {
      return socket.emit('error', { message: 'roomId y role (monitor|technician) son requeridos.' });
    }

    let room = rooms.get(rid);
    if (!room) {
      room = createRoom(rid);
      rooms.set(rid, room);
    }

    if (role === 'monitor' && room.players.monitor && room.players.monitor !== socket.id) {
      return socket.emit('error', { message: 'Ya hay un Monitor activo en esta sala.' });
    }
    if (role === 'technician' && room.players.technician && room.players.technician !== socket.id) {
      return socket.emit('error', { message: 'Ya hay un Técnico activo en esta sala.' });
    }

    room.players[role] = socket.id;
    socket.join(rid);
    socket.data.roomId = rid;
    socket.data.role   = role;

    const icon = role === 'monitor' ? '👁️  Monitor' : '🔧 Técnico';
    room.logs.push(`[${timestamp()}] ${icon} conectado a la sala ${rid}.`);

    socket.emit('joined', { role, roomId: rid, message: `Conectado como ${role} en sala ${rid}` });
    emitState(rid);

    // Iniciar juego cuando ambos jugadores estén listos
    if (room.players.monitor && room.players.technician && room.phase === 'waiting') {
      room.phase = 'playing';
      room.metrics.crisisLevel = computeCrisis(room.metrics);
      room.logs.push(`[${timestamp()}] 🚨 ALERTA CRÍTICA: Ataque de ransomware detectado en la red corporativa. ¡La crisis ha comenzado!`);
      io.to(rid).emit('game-start', {
        message: '¡Ataque detectado! Coordinen para neutralizar la amenaza.'
      });
      startDegradation(rid);
      emitState(rid);
    }
  });

  // ── action ─────────────────────────────────────────────────────────────────
  socket.on('action', ({ roomId, code }) => {
    const rid = (roomId || '').toUpperCase();
    const room = rooms.get(rid);

    if (!room) return socket.emit('error', { message: 'Sala no encontrada.' });
    if (room.phase !== 'playing') return socket.emit('action-result', { success: false, message: 'El juego no está en curso.' });
    if (socket.data.role !== 'technician') return socket.emit('error', { message: 'Solo el Técnico puede ejecutar acciones.' });

    // Buscar el código entre las acciones disponibles
    let matchedAction = null;
    for (const [action, actionCode] of Object.entries(room.actionCodes)) {
      if (actionCode === (code || '').toUpperCase()) {
        matchedAction = action;
        break;
      }
    }

    if (!matchedAction) {
      room.logs.push(`[${timestamp()}] ❌ Código inválido ingresado: ${code}`);
      emitState(rid);
      return socket.emit('action-result', { success: false, message: `Código "${code}" no válido. Pide confirmación al Monitor.` });
    }

    // Aplicar efectos de la acción
    const effects = ACTION_EFFECTS[matchedAction];
    room.metrics.maliciousTraffic = Math.max(0, room.metrics.maliciousTraffic + effects.maliciousTraffic);
    room.metrics.encryptedFiles   = Math.max(0, room.metrics.encryptedFiles   + effects.encryptedFiles);
    room.metrics.failedLogins     = Math.max(0, room.metrics.failedLogins     + effects.failedLogins);
    room.metrics.crisisLevel      = computeCrisis(room.metrics);

    // Regenerar código usado (nuevo código para la misma acción)
    room.actionCodes[matchedAction] = generateCode(ACTION_PREFIXES[matchedAction]);

    const msg = ACTION_MESSAGES[matchedAction];
    room.logs.push(`[${timestamp()}] ✅ ${msg}`);

    // Verificar victoria
    if (
      room.metrics.maliciousTraffic < 5 &&
      room.metrics.encryptedFiles   < 5 &&
      room.metrics.failedLogins     < 50
    ) {
      room.phase = 'won';
      clearInterval(room.intervalId);
      room.intervalId = null;
      room.logs.push(`[${timestamp()}] 🏆 SISTEMA ASEGURADO. Amenaza neutralizada con éxito.`);
      io.to(rid).emit('game-won', { message: '¡Felicidades! El ataque fue contenido. Sistema seguro.' });
    }

    socket.emit('action-result', { success: true, message: msg, action: matchedAction });
    emitState(rid);
  });

  // ── update-state (solicitud manual) ────────────────────────────────────────
  socket.on('update-state', ({ roomId }) => {
    emitState((roomId || '').toUpperCase());
  });

  // ── disconnect ─────────────────────────────────────────────────────────────
  socket.on('disconnect', () => {
    const { roomId, role } = socket.data;
    if (!roomId) return;
    const room = rooms.get(roomId);
    if (!room) return;

    if (room.players[role] === socket.id) {
      room.players[role] = null;
      const icon = role === 'monitor' ? '👁️  Monitor' : '🔧 Técnico';
      room.logs.push(`[${timestamp()}] ⚠️  ${icon} desconectado.`);

      if (room.phase === 'playing') {
        room.phase = 'waiting';
        clearInterval(room.intervalId);
        room.intervalId = null;
        room.logs.push(`[${timestamp()}] ⏸️  Juego pausado. Esperando reconexión...`);
      }
      emitState(roomId);
    }
    console.log(`[-] Socket desconectado: ${socket.id}`);
  });
});

// ─── Arranque ─────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`🚀 Servidor SOC corriendo en: http://localhost:${PORT}`);
  console.log(`📚 Swagger UI:               http://localhost:${PORT}/api-docs`);
  console.log(`🎮 Monitor:                  http://localhost:${PORT}/monitor.html`);
  console.log(`🔧 Técnico:                  http://localhost:${PORT}/technician.html`);
});
