import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AppLayout } from './AppLayout';
import { ProtectedRoute } from './ProtectedRoute';
import { LoginPage } from '@/features/auth/LoginPage';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { DriversPage } from '@/features/drivers/DriversPage';
import { PlaceholderPage } from '@/components/common/PlaceholderPage';

export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  {
    path: '/',
    element: (
      <ProtectedRoute>
        <AppLayout />
      </ProtectedRoute>
    ),
    children: [
      { index: true, element: <Navigate to="/dashboard" replace /> },
      { path: 'dashboard', element: <DashboardPage /> },
      { path: 'drivers', element: <DriversPage /> },
      { path: 'vehicles', element: <PlaceholderPage title="Vehicles" /> },
      { path: 'routes', element: <PlaceholderPage title="Routes" /> },
      { path: 'rostering', element: <PlaceholderPage title="Rostering Board" /> },
      { path: 'dispatch', element: <PlaceholderPage title="Dispatch" /> },
      { path: 'extras', element: <PlaceholderPage title="Extras & Standby" /> },
      { path: 'adjustments', element: <PlaceholderPage title="Route Adjustments" /> },
      { path: 'pave', element: <PlaceholderPage title="PAVE Tracker" /> },
      { path: 'reports', element: <PlaceholderPage title="Reports" /> },
      { path: 'settings', element: <PlaceholderPage title="Settings" /> },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
]);
