/**
 * Mobile shell for the driver PWA (Sprint A). Single-column, full-height,
 * distinct from the dispatcher AppLayout. Reused by all /driver/* screens.
 */
import type { ReactNode } from 'react';
import { Truck, AlertTriangle } from 'lucide-react';

export function DriverShell({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="flex items-center gap-2 bg-slate-900 px-4 py-3 text-white">
        <Truck className="h-5 w-5" aria-hidden />
        <span className="font-semibold">{title ?? 'DSP Driver'}</span>
      </header>
      <main className="mx-auto w-full max-w-md px-4 py-5">{children}</main>
    </div>
  );
}

/** Shown when this device has no enrolment (or was signed out / locked). */
export function RequestLinkNotice({ reason }: { reason?: string }) {
  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-amber-900">
      <div className="flex items-center gap-2 font-semibold">
        <AlertTriangle className="h-5 w-5" aria-hidden />
        {reason ?? 'Not set up on this device'}
      </div>
      <p className="mt-2 text-sm">
        Ask your dispatcher to send you a new sign-in link, then open it on this phone to set your
        PIN.
      </p>
    </div>
  );
}
