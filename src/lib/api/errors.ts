import { AxiosError } from 'axios';

export interface AppError {
  status: number;
  code: string;
  title: string;
  detail?: string;
  errors?: unknown;
}

export function toAppError(err: unknown): AppError {
  if (err instanceof AxiosError) {
    const data = err.response?.data as Partial<AppError> | undefined;
    if (data && (data.code || data.title)) {
      return {
        status: err.response?.status ?? 0,
        code: data.code ?? 'UNKNOWN',
        title: data.title ?? 'Unknown error',
        detail: data.detail,
        errors: data.errors,
      };
    }
    return {
      status: err.response?.status ?? 0,
      code: 'NETWORK_ERROR',
      title: err.message || 'Network error',
    };
  }
  if (err instanceof Error) {
    return { status: 0, code: 'CLIENT_ERROR', title: err.message };
  }
  return { status: 0, code: 'UNKNOWN', title: 'Unknown error' };
}
