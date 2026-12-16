import { zodResolver } from '@hookform/resolvers/zod';
import { Activity, AlertCircle, Lock, Mail, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Navigate, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/context/AuthContext';
import { getApiErrorMessage } from '@/services/api';

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

type LoginValues = z.infer<typeof loginSchema>;

const DEMO_ACCOUNTS = [
  { role: 'ADMIN', label: 'Hospital Admin', email: 'admin@hims.demo', note: 'Full access & overrides' },
  { role: 'RECEPTION', label: 'Reception', email: 'reception@hims.demo', note: 'Registration, OPD, Admit' },
  { role: 'DOCTOR', label: 'Doctor', email: 'doctor@hims.demo', note: 'Consultations & Rx' },
  { role: 'NURSE', label: 'Nurse', email: 'nurse@hims.demo', note: 'Inpatient notes & beds' },
  { role: 'BILLING', label: 'Billing', email: 'billing@hims.demo', note: 'Bills & payments' },
  { role: 'LAB', label: 'Lab Tech', email: 'lab@hims.demo', note: 'Diagnostics queue' },
];

export function LoginPage() {
  const { isAuthenticated, login } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const onSubmit = async (values: LoginValues) => {
    setServerError(null);
    try {
      const user = await login(values.email, values.password);
      toast.success(`Welcome back, ${user.name}`);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setServerError(getApiErrorMessage(err, 'Invalid login credentials'));
    }
  };

  const fillDemo = (email: string) => {
    setValue('email', email, { shouldValidate: true });
    setValue('password', 'Demo@1234', { shouldValidate: true });
    setServerError(null);
  };

  return (
    <div className="min-h-screen bg-[#f4f7fb] flex flex-col lg:flex-row">
      {/* Left Brand / Clinical Context Panel */}
      <div className="relative overflow-hidden bg-gradient-to-br from-[#0b1e33] via-[#102945] to-[#0b3b49] text-white lg:w-[46%] p-8 sm:p-12 flex flex-col justify-between">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 size-72 rounded-full bg-teal-400/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-12 -left-20 size-64 rounded-full bg-sky-400/10 blur-3xl"
        />
        <div className="relative">
          <div className="flex items-center gap-3">
            <div className="flex size-11 items-center justify-center rounded-xl bg-gradient-to-br from-teal-400 to-teal-600 text-white shadow-sm ring-1 ring-white/20">
              <Activity className="size-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">MedCore HIMS</h1>
              <p className="text-xs text-teal-300">Hospital Information Management System</p>
            </div>
          </div>

          <div className="mt-10 max-w-md">
            <Badge className="bg-teal-500/20 text-teal-200 border-teal-400/30 mb-4 rounded-full px-3">
              Connected Care Workflow
            </Badge>
            <h2 className="text-2xl sm:text-3xl font-bold leading-tight">
              Unified OPD, IPD, Bed Allocation & Revenue Cycle Control.
            </h2>
            <p className="mt-4 text-sm text-slate-300 leading-relaxed">
              Manage every clinical touchpoint from UHID patient registration and conflict-free
              appointments through atomic ward bed management, itemized billing, and audited
              discharge.
            </p>
            <div className="mt-6 flex flex-wrap gap-2 text-[11px] font-medium text-teal-100">
              {['UHID Registry', 'OPD Slots', 'Atomic Beds', 'Paise Billing', 'Audited Discharge'].map(
                (chip) => (
                  <span
                    key={chip}
                    className="rounded-full bg-white/8 border border-white/12 px-2.5 py-1"
                  >
                    {chip}
                  </span>
                )
              )}
            </div>
          </div>
        </div>

        <div className="relative mt-8 rounded-xl border border-white/12 bg-white/6 backdrop-blur-xs p-4 text-xs text-slate-300 flex items-start gap-3">
          <ShieldCheck className="size-5 text-teal-400 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-white">Demo Environment Notice</p>
            <p className="mt-1">
              All patient, clinical, and financial records in this environment are synthetic demo
              data created strictly for evaluation.
            </p>
          </div>
        </div>
      </div>

      {/* Right Login & Demo Credentials Panel */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md flex flex-col gap-5">
          <Card className="shadow-sm border-border/80">
            <CardHeader>
              <CardTitle className="text-xl">Sign in to HIMS</CardTitle>
              <CardDescription>
                Enter your staff credentials or select a demo role below.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {serverError && (
                <Alert variant="destructive" className="mb-4 bg-rose-50 text-rose-900 border-rose-200">
                  <AlertCircle className="size-4" />
                  <AlertDescription>{serverError}</AlertDescription>
                </Alert>
              )}

              <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="email">Staff Email</Label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted-foreground" />
                    <Input
                      id="email"
                      type="email"
                      placeholder="admin@hims.demo"
                      className="pl-9"
                      {...register('email')}
                    />
                  </div>
                  {errors.email && (
                    <p className="text-xs text-destructive">{errors.email.message}</p>
                  )}
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="password">Password</Label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted-foreground" />
                    <Input
                      id="password"
                      type="password"
                      placeholder="Enter password"
                      className="pl-9"
                      {...register('password')}
                    />
                  </div>
                  {errors.password && (
                    <p className="text-xs text-destructive">{errors.password.message}</p>
                  )}
                </div>

                <Button type="submit" className="w-full mt-1" disabled={isSubmitting}>
                  {isSubmitting ? 'Signing in...' : 'Sign In'}
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* Quick-fill Demo Role Selector */}
          <Card className="border-slate-200/80 bg-white/95">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-sm">Demo Reviewer Accounts</CardTitle>
                <Badge variant="outline" className="font-mono text-[11px] bg-slate-50">
                  Pass: Demo@1234
                </Badge>
              </div>
              <CardDescription className="text-xs">
                Click any role to auto-fill its login credentials.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.role}
                  type="button"
                  onClick={() => fillDemo(acc.email)}
                  className="flex flex-col items-start rounded-xl border border-slate-200/80 bg-slate-50/70 p-2.5 text-left transition-all hover:border-teal-500 hover:bg-teal-50/50 hover:shadow-xs"
                >
                  <span className="text-xs font-semibold text-slate-900">{acc.label}</span>
                  <span className="text-[11px] font-mono text-slate-500 truncate w-full">
                    {acc.email}
                  </span>
                  <span className="text-[10px] font-medium text-teal-700 mt-0.5">{acc.note}</span>
                </button>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
