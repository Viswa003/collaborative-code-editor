const http = require('http');
const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const session = require('express-session');
const { Server } = require('socket.io');

const config = require('./config/env');
const { connectDB, getDBStatus } = require('./config/db');
const passport = require('./config/passport');
const authRoutes = require('./routes/authRoutes');
const { createRoomRouter } = require('./routes/roomRoutes');
const { registerSocketHandlers } = require('./socket/handlers');

const app = express();
const server = http.createServer(app);

if (config.isProd) {
  // Required behind Render/Railway/Nginx HTTPS reverse proxies so secure cookies work
  app.set('trust proxy', 1);
}

const cookieSameSite = process.env.COOKIE_SAMESITE || (config.isProd ? 'none' : 'lax');

const sessionMiddleware = session({
  secret: config.sessionSecret,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: cookieSameSite,
    secure: config.isProd,
    maxAge: 1000 * 60 * 60 * 24 * 7, // 7 days
  },
});

const corsOptions = {
  origin(origin, callback) {
    if (!origin || config.clientOrigins.includes(origin) || !config.isProd) {
      return callback(null, true);
    }
    return callback(new Error('Origin not allowed by CORS'));
  },
  credentials: true,
};

const io = new Server(server, {
  cors: corsOptions,
  pingTimeout: 20000,
  pingInterval: 25000,
});

// Express middleware
app.use(cors(corsOptions));
app.use(express.json({ limit: '2mb' }));
app.use(sessionMiddleware);
app.use(passport.initialize());
app.use(passport.session());

// Share Express session & Passport user with Socket.io
const wrap = (middleware) => (socket, next) => middleware(socket.request, {}, next);
io.use(wrap(sessionMiddleware));
io.use(wrap(passport.initialize()));
io.use(wrap(passport.session()));

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    db: getDBStatus(),
    uptime: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/rooms', createRoomRouter(io));

// Legacy aliases for backwards compatibility
app.use('/auth', authRoutes);

// Socket.io event handlers
registerSocketHandlers(io);

// Serve built React app in production (or whenever client/dist exists)
if (fs.existsSync(config.clientDistPath)) {
  app.use(express.static(config.clientDistPath));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/') || req.path.startsWith('/socket.io/')) {
      return next();
    }
    return res.sendFile(path.join(config.clientDistPath, 'index.html'));
  });
} else {
  app.get('/', (req, res) => {
    res.json({
      name: 'Coled API Server',
      version: '2.0.0',
      status: 'running',
      health: '/api/health',
    });
  });
}

// 404 handler for unknown API routes
app.use('/api/*', (req, res) => {
  res.status(404).json({ status: 'failure', message: 'API endpoint not found.' });
});

// Centralized error handler
app.use((err, req, res, next) => {
  console.error('[server] Unhandled error:', err.message);
  if (res.headersSent) return next(err);
  return res.status(500).json({ status: 'error', message: 'Internal server error.' });
});

async function start() {
  try {
    await connectDB();
  } catch (err) {
    console.error('[server] Failed to connect to MongoDB on startup:', err.message);
    process.exit(1);
  }

  server.listen(config.port, () => {
    console.log(`[server] Coled server listening on http://localhost:${config.port}`);
  });
}

start();
