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
import { SignoutsPage } from '@/features/signouts/SignoutsPage';
import { EoDPage } from '@/features/eod/EoDPage';
import { DriverSignoutPage } from '@/features/signouts-driver/DriverSignoutPage';
import { DriverEnrollPage } from '@/features/driver-portal/EnrollPage';
import { DriverUnlockPage } from '@/features/driver-portal/UnlockPage';
import { DriverHomePage } from '@/features/driver-portal/HomePage';
import { DriverReportPage } from '@/features/driver-portal/ReportPage';
import { DriverEodPage } from '@/features/driver-portal/EodPage';
import { EscalationsPage } from '@/features/escalations/EscalationsPage';
import { EscalationOversightPage } from '@/features/escalations/EscalationOversightPage';
import { AuditPage } from '@/features/audit/AuditPage';
import { ReportsLanding } from '@/features/reports/ReportsLanding';
import { DispatchReadinessReport } from '@/features/reports/DispatchReadinessReport';
import { FleetUtilizationReport } from '@/features/reports/FleetUtilizationReport';
import { AttendanceTrendReport } from '@/features/reports/AttendanceTrendReport';
import { AdjustmentTrendReport } from '@/features/reports/AdjustmentTrendReport';
import { MonthlyBillingPage } from '@/features/reports/billing/MonthlyBillingPage';
import { RateCardsPage } from '@/features/rate-cards/RateCardsPage';
import { DriverHoursPage } from '@/features/driver-hours/DriverHoursPage';
import { MonthlyDriverHoursPage } from '@/features/reports/driver-hours/MonthlyDriverHoursPage';
import { PayPeriodConfigPage } from '@/features/pay-period-config/PayPeriodConfigPage';
import { ProxySignoutPage } from '@/features/signouts-proxy/ProxySignoutPage';
import { PlaceholderPage } from '@/components/common/PlaceholderPage';

export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  // Driver mobile sign-out — public route gated by URL token, no AppLayout.
  { path: '/driver/signout/:token', element: <DriverSignoutPage /> },
  // Driver PWA (Sprint A + E) — public routes, gated by magic-link token / device PIN.
  { path: '/driver/enroll/:token', element: <DriverEnrollPage /> },
  { path: '/driver/unlock', element: <DriverUnlockPage /> },
  { path: '/driver/home', element: <DriverHomePage /> },
  { path: '/driver/report', element: <DriverReportPage /> },
  // Sprint E — in-app EoD (no magic link, uses existing PWA session)
  { path: '/driver/eod', element: <DriverEodPage /> },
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
      { path: 'signouts', element: <SignoutsPage /> },
      { path: 'escalations', element: <EscalationsPage /> },
      // Sprint E — owner escalation oversight (gated by escalation.oversight permission)
      { path: 'escalations/oversight', element: <EscalationOversightPage /> },
      { path: 'signouts/proxy/:driverId/:operationDate', element: <ProxySignoutPage /> },
      { path: 'eod', element: <EoDPage /> },
      { path: 'pave', element: <PaveTrackerPage /> },
      { path: 'reports', element: <ReportsLanding /> },
      { path: 'reports/dispatch-readiness', element: <DispatchReadinessReport /> },
      { path: 'reports/fleet-utilization', element: <FleetUtilizationReport /> },
      { path: 'reports/attendance-trend', element: <AttendanceTrendReport /> },
      { path: 'reports/adjustment-trend', element: <AdjustmentTrendReport /> },
      { path: 'reports/billing', element: <MonthlyBillingPage /> },
      { path: 'reports/driver-hours', element: <MonthlyDriverHoursPage /> },
      { path: 'driver-hours', element: <DriverHoursPage /> },
      { path: 'audit', element: <AuditPage /> },
      { path: 'admin/users', element: <UsersAdminPage /> },
      { path: 'admin/roles', element: <RolesAdminPage /> },
      { path: 'admin/master-data', element: <MasterDataPage /> },
      { path: 'admin/rate-cards', element: <RateCardsPage /> },
      { path: 'admin/pay-period', element: <PayPeriodConfigPage /> },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
]);
