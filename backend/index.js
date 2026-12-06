// index.js - Servidor principal con ruta pública de contacto
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const authRoutes = require('./routes/auth');
const materialesRoutes = require('./routes/materiales');
const clientesRoutes = require('./routes/clientes');
const empleadosRoutes = require('./routes/empleados');
const herramientasRoutes = require('./routes/herramientas'); 
const proyectosRoutes = require('./routes/proyectos');
const dashboardRoutes = require('./routes/dashboard');
const bitacoraRoutes = require('./routes/bitacora');
const contactoRoutes = require('./routes/contacto'); // 🆕 RUTA PÚBLICA

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', true);

// Cabeceras básicas de seguridad HTTP
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  next();
});

const allowedOrigins = [
  'https://www.grupomolet.info',
  'https://grupomolet.info',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  ...(process.env.CORS_ORIGIN
    ? process.env.CORS_ORIGIN.split(',').map((o) => o.trim()).filter(Boolean)
    : [])
];

app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin) || /^https:\/\/[a-z0-9-]+\.netlify\.app$/i.test(origin)) {
      return callback(null, true);
    }
    return callback(new Error('Origen no permitido por CORS'));
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json({ limit: '20kb' }));

// Rutas de autenticación
app.use('/api/auth', authRoutes);

// CRUD de materiales y clientes (requieren auth)
app.use('/api/materiales', materialesRoutes);
app.use('/api/clientes', clientesRoutes);
app.use('/api/empleados', empleadosRoutes);
app.use('/api/herramientas', herramientasRoutes);
app.use('/api/proyectos', proyectosRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/bitacora', bitacoraRoutes);

// 🤫 RUTA PÚBLICA DE CONTACTO (SIN AUTENTICACIÓN)
app.use('/api/contacto', contactoRoutes);

// ruta protegida de prueba
const { verifyToken } = require('./middleware/authMiddleware');
app.get('/api/protected', verifyToken, (req, res) => {
  res.json({ message: `Hola ${req.user.usuario_usuario}, estás autenticado`, user: req.user });
});

// Ruta mínima de salud (sin exponer rutas internas)
app.get('/api/test', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString()
  });
});

// Middleware de manejo de errores
app.use((error, req, res, next) => {
  console.error('❌ Error no manejado:', error);
  res.status(500).json({
    success: false,
    error: 'Error interno del servidor'
  });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Backend corriendo en http://localhost:${PORT}`);
  console.log('📋 Rutas disponibles:');
  console.log('  🔐 /api/auth         - Autenticación');
  console.log('  📦 /api/materiales   - CRUD de materiales');
  console.log('  👥 /api/clientes     - CRUD de clientes');
  console.log('  🤫 /api/contacto/registro-contacto - PÚBLICO (sin auth)');
});