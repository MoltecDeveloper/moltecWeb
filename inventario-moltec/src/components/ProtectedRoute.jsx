// components/ProtectedRoute.jsx
import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/authContext';

const ProtectedRoute = ({ children, requireAdmin = false }) => {
    const { isAuthenticated, isAdmin, loading } = useAuth();

    if (loading) {
        return (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh' }}>
                <p>Verificando sesión...</p>
            </div>
        );
    }

    // Si no está logueado o la sesión no fue validada, redirigir al login
    if (!isAuthenticated) {
        return <Navigate to="/login" replace />;
    }

    // Si requiere admin y no lo es, mostrar mensaje
    if (requireAdmin && !isAdmin) {
        return (
            <div className="access-denied">
                <h2>Acceso Denegado</h2>
                <p>No tienes permisos para acceder a esta sección.</p>
                <p>Se requieren permisos de administrador.</p>
            </div>
        );
    }

    // Si todo está bien, mostrar el componente
    return children;
};

export default ProtectedRoute;