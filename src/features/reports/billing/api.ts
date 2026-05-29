import { apiClient } from '@/lib/api/client';

export interface BillingRouteLine {
  dailyRoutePlanId: string;
  operationDate: string;
  stationCode: string;
  routeCode: string;
  serviceTypeName: string;
  numPackages: number;
  routeRate: number;
  perPackageRate: number;
  packageThreshold: number;
  packageAdder: number;
  revenue: number;
  excludedReason: '' | 'CANCELLED' | 'NOT_DISPATCHED' | 'MISSING_RATE_CARD';
}

export interface BillingByDay {
  date: string;
  routes: number;
  packages: number;
  driverDays: number;
  revenue: number;
}

export interface BillingByService {
  serviceTypeId: string | null;
  serviceTypeName: string;
  routes: number;
  packages: number;
  revenue: number;
  missingRateCard: boolean;
}

export interface BillingSummary {
  year: number;
  month: number;
  totalRoutes: number;
  totalPackages: number;
  totalDriverDays: number;
  distinctDriversMonth: number;
  routeRevenue: number;
  bonusAmount: number;
  totalRevenue: number;
  excludedRouteCount: number;
  missingRateCardServiceTypes: string[];
  bonusNote: string | null;
}

export interface MonthlyBillingResponse {
  ok: true;
  query: { year: number; month: number; stationId: number | null };
  isProvisional: boolean;
  provisionalReason: string | null;
  report: {
    summary: BillingSummary;
    byDay: BillingByDay[];
    byService: BillingByService[];
    byRoute: BillingRouteLine[];
  };
}

export interface MonthlyBonusDto {
  monthlyBonusId: string;
  stationId: string;
  periodYear: number;
  periodMonth: number;
  amount: number;
  note: string | null;
  updatedAt: string;
}

export async function getMonthlyBilling(params: { year: number; month: number; stationId?: number }) {
  const { data } = await apiClient.get<MonthlyBillingResponse>('/reports/billing/monthly', { params });
  return data;
}

export function monthlyBillingXlsxUrl(params: { year: number; month: number; stationId?: number }) {
  const q = new URLSearchParams();
  q.set('year', String(params.year));
  q.set('month', String(params.month));
  if (params.stationId) q.set('stationId', String(params.stationId));
  return `/api/v1/reports/billing/monthly.xlsx?${q.toString()}`;
}

export function monthlyBillingPdfUrl(params: { year: number; month: number; stationId?: number }) {
  const q = new URLSearchParams();
  q.set('year', String(params.year));
  q.set('month', String(params.month));
  if (params.stationId) q.set('stationId', String(params.stationId));
  return `/reports/billing/monthly.pdf?${q.toString()}`;
}

export async function getMonthlyBonus(year: number, month: number, stationId: number): Promise<MonthlyBonusDto | null> {
  const { data } = await apiClient.get<MonthlyBonusDto | null>(`/admin/monthly-bonus/${year}/${month}/${stationId}`);
  return data;
}

export async function putMonthlyBonus(year: number, month: number, stationId: number, amount: number, note?: string | null) {
  const { data } = await apiClient.put<MonthlyBonusDto>(`/admin/monthly-bonus/${year}/${month}/${stationId}`, { amount, note: note ?? null });
  return data;
}
