import { Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '@/features/auth/store';
import type { ReactNode } from 'react';

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const isAuthed = useAuthStore((s) => !!s.accessToken && !!s.user);
  const mustChange = useAuthStore((s) => !!s.user?.mustChangePassword);
  const location = useLocation();

  if (!isAuthed) return <Navigate to="/login" replace state={{ from: location }} />;

  // Force password change before anything else, but allow the user to reach /change-password itself.
  if (mustChange && location.pathname !== '/change-password') {
    return <Navigate to="/change-password" replace />;
  }
  return <>{children}</>;
}
