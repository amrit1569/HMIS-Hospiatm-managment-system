import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Info, Plus, Stethoscope, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/LoadingState';
import { StatusBadge } from '@/components/common/StatusBadge';
import { PERMISSIONS } from '@/config/permissions';
import { useAuth } from '@/context/AuthContext';
import { getApiErrorMessage } from '@/services/api';
import { appointmentsApi, consultationsApi } from '@/services/himsApi';
import { Appointment, Doctor, Patient, PrescriptionItem } from '@/types/hims';
import { formatDateTime } from '@/utils/format';

export function ConsultationsPage() {
  const { hasPermission } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedAppointmentId = searchParams.get('appointmentId') ?? '';

  const canWrite = hasPermission(PERMISSIONS.CONSULTATIONS_WRITE);

  const [symptoms, setSymptoms] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [clinicalNotes, setClinicalNotes] = useState('');
  const [advice, setAdvice] = useState('');
  const [bp, setBp] = useState('');
  const [temperature, setTemperature] = useState('');
  const [pulse, setPulse] = useState('');
  const [spo2, setSpo2] = useState('');
  const [labTestsText, setLabTestsText] = useState('');
  const [markCompleted, setMarkCompleted] = useState(true);
  const [prescriptions, setPrescriptions] = useState<PrescriptionItem[]>([
    { medicineName: '', dosage: '', frequency: '', duration: '', instructions: '' },
  ]);

  const appointmentsQuery = useQuery({
    queryKey: ['appointments', 'for-consultation'],
    queryFn: () => appointmentsApi.list({ limit: 50 }),
  });

  const consultationsQuery = useQuery({
    queryKey: ['consultations', 'list'],
    queryFn: () => consultationsApi.list({ limit: 30 }),
  });

  const detailQuery = useQuery({
    queryKey: ['appointments', 'detail', selectedAppointmentId],
    queryFn: () => appointmentsApi.get(selectedAppointmentId),
    enabled: Boolean(selectedAppointmentId),
  });

  useEffect(() => {
    const existing = detailQuery.data?.consultation;
    if (existing) {
      setSymptoms(existing.symptoms);
      setDiagnosis(existing.diagnosis);
      setClinicalNotes(existing.clinicalNotes ?? '');
      setAdvice(existing.advice ?? '');
      setBp(existing.vitals?.bp ?? '');
      setTemperature(existing.vitals?.temperature ?? '');
      setPulse(existing.vitals?.pulse ? String(existing.vitals.pulse) : '');
      setSpo2(existing.vitals?.spo2 ? String(existing.vitals.spo2) : '');
      setLabTestsText(existing.labTestsRequested?.join(', ') ?? '');
      setPrescriptions(
        existing.prescriptionItems.length > 0
          ? existing.prescriptionItems
          : [{ medicineName: '', dosage: '', frequency: '', duration: '', instructions: '' }]
      );
    } else if (selectedAppointmentId) {
      setSymptoms('');
      setDiagnosis('');
      setClinicalNotes('');
      setAdvice('');
      setBp('');
      setTemperature('');
      setPulse('');
      setSpo2('');
      setLabTestsText('');
      setPrescriptions([
        { medicineName: '', dosage: '', frequency: '', duration: '', instructions: '' },
      ]);
    }
  }, [detailQuery.data, selectedAppointmentId]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const validRx = prescriptions.filter((p) => p.medicineName.trim() && p.dosage.trim());
      const labTestsRequested = labTestsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const vitals =
        bp || temperature || pulse || spo2
          ? {
              ...(bp ? { bp } : {}),
              ...(temperature ? { temperature } : {}),
              ...(pulse ? { pulse: Number(pulse) } : {}),
              ...(spo2 ? { spo2: Number(spo2) } : {}),
            }
          : undefined;

      const existing = detailQuery.data?.consultation;
      if (existing) {
        return consultationsApi.update(existing._id, {
          symptoms,
          diagnosis,
          clinicalNotes,
          advice,
          vitals,
          prescriptionItems: validRx,
          labTestsRequested,
          markCompleted,
        });
      }

      return consultationsApi.create({
        appointmentId: selectedAppointmentId,
        symptoms,
        diagnosis,
        clinicalNotes,
        advice,
        vitals,
        prescriptionItems: validRx,
        labTestsRequested,
        markCompleted,
      });
    },
    onSuccess: () => {
      toast.success('Consultation saved successfully');
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      queryClient.invalidateQueries({ queryKey: ['consultations'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['lab-requests'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const activeQueue = (appointmentsQuery.data?.data ?? []).filter(
    (a) => a.status !== 'Cancelled' && a.status !== 'Completed'
  );

  const selectedApt = detailQuery.data?.appointment;
  const selectedPatient = selectedApt?.patientId as Patient | undefined;
  const selectedDoctor = selectedApt?.doctorId as Doctor | undefined;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left Queue Panel */}
      <div className="lg:col-span-4 flex flex-col gap-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Pending OPD Queue</CardTitle>
            <CardDescription>Select an appointment to open consultation</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2.5 max-h-[420px] overflow-y-auto">
            {appointmentsQuery.isLoading ? (
              <LoadingState rows={4} />
            ) : activeQueue.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4">
                No pending appointments in queue.
              </p>
            ) : (
              activeQueue.map((apt) => {
                const pat = apt.patientId as Patient;
                const doc = apt.doctorId as Doctor;
                const isSelected = apt._id === selectedAppointmentId;
                return (
                  <button
                    key={apt._id}
                    type="button"
                    onClick={() => setSearchParams({ appointmentId: apt._id })}
                    className={`flex flex-col gap-1 rounded-lg border p-3 text-left transition-colors ${
                      isSelected
                        ? 'border-teal-600 bg-teal-50/60'
                        : 'hover:bg-muted/40 bg-card'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 w-full">
                      <span className="font-semibold text-sm truncate">{pat?.fullName}</span>
                      <StatusBadge status={apt.status} />
                    </div>
                    <p className="text-xs text-muted-foreground">
                      <span className="font-mono">{pat?.uhid}</span> • {apt.appointmentDateKey}{' '}
                      {apt.timeSlot}
                    </p>
                    <p className="text-xs text-foreground/80 truncate">
                      {doc?.name} — {apt.reason}
                    </p>
                  </button>
                );
              })
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Recent Consultations</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2 max-h-[300px] overflow-y-auto">
            {(consultationsQuery.data?.data ?? []).slice(0, 8).map((c) => {
              const pat = c.patientId as Patient;
              const apt = c.appointmentId as Appointment;
              return (
                <button
                  key={c._id}
                  type="button"
                  onClick={() => apt?._id && setSearchParams({ appointmentId: apt._id })}
                  className="flex flex-col gap-0.5 rounded-lg border p-2.5 text-left hover:bg-muted/40"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold">{pat?.fullName}</span>
                    <span className="text-[11px] text-muted-foreground">
                      {formatDateTime(c.createdAt)}
                    </span>
                  </div>
                  <p className="text-xs text-teal-800 truncate">{c.diagnosis}</p>
                </button>
              );
            })}
          </CardContent>
        </Card>
      </div>

      {/* Right Clinical Consultation Form */}
      <div className="lg:col-span-8">
        {!selectedAppointmentId ? (
          <EmptyState
            icon={Stethoscope}
            title="Select an Appointment to Start Consultation"
            description="Choose a patient from the OPD queue on the left or open an appointment from the Appointments page."
            action={
              <Button variant="outline" onClick={() => navigate('/appointments')}>
                Go to Appointments
              </Button>
            }
          />
        ) : detailQuery.isLoading ? (
          <LoadingState rows={6} />
        ) : detailQuery.isError ? (
          <ErrorState message={getApiErrorMessage(detailQuery.error)} />
        ) : (
          <Card>
            <CardHeader className="border-b bg-muted/20">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge className="font-mono">{selectedPatient?.uhid}</Badge>
                    <CardTitle>{selectedPatient?.fullName}</CardTitle>
                    <StatusBadge status={selectedApt?.status ?? 'Booked'} />
                  </div>
                  <CardDescription className="mt-1">
                    {selectedPatient?.age} yrs • {selectedPatient?.gender} • Doctor:{' '}
                    {selectedDoctor?.name} ({selectedApt?.department}) • Chief Complaint:{' '}
                    {selectedApt?.reason}
                  </CardDescription>
                </div>
                {selectedPatient && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => navigate(`/patients/${selectedPatient._id}`)}
                  >
                    View Patient Profile
                  </Button>
                )}
              </div>
            </CardHeader>

            <CardContent className="p-6 flex flex-col gap-5">
              {!canWrite && (
                <Alert className="bg-slate-50 border-slate-200 text-slate-800">
                  <Info className="size-4" />
                  <AlertDescription>
                    Read-only clinical view. Only an assigned Doctor or Admin can record or edit
                    consultation notes and prescriptions.
                  </AlertDescription>
                </Alert>
              )}
              {/* Vitals */}
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                  Vitals Snapshot
                </p>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="flex flex-col gap-1">
                    <Label htmlFor="bp">BP (mmHg)</Label>
                    <Input
                      id="bp"
                      placeholder="120/80"
                      value={bp}
                      onChange={(e) => setBp(e.target.value)}
                      disabled={!canWrite}
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <Label htmlFor="temp">Temp</Label>
                    <Input
                      id="temp"
                      placeholder="98.6 F"
                      value={temperature}
                      onChange={(e) => setTemperature(e.target.value)}
                      disabled={!canWrite}
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <Label htmlFor="pulse">Pulse (bpm)</Label>
                    <Input
                      id="pulse"
                      type="number"
                      placeholder="76"
                      value={pulse}
                      onChange={(e) => setPulse(e.target.value)}
                      disabled={!canWrite}
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <Label htmlFor="spo2">SpO2 (%)</Label>
                    <Input
                      id="spo2"
                      type="number"
                      placeholder="99"
                      value={spo2}
                      onChange={(e) => setSpo2(e.target.value)}
                      disabled={!canWrite}
                    />
                  </div>
                </div>
              </div>

              {/* Clinical Notes */}
              <div className="grid grid-cols-1 gap-4">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="symptoms">Presenting Symptoms *</Label>
                  <Textarea
                    id="symptoms"
                    rows={2}
                    placeholder="Document symptoms reported by patient..."
                    value={symptoms}
                    onChange={(e) => setSymptoms(e.target.value)}
                    disabled={!canWrite}
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="diagnosis">Provisional / Final Diagnosis *</Label>
                  <Input
                    id="diagnosis"
                    placeholder="e.g. Essential Hypertension — Stage 1"
                    value={diagnosis}
                    onChange={(e) => setDiagnosis(e.target.value)}
                    disabled={!canWrite}
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="notes">Clinical Examination & Visit Notes</Label>
                  <Textarea
                    id="notes"
                    rows={3}
                    placeholder="Physical examination findings and plan..."
                    value={clinicalNotes}
                    onChange={(e) => setClinicalNotes(e.target.value)}
                    disabled={!canWrite}
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="advice">Medical Advice & Lifestyle Guidance</Label>
                  <Textarea
                    id="advice"
                    rows={2}
                    placeholder="Diet, rest, warning signs..."
                    value={advice}
                    onChange={(e) => setAdvice(e.target.value)}
                    disabled={!canWrite}
                  />
                </div>
              </div>

              {/* Prescriptions */}
              <div className="flex flex-col gap-3 rounded-lg border p-4 bg-muted/20">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold">Prescription Items</p>
                  {canWrite && (
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      onClick={() =>
                        setPrescriptions((prev) => [
                          ...prev,
                          {
                            medicineName: '',
                            dosage: '',
                            frequency: '',
                            duration: '',
                            instructions: '',
                          },
                        ])
                      }
                    >
                      <Plus data-icon="inline-start" />
                      Add Medicine
                    </Button>
                  )}
                </div>

                {prescriptions.map((rx, idx) => (
                  <div key={idx} className="grid grid-cols-1 gap-2 sm:grid-cols-12 items-end">
                    <div className="sm:col-span-4">
                      <Label className="text-xs">Medicine</Label>
                      <Input
                        placeholder="e.g. Paracetamol 500mg"
                        value={rx.medicineName}
                        disabled={!canWrite}
                        onChange={(e) =>
                          setPrescriptions((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, medicineName: e.target.value } : item
                            )
                          )
                        }
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <Label className="text-xs">Dosage</Label>
                      <Input
                        placeholder="1 tab"
                        value={rx.dosage}
                        disabled={!canWrite}
                        onChange={(e) =>
                          setPrescriptions((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, dosage: e.target.value } : item
                            )
                          )
                        }
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <Label className="text-xs">Frequency</Label>
                      <Input
                        placeholder="Twice daily"
                        value={rx.frequency}
                        disabled={!canWrite}
                        onChange={(e) =>
                          setPrescriptions((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, frequency: e.target.value } : item
                            )
                          )
                        }
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <Label className="text-xs">Duration</Label>
                      <Input
                        placeholder="5 days"
                        value={rx.duration}
                        disabled={!canWrite}
                        onChange={(e) =>
                          setPrescriptions((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, duration: e.target.value } : item
                            )
                          )
                        }
                      />
                    </div>
                    <div className="sm:col-span-1 flex justify-end">
                      {canWrite && prescriptions.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          className="text-destructive"
                          onClick={() =>
                            setPrescriptions((prev) => prev.filter((_, i) => i !== idx))
                          }
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="labTests">Lab Tests Requested (comma-separated, optional)</Label>
                <Input
                  id="labTests"
                  placeholder="e.g. Complete Blood Count, Lipid Profile"
                  value={labTestsText}
                  onChange={(e) => setLabTestsText(e.target.value)}
                  disabled={!canWrite}
                />
              </div>

              {canWrite && (
                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t">
                  <div className="flex items-center gap-2">
                    <Checkbox
                      id="markCompleted"
                      checked={markCompleted}
                      onCheckedChange={(v) => setMarkCompleted(Boolean(v))}
                    />
                    <Label htmlFor="markCompleted" className="cursor-pointer">
                      Mark appointment as <strong>Completed</strong>
                    </Label>
                  </div>

                  <Button
                    disabled={saveMutation.isPending || !symptoms.trim() || !diagnosis.trim()}
                    onClick={() => saveMutation.mutate()}
                  >
                    <CheckCircle2 data-icon="inline-start" />
                    {saveMutation.isPending ? 'Saving...' : 'Save Consultation'}
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
