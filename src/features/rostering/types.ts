export interface StationLite { stationId: string; stationCode: string; stationName: string | null }
export interface CycleLite { cycleId: string; cycleCode: string; cycleName: string }

export interface DriverLite {
  driverId: string;
  firstName: string;
  lastName: string;
  displayName: string | null;
}

export interface VehicleLite {
  vehicleId: string;
  vehicleCode: string;
  status: string;
  vehicleType?: { vehicleTypeCode: string; vehicleTypeName: string };
}

export interface DailyRoutePlanLite {
  dailyRoutePlanId: string;
  waveTime: string | null;
  stagingLocation: string | null;
  numPackages: number | null;
  route: { routeId: string; routeCode: string };
  serviceType: { serviceTypeId: string; serviceTypeCode?: string; serviceTypeName: string } | null;
}

export interface RosterAssignment {
  rosterAssignmentId: string;
  rosterId: string;
  dailyRoutePlanId: string;
  driverId: string | null;
  vehicleId: string | null;
  status: 'UNASSIGNED' | 'ASSIGNED' | 'CONFIRMED';
  conflictFlags: Array<{ code: string; message: string; severity?: 'error' | 'warning' }> | null;
  driver: DriverLite | null;
  vehicle: VehicleLite | null;
  dailyRoutePlan: DailyRoutePlanLite;
}

export interface Roster {
  rosterId: string;
  stationId: string;
  cycleId: string | null;
  operationDate: string;
  status: 'DRAFT' | 'APPROVED' | 'LOCKED';
  approvedByUserId: string | null;
  approvedAt: string | null;
  station: StationLite;
  cycle: CycleLite | null;
  assignments: RosterAssignment[];
}

export interface AutoAssignSuggestion {
  rosterAssignmentId: string;
  routeCode: string;
  serviceTypeCode: string | null;
  currentDriverId: string | null;
  currentVehicleId: string | null;
  suggestedDriverId: string | null;
  suggestedDriverName: string | null;
  suggestedVehicleId: string | null;
  suggestedVehicleCode: string | null;
  reasonCodes: string[];
}
