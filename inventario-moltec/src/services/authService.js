// services/authService.js
const API_URL = `${import.meta.env.VITE_API_URL}/auth`;

class AuthService {
  // FUNCIÓN HELPER para normalizar datos del usuario
  normalizeUserData(userData) {
    // Aseguramos que siempre tengamos la estructura correcta
    return {
      pk_usuario_id: userData.pk_usuario_id || userData.id,
      usuario_usuario: userData.usuario_usuario || userData.usuario,
      usuario_nombre_completo: userData.usuario_nombre_completo || userData.nombre,
      fk_role_id: userData.fk_role_id || userData.roleId,
      role_nombre: userData.role_nombre || userData.role,
      
      // Campos alias para compatibilidad
      id: userData.pk_usuario_id || userData.id,
      usuario: userData.usuario_usuario || userData.usuario,
      nombre: userData.usuario_nombre_completo || userData.nombre,
      roleId: userData.fk_role_id || userData.roleId,
      role: userData.role_nombre || userData.role
    };
  }

  // Login de usuario - MEJORADO
  async login(usuario, password) {
    try {
      const response = await fetch(`${API_URL}/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          usuario_usuario: usuario,
          usuario_password: password,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        // Normalizar los datos del usuario usando nuestra función helper
        const normalizedUser = this.normalizeUserData(data.user);
        
        // Validar que tengamos los datos esenciales
        if (!normalizedUser.pk_usuario_id || !normalizedUser.usuario_usuario) {
          console.error("Datos de usuario inválidos recibidos:", data.user);
          return { success: false, error: "Datos de usuario inválidos" };
        }

        // Guardar en localStorage
        localStorage.setItem("token", data.token);
        localStorage.setItem("user", JSON.stringify(normalizedUser));

        return {
          success: true,
          data: {
            token: data.token,
            user: normalizedUser,
          },
        };
      } else {
        return {
          success: false,
          error: data.error || data.message || "Error al iniciar sesión",
        };
      }
    } catch (error) {
      console.error("Error en login:", error);
      return { success: false, error: "Error de conexión" };
    }
  }

  // Decodificar payload de JWT sin verificar firma (solo para leer exp en cliente)
  decodeToken(token) {
    try {
      if (!token || typeof token !== "string") return null;
      const parts = token.split(".");
      if (parts.length !== 3) return null;

      const base64Url = parts[1];
      const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
      const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
      const jsonPayload = decodeURIComponent(
        atob(padded)
          .split("")
          .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
          .join("")
      );
      return JSON.parse(jsonPayload);
    } catch (error) {
      console.error("Error decodificando token:", error);
      return null;
    }
  }

  // Obtener timestamp de expiración en milisegundos
  getTokenExpiration(token) {
    const decoded = this.decodeToken(token);
    if (!decoded || typeof decoded.exp !== "number") return null;
    return decoded.exp * 1000;
  }

  // Verificar si el token JWT ya expiró (o es inválido)
  isTokenExpired(token) {
    if (!token) return true;
    const decoded = this.decodeToken(token);
    if (!decoded) return true;
    if (typeof decoded.exp !== "number") return false;
    return Date.now() >= decoded.exp * 1000;
  }

  // Notificar globalmente que la sesión expiró o fue invalidada
  handleSessionExpired(reason = "Tu sesión ha expirado. Por favor inicia sesión nuevamente.") {
    const hadSession = !!(localStorage.getItem("token") || localStorage.getItem("user"));
    this.logout();
    if (hadSession && typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("auth:session-expired", {
          detail: { reason },
        })
      );
    }
  }

  // Verificar token - COMPLETAMENTE REDISEÑADO
  async verifyToken() {
    const token = this.getToken();

    if (!token) {
      return { success: false, expired: true, error: "No hay token válido" };
    }

    try {
      const response = await fetch(`${API_URL}/verify`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json().catch(() => ({}));

      if (response.ok && data.valid) {
        // Normalizar los datos del usuario
        const normalizedUser = this.normalizeUserData(data.user);
        
        // Actualizar localStorage con datos frescos del servidor
        localStorage.setItem("user", JSON.stringify(normalizedUser));
        
        return { success: true, user: normalizedUser };
      } else {
        this.logout();
        return {
          success: false,
          expired: response.status === 401 || !!data.expired,
          error: data.message || "Token inválido",
        };
      }
    } catch (error) {
      console.error("Error verificando token:", error);
      // No asumir sesión válida si no se pudo validar con el servidor
      return {
        success: false,
        networkError: true,
        error: "No se pudo validar la sesión con el servidor",
      };
    }
  }

  // Cerrar sesión
  logout() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
  }

  // Obtener token (limpia sesión automáticamente si ya expiró)
  getToken() {
    const token = localStorage.getItem("token");
    if (!token) return null;

    if (this.isTokenExpired(token)) {
      console.warn("Token expirado detectado en localStorage, limpiando sesión");
      this.logout();
      return null;
    }

    return token;
  }

  // Obtener usuario actual - MEJORADO con validación
  getCurrentUser() {
    try {
      const userStr = localStorage.getItem("user");
      if (!userStr) return null;
      
      const user = JSON.parse(userStr);
      
      // Validar que el usuario tenga los campos esenciales
      if (!user.pk_usuario_id || !user.usuario_usuario) {
        console.warn("Usuario en localStorage incompleto, limpiando");
        this.logout();
        return null;
      }
      
      return user;
    } catch (error) {
      console.error("Error parsing user data:", error);
      this.logout();
      return null;
    }
  }

  // Verificar si está logueado
  isLoggedIn() {
    const token = this.getToken();
    const user = this.getCurrentUser();
    return !!(token && user);
  }

  // Verificar si es administrador - MEJORADO
  isAdmin() {
    const user = this.getCurrentUser();
    if (!user) return false;
    
    // Verificar por ID de rol (1 = Administrador) o por nombre
    const isAdminById = user.fk_role_id === 1 || user.roleId === 1;
    const isAdminByName = user.role_nombre === "Administrador" || user.role === "Administrador";
    
    return isAdminById || isAdminByName;
  }
}

export default new AuthService();