import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AppLayout } from './AppLayout';
import { ProtectedRoute } from './ProtectedRoute';
import { LoginPage } from '@/features/auth/LoginPage';
import { ChangePasswordPage } from '@/features/change-password/ChangePasswordPage';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { DriversPage } from '@/features/drivers/DriversPage';
import { DriverDetailPage } from '@/features/drivers/detail/DriverDetailPage';
import { SlingImportPage } from '@/features/sling-import/SlingImportPage';
import { VehiclesPage } from '@/features/vehicles/VehiclesPage';
import { VehicleDetailPage } from '@/features/vehicles/detail/VehicleDetailPage';
import { PaveTrackerPage } from '@/features/pave-tracker/PaveTrackerPage';
import { RoutesPage } from '@/features/routes/RoutesPage';
import { RouteImportPage } from '@/features/routes-import/RouteImportPage';
import { UsersAdminPage } from '@/features/users-admin/UsersAdminPage';
import { RolesAdminPage } from '@/features/roles-admin/RolesAdminPage';
import { MasterDataPage } from '@/features/master-data/MasterDataPage';
import { RosteringPage } from '@/features/rostering/RosteringPage';
import { AdjustmentsPage } from '@/features/adjustments/AdjustmentsPage';
import { ExtrasPage } from '@/features/extras/ExtrasPage';
import { DispatchPage } from '@/features/dispatch/DispatchPage';
import { PlaceholderPage } from '@/components/common/PlaceholderPage';

export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  {
    path: '/change-password',
    element: (
      <ProtectedRoute>
        <ChangePasswordPage />
      </ProtectedRoute>
    ),
  },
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
      { path: 'drivers/import', element: <SlingImportPage /> },
      { path: 'drivers/:id', element: <DriverDetailPage /> },
      { path: 'vehicles', element: <VehiclesPage /> },
      { path: 'vehicles/:id', element: <VehicleDetailPage /> },
      { path: 'routes', element: <RoutesPage /> },
      { path: 'routes/import', element: <RouteImportPage /> },
      { path: 'rostering', element: <RosteringPage /> },
      { path: 'dispatch', element: <DispatchPage /> },
      { path: 'extras', element: <ExtrasPage /> },
      { path: 'adjustments', element: <AdjustmentsPage /> },
      { path: 'pave', element: <PaveTrackerPage /> },
      { path: 'reports', element: <PlaceholderPage title="Reports" /> },
      { path: 'admin/users', element: <UsersAdminPage /> },
      { path: 'admin/roles', element: <RolesAdminPage /> },
      { path: 'admin/master-data', element: <MasterDataPage /> },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
]);
