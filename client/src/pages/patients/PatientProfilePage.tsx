import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CalendarPlus, Hospital, Pencil, Phone, ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/LoadingState';
import { StatusBadge } from '@/components/common/StatusBadge';
import { PatientForm } from '@/components/forms/PatientForm';
import { PERMISSIONS } from '@/config/permissions';
import { useAuth } from '@/context/AuthContext';
import { getApiErrorMessage } from '@/services/api';
import { patientsApi } from '@/services/himsApi';
import { Bed, Doctor, Ward } from '@/types/hims';
import { formatDate, formatDateTime, formatINR } from '@/utils/format';

export function PatientProfilePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const [editOpen, setEditOpen] = useState(false);

  const historyQuery = useQuery({
    queryKey: ['patients', id, 'history'],
    queryFn: () => patientsApi.history(id!),
    enabled: Boolean(id),
  });

  const updateMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) => patientsApi.update(id!, payload),
    onSuccess: () => {
      toast.success('Patient record updated');
      queryClient.invalidateQueries({ queryKey: ['patients', id, 'history'] });
      setEditOpen(false);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  if (historyQuery.isLoading) return <LoadingState cards={4} rows={5} />;
  if (historyQuery.isError) {
    return (
      <ErrorState
        message={getApiErrorMessage(historyQuery.error)}
        onRetry={() => historyQuery.refetch()}
      />
    );
  }

  const data = historyQuery.data!;
  const p = data.patient;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="outline" size="sm" onClick={() => navigate('/patients')}>
          <ArrowLeft data-icon="inline-start" />
          Back to Patients
        </Button>

        <div className="flex flex-wrap items-center gap-2">
          {hasPermission(PERMISSIONS.PATIENTS_UPDATE) && (
            <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
              <Pencil data-icon="inline-start" />
              Edit Patient
            </Button>
          )}
          {hasPermission(PERMISSIONS.APPOINTMENTS_CREATE) && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate(`/appointments?patientId=${p._id}`)}
            >
              <CalendarPlus data-icon="inline-start" />
              Book Appointment
            </Button>
          )}
          {hasPermission(PERMISSIONS.ADMISSIONS_CREATE) && (
            <Button size="sm" onClick={() => navigate(`/admissions?patientId=${p._id}`)}>
              <Hospital data-icon="inline-start" />
              Admit Inpatient
            </Button>
          )}
        </div>
      </div>

      {/* Patient Banner Card */}
      <Card>
        <CardContent className="p-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <Badge className="font-mono bg-primary text-primary-foreground">{p.uhid}</Badge>
                <h2 className="text-xl font-bold text-foreground">{p.fullName}</h2>
                {p.bloodGroup && p.bloodGroup !== 'Unknown' && (
                  <Badge variant="outline" className="bg-rose-50 text-rose-700 border-rose-200">
                    Blood: {p.bloodGroup}
                  </Badge>
                )}
              </div>
              <p className="mt-1.5 text-sm text-muted-foreground">
                {p.age} Years • {p.gender} • Registered {formatDate(p.createdAt)}
              </p>
            </div>

            <div className="flex flex-col gap-1 text-sm md:text-right">
              <div className="flex items-center gap-2 md:justify-end">
                <Phone className="size-3.5 text-muted-foreground" />
                <span className="font-medium tabular-nums">{p.phone}</span>
              </div>
              <p className="text-xs text-muted-foreground">{p.address}</p>
            </div>
          </div>

          {p.allergies && p.allergies.toLowerCase() !== 'none' && (
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              <ShieldAlert className="size-4 shrink-0 text-amber-700" />
              <span>
                <strong>Recorded Allergies:</strong> {p.allergies}
              </span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Profile Tabs */}
      <Tabs defaultValue="overview" className="w-full">
        <TabsList className="flex flex-wrap h-auto gap-1 bg-muted/60 p-1">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="appointments">
            Appointments ({data.appointments.length})
          </TabsTrigger>
          <TabsTrigger value="consultations">
            Consultations ({data.consultations.length})
          </TabsTrigger>
          <TabsTrigger value="admissions">Admissions ({data.admissions.length})</TabsTrigger>
          <TabsTrigger value="billing">Billing ({data.bills.length})</TabsTrigger>
          <TabsTrigger value="discharge">
            Discharge History ({data.discharges.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Demographic & Contact Details</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <span className="text-xs text-muted-foreground">UHID</span>
                  <p className="font-mono font-semibold">{p.uhid}</p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">Age / Gender</span>
                  <p className="font-medium">
                    {p.age} yrs / {p.gender}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">Phone</span>
                  <p className="font-medium tabular-nums">{p.phone}</p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">Email</span>
                  <p className="font-medium">{p.email || '—'}</p>
                </div>
                <div className="col-span-2">
                  <span className="text-xs text-muted-foreground">Address</span>
                  <p className="font-medium">{p.address}</p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Emergency Contact & Clinical Summary</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <span className="text-xs text-muted-foreground">Contact Name</span>
                  <p className="font-medium">{p.emergencyContact?.name}</p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">Relation</span>
                  <p className="font-medium">{p.emergencyContact?.relation}</p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">Emergency Phone</span>
                  <p className="font-medium tabular-nums">{p.emergencyContact?.phone}</p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">Blood Group</span>
                  <p className="font-medium">{p.bloodGroup || 'Unknown'}</p>
                </div>
                <div className="col-span-2 pt-2 border-t flex flex-wrap gap-4 text-xs text-muted-foreground">
                  <span>Appointments: <strong className="text-foreground">{data.appointments.length}</strong></span>
                  <span>Admissions: <strong className="text-foreground">{data.admissions.length}</strong></span>
                  <span>Bills: <strong className="text-foreground">{data.bills.length}</strong></span>
                  <span>Discharges: <strong className="text-foreground">{data.discharges.length}</strong></span>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="appointments" className="mt-4 flex flex-col gap-3">
          {data.appointments.length === 0 ? (
            <EmptyState
              title="No appointments recorded"
              description="Book an OPD appointment for this patient."
            />
          ) : (
            data.appointments.map((apt) => {
              const doc = apt.doctorId as Doctor;
              return (
                <Card key={apt._id}>
                  <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold text-sm">
                        {apt.appointmentNumber} • {doc?.name} ({apt.department})
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {apt.appointmentDateKey} at {apt.timeSlot} — {apt.reason}
                      </p>
                    </div>
                    <StatusBadge status={apt.status} />
                  </CardContent>
                </Card>
              );
            })
          )}
        </TabsContent>

        <TabsContent value="consultations" className="mt-4 flex flex-col gap-3">
          {data.consultations.length === 0 ? (
            <EmptyState
              title="No OPD consultations yet"
              description="Consultations recorded by doctors will appear here."
            />
          ) : (
            data.consultations.map((c) => {
              const doc = c.doctorId as Doctor;
              return (
                <Card key={c._id}>
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-sm font-semibold">
                        {doc?.name} ({doc?.department})
                      </CardTitle>
                      <span className="text-xs text-muted-foreground">{formatDateTime(c.createdAt)}</span>
                    </div>
                    <CardDescription>{c.diagnosis}</CardDescription>
                  </CardHeader>
                  <CardContent className="text-sm flex flex-col gap-2">
                    <p><strong>Symptoms:</strong> {c.symptoms}</p>
                    {c.clinicalNotes && <p><strong>Notes:</strong> {c.clinicalNotes}</p>}
                    {c.advice && <p><strong>Advice:</strong> {c.advice}</p>}
                    {c.prescriptionItems.length > 0 && (
                      <div className="mt-1 rounded bg-muted/40 p-2.5">
                        <p className="text-xs font-semibold mb-1">Prescriptions:</p>
                        <ul className="text-xs list-disc pl-4 flex flex-col gap-0.5">
                          {c.prescriptionItems.map((rx, idx) => (
                            <li key={idx}>
                              {rx.medicineName} — {rx.dosage}, {rx.frequency} ({rx.duration})
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })
          )}
        </TabsContent>

        <TabsContent value="admissions" className="mt-4 flex flex-col gap-3">
          {data.admissions.length === 0 ? (
            <EmptyState
              title="No IPD admissions"
              description="Inpatient admissions and allocated beds will appear here."
            />
          ) : (
            data.admissions.map((adm) => {
              const doc = adm.doctorId as Doctor;
              const bed = adm.bedId as Bed;
              const ward = bed?.wardId as Ward;
              return (
                <Card
                  key={adm._id}
                  className="cursor-pointer hover:border-accent/50"
                  onClick={() => navigate(`/admissions/${adm._id}`)}
                >
                  <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold text-sm">
                        {adm.admissionNumber} • {ward?.name} — Bed {bed?.bedNumber}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Attending: {doc?.name} ({adm.department}) • Admitted {formatDateTime(adm.admissionAt)}
                      </p>
                      <p className="text-xs mt-1">{adm.admissionReason}</p>
                    </div>
                    <StatusBadge status={adm.status} />
                  </CardContent>
                </Card>
              );
            })
          )}
        </TabsContent>

        <TabsContent value="billing" className="mt-4 flex flex-col gap-3">
          {data.bills.length === 0 ? (
            <EmptyState
              title="No bills generated"
              description="Itemized IPD bills and payments will appear here."
            />
          ) : (
            data.bills.map((bill) => (
              <Card
                key={bill._id}
                className="cursor-pointer hover:border-accent/50"
                onClick={() => navigate(`/billing/${bill._id}`)}
              >
                <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-mono font-semibold text-sm">{bill.billNumber}</p>
                    <p className="text-xs text-muted-foreground">
                      Total: {formatINR(bill.grandTotal)} • Paid: {formatINR(bill.totalPaid)} • Due:{' '}
                      <strong className="text-foreground">{formatINR(bill.outstandingBalance)}</strong>
                    </p>
                  </div>
                  <StatusBadge status={bill.paymentStatus} />
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        <TabsContent value="discharge" className="mt-4 flex flex-col gap-3">
          {data.discharges.length === 0 ? (
            <EmptyState
              title="No discharge records"
              description="Final discharge summaries and follow-ups appear here."
            />
          ) : (
            data.discharges.map((dis) => (
              <Card key={dis._id}>
                <CardHeader className="pb-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <CardTitle className="text-sm">{dis.diagnosis}</CardTitle>
                    <StatusBadge status={dis.finalStatus} />
                  </div>
                  <CardDescription>Discharged {formatDateTime(dis.dischargeAt)}</CardDescription>
                </CardHeader>
                <CardContent className="text-sm flex flex-col gap-1.5">
                  <p><strong>Summary:</strong> {dis.summary}</p>
                  <p><strong>Advice:</strong> {dis.advice}</p>
                  <p><strong>Follow-up:</strong> {dis.followUp}</p>
                  {dis.overrideUsed && (
                    <div className="mt-2 rounded bg-amber-50 border border-amber-200 p-2 text-xs text-amber-900">
                      <strong>Admin Override Audited:</strong> {dis.overrideReason} (Outstanding at discharge:{' '}
                      {formatINR(dis.outstandingAtDischarge)})
                    </div>
                  )}
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>
      </Tabs>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Patient — {p.uhid}</DialogTitle>
            <DialogDescription>Update demographic and contact records.</DialogDescription>
          </DialogHeader>
          <PatientForm
            initialData={p}
            isSubmitting={updateMutation.isPending}
            onCancel={() => setEditOpen(false)}
            onSubmit={async (payload) => {
              await updateMutation.mutateAsync(payload);
            }}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
