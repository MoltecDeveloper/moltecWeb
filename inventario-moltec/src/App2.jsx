// App2.jsx
import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/authContext';
import Login from './pages/login2';
import ProtectedRoute from './components/ProtectedRoute';
import Principal from './pages/principal';
import { ToastContainer, Bounce } from "react-toastify";
import Admin from './pages/admin';
import DashboardStats from './pages/DashboardStats2';
import MaterialesCRUD from './pages/MaterialesCRUD2';
import HerramientasCRUD from './pages/HerramientasCRUD2';
import ClientesCRUD from './pages/ClientesCRUD2';
import EmpleadosCRUD from './pages/EmpleadosCRUD2';
import ProyectosCRUD from './pages/ProyectosCRUD2';
import BitacoraCRUD from './pages/Bitacora2';
import "react-toastify/dist/ReactToastify.css";

function App() {
    return (
        <AuthProvider>
            <Router>
                <div className="App">
                    <Routes>
                        {/* Página principal (landing) */}
                        <Route path="/" element={<Principal />} />
                        
                        {/* Login - redirige a admin si ya está autenticado */}
                        <Route path="/login" element={<LoginRoute />} />
                        
                        {/* Panel de administración protegido con rutas segmentadas */}
                        <Route 
                            path="/admin" 
                            element={
                                <ProtectedRoute>
                                    <Admin />
                                </ProtectedRoute>
                            }
                        >
                            <Route index element={<Navigate to="dashboard" replace />} />
                            <Route path="dashboard" element={<DashboardStats />} />
                            <Route path="materiales" element={<MaterialesCRUD />} />
                            <Route path="herramientas" element={<HerramientasCRUD />} />
                            <Route path="clientes" element={<ClientesCRUD />} />
                            <Route path="empleados" element={<EmpleadosCRUD />} />
                            <Route path="proyectos" element={<ProyectosCRUD />} />
                            <Route path="bitacora" element={<BitacoraCRUD />} />
                            <Route path="*" element={<Navigate to="dashboard" replace />} />
                        </Route>
                        
                        {/* Dashboard legacy - redirigir a admin/dashboard */}
                        <Route 
                            path="/dashboard" 
                            element={<Navigate to="/admin/dashboard" replace />}
                        />
                        
                        {/* Ruta 404 - redirigir al inicio */}
                        <Route path="*" element={<Navigate to="/" replace />} />
                    </Routes>
                </div>
                
                {/* 🔥 TOASTCONTAINER AQUÍ - FUERA de las Routes */}
                <ToastContainer
                    position="top-center"
                    autoClose={3000}
                    hideProgressBar={false}
                    newestOnTop={false}
                    closeOnClick={true}
                    rtl={false}
                    pauseOnFocusLoss
                    draggable
                    pauseOnHover
                    theme="colored"
                    transition={Bounce}
                />
            </Router>
        </AuthProvider>
    );
}

// Componente para manejar la ruta de login
function LoginRoute() {
    const { isAuthenticated, loading } = useAuth();

    if (loading) {
        return (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh' }}>
                <p>Verificando sesión...</p>
            </div>
        );
    }
    
    if (isAuthenticated) {
        return <Navigate to="/admin/dashboard" replace />;
    }
    
    return <Login />;
}

export default App;