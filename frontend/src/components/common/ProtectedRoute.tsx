import React from 'react';
import { Navigate, useLocation, Link } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';
import { ShieldAlert, ArrowLeft, Loader2 } from 'lucide-react';

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: string[];
}

export default function ProtectedRoute({ children, allowedRoles }: ProtectedRouteProps) {
  const { user, isAuthenticated, isLoading } = useAuthStore();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#141414] flex flex-col items-center justify-center text-white">
        <Loader2 size={40} className="animate-spin text-red-600 mb-3" />
        <span className="text-xs uppercase tracking-widest text-neutral-400 font-semibold">
          Verifying security credentials...
        </span>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && allowedRoles.length > 0) {
    const userRole = (user?.role || 'USER').toUpperCase();
    const hasRole = allowedRoles.some((role) => role.toUpperCase() === userRole);

    if (!hasRole) {
      return (
        <div className="min-h-screen bg-[#141414] flex items-center justify-center px-4 py-20 text-white">
          <div className="max-w-md w-full bg-neutral-900/90 border border-neutral-800 rounded-2xl p-8 text-center shadow-2xl">
            <div className="w-16 h-16 rounded-2xl bg-red-600/10 border border-red-500/20 text-red-500 flex items-center justify-center mx-auto mb-5 shadow-lg">
              <ShieldAlert size={34} />
            </div>

            <span className="inline-block text-[11px] font-bold uppercase tracking-widest bg-red-600/20 text-red-400 border border-red-500/30 px-3 py-0.5 rounded-full mb-3">
              403 Forbidden
            </span>

            <h1 className="text-2xl font-black mb-2 text-white">Admin Access Required</h1>
            <p className="text-neutral-400 text-sm leading-relaxed mb-6">
              You are signed in as <span className="text-white font-semibold">{user?.username}</span> with role{' '}
              <span className="font-mono text-red-400 font-bold uppercase">[{userRole}]</span>. This section is strictly restricted to platform administrators.
            </p>

            <div className="flex flex-col gap-3">
              <Link
                to="/"
                className="flex items-center justify-center gap-2 bg-red-600 hover:bg-red-700 text-white font-bold py-3 rounded-xl transition-all shadow-lg shadow-red-600/20"
              >
                <ArrowLeft size={16} />
                <span>Return to Home Catalog</span>
              </Link>
            </div>
          </div>
        </div>
      );
    }
  }

  return <>{children}</>;
}
