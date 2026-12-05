// context/AuthContext.jsx
import React, { createContext, useState, useContext, useEffect, useCallback } from "react";
import { toast } from "react-toastify";
import authService from "../services/authService";

const AuthContext = createContext(null);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth debe ser usado dentro de un AuthProvider");
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const expireSession = useCallback(
    (reason = "Tu sesión ha expirado. Por favor inicia sesión nuevamente.") => {
      authService.logout();
      setUser((prevUser) => {
        if (prevUser) {
          toast.warning(reason, { toastId: "session-expired" });
        }
        return null;
      });
    },
    []
  );

  // FUNCIÓN para inicializar la autenticación al cargar la app
  useEffect(() => {
    const initAuth = async () => {
      try {
        // getToken() limpia automáticamente si el JWT ya expiró localmente
        const token = authService.getToken();
        const storedUser = authService.getCurrentUser();

        if (storedUser && token) {
          // Verificar con el backend ANTES de marcar la sesión como autenticada
          const result = await authService.verifyToken();

          if (result.success) {
            setUser(result.user);
          } else {
            authService.logout();
            setUser(null);
          }
        } else {
          authService.logout();
          setUser(null);
        }
      } catch (error) {
        console.error("❌ Error inicializando auth:", error);
        authService.logout();
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    initAuth();
  }, []);

  // Escuchar evento global de sesión expirada (disparado por peticiones API 401)
  useEffect(() => {
    const onSessionExpired = (event) => {
      expireSession(event.detail?.reason);
    };

    const onStorageChange = (event) => {
      if (event.key === "token" && !event.newValue) {
        setUser(null);
      }
    };

    window.addEventListener("auth:session-expired", onSessionExpired);
    window.addEventListener("storage", onStorageChange);

    return () => {
      window.removeEventListener("auth:session-expired", onSessionExpired);
      window.removeEventListener("storage", onStorageChange);
    };
  }, [expireSession]);

  // Temporizador automático de expiración y re-validación al volver a la pestaña
  useEffect(() => {
    if (!user) return;

    const checkAndScheduleExpiration = () => {
      const token = authService.getToken();
      if (!token) {
        expireSession();
        return null;
      }

      const expMs = authService.getTokenExpiration(token);
      if (!expMs) return null;

      const remainingMs = expMs - Date.now();
      if (remainingMs <= 0) {
        expireSession();
        return null;
      }

      const maxDelay = 2147483647; // Límite máximo de setTimeout en navegadores (~24.8 días)
      const delay = Math.min(remainingMs, maxDelay);

      return setTimeout(() => {
        if (authService.isTokenExpired(authService.getToken())) {
          expireSession();
        }
      }, delay);
    };

    let timerId = checkAndScheduleExpiration();

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === "hidden") return;
      const token = authService.getToken();
      if (!token) {
        expireSession();
      } else if (!timerId) {
        timerId = checkAndScheduleExpiration();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityOrFocus);
    window.addEventListener("focus", handleVisibilityOrFocus);

    return () => {
      if (timerId) clearTimeout(timerId);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
      window.removeEventListener("focus", handleVisibilityOrFocus);
    };
  }, [user, expireSession]);

  // FUNCIÓN de login mejorada
  const login = async (usuario, password) => {
    try {
      const result = await authService.login(usuario, password);
      
      if (result.success) {
        setUser(result.data.user);
      }
      
      return result;
    } catch (error) {
      console.error("❌ Error en login:", error);
      return { success: false, error: "Error inesperado" };
    }
  };

  // FUNCIÓN de logout mejorada
  const logout = () => {
    authService.logout();
    setUser(null);
  };

  // FUNCIÓN helper para verificar si es admin
  const isAdmin = () => {
    if (!user) return false;
    
    // Verificar por múltiples campos para mayor compatibilidad
    const isAdminById = user.fk_role_id === 1 || user.roleId === 1;
    const isAdminByName = 
      user.role_nombre === "Administrador" || 
      user.role === "Administrador";
    
    return isAdminById || isAdminByName;
  };

  // VALORES del contexto
  const value = {
    user,
    login,
    logout,
    loading,
    isAuthenticated: !!user,
    isAdmin: isAdmin(),
    
    // FUNCIONES ADICIONALES útiles
    getUserName: () => user?.usuario_nombre_completo || user?.nombre || user?.usuario_usuario || "Usuario",
    getUserRole: () => user?.role_nombre || user?.role || "Sin rol",
    refresh: async () => {
      // Función para refrescar manualmente la sesión
      if (authService.getToken()) {
        const result = await authService.verifyToken();
        if (result.success) {
          setUser(result.user);
          return true;
        }
      }
      expireSession();
      return false;
    }
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};