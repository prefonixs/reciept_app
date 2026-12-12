import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { CssBaseline, ThemeProvider, createTheme } from '@mui/material';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { NewBillPage } from './pages/NewBillPage';
import { PastBillsPage } from './pages/PastBillsPage';
import { EditBillPage } from './pages/EditBillPage';
import { ServerWakeupBanner } from './components/common/ServerWakeupBanner';

const theme = createTheme({
  palette: {
    primary: { main: '#1976d2' },
  },
});

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { token } = useAuth();
  return token ? <>{children}</> : <Navigate to="/login" replace />;
};

export function App() {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <AuthProvider>
        <ServerWakeupBanner />
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <PastBillsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/new-bill"
              element={
                <ProtectedRoute>
                  <NewBillPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/bills"
              element={
                <ProtectedRoute>
                  <PastBillsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/bills/:id/edit"
              element={
                <ProtectedRoute>
                  <EditBillPage />
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
