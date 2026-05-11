import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate, useLocation, Navigate } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/Card';
import { useAuthStore } from './store';
import { login } from './api';
import { toAppError } from '@/lib/api/errors';
import { toast } from '@/lib/toast';

const LoginSchema = z.object({
  email: z.string().email('Enter a valid email.'),
  password: z.string().min(1, 'Password is required.'),
});
type LoginValues = z.infer<typeof LoginSchema>;

export function LoginPage() {
  const isAuthed = useAuthStore((s) => !!s.accessToken && !!s.user);
  const setSession = useAuthStore((s) => s.setSession);
  const navigate = useNavigate();
  const location = useLocation();
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginValues>({
    resolver: zodResolver(LoginSchema),
    defaultValues: { email: 'admin@dspops.local', password: 'Admin123!' },
  });

  if (isAuthed) return <Navigate to="/dashboard" replace />;

  const onSubmit = async (v: LoginValues) => {
    setSubmitting(true);
    try {
      const res = await login(v.email, v.password);
      setSession(res);
      toast.success(`Welcome back, ${res.user.fullName.split(' ')[0]}`);
      const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname ?? '/dashboard';
      navigate(from, { replace: true });
    } catch (e) {
      const err = toAppError(e);
      toast.error(err.detail ?? err.title);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-accent text-white font-bold">
              D
            </div>
            <CardTitle>DSP Ops Portal</CardTitle>
          </div>
        </CardHeader>
        <CardBody>
          <h1 className="mb-1 text-xl font-semibold text-slate-900">Sign in</h1>
          <p className="mb-5 text-sm text-slate-600">Use your DSP Ops credentials to continue.</p>
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
            <div>
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" autoComplete="email" {...register('email')} aria-invalid={!!errors.email} />
              {errors.email && <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>}
            </div>
            <div>
              <Label htmlFor="password">Password</Label>
              <Input id="password" type="password" autoComplete="current-password" {...register('password')} aria-invalid={!!errors.password} />
              {errors.password && <p className="mt-1 text-xs text-rose-600">{errors.password.message}</p>}
            </div>
            <Button type="submit" disabled={submitting} className="w-full">
              {submitting ? 'Signing in…' : 'Sign in'}
            </Button>
            <p className="text-center text-xs text-slate-500">
              Dev seed: <strong>admin@dspops.local</strong> / <strong>Admin123!</strong>
            </p>
          </form>
        </CardBody>
      </Card>
    </div>
  );
}
