import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, FileCheck2, Plus, ReceiptText } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ErrorState, LoadingState } from '@/components/common/LoadingState';
import { StatusBadge } from '@/components/common/StatusBadge';
import { PERMISSIONS } from '@/config/permissions';
import { useAuth } from '@/context/AuthContext';
import { getApiErrorMessage } from '@/services/api';
import { admissionsApi } from '@/services/himsApi';
import { Bed, Doctor, Patient, Ward } from '@/types/hims';
import { formatDateTime, formatINR } from '@/utils/format';

export function AdmissionDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();

  const [note, setNote] = useState('');
  const [vitalsSummary, setVitalsSummary] = useState('');

  const detailQuery = useQuery({
    queryKey: ['admissions', id],
    queryFn: () => admissionsApi.get(id!),
    enabled: Boolean(id),
  });

  const noteMutation = useMutation({
    mutationFn: () => admissionsApi.addNursingNote(id!, { note, vitalsSummary }),
    onSuccess: () => {
      toast.success('Nursing note recorded');
      setNote('');
      setVitalsSummary('');
      queryClient.invalidateQueries({ queryKey: ['admissions', id] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  if (detailQuery.isLoading) return <LoadingState rows={6} />;
  if (detailQuery.isError) {
    return (
      <ErrorState
        message={getApiErrorMessage(detailQuery.error)}
        onRetry={() => detailQuery.refetch()}
      />
    );
  }

  const { admission, bill, discharge } = detailQuery.data!;
  const patient = admission.patientId as Patient;
  const doctor = admission.doctorId as Doctor;
  const bed = admission.bedId as Bed;
  const ward = bed?.wardId as Ward;

  const canAddNursing =
    (hasPermission(PERMISSIONS.ADMISSIONS_NURSING) || hasPermission(PERMISSIONS.ADMISSIONS_CREATE)) &&
    admission.status === 'Admitted';

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="outline" size="sm" onClick={() => navigate('/admissions')}>
          <ArrowLeft data-icon="inline-start" />
          Back to Admissions
        </Button>

        <div className="flex flex-wrap items-center gap-2">
          {bill ? (
            <Button variant="outline" size="sm" onClick={() => navigate(`/billing/${bill._id}`)}>
              <ReceiptText data-icon="inline-start" />
              Open Bill ({bill.billNumber})
            </Button>
          ) : (
            hasPermission(PERMISSIONS.BILLS_WRITE) && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate(`/billing?admissionId=${admission._id}`)}
              >
                <ReceiptText data-icon="inline-start" />
                Generate Bill
              </Button>
            )
          )}
          {admission.status === 'Admitted' && hasPermission(PERMISSIONS.DISCHARGES_CREATE) && (
            <Button size="sm" onClick={() => navigate(`/discharge?admissionId=${admission._id}`)}>
              <FileCheck2 data-icon="inline-start" />
              Initiate Discharge
            </Button>
          )}
        </div>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Badge className="font-mono">{admission.admissionNumber}</Badge>
                <CardTitle>{patient?.fullName}</CardTitle>
                <StatusBadge status={admission.status} />
              </div>
              <CardDescription className="mt-1">
                UHID: <span className="font-mono">{patient?.uhid}</span> • Admitted{' '}
                {formatDateTime(admission.admissionAt)}
              </CardDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate(`/patients/${patient?._id}`)}>
              Patient Profile
            </Button>
          </div>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-4 text-sm border-t pt-4">
          <div>
            <span className="text-xs text-muted-foreground">Attending Doctor</span>
            <p className="font-semibold">{doctor?.name}</p>
            <p className="text-xs text-muted-foreground">{admission.department}</p>
          </div>
          <div>
            <span className="text-xs text-muted-foreground">Ward & Bed Allocation</span>
            <p className="font-semibold">
              {ward?.name} — Bed {bed?.bedNumber}
            </p>
            <p className="text-xs text-muted-foreground">
              {bed?.type} ({formatINR(bed?.dailyRate)}/day)
            </p>
          </div>
          <div>
            <span className="text-xs text-muted-foreground">Billing Status</span>
            {bill ? (
              <>
                <p className="font-semibold tabular-nums">
                  Due: {formatINR(bill.outstandingBalance)}
                </p>
                <StatusBadge status={bill.paymentStatus} className="mt-1" />
              </>
            ) : (
              <p className="text-xs text-amber-700 font-medium">No bill generated yet</p>
            )}
          </div>
          <div>
            <span className="text-xs text-muted-foreground">Admission Reason</span>
            <p className="font-medium">{admission.admissionReason}</p>
          </div>
        </CardContent>
      </Card>

      {discharge && (
        <Card className="border-emerald-200 bg-emerald-50/40">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">Discharge Record</CardTitle>
              <StatusBadge status={discharge.finalStatus} />
            </div>
            <CardDescription>Discharged {formatDateTime(discharge.dischargeAt)}</CardDescription>
          </CardHeader>
          <CardContent className="text-sm flex flex-col gap-1.5">
            <p><strong>Diagnosis:</strong> {discharge.diagnosis}</p>
            <p><strong>Summary:</strong> {discharge.summary}</p>
            <p><strong>Advice:</strong> {discharge.advice}</p>
            <p><strong>Follow-up:</strong> {discharge.followUp}</p>
          </CardContent>
        </Card>
      )}

      {/* Nursing Notes Section */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Inpatient Nursing Notes & Vitals Log</CardTitle>
          <CardDescription>Ward nursing observations and bedside updates</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {canAddNursing && (
            <div className="rounded-lg border bg-muted/30 p-4 flex flex-col gap-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1">
                  <Label htmlFor="vitalsSum">Vitals Summary (Optional)</Label>
                  <Input
                    id="vitalsSum"
                    placeholder="e.g. BP 122/80, HR 74, Temp 98.4F, SpO2 99%"
                    value={vitalsSummary}
                    onChange={(e) => setVitalsSummary(e.target.value)}
                  />
                </div>
                <div className="flex flex-col gap-1 sm:col-span-2">
                  <Label htmlFor="nursingNote">Nursing Observation *</Label>
                  <Textarea
                    id="nursingNote"
                    rows={2}
                    placeholder="Record medication administration, comfort, dressing, or shift handover note..."
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <Button
                  size="sm"
                  disabled={noteMutation.isPending || note.trim().length < 2}
                  onClick={() => noteMutation.mutate()}
                >
                  <Plus data-icon="inline-start" />
                  {noteMutation.isPending ? 'Saving...' : 'Add Nursing Note'}
                </Button>
              </div>
            </div>
          )}

          {admission.nursingNotes.length === 0 ? (
            <p className="text-sm text-muted-foreground">No nursing notes recorded yet.</p>
          ) : (
            <div className="flex flex-col gap-2.5">
              {[...admission.nursingNotes].reverse().map((n) => (
                <div key={n._id} className="rounded-lg border p-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-xs text-primary">{n.recordedByName}</span>
                    <span className="text-xs text-muted-foreground">
                      {formatDateTime(n.recordedAt)}
                    </span>
                  </div>
                  {n.vitalsSummary && (
                    <p className="mt-1 text-xs font-mono text-teal-800 bg-teal-50 px-2 py-0.5 rounded w-fit">
                      {n.vitalsSummary}
                    </p>
                  )}
                  <p className="mt-1.5 text-foreground">{n.note}</p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
