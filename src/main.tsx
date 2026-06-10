import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from 'react-router-dom';
import { queryClient } from '@/lib/queryClient';
import { router } from '@/app/router';
import { ToastRoot } from '@/lib/toast';
import './styles/globals.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      <ToastRoot />
    </QueryClientProvider>
  </StrictMode>,
);

// Register the driver PWA service worker, scoped to /driver/ so it never
// governs the dispatcher web app. Best-effort: failures must not break the app.
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { scope: '/driver/' }).catch(() => {
      /* no-op: PWA install is an enhancement, not a hard dependency */
    });
  });
}
