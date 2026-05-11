import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Dialog } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import { CreateDriverFormSchema, type CreateDriverForm } from './schema';
import { createDriver } from './api';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from '@/lib/toast';
import { toAppError } from '@/lib/api/errors';

const CAPS = ['EDV', 'SV', 'XL', 'STEP_VAN'];

interface Props {
  open: boolean;
  onClose: () => void;
}

export function AddDriverDialog({ open, onClose }: Props) {
  const queryClient = useQueryClient();
  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<CreateDriverForm>({
    resolver: zodResolver(CreateDriverFormSchema),
    defaultValues: { capabilityCodes: ['EDV'] },
  });

  const selectedCaps = watch('capabilityCodes') ?? [];

  const mutation = useMutation({
    mutationFn: (form: CreateDriverForm) => createDriver({ ...form, companyId: 1 }),
    onSuccess: (d) => {
      toast.success(`Added ${d.firstName} ${d.lastName}`);
      void queryClient.invalidateQueries({ queryKey: ['drivers'] });
      reset();
      onClose();
    },
    onError: (e) => {
      const err = toAppError(e);
      toast.error(err.detail ?? err.title);
    },
  });

  const toggleCap = (code: string) => {
    const next = selectedCaps.includes(code)
      ? selectedCaps.filter((c) => c !== code)
      : [...selectedCaps, code];
    setValue('capabilityCodes', next, { shouldValidate: true });
  };

  return (
    <Dialog open={open} onClose={onClose} title="Add driver">
      <form onSubmit={handleSubmit((v) => mutation.mutate(v))} noValidate className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="externalDriverRef">Driver ID (Sling)</Label>
            <Input id="externalDriverRef" placeholder="DRV011" {...register('externalDriverRef')} aria-invalid={!!errors.externalDriverRef} />
            {errors.externalDriverRef && <p className="mt-1 text-xs text-rose-600">{errors.externalDriverRef.message}</p>}
          </div>
          <div>
            <Label htmlFor="phone">Phone</Label>
            <Input id="phone" placeholder="0411 222 333" {...register('phone')} aria-invalid={!!errors.phone} />
            {errors.phone && <p className="mt-1 text-xs text-rose-600">{errors.phone.message}</p>}
          </div>
          <div>
            <Label htmlFor="firstName">First name</Label>
            <Input id="firstName" {...register('firstName')} aria-invalid={!!errors.firstName} />
            {errors.firstName && <p className="mt-1 text-xs text-rose-600">{errors.firstName.message}</p>}
          </div>
          <div>
            <Label htmlFor="lastName">Last name</Label>
            <Input id="lastName" {...register('lastName')} aria-invalid={!!errors.lastName} />
            {errors.lastName && <p className="mt-1 text-xs text-rose-600">{errors.lastName.message}</p>}
          </div>
          <div className="col-span-2">
            <Label htmlFor="email">Email (optional)</Label>
            <Input id="email" type="email" {...register('email')} aria-invalid={!!errors.email} />
            {errors.email && <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>}
          </div>
        </div>

        <div>
          <Label>Capabilities</Label>
          <div className="flex flex-wrap gap-2">
            {CAPS.map((c) => {
              const active = selectedCaps.includes(c);
              return (
                <button
                  type="button"
                  key={c}
                  onClick={() => toggleCap(c)}
                  className={
                    'focus-ring rounded-full border px-3 py-1 text-xs font-medium transition-colors ' +
                    (active
                      ? 'border-accent bg-accent/10 text-accent'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50')
                  }
                  aria-pressed={active}
                >
                  {c}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>Cancel</Button>
          <Button type="submit" disabled={isSubmitting}>{isSubmitting ? 'Saving…' : 'Add driver'}</Button>
        </div>
      </form>
    </Dialog>
  );
}
