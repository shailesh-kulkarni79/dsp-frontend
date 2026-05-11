export interface Driver {
  driverId: string;
  companyId: string;
  externalDriverRef: string | null;
  firstName: string;
  lastName: string;
  displayName: string | null;
  employmentStatus: 'ACTIVE' | 'INACTIVE' | 'TERMINATED';
  phone: string | null;
  email: string | null;
  company: { companyId: string; companyCode: string; companyName: string };
  capabilities: Array<{
    capabilityTypeId: string;
    capabilityType: { capabilityCode: string; capabilityName: string };
    effectiveFrom: string;
    effectiveTo: string | null;
  }>;
}

export interface DriversListResponse {
  items: Driver[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}
