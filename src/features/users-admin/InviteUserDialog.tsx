import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Dialog } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import { inviteUser } from './api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';
import { toast } from '@/lib/toast';
import { toAppError } from '@/lib/api/errors';

const Schema = z.object({
  email: z.string().email(),
  fullName: z.string().trim().min(1).max(150),
  roleCodes: z.array(z.string()).min(1, 'Select at least one role'),
  tempPassword: z
    .string()
    .min(8)
    .regex(/[A-Z]/, 'Include uppercase')
    .regex(/[a-z]/, 'Include lowercase')
    .regex(/\d/, 'Include a digit'),
});
type FormValues = z.infer<typeof Schema>;

interface RoleOpt { roleId: string; roleCode: string; roleName: string }

function generatePassword(): string {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  let p = '';
  for (let i = 0; i < 12; i++) p += chars[Math.floor(Math.random() * chars.length)];
  return `Tmp${p}9!`;
}

interface Props { open: boolean; onClose: () => void }

export function InviteUserDialog({ open, onClose }: Props) {
  const qc = useQueryClient();
  const rolesQ = useQuery({
    queryKey: ['admin-roles'],
    queryFn: async () => (await apiClient.get<{ items: RoleOpt[] }>('/admin/roles')).data.items,
    enabled: open,
  });

  const { register, handleSubmit, reset, watch, setValue, formState: { errors, isSubmitting } } =
    useForm<FormValues>({
      resolver: zodResolver(Schema),
      defaultValues: { roleCodes: [], tempPassword: '' },
    });

  useEffect(() => {
    if (open) reset({ email: '', fullName: '', roleCodes: [], tempPassword: generatePassword() });
  }, [open, reset]);

  const selected = watch('roleCodes') ?? [];
  const password = watch('tempPassword');

  const mutation = useMutation({
    mutationFn: (v: FormValues) => inviteUser(v),
    onSuccess: (u) => {
      toast.success(`Invited ${u.fullName} (${u.email}).`);
      void qc.invalidateQueries({ queryKey: ['admin-users'] });
      onClose();
    },
    onError: (e) => {
      const err = toAppError(e);
      toast.error(err.detail ?? err.title);
    },
  });

  const toggleRole = (code: string) => {
    const next = selected.includes(code) ? selected.filter((c) => c !== code) : [...selected, code];
    setValue('roleCodes', next, { shouldValidate: true });
  };

  return (
    <Dialog open={open} onClose={onClose} title="Invite user" size="md">
      <form onSubmit={handleSubmit((v) => mutation.mutate(v))} noValidate className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" autoComplete="off" {...register('email')} aria-invalid={!!errors.email} />
            {errors.email && <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>}
          </div>
          <div className="col-span-2">
            <Label htmlFor="fullName">Full name</Label>
            <Input id="fullName" {...register('fullName')} aria-invalid={!!errors.fullName} />
            {errors.fullName && <p className="mt-1 text-xs text-rose-600">{errors.fullName.message}</p>}
          </div>
          <div className="col-span-2">
            <Label htmlFor="tempPassword">Temporary password</Label>
            <div className="flex gap-2">
              <Input id="tempPassword" {...register('tempPassword')} aria-invalid={!!errors.tempPassword} />
              <Button type="button" variant="outline" onClick={() => setValue('tempPassword', generatePassword(), { shouldValidate: true })}>
                Regenerate
              </Button>
            </div>
            {errors.tempPassword && <p className="mt-1 text-xs text-rose-600">{errors.tempPassword.message}</p>}
            <p className="mt-1 text-xs text-slate-500">User will be forced to change this on first login.</p>
          </div>
        </div>

        <div>
          <Label>Roles</Label>
          <div className="flex flex-wrap gap-2">
            {(rolesQ.data ?? []).map((r) => {
              const active = selected.includes(r.roleCode);
              return (
                <button
                  type="button"
                  key={r.roleCode}
                  onClick={() => toggleRole(r.roleCode)}
                  aria-pressed={active}
                  className={
                    'focus-ring rounded-full border px-3 py-1 text-xs font-medium transition-colors ' +
                    (active
                      ? 'border-accent bg-accent/10 text-accent'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50')
                  }
                  title={r.roleName}
                >
                  {r.roleCode}
                </button>
              );
            })}
          </div>
          {errors.roleCodes && <p className="mt-1 text-xs text-rose-600">{errors.roleCodes.message as string}</p>}
        </div>

        <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
          <strong>Note:</strong> Email delivery isn’t wired yet — share this temporary password with the user manually:
          <div className="mt-2 break-all rounded bg-white px-2 py-1 font-mono text-slate-900">{password}</div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>Cancel</Button>
          <Button type="submit" disabled={isSubmitting}>{isSubmitting ? 'Inviting…' : 'Invite user'}</Button>
        </div>
      </form>
    </Dialog>
  );
}
