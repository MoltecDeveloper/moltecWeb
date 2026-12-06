const express = require("express");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const db = require("../db");
const { verifyToken } = require("../middleware/authMiddleware");
const { registrarEnBitacora, obtenerPaisAproximado, TIPOS_EVENTO } = require("../helpers/bitacoraHelper");

const router = express.Router();

// Hash dummy para mitigar enumeración de usuarios por tiempo de respuesta
const DUMMY_PASSWORD_HASH = "$2b$10$CwTycUXWue0Thq9StjUM0uJ8lM7uO1uN0vS5L3n4N5yL1bJ9m4G7K";

// Rate limiting contra fuerza bruta en login (por IP + usuario)
const loginAttemptsStore = new Map();
const loginRateLoggedStore = new Map();
const LOGIN_WINDOW_MS = 15 * 60 * 1000; // 15 minutos
const MAX_LOGIN_ATTEMPTS = 5;

const cleanupExpiredAttempts = () => {
  const now = Date.now();
  for (const [key, entry] of loginAttemptsStore.entries()) {
    if (now - entry.firstAttempt > LOGIN_WINDOW_MS) {
      loginAttemptsStore.delete(key);
    }
  }
  for (const [key, loggedAt] of loginRateLoggedStore.entries()) {
    if (now - loggedAt >= LOGIN_WINDOW_MS) {
      loginRateLoggedStore.delete(key);
    }
  }
};

const getLoginRateKey = (req, userLogin) => {
  const ip = req.ip || req.socket?.remoteAddress || "unknown";
  return `${ip}:${String(userLogin || "").toLowerCase()}`;
};

const isLoginBlocked = (key) => {
  cleanupExpiredAttempts();
  const entry = loginAttemptsStore.get(key);
  if (!entry) return false;
  if (Date.now() - entry.firstAttempt > LOGIN_WINDOW_MS) {
    loginAttemptsStore.delete(key);
    return false;
  }
  return entry.count >= MAX_LOGIN_ATTEMPTS;
};

const recordFailedLogin = (key) => {
  const now = Date.now();
  const entry = loginAttemptsStore.get(key);
  if (!entry || now - entry.firstAttempt > LOGIN_WINDOW_MS) {
    loginAttemptsStore.set(key, { count: 1, firstAttempt: now });
  } else {
    entry.count += 1;
    loginAttemptsStore.set(key, entry);
  }
};

const clearFailedLogin = (key) => {
  loginAttemptsStore.delete(key);
};

router.post("/login", async (req, res) => {
  try {
    const { usuario_usuario, usuario_password, usuario, password } = req.body || {};

    // Usa el formato que venga del frontend
    const rawUser = usuario_usuario ?? usuario;
    const rawPassword = usuario_password ?? password;

    // Validación estricta de tipos en backend
    if (typeof rawUser !== "string" || typeof rawPassword !== "string") {
      return res.status(400).json({ error: "Credenciales inválidas" });
    }

    const userLogin = rawUser.trim();
    const userPassword = rawPassword;

    if (!userLogin || !userPassword) {
      return res.status(400).json({ error: "Faltan credenciales" });
    }

    if (userLogin.length < 3 || userLogin.length > 50 || userPassword.length < 4 || userPassword.length > 128) {
      return res.status(400).json({ error: "Formato de credenciales inválido" });
    }

    const rateKey = getLoginRateKey(req, userLogin);
    if (isLoginBlocked(rateKey)) {
      if (!loginRateLoggedStore.has(rateKey)) {
        loginRateLoggedStore.set(rateKey, Date.now());
        const pais = await obtenerPaisAproximado(req);
        await registrarEnBitacora(
          TIPOS_EVENTO.RATE_LIMIT_ACTIVADO,
          1,
          {
            ruta: "Login (/api/auth/login)",
            usuario: userLogin,
            motivo: `Bloqueo por ${MAX_LOGIN_ATTEMPTS} intentos fallidos en 15 minutos`,
            pais,
          },
          req
        );
      }
      return res.status(429).json({
        error: "Demasiados intentos fallidos. Por favor espera 15 minutos antes de intentar nuevamente.",
      });
    }

    // Query mejorada que incluye el JOIN con la tabla de roles
    const [rows] = await db.query(
      `SELECT 
        u.pk_usuario_id,
        u.usuario_nombre_completo,
        u.usuario_usuario,
        u.usuario_password,
        u.fk_role_id,
        r.role_nombre
      FROM tbl_usuario u
      INNER JOIN tbl_role r ON u.fk_role_id = r.pk_role_id
      WHERE u.usuario_usuario = ?`,
      [userLogin]
    );

    if (rows.length === 0) {
      await bcrypt.compare(userPassword, DUMMY_PASSWORD_HASH);
      recordFailedLogin(rateKey);
      return res
        .status(401)
        .json({ error: "Usuario o contraseña incorrectos" });
    }

    const user = rows[0];

    // Comparar password
    const match = await bcrypt.compare(userPassword, user.usuario_password);
    if (!match) {
      recordFailedLogin(rateKey);
      return res
        .status(401)
        .json({ error: "Usuario o contraseña incorrectos" });
    }

    clearFailedLogin(rateKey);

    // Payload del token con ESTRUCTURA CONSISTENTE
    const payload = {
      pk_usuario_id: user.pk_usuario_id,
      usuario_usuario: user.usuario_usuario,
      usuario_nombre_completo: user.usuario_nombre_completo,
      fk_role_id: user.fk_role_id,
      role_nombre: user.role_nombre,
      
      // AGREGAMOS CAMPOS ALIAS para compatibilidad con frontend
      id: user.pk_usuario_id,
      usuario: user.usuario_usuario,
      nombre: user.usuario_nombre_completo,
      roleId: user.fk_role_id,
      role: user.role_nombre
    };

    const token = jwt.sign(payload, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRES_IN || "24h",
    });

    await registrarEnBitacora(
      TIPOS_EVENTO.USUARIO_LOGIN,
      user.pk_usuario_id,
      {
        usuario: user.usuario_usuario,
        nombre: user.usuario_nombre_completo,
        rol: user.role_nombre,
      },
      req
    );

    // Respuesta con estructura consistente
    res.json({
      message: "Login exitoso",
      token,
      user: payload // Enviamos el payload completo con todos los alias
    });

  } catch (err) {
    console.error("Error en login:", err);
    res.status(500).json({ error: "Error del servidor" });
  }
});

// ENDPOINT VERIFY CORREGIDO - Este era uno de los problemas principales
router.get("/verify", verifyToken, async (req, res) => {
  try {
    // req.user contiene el payload decodificado del JWT
    // Lo devolvemos con la MISMA ESTRUCTURA que en el login
    res.json({
      valid: true,
      user: {
        pk_usuario_id: req.user.pk_usuario_id,
        usuario_usuario: req.user.usuario_usuario,
        usuario_nombre_completo: req.user.usuario_nombre_completo,
        fk_role_id: req.user.fk_role_id,
        role_nombre: req.user.role_nombre,
        
        // Campos alias para compatibilidad
        id: req.user.pk_usuario_id || req.user.id,
        usuario: req.user.usuario_usuario || req.user.usuario,
        nombre: req.user.usuario_nombre_completo || req.user.nombre,
        roleId: req.user.fk_role_id || req.user.roleId,
        role: req.user.role_nombre || req.user.role
      }
    });
  } catch (error) {
    console.error("Error en verify:", error);
    res.status(500).json({ message: "Error al verificar token" });
  }
});

module.exports = router;