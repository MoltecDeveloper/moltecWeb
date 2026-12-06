// routes/contacto.js - Backend simplificado para registro de clientes únicamente
const express = require('express');
const router = express.Router();
const db = require('../db');
const {
  registrarEnBitacora,
  obtenerIpCliente,
  obtenerPaisAproximado,
  TIPOS_EVENTO
} = require('../helpers/bitacoraHelper');

// 🛡️ RATE LIMITING STORE
const registroLimitStore = new Map();
const rateLimitLoggedStore = new Map();

// 🛡️ RATE LIMITING PARA REGISTRO DE CLIENTES
const RATE_WINDOW_MS = 5 * 60 * 1000; // 5 minutos
const MAX_REGISTRO_REQUESTS = 5;

const rateLimitRegistro = async (req, res, next) => {
  const clientIP = obtenerIpCliente(req);
  const now = Date.now();

  // Limpiar IPs expiradas para evitar fuga de memoria
  for (const [ip, timestamps] of registroLimitStore.entries()) {
    const valid = timestamps.filter(ts => now - ts < RATE_WINDOW_MS);
    if (valid.length === 0) {
      registroLimitStore.delete(ip);
    } else {
      registroLimitStore.set(ip, valid);
    }
  }
  for (const [ip, loggedAt] of rateLimitLoggedStore.entries()) {
    if (now - loggedAt >= RATE_WINDOW_MS) {
      rateLimitLoggedStore.delete(ip);
    }
  }

  const recentRequests = registroLimitStore.get(clientIP) || [];

  if (recentRequests.length >= MAX_REGISTRO_REQUESTS) {
    // Registrar activación de rate limit en bitácora (máximo 1 vez por ventana por IP)
    if (!rateLimitLoggedStore.has(clientIP)) {
      rateLimitLoggedStore.set(clientIP, now);
      const pais = await obtenerPaisAproximado(req);
      await registrarEnBitacora(
        TIPOS_EVENTO.RATE_LIMIT_ACTIVADO,
        1,
        {
          ruta: 'Formulario de contacto (/api/contacto/registro-contacto)',
          motivo: `Límite de ${MAX_REGISTRO_REQUESTS} solicitudes en 5 minutos excedido`,
          pais
        },
        req
      );
    }

    return res.status(429).json({
      success: false,
      error: 'Demasiadas solicitudes de registro. Intenta en unos minutos.'
    });
  }

  recentRequests.push(now);
  registroLimitStore.set(clientIP, recentRequests);
  next();
};

// 🛡️ FUNCIÓN PARA SANITIZAR DATOS (solo strings válidos)
const sanitizeInput = (input, maxLen = 100) => {
  if (typeof input !== 'string') return '';
  return input
    .trim()
    .replace(/[<>"'`\\]/g, '')
    .replace(/[\x00-\x1F\x7F]/g, '')
    .substring(0, maxLen);
};

// 🛡️ VALIDAR NOMBRE/APELLIDO (solo letras, espacios, acentos y guiones)
const isValidName = (value) => {
  return /^[A-Za-zÁÉÍÓÚáéíóúÑñÜü\s'-]{2,50}$/.test(value);
};

// 🛡️ FUNCIÓN PARA VALIDAR EMAIL
const isValidEmail = (email) => {
  if (email.length > 100) return false;
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  return emailRegex.test(email);
};

// 🛡️ FUNCIÓN PARA VALIDAR TELÉFONO GUATEMALTECO (8 dígitos)
const isValidPhone = (phone) => {
  if (typeof phone !== 'string') return false;
  const cleanPhone = phone.replace(/\D/g, '');
  return /^[2345678]\d{7}$/.test(cleanPhone);
};

// 🤫 REGISTRO SILENCIOSO DE CLIENTE DESDE FORMULARIO DE CONTACTO
router.post('/registro-contacto', rateLimitRegistro, async (req, res) => {
  try {
    let { nombre, apellido, email, telefono, website } = req.body || {};

    // 🕵️ HONEYPOT ANTI-BOT: si viene lleno, es un bot automatizado
    if (typeof website === 'string' && website.trim().length > 0) {
      return res.status(400).json({
        success: false,
        error: 'Solicitud rechazada'
      });
    }

    // 🛡️ VALIDACIÓN ESTRICTA DE TIPOS
    if (
      typeof nombre !== 'string' ||
      typeof apellido !== 'string' ||
      typeof email !== 'string' ||
      (telefono !== undefined && telefono !== null && typeof telefono !== 'string')
    ) {
      return res.status(400).json({
        success: false,
        error: 'Formato de datos inválido'
      });
    }

    // 🛡️ SANITIZAR TODOS LOS INPUTS
    nombre = sanitizeInput(nombre, 50);
    apellido = sanitizeInput(apellido, 50);
    email = sanitizeInput(email, 100);
    telefono = sanitizeInput(telefono || '', 20);

    // 🔍 VALIDACIONES ESTRICTAS
    if (!nombre || !apellido || !email || !telefono) {
      return res.status(400).json({
        success: false,
        error: 'Datos incompletos: nombre, apellido, email y teléfono son obligatorios'
      });
    }

    if (!isValidName(nombre) || !isValidName(apellido)) {
      return res.status(400).json({
        success: false,
        error: 'Nombre y apellido deben tener entre 2 y 50 caracteres alfabéticos'
      });
    }

    if (!isValidEmail(email)) {
      return res.status(400).json({
        success: false,
        error: 'Email inválido'
      });
    }

    if (!isValidPhone(telefono)) {
      return res.status(400).json({
        success: false,
        error: 'Teléfono debe ser un número guatemalteco válido (8 dígitos)'
      });
    }

    const cleanPhone = telefono ? telefono.replace(/\D/g, '') : null;
    const pais = await obtenerPaisAproximado(req);

    // 🔍 VERIFICAR SI YA EXISTE EL CLIENTE
    const checkQuery = `
      SELECT 
        pk_cliente_id,
        cliente_fecha_registro,
        TIMESTAMPDIFF(HOUR, cliente_fecha_registro, NOW()) as horas_desde_registro
      FROM tbl_cliente 
      WHERE cliente_correo = ? AND cliente_status = 1
    `;
    
    const [existing] = await db.query(checkQuery, [email.toLowerCase()]);
    
    if (existing.length > 0) {
      const horasDesdeRegistro = existing[0].horas_desde_registro;
      
      console.log(`ℹ️ Cliente ya existe, registrado hace ${horasDesdeRegistro} horas`);

      await registrarEnBitacora(
        TIPOS_EVENTO.CLIENTE_REGISTRO_SILENCIOSO,
        1,
        {
          id: existing[0].pk_cliente_id,
          nombre,
          apellido,
          correo: email.toLowerCase(),
          telefono: cleanPhone,
          existed: true,
          pais
        },
        req
      );
      
      return res.json({
        success: true,
        message: 'Cliente procesado exitosamente',
        existed: true,
        clientId: existing[0].pk_cliente_id
      });
    }

    // 🆕 INSERTAR NUEVO CLIENTE
    const insertQuery = `
      INSERT INTO tbl_cliente (
        cliente_nombre, 
        cliente_apellido, 
        cliente_correo, 
        cliente_telefono,
        cliente_fecha_registro
      ) VALUES (?, ?, ?, ?, NOW())
    `;
    
    const [result] = await db.query(insertQuery, [
      nombre,
      apellido,
      email.toLowerCase(),
      cleanPhone
    ]);

    console.log(`✅ Nuevo cliente registrado con ID: ${result.insertId}`);

    await registrarEnBitacora(
      TIPOS_EVENTO.CLIENTE_REGISTRO_SILENCIOSO,
      1,
      {
        id: result.insertId,
        nombre,
        apellido,
        correo: email.toLowerCase(),
        telefono: cleanPhone,
        existed: false,
        pais
      },
      req
    );

    res.json({
      success: true,
      message: 'Cliente registrado exitosamente',
      existed: false,
      clientId: result.insertId
    });

  } catch (error) {
    console.error('❌ Error en registro de cliente:', error);
    
    // Log más detallado para debugging
    console.error('Error details:', {
      message: error.message,
      code: error.code,
      sqlState: error.sqlState
    });
    
    res.status(500).json({
      success: false,
      error: 'Error interno del servidor al registrar cliente'
    });
  }
});

// 🧪 RUTA DE PRUEBA
router.get('/test', (req, res) => {
  res.json({
    message: 'Ruta de contacto funcionando correctamente',
    timestamp: new Date().toISOString()
  });
});

// 🔍 RUTA PARA VERIFICAR CONEXIÓN A BASE DE DATOS
router.get('/health', async (req, res) => {
  try {
    const [result] = await db.query('SELECT 1 as test');
    res.json({
      success: true,
      message: 'Conexión a base de datos OK',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('❌ Error de conexión a BD:', error);
    res.status(500).json({
      success: false,
      error: 'Error de conexión a base de datos'
    });
  }
});

module.exports = router;