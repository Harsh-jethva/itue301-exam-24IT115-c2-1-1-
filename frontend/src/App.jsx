import { Suspense, lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import NavBar from './components/NavBar';
import ProtectedRoute from './components/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import LoginPage from './pages/LoginPage';

const BookAppointmentPage = lazy(() => import('./pages/BookAppointmentPage'));
const MyAppointmentsPage = lazy(() => import('./pages/MyAppointmentsPage'));
const DoctorPanel = lazy(() => import('./pages/DoctorPanel'));

function PageFallback({ label }) {
  return (
    <div className="page">
      <div className="card loading-state" role="status">
        {label}
      </div>
    </div>
  );
}

export function AppRoutes() {
  return (
    <div className="app-shell">
      <NavBar />
      <main className="app-main">
        <Routes>
          <Route path="/" element={<LoginPage />} />
          <Route
            path="/book"
            element={
              <ProtectedRoute>
                <Suspense fallback={<PageFallback label="Loading booking form..." />}>
                  <BookAppointmentPage />
                </Suspense>
              </ProtectedRoute>
            }
          />
          <Route
            path="/my-appointments"
            element={
              <ProtectedRoute>
                <Suspense fallback={<PageFallback label="Loading appointments..." />}>
                  <MyAppointmentsPage />
                </Suspense>
              </ProtectedRoute>
            }
          />
          <Route
            path="/doctor"
            element={
              <Suspense fallback={<PageFallback label="Loading Doctor Panel..." />}>
                <DoctorPanel />
              </Suspense>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
}
