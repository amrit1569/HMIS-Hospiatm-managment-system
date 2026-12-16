import { zodResolver } from '@hookform/resolvers/zod';
import { AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { StatusBadge } from '@/components/common/StatusBadge';
import { useAuth } from '@/context/AuthContext';
import { Admission, Bed, Bill, Patient, Ward } from '@/types/hims';
import { formatINR, getLocalDateTimeInput } from '@/utils/format';

const dischargeSchema = z
  .object({
    admissionId: z.string().min(1, 'Select an active admission'),
    dischargeAt: z.string().min(1, 'Discharge date & time is required'),
    diagnosis: z.string().trim().min(2, 'Final diagnosis is required'),
    summary: z.string().trim().min(5, 'Clinical discharge summary is required'),
    advice: z.string().trim().min(2, 'Discharge advice is required'),
    followUp: z.string().trim().min(2, 'Follow-up schedule is required'),
    overrideUsed: z.boolean(),
    overrideReason: z.string().trim(),
  })
  .refine((v) => !v.overrideUsed || v.overrideReason.trim().length >= 5, {
    message: 'Override reason (at least 5 characters) is mandatory for audited override',
    path: ['overrideReason'],
  });

type DischargeFormValues = z.infer<typeof dischargeSchema>;

export function DischargeForm({
  admissions,
  billsByAdmission,
  defaultAdmissionId = '',
  isSubmitting = false,
  onSubmit,
}: {
  admissions: Admission[];
  billsByAdmission: Map<string, Bill>;
  defaultAdmissionId?: string;
  isSubmitting?: boolean;
  onSubmit: (payload: Record<string, unknown>) => Promise<void> | void;
}) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingValues, setPendingValues] = useState<DischargeFormValues | null>(null);

  const activeAdmissions = admissions.filter((a) => a.status === 'Admitted');

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<DischargeFormValues>({
    resolver: zodResolver(dischargeSchema),
    defaultValues: {
      admissionId: activeAdmissions.some((a) => a._id === defaultAdmissionId)
        ? defaultAdmissionId
        : '',
      dischargeAt: getLocalDateTimeInput(),
      diagnosis: '',
      summary: '',
      advice: '',
      followUp: 'OPD follow-up after 7 days',
      overrideUsed: false,
      overrideReason: '',
    },
  });

  const selectedAdmissionId = watch('admissionId');
  const overrideUsed = watch('overrideUsed');

  const selectedAdmission = activeAdmissions.find((a) => a._id === selectedAdmissionId);
  const selectedBill = selectedAdmissionId ? billsByAdmission.get(selectedAdmissionId) : undefined;
  const hasDues = Boolean(selectedBill && selectedBill.outstandingBalance > 0);
  const noBillGenerated = Boolean(selectedAdmission && !selectedBill);
  const isAdmin = user?.role === 'ADMIN';

  const handleFormValid = (values: DischargeFormValues) => {
    setPendingValues(values);
    setConfirmOpen(true);
  };

  const confirmDischarge = async () => {
    if (!pendingValues) return;
    await onSubmit({
      ...pendingValues,
      dischargeAt: new Date(pendingValues.dischargeAt).toISOString(),
    });
    setConfirmOpen(false);
    reset({
      admissionId: '',
      dischargeAt: getLocalDateTimeInput(),
      diagnosis: '',
      summary: '',
      advice: '',
      followUp: 'OPD follow-up after 7 days',
      overrideUsed: false,
      overrideReason: '',
    });
  };

  return (
    <>
      <form onSubmit={handleSubmit(handleFormValid)} className="flex flex-col gap-5">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="disAdm">Select Active Inpatient Admission *</Label>
          <Select
            value={selectedAdmissionId}
            onValueChange={(v) => {
              setValue('admissionId', v);
              setValue('overrideUsed', false);
              setValue('overrideReason', '');
            }}
          >
            <SelectTrigger id="disAdm" className="w-full">
              <SelectValue
                placeholder={
                  activeAdmissions.length > 0
                    ? 'Select an admitted patient to discharge'
                    : 'No active admissions pending discharge'
                }
              />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {activeAdmissions.map((adm) => {
                  const pat = adm.patientId as Patient;
                  const bed = adm.bedId as Bed;
                  return (
                    <SelectItem key={adm._id} value={adm._id}>
                      {adm.admissionNumber} — {pat.fullName} ({pat.uhid}) • Bed {bed?.bedNumber}
                    </SelectItem>
                  );
                })}
              </SelectGroup>
            </SelectContent>
          </Select>
          {errors.admissionId && (
            <p className="text-xs text-destructive">{errors.admissionId.message}</p>
          )}
        </div>

        {selectedAdmission && (
          <div className="rounded-xl border bg-muted/30 p-4 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs text-muted-foreground">Inpatient Summary</p>
                <p className="font-semibold text-foreground">
                  {(selectedAdmission.patientId as Patient).fullName} (
                  {(selectedAdmission.patientId as Patient).uhid})
                </p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={selectedAdmission.status} />
                <span className="text-xs font-mono bg-card px-2 py-1 rounded border">
                  Bed {(selectedAdmission.bedId as Bed)?.bedNumber} (
                  {((selectedAdmission.bedId as Bed)?.wardId as Ward)?.name ?? 'Ward'})
                </span>
              </div>
            </div>

            {noBillGenerated && (
              <Alert variant="destructive" className="bg-rose-50 border-rose-200 text-rose-900">
                <AlertTriangle className="size-4" />
                <AlertTitle>Final Bill Missing</AlertTitle>
                <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    A finalized bill must exist before initiating discharge. Generate a bill first.
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="bg-white"
                    onClick={() => navigate('/billing')}
                  >
                    Go to Billing
                  </Button>
                </AlertDescription>
              </Alert>
            )}

            {selectedBill && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 pt-2 border-t text-sm">
                <div>
                  <span className="text-xs text-muted-foreground">Bill #</span>
                  <p className="font-mono font-semibold">{selectedBill.billNumber}</p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">Grand Total</span>
                  <p className="font-semibold tabular-nums">
                    {formatINR(selectedBill.grandTotal)}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">Total Paid</span>
                  <p className="font-semibold text-emerald-700 tabular-nums">
                    {formatINR(selectedBill.totalPaid)}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">Outstanding Dues</span>
                  <p
                    className={`font-bold tabular-nums ${
                      hasDues ? 'text-rose-700' : 'text-emerald-700'
                    }`}
                  >
                    {formatINR(selectedBill.outstandingBalance)}
                  </p>
                </div>
              </div>
            )}

            {selectedBill && !hasDues && (
              <Alert className="bg-emerald-50 border-emerald-200 text-emerald-900">
                <CheckCircle2 className="size-4 text-emerald-700" />
                <AlertTitle>Financial Clearance Verified</AlertTitle>
                <AlertDescription>
                  Bill is settled in full. Completing discharge will mark the admission Discharged
                  and release Bed {(selectedAdmission.bedId as Bed)?.bedNumber} to Available.
                </AlertDescription>
              </Alert>
            )}

            {selectedBill && hasDues && (
              <Alert variant="destructive" className="bg-rose-50 border-rose-200 text-rose-900">
                <ShieldAlert className="size-4" />
                <AlertTitle>Discharge Blocked — Pending Dues</AlertTitle>
                <AlertDescription className="flex flex-col gap-3 mt-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span>
                      Outstanding balance of{' '}
                      <strong>{formatINR(selectedBill.outstandingBalance)}</strong> must be cleared
                      before normal discharge.
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="bg-white text-foreground"
                      onClick={() => navigate(`/billing/${selectedBill._id}`)}
                    >
                      Settle Bill Now
                    </Button>
                  </div>

                  {isAdmin && (
                    <div className="rounded-lg border border-amber-300 bg-amber-50/90 p-3 text-amber-950 flex flex-col gap-2">
                      <div className="flex items-center gap-2">
                        <Checkbox
                          id="adminOverride"
                          checked={overrideUsed}
                          onCheckedChange={(checked) => setValue('overrideUsed', Boolean(checked))}
                        />
                        <Label htmlFor="adminOverride" className="font-semibold cursor-pointer">
                          Authorize Audited Admin Override (allow discharge with pending dues)
                        </Label>
                      </div>
                      {overrideUsed && (
                        <div className="flex flex-col gap-1.5 mt-1">
                          <Label htmlFor="overrideReason">Mandatory Audit Reason *</Label>
                          <Textarea
                            id="overrideReason"
                            rows={2}
                            className="bg-white"
                            placeholder="e.g. Approved corporate/insurance guarantee letter on file"
                            {...register('overrideReason')}
                          />
                          {errors.overrideReason && (
                            <p className="text-xs text-destructive">
                              {errors.overrideReason.message}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </AlertDescription>
              </Alert>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <Label htmlFor="disAt">Discharge Date & Time *</Label>
            <Input id="disAt" type="datetime-local" {...register('dischargeAt')} />
            {errors.dischargeAt && (
              <p className="text-xs text-destructive">{errors.dischargeAt.message}</p>
            )}
          </div>

          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <Label htmlFor="disDiag">Final Discharge Diagnosis *</Label>
            <Textarea
              id="disDiag"
              rows={2}
              placeholder="Primary and secondary diagnoses at discharge"
              {...register('diagnosis')}
            />
            {errors.diagnosis && (
              <p className="text-xs text-destructive">{errors.diagnosis.message}</p>
            )}
          </div>

          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <Label htmlFor="disSummary">Clinical Course & Discharge Summary *</Label>
            <Textarea
              id="disSummary"
              rows={3}
              placeholder="Summary of inpatient management, procedures, and condition at discharge"
              {...register('summary')}
            />
            {errors.summary && <p className="text-xs text-destructive">{errors.summary.message}</p>}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="disAdvice">Medications & Care Advice *</Label>
            <Textarea
              id="disAdvice"
              rows={3}
              placeholder="Home medications, diet, activity restrictions"
              {...register('advice')}
            />
            {errors.advice && <p className="text-xs text-destructive">{errors.advice.message}</p>}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="disFollowUp">Follow-up Instructions *</Label>
            <Textarea
              id="disFollowUp"
              rows={3}
              placeholder="Follow-up date, OPD clinic, warning signs"
              {...register('followUp')}
            />
            {errors.followUp && (
              <p className="text-xs text-destructive">{errors.followUp.message}</p>
            )}
          </div>
        </div>

        <div className="flex justify-end pt-3 border-t">
          <Button
            type="submit"
            disabled={
              isSubmitting ||
              !selectedAdmission ||
              noBillGenerated ||
              (hasDues && (!isAdmin || !overrideUsed))
            }
          >
            {isSubmitting ? 'Processing Discharge...' : 'Finalize Discharge & Release Bed'}
          </Button>
        </div>
      </form>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Confirm Patient Discharge & Bed Release"
        description={
          pendingValues?.overrideUsed
            ? 'You are completing an audited Admin override discharge with pending dues. The admission will be marked Discharged and the bed will be released to Available. Continue?'
            : 'This will permanently mark the admission as Discharged, create the official discharge summary, and release the allocated bed to Available. Continue?'
        }
        confirmLabel="Confirm Discharge"
        isPending={isSubmitting}
        onConfirm={confirmDischarge}
      />
    </>
  );
}
