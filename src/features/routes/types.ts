export interface Station { stationId: string; stationCode: string; stationName: string | null }
export interface RouteServiceType { serviceTypeId: string; serviceTypeName: string }
export interface Cycle { cycleId: string; cycleCode: string; cycleName: string }

export interface Route {
  routeId: string;
  stationId: string;
  routeCode: string;
  isActive: boolean;
  station: Station;
}

export interface DailyRoutePlan {
  dailyRoutePlanId: string;
  routeImportBatchId: string | null;
  routeId: string;
  stationId: string;
  operationDate: string;
  cycleId: string | null;
  serviceTypeId: string | null;
  waveTime: string | null;
  stagingLocation: string | null;
  routeDurationMinutes: number | null;
  numZones: number | null;
  numPackages: number | null;
  numCommercialPackages: number | null;
  routeProgressStatus: string | null;
  route: { routeId: string; routeCode: string };
  station: { stationId: string; stationCode: string; stationName: string | null };
  cycle: { cycleId: string; cycleCode: string; cycleName: string } | null;
  serviceType: { serviceTypeId: string; serviceTypeName: string } | null;
}

export interface RouteImportBatch {
  routeImportBatchId: string;
  sourceFilename: string;
  stationId: string;
  operationDate: string;
  cycleId: string | null;
  status: 'VALIDATING' | 'VALIDATED' | 'VALIDATION_FAILED' | 'COMMITTED' | 'COMMIT_FAILED';
  rowCountTotal: number;
  rowCountValid: number;
  rowCountError: number;
  validRowsJson: Array<{
    RouteCode: string;
    ServiceType: string;
    Wave?: string;
    StagingLocation?: string;
    RouteDuration?: number;
    NumZones?: number;
    NumPackages?: number;
    NumCommercialPackages?: number;
  }> | null;
  errorsJson: Array<{ row: number; column?: string; message: string }> | null;
  uploadedAt: string;
  committedAt: string | null;
  createdCount: number;
  updatedCount: number;
  station: Station;
}

export interface ListPlansResponse {
  items: DailyRoutePlan[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}
