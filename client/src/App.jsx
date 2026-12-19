import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { ToastContainer } from './components/common/ToastContainer';
import { AuthPage } from './components/auth/AuthPage';
import { Dashboard } from './components/dashboard/Dashboard';
import { RoomPage } from './components/room/RoomPage';

function AppRoutes() {
  const { authenticated, loading } = useAuth();

  if (loading) {
    return (
      <div className="app-loader">
        <div className="spinner" />
        <span>Loading CoCoEd...</span>
      </div>
    );
  }

  return (
    <Routes>
      <Route
        path="/"
        element={authenticated ? <Navigate to="/rooms" replace /> : <AuthPage />}
      />
      <Route
        path="/rooms"
        element={authenticated ? <Dashboard /> : <Navigate to="/" replace />}
      />
      <Route
        path="/room/:roomId"
        element={authenticated ? <RoomPage /> : <Navigate to="/" replace />}
      />
      <Route
        path="*"
        element={<Navigate to={authenticated ? '/rooms' : '/'} replace />}
      />
    </Routes>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <AppRoutes />
            <ToastContainer />
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
