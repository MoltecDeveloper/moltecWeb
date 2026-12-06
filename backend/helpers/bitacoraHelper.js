// helpers/bitacoraHelper.js - ADAPTADO A TU ESQUEMA ACTUAL
const db = require("../db");

/**
 * 🔍 HELPER PARA REGISTRAR EVENTOS EN LA BITÁCORA
 *
 * Registra todas las operaciones importantes del sistema en la tabla tbl_bitacora
 * para mantener un historial completo de actividades.
 */

// 📋 TIPOS DE EVENTOS PREDEFINIDOS
const TIPOS_EVENTO = {
  // 👥 CLIENTES
  CLIENTE_CREADO: "CLIENTE_CREADO",
  CLIENTE_ACTUALIZADO: "CLIENTE_ACTUALIZADO",
  CLIENTE_ELIMINADO: "CLIENTE_ELIMINADO",
  CLIENTE_REGISTRO_SILENCIOSO: "CLIENTE_REGISTRO_SILENCIOSO",

  // 👷 EMPLEADOS
  EMPLEADO_CREADO: "EMPLEADO_CREADO",
  EMPLEADO_ACTUALIZADO: "EMPLEADO_ACTUALIZADO",
  EMPLEADO_ELIMINADO: "EMPLEADO_ELIMINADO",

  // 🔧 HERRAMIENTAS
  HERRAMIENTA_CREADA: "HERRAMIENTA_CREADA",
  HERRAMIENTA_ACTUALIZADA: "HERRAMIENTA_ACTUALIZADA",
  HERRAMIENTA_ELIMINADA: "HERRAMIENTA_ELIMINADA",
  HERRAMIENTA_INGRESO_STOCK: "HERRAMIENTA_INGRESO_STOCK",
  HERRAMIENTA_SALIDA_STOCK: "HERRAMIENTA_SALIDA_STOCK",

  // 📦 MATERIALES
  MATERIAL_CREADO: "MATERIAL_CREADO",
  MATERIAL_ACTUALIZADO: "MATERIAL_ACTUALIZADO",
  MATERIAL_ELIMINADO: "MATERIAL_ELIMINADO",
  MATERIAL_INGRESO_STOCK: "MATERIAL_INGRESO_STOCK",
  MATERIAL_SALIDA_STOCK: "MATERIAL_SALIDA_STOCK",

  // 📋 PROYECTOS
  PROYECTO_CREADO: "PROYECTO_CREADO",
  PROYECTO_ACTUALIZADO: "PROYECTO_ACTUALIZADO",
  PROYECTO_ELIMINADO: "PROYECTO_ELIMINADO",

  // 🔐 SISTEMA Y SEGURIDAD
  USUARIO_LOGIN: "USUARIO_LOGIN",
  USUARIO_LOGOUT: "USUARIO_LOGOUT",
  RATE_LIMIT_ACTIVADO: "RATE_LIMIT_ACTIVADO",
  ERROR_SISTEMA: "ERROR_SISTEMA",
};

/**
 * 📄 FUNCIÓN PRINCIPAL PARA REGISTRAR EN BITÁCORA
 * ADAPTADA A TU ESQUEMA SIMPLE
 */
const registrarEnBitacora = async (
  tipoEvento,
  usuarioId,
  detalles = {},
  req = null
) => {
  try {
    // 🛡️ Validaciones básicas
    if (!tipoEvento || !usuarioId) {
      console.error(
        "❌ Error en bitácora: tipoEvento y usuarioId son requeridos"
      );
      return false;
    }

    // 🔍 Construir descripción detallada del evento
    const descripcion = construirDescripcion(tipoEvento, detalles, req);

    // 💾 Insertar en la tabla bitácora (SOLO LOS CAMPOS QUE TIENES)
    const insertQuery = `
      INSERT INTO tbl_bitacora (
        bitacora_descripcion,
        fk_usuario_id
      ) VALUES (?, ?)
    `;

    await db.query(insertQuery, [descripcion, usuarioId]);

    console.log(
      `✅ Evento registrado en bitácora: ${tipoEvento} por usuario ${usuarioId}`
    );
    return true;
  } catch (error) {
    console.error("❌ Error al registrar en bitácora:", error);
    // No lanzar error para no afectar la operación principal
    return false;
  }
};

/**
 * 🌐 EXTRAER Y NORMALIZAR LA IP DEL CLIENTE
 */
const obtenerIpCliente = (req) => {
  if (!req) return "Interno";

  const forwarded = req.headers?.["x-forwarded-for"];
  let ip = "";

  if (typeof forwarded === "string" && forwarded.trim().length > 0) {
    ip = forwarded.split(",")[0].trim();
  } else {
    ip =
      req.headers?.["x-real-ip"] ||
      req.ip ||
      req.socket?.remoteAddress ||
      req.connection?.remoteAddress ||
      "";
  }

  if (!ip) return "IP desconocida";

  // Normalizar IPv6-mapped IPv4 (::ffff:127.0.0.1 -> 127.0.0.1) y loopback
  if (ip.startsWith("::ffff:")) {
    ip = ip.slice(7);
  }
  if (ip === "::1") {
    ip = "127.0.0.1";
  }

  return ip;
};

/**
 * 📄 CONSTRUIR DESCRIPCIÓN DETALLADA DEL EVENTO
 * INCLUYE IP EN LA DESCRIPCIÓN YA QUE NO HAY CAMPO SEPARADO
 */
const construirDescripcion = (tipoEvento, detalles = {}, req) => {
  const timestamp = new Date().toISOString();
  const ip = obtenerIpCliente(req);

  let descripcion = `[${timestamp}] ${tipoEvento}`;

  // 🔍 Agregar detalles específicos según el tipo de evento
  switch (tipoEvento) {
    case TIPOS_EVENTO.CLIENTE_CREADO:
      descripcion += ` - Cliente creado: "${detalles.nombre || ""} ${detalles.apellido || ""}"`.trim();
      if (detalles.correo) descripcion += ` (${detalles.correo})`;
      if (detalles.id) descripcion += ` [ID: ${detalles.id}]`;
      break;

    case TIPOS_EVENTO.CLIENTE_REGISTRO_SILENCIOSO:
      descripcion += ` - Contacto (${detalles.existed ? "cliente existente" : "nuevo cliente"}): "${detalles.nombre || ""} ${detalles.apellido || ""}"`.trim();
      if (detalles.correo) descripcion += ` (${detalles.correo})`;
      if (detalles.telefono) descripcion += ` - Tel: ${detalles.telefono}`;
      if (detalles.id) descripcion += ` [ID: ${detalles.id}]`;
      break;

    case TIPOS_EVENTO.CLIENTE_ACTUALIZADO:
      descripcion += ` - Cliente actualizado: "${detalles.nombre || ""} ${detalles.apellido || ""}"`.trim();
      if (detalles.correo) descripcion += ` (${detalles.correo})`;
      if (detalles.id) descripcion += ` [ID: ${detalles.id}]`;
      break;

    case TIPOS_EVENTO.CLIENTE_ELIMINADO:
      descripcion += ` - Cliente eliminado: "${detalles.nombre || ""} ${detalles.apellido || ""}"`.trim();
      if (detalles.id) descripcion += ` [ID: ${detalles.id}]`;
      break;

    case TIPOS_EVENTO.EMPLEADO_CREADO:
      descripcion += ` - Empleado creado: "${detalles.nombre || ""} ${detalles.apellido || ""}"`.trim();
      if (detalles.puesto) descripcion += ` - Puesto: ${detalles.puesto}`;
      if (detalles.identificacion) descripcion += ` - ID/DPI: ${detalles.identificacion}`;
      if (detalles.id) descripcion += ` [ID: ${detalles.id}]`;
      break;

    case TIPOS_EVENTO.EMPLEADO_ACTUALIZADO:
      descripcion += ` - Empleado actualizado: "${detalles.nombre || ""} ${detalles.apellido || ""}"`.trim();
      if (detalles.id) descripcion += ` [ID: ${detalles.id}]`;
      break;

    case TIPOS_EVENTO.EMPLEADO_ELIMINADO:
      descripcion += ` - Empleado eliminado: "${detalles.nombre || ""} ${detalles.apellido || ""}"`.trim();
      if (detalles.id) descripcion += ` [ID: ${detalles.id}]`;
      break;

    case TIPOS_EVENTO.HERRAMIENTA_CREADA:
      descripcion += ` - Herramienta creada: "${detalles.nombre || "Sin nombre"}"`;
      if (detalles.marca) descripcion += ` (${detalles.marca})`;
      if (detalles.modelo) descripcion += ` [Modelo: ${detalles.modelo}]`;
      if (detalles.id) descripcion += ` [ID: ${detalles.id}]`;
      break;

    case TIPOS_EVENTO.HERRAMIENTA_ACTUALIZADA:
      descripcion += ` - Herramienta actualizada: "${detalles.nombre || "Sin nombre"}"`;
      if (detalles.marca) descripcion += ` (${detalles.marca})`;
      if (detalles.id) descripcion += ` [ID: ${detalles.id}]`;
      break;

    case TIPOS_EVENTO.HERRAMIENTA_ELIMINADA:
      descripcion += ` - Herramienta eliminada: "${detalles.nombre || "Sin nombre"}"`;
      if (detalles.id) descripcion += ` [ID: ${detalles.id}]`;
      break;

    case TIPOS_EVENTO.HERRAMIENTA_INGRESO_STOCK:
      descripcion += ` - Ingreso de herramienta: "${detalles.herramienta}"`;
      descripcion += ` - Cantidad: +${detalles.cantidad}`;
      descripcion += ` (${detalles.cantidadAnterior} → ${detalles.nuevaCantidad})`;
      if (detalles.motivo) descripcion += ` - Motivo: ${detalles.motivo}`;
      break;

    case TIPOS_EVENTO.HERRAMIENTA_SALIDA_STOCK:
      descripcion += ` - Salida de herramienta: "${detalles.herramienta}"`;
      descripcion += ` - Cantidad: -${detalles.cantidad}`;
      descripcion += ` (${detalles.cantidadAnterior} → ${detalles.nuevaCantidad})`;
      if (detalles.motivo) descripcion += ` - Motivo: ${detalles.motivo}`;
      break;

    case TIPOS_EVENTO.MATERIAL_CREADO:
      descripcion += ` - Material creado: "${detalles.nombre || "Sin nombre"}"`;
      if (detalles.medida) descripcion += ` (${detalles.medida})`;
      if (detalles.id) descripcion += ` [ID: ${detalles.id}]`;
      break;

    case TIPOS_EVENTO.MATERIAL_ACTUALIZADO:
      descripcion += ` - Material actualizado: "${detalles.nombre || "Sin nombre"}"`;
      if (detalles.medida) descripcion += ` (${detalles.medida})`;
      if (detalles.id) descripcion += ` [ID: ${detalles.id}]`;
      break;

    case TIPOS_EVENTO.MATERIAL_ELIMINADO:
      descripcion += ` - Material eliminado: "${detalles.nombre || "Sin nombre"}"`;
      if (detalles.id) descripcion += ` [ID: ${detalles.id}]`;
      break;

    case TIPOS_EVENTO.MATERIAL_INGRESO_STOCK:
      descripcion += ` - Ingreso de material: "${detalles.material}"`;
      descripcion += ` - Cantidad: +${detalles.cantidad}`;
      descripcion += ` (${detalles.cantidadAnterior} → ${detalles.nuevaCantidad})`;
      if (detalles.motivo) descripcion += ` - Motivo: ${detalles.motivo}`;
      break;

    case TIPOS_EVENTO.MATERIAL_SALIDA_STOCK:
      descripcion += ` - Salida de material: "${detalles.material}"`;
      descripcion += ` - Cantidad: -${detalles.cantidad}`;
      descripcion += ` (${detalles.cantidadAnterior} → ${detalles.nuevaCantidad})`;
      if (detalles.motivo) descripcion += ` - Motivo: ${detalles.motivo}`;
      break;

    case TIPOS_EVENTO.PROYECTO_CREADO:
      descripcion += ` - Proyecto creado: "${detalles.nombre || "Sin nombre"}"`;
      if (detalles.numCotizacion) descripcion += ` (Cotización #${detalles.numCotizacion})`;
      if (detalles.cliente) descripcion += ` - Cliente: ${detalles.cliente}`;
      if (detalles.responsable) descripcion += ` - Responsable: ${detalles.responsable}`;
      if (detalles.id) descripcion += ` [ID: ${detalles.id}]`;
      break;

    case TIPOS_EVENTO.PROYECTO_ACTUALIZADO:
      descripcion += ` - Proyecto actualizado: "${detalles.nombre || "Sin nombre"}"`;
      if (detalles.numCotizacion) descripcion += ` (Cotización #${detalles.numCotizacion})`;
      if (detalles.id) descripcion += ` [ID: ${detalles.id}]`;
      break;

    case TIPOS_EVENTO.PROYECTO_ELIMINADO:
      descripcion += ` - Proyecto eliminado: "${detalles.nombre || "Sin nombre"}"`;
      if (detalles.id) descripcion += ` [ID: ${detalles.id}]`;
      break;

    case TIPOS_EVENTO.USUARIO_LOGIN:
      descripcion += ` - Inicio de sesión: "${detalles.usuario || ""}"`;
      if (detalles.nombre) descripcion += ` (${detalles.nombre})`;
      if (detalles.rol) descripcion += ` [${detalles.rol}]`;
      break;

    case TIPOS_EVENTO.USUARIO_LOGOUT:
      descripcion += ` - Cierre de sesión: "${detalles.usuario || ""}"`;
      if (detalles.nombre) descripcion += ` (${detalles.nombre})`;
      break;

    case TIPOS_EVENTO.RATE_LIMIT_ACTIVADO:
      descripcion += ` - Rate limit activado en: ${detalles.ruta || "Ruta desconocida"}`;
      if (detalles.usuario) descripcion += ` (Usuario: "${detalles.usuario}")`;
      if (detalles.motivo) descripcion += ` - ${detalles.motivo}`;
      break;

    case TIPOS_EVENTO.ERROR_SISTEMA:
      descripcion += ` - Error: ${detalles.mensaje || "Error no especificado"}`;
      break;

    default:
      if (detalles.mensaje) {
        descripcion += ` - ${detalles.mensaje}`;
      }
      if (detalles.id) {
        descripcion += ` [ID: ${detalles.id}]`;
      }
  }

  // 🌐 Agregar información de IP y posible país DENTRO DE LA DESCRIPCIÓN
  descripcion += ` | IP: ${ip}`;
  if (detalles.pais) {
    descripcion += ` | País: ${detalles.pais}`;
  }

  return descripcion;
};

/**
 * 🌍 OBTENER POSIBLE PAÍS A PARTIR DE HEADERS O IP (CON TIMEOUT CORTO)
 */
const esIpPrivadaOLocal = (ip) => {
  if (!ip || ip === "IP desconocida" || ip === "Interno") return true;
  return (
    ip === "127.0.0.1" ||
    ip === "::1" ||
    ip.startsWith("10.") ||
    ip.startsWith("192.168.") ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(ip)
  );
};

const obtenerPaisAproximado = async (req) => {
  try {
    // 1. Revisar headers estándar de proxy/CDN si existen
    const headerCountry =
      req?.headers?.["cf-ipcountry"] ||
      req?.headers?.["x-vercel-ip-country"] ||
      req?.headers?.["x-country-code"];
    if (typeof headerCountry === "string" && headerCountry.trim()) {
      return headerCountry.trim().toUpperCase();
    }

    const ip = obtenerIpCliente(req);
    if (esIpPrivadaOLocal(ip)) {
      return "Local / Red privada";
    }

    // 2. Consulta GeoIP ligera con timeout de 1.5s
    const response = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}`, {
      signal: AbortSignal.timeout(1500),
    });
    if (!response.ok) return "Desconocido";

    const data = await response.json();
    if (data && data.success && data.country) {
      return data.country_code ? `${data.country} (${data.country_code})` : data.country;
    }
    return "Desconocido";
  } catch {
    return "Desconocido";
  }
};

/**
 * 📊 OBTENER REGISTROS DE BITÁCORA
 * EXACTAMENTE SEGÚN TU ESQUEMA SQL
 */
const obtenerRegistrosBitacora = async (filtros = {}) => {
  try {
    let whereConditions = [];
    let queryParams = [];

    // Aplicar filtros
    if (filtros.fechaInicio) {
      whereConditions.push("DATE(b.bitacora_fecha) >= ?");
      queryParams.push(filtros.fechaInicio);
    }

    if (filtros.fechaFin) {
      whereConditions.push("DATE(b.bitacora_fecha) <= ?");
      queryParams.push(filtros.fechaFin);
    }

    if (filtros.usuarioId) {
      whereConditions.push("b.fk_usuario_id = ?");
      queryParams.push(filtros.usuarioId);
    }

    if (filtros.tipoEvento) {
      whereConditions.push("b.bitacora_descripcion LIKE ?");
      queryParams.push(`%${filtros.tipoEvento}%`);
    }

    // Consulta que coincide EXACTAMENTE con tu tabla SQL
    const whereClause =
      whereConditions.length > 0
        ? `WHERE ${whereConditions.join(" AND ")}`
        : "";

    const query = `
      SELECT 
        b.pk_bitacora_id,
        b.bitacora_descripcion,
        b.bitacora_fecha,
        b.fk_usuario_id,
        u.usuario_nombre_completo as usuario_nombre
      FROM tbl_bitacora b
      INNER JOIN tbl_usuario u ON b.fk_usuario_id = u.pk_usuario_id
      ${whereClause}
      ORDER BY b.bitacora_fecha DESC
      LIMIT ${filtros.limite || 100}
    `;

    const [registros] = await db.query(query, queryParams);

    console.log(`Se obtuvieron ${registros.length} registros de bitácora`);

    return registros;
  } catch (error) {
    console.error("Error al obtener registros de bitácora:", error);
    throw error;
  }
};

module.exports = {
  registrarEnBitacora,
  obtenerRegistrosBitacora,
  obtenerIpCliente,
  obtenerPaisAproximado,
  TIPOS_EVENTO,
};