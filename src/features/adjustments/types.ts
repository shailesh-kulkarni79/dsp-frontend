export interface AdjustmentType {
  adjustmentTypeId: string;
  adjustmentCode: string;
  description: string;
  isActive: boolean;
}

export interface RouteAdjustment {
  routeAdjustmentId: string;
  dailyRoutePlanId: string;
  adjustmentTypeId: string;
  reason: string | null;
  metadataJson: Record<string, unknown> | null;
  createdByUserId: string | null;
  createdAt: string;
  adjustmentType: AdjustmentType;
  dailyRoutePlan: {
    dailyRoutePlanId: string;
    waveTime: string | null;
    operationDate: string;
    route: { routeId: string; routeCode: string };
    station: { stationId: string; stationCode: string };
    rosterAssignment: {
      rosterAssignmentId: string;
      driver: { firstName: string; lastName: string } | null;
      vehicle: { vehicleCode: string } | null;
    } | null;
  };
}

export interface ExtraType {
  extraTypeId: string;
  extraCode: string;
  description: string;
  isActive: boolean;
}

export interface AssignmentExtra {
  assignmentExtraId: string;
  extraTypeId: string;
  rosterAssignmentId: string | null;
  driverId: string | null;
  operationDate: string;
  stationId: string;
  notes: string | null;
  createdAt: string;
  extraType: ExtraType;
  driver: { firstName: string; lastName: string } | null;
  rosterAssignment: {
    rosterAssignmentId: string;
    dailyRoutePlan: { route: { routeCode: string } };
  } | null;
}
