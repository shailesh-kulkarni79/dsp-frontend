import { create } from 'zustand';
import { useEffect } from 'react';
import { cn } from './cn';

type Toast = { id: number; kind: 'info' | 'success' | 'error'; message: string };
interface ToastStore {
  toasts: Toast[];
  push: (kind: Toast['kind'], message: string) => void;
  dismiss: (id: number) => void;
}

const useToastStore = create<ToastStore>((set) => ({
  toasts: [],
  push: (kind, message) => {
    const id = Date.now() + Math.random();
    set((s) => ({ toasts: [...s.toasts, { id, kind, message }] }));
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), 4000);
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

export const toast = {
  info: (m: string) => useToastStore.getState().push('info', m),
  success: (m: string) => useToastStore.getState().push('success', m),
  error: (m: string) => useToastStore.getState().push('error', m),
};

export function ToastRoot() {
  const toasts = useToastStore((s) => s.toasts);
  const dismiss = useToastStore((s) => s.dismiss);
  useEffect(() => {}, [toasts]);
  return (
    <div className="fixed bottom-4 right-4 z-50 flex w-80 flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          onClick={() => dismiss(t.id)}
          className={cn(
            'cursor-pointer rounded-md border px-3 py-2 text-sm shadow-card',
            t.kind === 'success' && 'border-status-ok/30 bg-emerald-50 text-emerald-800',
            t.kind === 'error' && 'border-status-bad/30 bg-rose-50 text-rose-800',
            t.kind === 'info' && 'border-slate-300 bg-white text-slate-800',
          )}
        >
          {t.message}
        </div>
      ))}
    </div>
  );
}
