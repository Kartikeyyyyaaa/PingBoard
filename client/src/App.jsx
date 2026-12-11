import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./app/AuthContext";
import AppLayout from "./app/AppLayout";
import ProtectedRoute from "./app/ProtectedRoute";
import DashboardPage from "./features/dashboard/DashboardPage";
import IncidentsPage from "./features/incidents/IncidentsPage";
import LoginPage from "./features/auth/LoginPage";
import RegisterPage from "./features/auth/RegisterPage";
import MonitorDetailPage from "./features/monitors/MonitorDetailPage";
import PublicStatusPage from "./features/public-status/PublicStatusPage";

function ProtectedLayout() {
  return (
    <ProtectedRoute>
      <AppLayout />
    </ProtectedRoute>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<Navigate to="/app/dashboard" replace />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/status/:slug" element={<PublicStatusPage />} />
          <Route path="/app" element={<ProtectedLayout />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="monitors/:id" element={<MonitorDetailPage />} />
            <Route path="incidents" element={<IncidentsPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
