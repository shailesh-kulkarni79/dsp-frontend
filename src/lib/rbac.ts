import { useAuthStore } from '@/features/auth/store';

export function useCan(permission: string): boolean {
  const user = useAuthStore((s) => s.user);
  return !!user && user.permissions.includes(permission);
}
