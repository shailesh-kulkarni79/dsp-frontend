import { apiClient } from '@/lib/api/client';

export interface DispatchRow {
  routeCode: string;
  wave: string;
  serviceType: string;
  staging: string;
  driverName: string;
  driverPhone: string;
  vehicleCode: string;
  vehicleType: string;
  packages: number | string;
  notes: string;
}

export async function previewDispatch(rosterId: string): Promise<{ items: DispatchRow[]; rowCount: number }> {
  const { data } = await apiClient.get<{ items: DispatchRow[]; rowCount: number }>(
    `/rosters/${rosterId}/dispatch-preview`,
  );
  return data;
}

export async function downloadDispatchXlsx(rosterId: string): Promise<{ filename: string; version: string }> {
  const res = await apiClient.post<ArrayBuffer>(
    `/rosters/${rosterId}/dispatch-export`,
    { format: 'XLSX' },
    { responseType: 'arraybuffer' },
  );
  const version = (res.headers['x-dispatch-export-version'] as string) ?? '1';
  const filename = `dispatch-roster-${rosterId}-v${version}.xlsx`;
  const blob = new Blob([res.data], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return { filename, version };
}
