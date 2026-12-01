import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuthStore } from '../../supabase/store/AuthStore';

const ProtectedRoute = ({ allowedRoles }) => {
  const user = useAuthStore((state) => state.user);
  const profile = useAuthStore((state) => state.profile);
  const loading = useAuthStore((state) => state.loading);
  const location = useLocation();

  // 1. Wait while initial Supabase session is being restored
  if (loading) {
    return (
      <div className="min-h-screen bg-black text-gray-400 flex items-center justify-center font-sans">
        <div className="text-center space-y-2">
          <div className="h-6 w-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs tracking-widest uppercase text-gray-500">Verifying Credentials...</p>
        </div>
      </div>
    );
  }

  // 2. Not logged in -> redirect to login while preserving intended destination
  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // 3. Resolve role from hydrated profile first, falling back to JWT user_metadata
  const resolvedRole = (
    profile?.role ||
    user?.user_metadata?.role ||
    user?.app_metadata?.role ||
    ''
  ).toLowerCase();

  // If role metadata hasn't arrived yet (edge case where user_metadata had no role), wait for profile
  if (allowedRoles && !resolvedRole && !profile) {
    return (
      <div className="min-h-screen bg-black text-gray-400 flex items-center justify-center font-sans">
        <div className="text-center space-y-2">
          <div className="h-6 w-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs tracking-widest uppercase text-gray-500">Loading Profile...</p>
        </div>
      </div>
    );
  }

  // 4. User is authenticated but lacks the required role
  if (allowedRoles && !allowedRoles.map((r) => r.toLowerCase()).includes(resolvedRole)) {
    return <Navigate to="/" replace />;
  }

  // 5. Authorized
  return <Outlet />;
};

export default ProtectedRoute;