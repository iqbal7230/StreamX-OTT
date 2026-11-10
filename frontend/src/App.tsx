import { useEffect, lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';
import MainLayout from '@/layouts/MainLayout';
import ProtectedRoute from '@/components/common/ProtectedRoute';
import { Loader2 } from 'lucide-react';

// Lazy-loaded pages for code splitting & optimal performance
const HomePage = lazy(() => import('@/pages/Home/HomePage'));
const MoviesPage = lazy(() => import('@/pages/Movies/MoviesPage'));
const DetailsPage = lazy(() => import('@/pages/Details/DetailsPage'));
const PlayerPage = lazy(() => import('@/pages/Player/PlayerPage'));
const WatchlistPage = lazy(() => import('@/pages/Watchlist/WatchlistPage'));
const HistoryPage = lazy(() => import('@/pages/History/HistoryPage'));
const SearchPage = lazy(() => import('@/pages/Search/SearchPage'));
const ProfilePage = lazy(() => import('@/pages/Profile/ProfilePage'));
const UploadPage = lazy(() => import('@/pages/Upload/UploadPage'));
const AdminDashboardPage = lazy(() => import('@/pages/Admin/AdminDashboardPage'));
const LoginPage = lazy(() => import('@/pages/Login/LoginPage'));
const RegisterPage = lazy(() => import('@/pages/Register/RegisterPage'));

function PageLoader() {
  return (
    <div className="min-h-screen bg-[#141414] flex flex-col items-center justify-center text-white">
      <Loader2 size={40} className="animate-spin text-red-600 mb-3" />
      <span className="text-xs uppercase tracking-widest text-neutral-400 font-bold">
        Loading StreamX...
      </span>
    </div>
  );
}

export default function App() {
  const { initialize } = useAuthStore();

  useEffect(() => {
    initialize();
  }, [initialize]);

  return (
    <BrowserRouter>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          {/* Main Application Shell with Navbar & Footer */}
          <Route element={<MainLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/movies" element={<MoviesPage />} />
            <Route path="/details/:id" element={<DetailsPage />} />
            <Route path="/watchlist" element={<WatchlistPage />} />
            <Route path="/history" element={<HistoryPage />} />
            <Route path="/search" element={<SearchPage />} />
            <Route path="/profile" element={<ProfilePage />} />

            {/* Admin-Only Protected Routes */}
            <Route
              path="/upload"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <UploadPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <AdminDashboardPage />
                </ProtectedRoute>
              }
            />
          </Route>

          {/* Immersive Dedicated Fullscreen HLS Player */}
          <Route path="/player/:id" element={<PlayerPage />} />

          {/* Authentication Screens */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
