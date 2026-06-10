import { AxiosError } from 'axios';

export interface AppError {
  status: number;
  code: string;
  title: string;
  detail?: string;
  errors?: unknown;
  /** Pre-composed human-readable string: "title — detail (HTTP status)".
   *  Always populated; safe to render directly in toast / error banners. */
  message: string;
}

function composeMessage(parts: { status: number; code: string; title: string; detail?: string }): string {
  const head = parts.title || parts.code || 'Unknown error';
  const tail = parts.detail && parts.detail !== parts.title ? ` — ${parts.detail}` : '';
  const status = parts.status ? ` (HTTP ${parts.status})` : '';
  return `${head}${tail}${status}`;
}

/** Type guard: an object already normalized by a prior toAppError() call.
 *  The axios response interceptor converts errors once; components must not
 *  re-wrap the result, or the original status/code/detail would be lost. */
function isAppError(err: unknown): err is AppError {
  return (
    typeof err === 'object' &&
    err !== null &&
    !(err instanceof Error) &&
    typeof (err as AppError).code === 'string' &&
    typeof (err as AppError).message === 'string' &&
    typeof (err as AppError).status === 'number'
  );
}

export function toAppError(err: unknown): AppError {
  // Idempotency: if already converted (e.g. by the axios interceptor), pass through.
  if (isAppError(err)) return err;
  if (err instanceof AxiosError) {
    const data = err.response?.data as Partial<AppError> | undefined;
    const status = err.response?.status ?? 0;
    // Prefer RFC7807 / our Problem+JSON body when present.
    if (data && (data.code || data.title || data.detail)) {
      const base = {
        status,
        code: data.code ?? 'UNKNOWN',
        title: data.title ?? data.code ?? 'Request failed',
        detail: data.detail,
        errors: data.errors,
      };
      return { ...base, message: composeMessage(base) };
    }
    // Body wasn't Problem+JSON — best we can do is axios's own message + status text.
    const fallbackTitle =
      err.response?.statusText ||
      err.message ||
      'Request failed';
    return {
      status,
      code: 'NETWORK_ERROR',
      title: fallbackTitle,
      message: composeMessage({ status, code: 'NETWORK_ERROR', title: fallbackTitle }),
    };
  }
  if (err instanceof Error) {
    return { status: 0, code: 'CLIENT_ERROR', title: err.message, message: err.message || 'Client error' };
  }
  return { status: 0, code: 'UNKNOWN', title: 'Unknown error', message: 'Unknown error' };
}
