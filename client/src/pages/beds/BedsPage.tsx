import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BedDouble, Building2, Plus, RefreshCw, Sparkles, UserCheck, Wrench } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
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
import { FilterDropdown } from '@/components/common/FilterDropdown';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/LoadingState';
import { SearchBar } from '@/components/common/SearchBar';
import { StatusBadge } from '@/components/common/StatusBadge';
import { PERMISSIONS } from '@/config/permissions';
import { useAuth } from '@/context/AuthContext';
import { getApiErrorMessage } from '@/services/api';
import { admissionsApi, wardsBedsApi } from '@/services/himsApi';
import { Admission, Bed, BedStatus, BedType, Patient, Ward, WardType } from '@/types/hims';
import { formatINR, rupeesToPaise } from '@/utils/format';

const BED_CARD_STYLE: Record<BedStatus, string> = {
  Available: 'border-slate-200/90 border-l-4 border-l-emerald-500 bg-white shadow-xs hover:shadow-md',
  Occupied: 'border-rose-200/90 border-l-4 border-l-rose-500 bg-rose-50/25 shadow-xs hover:shadow-md',
  Cleaning: 'border-orange-200/90 border-l-4 border-l-orange-500 bg-orange-50/25 shadow-xs hover:shadow-md',
  Maintenance: 'border-slate-200 border-l-4 border-l-slate-400 bg-slate-50/70',
};

export function BedsPage() {
  const { hasPermission } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [wardFilter, setWardFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [addWardOpen, setAddWardOpen] = useState(false);
  const [wardName, setWardName] = useState('');
  const [wardType, setWardType] = useState<WardType>('General');
  const [wardFloor, setWardFloor] = useState('1st Floor');
  const [wardRateRupees, setWardRateRupees] = useState('1500');

  const [addBedOpen, setAddBedOpen] = useState(false);
  const [bedWardId, setBedWardId] = useState('');
  const [bedNumber, setBedNumber] = useState('');
  const [bedType, setBedType] = useState<BedType>('Standard');
  const [bedRateRupees, setBedRateRupees] = useState('');

  const [allocateBedTarget, setAllocateBedTarget] = useState<Bed | null>(null);
  const [targetAdmissionId, setTargetAdmissionId] = useState('');

  const canManageBeds = hasPermission(PERMISSIONS.BEDS_MANAGE);
  const canUpdateStatus = canManageBeds || hasPermission(PERMISSIONS.BEDS_STATUS);
  const canAllocate = hasPermission(PERMISSIONS.BEDS_ALLOCATE) || canManageBeds;

  const wardsQuery = useQuery({
    queryKey: ['wards'],
    queryFn: wardsBedsApi.listWards,
  });

  const bedsQuery = useQuery({
    queryKey: ['beds', { search, wardFilter, statusFilter }],
    queryFn: () =>
      wardsBedsApi.listBeds({
        search: search || undefined,
        wardId: wardFilter || undefined,
        status: statusFilter || undefined,
        limit: 200,
      }),
  });

  const activeAdmissionsQuery = useQuery({
    queryKey: ['admissions', 'active-for-bed'],
    queryFn: () => admissionsApi.list({ status: 'Admitted', limit: 100 }),
    enabled: Boolean(allocateBedTarget),
  });

  const createWardMutation = useMutation({
    mutationFn: () =>
      wardsBedsApi.createWard({
        name: wardName,
        type: wardType,
        floor: wardFloor,
        dailyRate: rupeesToPaise(wardRateRupees),
      }),
    onSuccess: () => {
      toast.success('Ward added successfully');
      queryClient.invalidateQueries({ queryKey: ['wards'] });
      setAddWardOpen(false);
      setWardName('');
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const createBedMutation = useMutation({
    mutationFn: () =>
      wardsBedsApi.createBed({
        wardId: bedWardId,
        bedNumber,
        type: bedType,
        ...(bedRateRupees ? { dailyRate: rupeesToPaise(bedRateRupees) } : {}),
      }),
    onSuccess: () => {
      toast.success('Bed added successfully');
      queryClient.invalidateQueries({ queryKey: ['beds'] });
      queryClient.invalidateQueries({ queryKey: ['wards'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      setAddBedOpen(false);
      setBedNumber('');
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      wardsBedsApi.updateBedStatus(id, status),
    onSuccess: () => {
      toast.success('Bed status updated');
      queryClient.invalidateQueries({ queryKey: ['beds'] });
      queryClient.invalidateQueries({ queryKey: ['wards'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const allocateMutation = useMutation({
    mutationFn: () => wardsBedsApi.allocateBed(allocateBedTarget!._id, targetAdmissionId),
    onSuccess: () => {
      toast.success('Bed allocated atomically');
      queryClient.invalidateQueries({ queryKey: ['beds'] });
      queryClient.invalidateQueries({ queryKey: ['admissions'] });
      queryClient.invalidateQueries({ queryKey: ['wards'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      setAllocateBedTarget(null);
      setTargetAdmissionId('');
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const releaseMutation = useMutation({
    mutationFn: (bedId: string) => wardsBedsApi.releaseBed(bedId),
    onSuccess: () => {
      toast.success('Bed released to Available');
      queryClient.invalidateQueries({ queryKey: ['beds'] });
      queryClient.invalidateQueries({ queryKey: ['wards'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const wards = wardsQuery.data ?? [];
  const beds = bedsQuery.data?.data ?? [];

  // Group beds by ward
  const bedsByWard = new Map<string, { wardName: string; wardFloor: string; items: Bed[] }>();
  for (const bed of beds) {
    const wardObj = typeof bed.wardId === 'object' ? (bed.wardId as Ward) : null;
    const wId = wardObj?._id ?? String(bed.wardId);
    if (!bedsByWard.has(wId)) {
      bedsByWard.set(wId, {
        wardName: wardObj?.name ?? 'Ward',
        wardFloor: wardObj?.floor ?? '',
        items: [],
      });
    }
    bedsByWard.get(wId)!.items.push(bed);
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Legend + Controls */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Search bed number..."
            className="w-full sm:w-56"
          />
          <FilterDropdown
            value={wardFilter}
            onChange={setWardFilter}
            allLabel="All Wards"
            options={wards.map((w) => ({ label: w.name, value: w._id }))}
          />
          <FilterDropdown
            value={statusFilter}
            onChange={setStatusFilter}
            allLabel="All Bed Statuses"
            options={['Available', 'Occupied', 'Cleaning', 'Maintenance'].map((s) => ({
              label: s,
              value: s,
            }))}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canManageBeds && (
            <>
              <Button variant="outline" onClick={() => setAddWardOpen(true)}>
                <Building2 data-icon="inline-start" />
                Add Ward
              </Button>
              <Button
                onClick={() => {
                  if (wards[0] && !bedWardId) setBedWardId(wards[0]._id);
                  setAddBedOpen(true);
                }}
              >
                <Plus data-icon="inline-start" />
                Add Bed
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Color Legend */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-card px-4 py-3 text-xs">
        <span className="font-semibold text-muted-foreground mr-1">Bed Status Legend:</span>
        <StatusBadge status="Available" />
        <StatusBadge status="Occupied" />
        <StatusBadge status="Cleaning" />
        <StatusBadge status="Maintenance" />
      </div>

      {bedsQuery.isLoading || wardsQuery.isLoading ? (
        <LoadingState cards={4} rows={4} />
      ) : bedsQuery.isError ? (
        <ErrorState
          message={getApiErrorMessage(bedsQuery.error)}
          onRetry={() => bedsQuery.refetch()}
        />
      ) : beds.length === 0 ? (
        <EmptyState
          icon={BedDouble}
          title="No beds match your filters"
          description="Clear your filters or add beds to a hospital ward."
        />
      ) : (
        <div className="flex flex-col gap-6">
          {Array.from(bedsByWard.entries()).map(([wId, group]) => (
            <Card key={wId} className="overflow-hidden py-0 gap-0">
              <CardHeader className="py-3.5 border-b bg-slate-50/80">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-base">{group.wardName}</CardTitle>
                    <CardDescription>{group.wardFloor}</CardDescription>
                  </div>
                  <Badge variant="outline" className="tabular-nums bg-white">
                    {group.items.filter((b) => b.status === 'Available').length} /{' '}
                    {group.items.length} Available
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="p-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                {group.items.map((bed) => {
                  const patient =
                    bed.currentPatientId && typeof bed.currentPatientId === 'object'
                      ? (bed.currentPatientId as Patient)
                      : null;
                  const adm =
                    bed.currentAdmissionId && typeof bed.currentAdmissionId === 'object'
                      ? (bed.currentAdmissionId as Admission)
                      : null;

                  return (
                    <div
                      key={bed._id}
                      className={`rounded-xl border p-4 flex flex-col justify-between gap-3 transition-all ${BED_CARD_STYLE[bed.status]}`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-sm font-bold text-foreground">
                            {bed.bedNumber}
                          </span>
                          <StatusBadge status={bed.status} />
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">
                          {bed.type} • {formatINR(bed.dailyRate)}/day
                        </p>

                        {patient ? (
                          <div className="mt-3 rounded-lg bg-white/80 border border-rose-200 p-2.5 text-xs">
                            <p className="font-semibold text-foreground truncate">
                              {patient.fullName}
                            </p>
                            <p className="font-mono text-muted-foreground">{patient.uhid}</p>
                            {adm && (
                              <p className="text-muted-foreground mt-0.5">{adm.admissionNumber}</p>
                            )}
                          </div>
                        ) : (
                          <p className="mt-3 text-xs text-muted-foreground italic">
                            {bed.status === 'Available'
                              ? 'Ready for inpatient allocation'
                              : `Currently in ${bed.status.toLowerCase()}`}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-1.5 pt-2 border-t border-black/5">
                        {bed.status === 'Occupied' && adm && (
                          <Button
                            size="xs"
                            variant="outline"
                            className="bg-white w-full"
                            onClick={() => navigate(`/admissions/${adm._id}`)}
                          >
                            View Inpatient
                          </Button>
                        )}

                        {bed.status === 'Available' && canAllocate && (
                          <Button
                            size="xs"
                            className="flex-1"
                            onClick={() => setAllocateBedTarget(bed)}
                          >
                            <UserCheck data-icon="inline-start" />
                            Allocate
                          </Button>
                        )}

                        {bed.status === 'Available' && canUpdateStatus && (
                          <>
                            <Button
                              size="xs"
                              variant="outline"
                              className="bg-white"
                              aria-label={`Set ${bed.bedNumber} Cleaning`}
                              onClick={() =>
                                statusMutation.mutate({ id: bed._id, status: 'Cleaning' })
                              }
                            >
                              <Sparkles className="size-3.5" />
                            </Button>
                            <Button
                              size="xs"
                              variant="outline"
                              className="bg-white"
                              aria-label={`Set ${bed.bedNumber} Maintenance`}
                              onClick={() =>
                                statusMutation.mutate({ id: bed._id, status: 'Maintenance' })
                              }
                            >
                              <Wrench className="size-3.5" />
                            </Button>
                          </>
                        )}

                        {(bed.status === 'Cleaning' || bed.status === 'Maintenance') &&
                          canUpdateStatus && (
                            <Button
                              size="xs"
                              variant="outline"
                              className="bg-white w-full"
                              onClick={() => releaseMutation.mutate(bed._id)}
                            >
                              <RefreshCw data-icon="inline-start" />
                              Mark Available
                            </Button>
                          )}
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Add Ward Dialog */}
      <Dialog open={addWardOpen} onOpenChange={setAddWardOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Hospital Ward</DialogTitle>
            <DialogDescription>Add a new inpatient ward or intensive care unit.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <Label>Ward Name *</Label>
              <Input
                placeholder="e.g. Surgical Recovery Ward"
                value={wardName}
                onChange={(e) => setWardName(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <Label>Ward Type</Label>
                <Select value={wardType} onValueChange={(v) => setWardType(v as WardType)}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {['General', 'Semi-Private', 'Private', 'ICU', 'Emergency', 'Pediatric', 'Maternity'].map(
                        (t) => (
                          <SelectItem key={t} value={t}>
                            {t}
                          </SelectItem>
                        )
                      )}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Floor</Label>
                <Input value={wardFloor} onChange={(e) => setWardFloor(e.target.value)} />
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Default Daily Rate (₹)</Label>
              <Input
                type="number"
                value={wardRateRupees}
                onChange={(e) => setWardRateRupees(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setAddWardOpen(false)}>
                Cancel
              </Button>
              <Button
                disabled={createWardMutation.isPending || wardName.trim().length < 2}
                onClick={() => createWardMutation.mutate()}
              >
                Save Ward
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Add Bed Dialog */}
      <Dialog open={addBedOpen} onOpenChange={setAddBedOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Hospital Bed</DialogTitle>
            <DialogDescription>Duplicate bed numbers within the same ward are blocked.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <Label>Ward *</Label>
              <Select value={bedWardId} onValueChange={setBedWardId}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Choose ward" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {wards.map((w) => (
                      <SelectItem key={w._id} value={w._id}>
                        {w.name} ({w.floor})
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <Label>Bed Number *</Label>
                <Input
                  placeholder="e.g. GEN-105"
                  value={bedNumber}
                  onChange={(e) => setBedNumber(e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Bed Type</Label>
                <Select value={bedType} onValueChange={(v) => setBedType(v as BedType)}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {['Standard', 'Semi-Private', 'Private', 'ICU', 'Pediatric', 'Isolation'].map(
                        (t) => (
                          <SelectItem key={t} value={t}>
                            {t}
                          </SelectItem>
                        )
                      )}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Daily Rate (₹, defaults to ward rate)</Label>
              <Input
                type="number"
                placeholder="Optional override"
                value={bedRateRupees}
                onChange={(e) => setBedRateRupees(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setAddBedOpen(false)}>
                Cancel
              </Button>
              <Button
                disabled={createBedMutation.isPending || !bedWardId || !bedNumber.trim()}
                onClick={() => createBedMutation.mutate()}
              >
                Create Bed
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Allocate / Transfer Bed Dialog */}
      <Dialog
        open={Boolean(allocateBedTarget)}
        onOpenChange={(o) => {
          if (!o) {
            setAllocateBedTarget(null);
            setTargetAdmissionId('');
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Allocate Bed {allocateBedTarget?.bedNumber}</DialogTitle>
            <DialogDescription>
              Select an active inpatient admission to assign or transfer to this bed.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label>Active IPD Admission *</Label>
              <Select value={targetAdmissionId} onValueChange={setTargetAdmissionId}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Choose active admission" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {(activeAdmissionsQuery.data?.data ?? []).map((adm) => {
                      const pat = adm.patientId as Patient;
                      return (
                        <SelectItem key={adm._id} value={adm._id}>
                          {adm.admissionNumber} — {pat?.fullName} ({pat?.uhid})
                        </SelectItem>
                      );
                    })}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setAllocateBedTarget(null)}>
                Cancel
              </Button>
              <Button
                disabled={allocateMutation.isPending || !targetAdmissionId}
                onClick={() => allocateMutation.mutate()}
              >
                {allocateMutation.isPending ? 'Allocating...' : 'Confirm Bed Allocation'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
