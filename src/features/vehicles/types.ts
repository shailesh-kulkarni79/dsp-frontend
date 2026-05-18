export interface PaveScore {
  paveScoreId: string;
  vehicleId: string;
  paveRating: string; // Decimal-as-string from backend
  driveScore: number;
  vehicleCondition: 'EXCELLENT' | 'GOOD' | 'FAIR' | 'POOR';
  recordedAt: string;
  notes: string | null;
}

export interface GasCardSummary {
  gasCardId: string;
  cardLabel: string;
  maskedCardNumber: string | null;
  status: 'ACTIVE' | 'INACTIVE' | 'LOST';
  currency: string;
}

export interface Vehicle {
  vehicleId: string;
  vehicleCode: string;
  registration: string | null;
  vin: string | null;
  status: 'ACTIVE' | 'SPARE' | 'MAINTENANCE' | 'DOWN' | 'RETIRED';
  stationId: string | null;
  vehicleType: { vehicleTypeId: string; vehicleTypeCode: string; vehicleTypeName: string };
  paveScores: PaveScore[];
  gasCardAssignments: Array<{ gasCard: GasCardSummary; effectiveFrom: string }>;
}

export interface VehiclesListResponse {
  items: Vehicle[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface VehicleStatusHistoryRow {
  vehicleStatusHistoryId: string;
  vehicleId: string;
  status: Vehicle['status'];
  effectiveFrom: string;
  effectiveTo: string | null;
  reason: string | null;
}

export interface MaintenanceRow {
  vehicleMaintenanceId: string;
  vehicleId: string;
  maintenanceType: 'SERVICE' | 'REPAIR' | 'INSPECTION' | 'TYRES' | 'BREAKDOWN' | 'OTHER';
  status: 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  startDate: string | null;
  endDate: string | null;
  vendor: string | null;
  cost: string | null; // Decimal-as-string
  notes: string | null;
}

export interface GasCardBalance {
  gasCardBalanceId: string;
  gasCardId: string;
  balance: string;
  currency: string;
  balanceAsOf: string;
  source: string | null;
}

export interface GasCardWithExtras extends GasCardSummary {
  alertThreshold: string | null;
  balances: GasCardBalance[];
  assignments: Array<{
    vehicleGasCardId: string;
    effectiveFrom: string;
    effectiveTo: string | null;
    vehicle: { vehicleId: string; vehicleCode: string };
  }>;
}
