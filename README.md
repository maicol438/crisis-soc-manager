# 🛡️ Crisis SOC — Sistema de Gestión de Crisis Asimétrico

Sistema de juego cooperativo en tiempo real para gestión de crisis de **Ciberseguridad (SOC/Ransomware)**.

## 👥 Integrantes
<!-- Añade aquí los nombres completos de la pareja -->
- Integrante 1: ___________________________
- Integrante 2: ___________________________

## 🎯 Temática
**Ciberseguridad — SOC (Security Operations Center) / Ataque Ransomware**

## 🏗️ Arquitectura

```
crisis-soc/
├── server.js          # Servidor principal (Express + Socket.io)
├── swagger.json       # Definición OpenAPI 3.0 de la REST API
├── package.json
└── public/
    ├── index.html     # Página de entrada (crear/unirse a sala)
    ├── monitor.html   # Vista del Monitor (métricas + códigos)
    └── technician.html # Vista del Técnico (consola de acciones)
```

## ⚙️ Instalación

```bash
# 1. Clonar el repositorio
git clone <URL_DEL_REPOSITORIO>
cd crisis-soc

# 2. Instalar dependencias
npm install

# 3. Iniciar el servidor
npm start
# O en modo desarrollo con auto-reload:
npm run dev
```

El servidor arranca en **http://localhost:3000**

## 🚀 Cómo Jugar

1. Abre **http://localhost:3000** en dos navegadores (o dos pestañas/dispositivos)
2. Crea una sala (o ingresa un ID compartido) en ambos
3. **Jugador 1** selecciona el rol **Monitor** → ve métricas + códigos de acción
4. **Jugador 2** selecciona el rol **Técnico** → ejecuta contramedidas
5. Cuando ambos están conectados, la crisis comienza automáticamente
6. El **Monitor** comunica los códigos al **Técnico** verbalmente
7. El **Técnico** ingresa los códigos para ejecutar acciones
8. ¡Trabajen juntos para llevar todas las métricas a niveles seguros!

## 📡 Eventos Socket.io

| Evento | Dirección | Payload | Descripción |
|--------|-----------|---------|-------------|
| `join-room` | Cliente → Servidor | `{ roomId, role }` | Unirse a una sala como monitor o technician |
| `state-update` | Servidor → Cliente | `{ metrics, phase, logs, actionCodes }` | Actualización de estado (cada segundo) |
| `action` | Cliente → Servidor | `{ roomId, code }` | Técnico ejecuta una acción con código |
| `action-result` | Servidor → Técnico | `{ success, message, action }` | Resultado de la acción ejecutada |
| `game-start` | Servidor → Sala | `{ message }` | Ambos jugadores conectados, crisis inicia |
| `game-over` | Servidor → Sala | `{ message }` | Crisis llegó al 100%, derrota |
| `game-won` | Servidor → Sala | `{ message }` | Crisis neutralizada, victoria |
| `update-state` | Cliente → Servidor | `{ roomId }` | Solicitar actualización manual de estado |

## 🌐 REST API

| Método | Ruta | Descripción |
|--------|------|-------------|
| `GET` | `/api/rooms` | Listar todas las salas activas |
| `POST` | `/api/rooms` | Crear nueva sala (body: `{ roomId? }`) |
| `GET` | `/api/rooms/:roomId` | Estado detallado de una sala |
| `DELETE` | `/api/rooms/:roomId` | Eliminar una sala |
| `POST` | `/api/rooms/:roomId/reset` | Reiniciar métricas de una sala |

📚 **Swagger UI**: http://localhost:3000/api-docs

## 🎮 Mecánica de Juego

### Métricas del Sistema (Monitor las ve)
| Métrica | Inicio | Crecimiento | Crítico |
|---------|--------|-------------|---------|
| Tráfico Malicioso | 12% | +0.6-1.2%/seg | > 80% |
| Archivos Encriptados | 8% | +0.4-0.9%/seg | > 80% |
| Intentos Fallidos | 180 | +4-12/seg | > 800 |

### Acciones Disponibles (Técnico las ejecuta)
| Código | Acción | Efecto |
|--------|--------|--------|
| `ISO-####` | Aislar Red | Tráfico -28%, Logins -100 |
| `DEC-####` | Desencriptar | Archivos -35% |
| `BLK-####` | Bloquear Puertos | Logins -600 |
| `EMR-####` | Apagado Emergencia | Tráfico -45%, Archivos -20%, Logins -300 |

> Cada código es de **un solo uso**. Al ejecutarse, el Monitor verá un nuevo código.

### Condición de Victoria
Llevar simultáneamente:
- Tráfico Malicioso < 5%
- Archivos Encriptados < 5%
- Intentos Fallidos < 50

### Condición de Derrota
El Nivel de Crisis global llega al **100%**

## 🧪 Pruebas

### Swagger (REST)
Accede a **http://localhost:3000/api-docs** para probar todos los endpoints.

### Socket Tester (Postman / wscat)
```bash
# Instalar wscat
npm install -g wscat

# Conectar
wscat -c ws://localhost:3000/socket.io/?EIO=4&transport=websocket

# Enviar evento join-room
42["join-room", {"roomId": "TEST01", "role": "monitor"}]

# Enviar acción (como técnico)
42["action", {"roomId": "TEST01", "code": "ISO-1234"}]
```

## 🛠️ Tecnologías
- **Node.js** + **Express 4** — Servidor HTTP
- **Socket.io 4** — Comunicación en tiempo real bidireccional
- **Swagger UI Express** — Documentación interactiva de la API REST
- **HTML5 / CSS3 / Vanilla JS** — Frontends (sin frameworks)
