require('dotenv').config();
const http = require('http');
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const { Server } = require('socket.io');

const store = require('./store');
const rescueStore = require('./rescueStore');
const createLocationRouter = require('./routes/locationRoutes');
const authRoutes = require('./routes/authRoutes');
const createRescueRouter = require('./routes/rescueRoutes');
const speechRoutes = require('./routes/speechRoutes');
const { startSerialBridge } = require('./serialBridge');

const PORT = Number(process.env.PORT) || 5000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/animal_rescue';
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

const app = express();
app.set('trust proxy', 1);
app.use(cors({ origin: CLIENT_ORIGIN, credentials: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: CLIENT_ORIGIN,
    methods: ['GET', 'POST', 'DELETE'],
  },
});

io.on('connection', (socket) => {
  console.log(`[Socket.io] Client connected: ${socket.id}`);
  socket.on('disconnect', () => {
    console.log(`[Socket.io] Client disconnected: ${socket.id}`);
  });
});

app.use('/api', speechRoutes);
app.use('/api', createLocationRouter(io));
app.use('/api/auth', authRoutes);
app.use('/api/incidents', createRescueRouter(io));

async function bootstrap() {
  try {
    await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 3000 });
    console.log(`[MongoDB] Connected to ${MONGO_URI}`);
  } catch (err) {
    console.warn(
      `[MongoDB] Not reachable (${err.message}). Running with in-memory fallback store.`
    );
  }

  if (process.env.SERIAL_PORT) {
    startSerialBridge(async (payload) => {
      const updated = await store.recordLocation({
        ...payload,
        source: 'arduino-neo6m-serial',
      });
      io.emit('location:update', updated);
    });
  }

  server.listen(PORT, () => {
    console.log(`[Server] Animal Rescue GPS API running on http://localhost:${PORT}`);
  });
}

bootstrap();
