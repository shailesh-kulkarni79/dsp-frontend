export interface SlingImportBatch {
  slingImportId: string;
  sourceFilename: string;
  companyId: string;
  stationId: string | null;
  status: 'VALIDATING' | 'VALIDATED' | 'VALIDATION_FAILED' | 'COMMITTED' | 'COMMIT_FAILED';
  rowCountTotal: number;
  rowCountValid: number;
  rowCountError: number;
  validRowsJson: Array<{
    PositionId: string;
    FirstName: string;
    LastName: string;
    Email?: string;
    Phone?: string;
  }> | null;
  errorsJson: Array<{ row: number; column?: string; message: string }> | null;
  uploadedAt: string;
  committedAt: string | null;
  createdCount: number;
  updatedCount: number;
}
