import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FlaskConical, Plus } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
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
import { Textarea } from '@/components/ui/textarea';
import { FilterDropdown } from '@/components/common/FilterDropdown';
import { SearchBar } from '@/components/common/SearchBar';
import { StatusBadge } from '@/components/common/StatusBadge';
import { ColumnDef, DataTable } from '@/components/tables/DataTable';
import { PERMISSIONS } from '@/config/permissions';
import { useAuth } from '@/context/AuthContext';
import { getApiErrorMessage } from '@/services/api';
import { doctorsApi, labApi, patientsApi } from '@/services/himsApi';
import { Doctor, LabRequest, LabRequestStatus, Patient } from '@/types/hims';
import { formatDateTime } from '@/utils/format';

export function LabPage() {
  const { hasPermission } = useAuth();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [patientId, setPatientId] = useState('');
  const [doctorId, setDoctorId] = useState('');
  const [testName, setTestName] = useState('');
  const [priority, setPriority] = useState<'Routine' | 'Urgent'>('Routine');

  const [editingLab, setEditingLab] = useState<LabRequest | null>(null);
  const [nextStatus, setNextStatus] = useState<LabRequestStatus>('Completed');
  const [resultSummary, setResultSummary] = useState('');

  const canUpdate = hasPermission(PERMISSIONS.LAB_UPDATE);
  const canCreateOrder = canUpdate || hasPermission(PERMISSIONS.CONSULTATIONS_WRITE);

  const labQuery = useQuery({
    queryKey: ['lab-requests', { search, statusFilter }],
    queryFn: () =>
      labApi.list({
        search: search || undefined,
        status: statusFilter || undefined,
        limit: 50,
      }),
  });

  const patientsQuery = useQuery({
    queryKey: ['patients', 'dropdown'],
    queryFn: () => patientsApi.list({ limit: 100 }),
    enabled: createOpen,
  });

  const doctorsQuery = useQuery({
    queryKey: ['doctors', 'dropdown'],
    queryFn: () => doctorsApi.list({ limit: 100 }),
    enabled: createOpen,
  });

  const createMutation = useMutation({
    mutationFn: () => labApi.create({ patientId, doctorId, testName, priority }),
    onSuccess: () => {
      toast.success('Lab test requested');
      queryClient.invalidateQueries({ queryKey: ['lab-requests'] });
      setCreateOpen(false);
      setTestName('');
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const updateMutation = useMutation({
    mutationFn: () => labApi.update(editingLab!._id, { status: nextStatus, resultSummary }),
    onSuccess: () => {
      toast.success('Lab request updated');
      queryClient.invalidateQueries({ queryKey: ['lab-requests'] });
      setEditingLab(null);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const columns: ColumnDef<LabRequest>[] = [
    {
      key: 'num',
      header: 'Request #',
      render: (l) => (
        <div className="flex flex-col gap-1 items-start">
          <span className="font-mono text-xs font-semibold">{l.requestNumber}</span>
          <StatusBadge status={l.priority} />
        </div>
      ),
    },
    {
      key: 'patient',
      header: 'Patient',
      render: (l) => {
        const p = l.patientId as Patient;
        return (
          <div>
            <p className="font-semibold text-sm">{p?.fullName}</p>
            <p className="font-mono text-xs text-muted-foreground">{p?.uhid}</p>
          </div>
        );
      },
    },
    {
      key: 'test',
      header: 'Diagnostic Test',
      render: (l) => (
        <div className="max-w-xs">
          <p className="font-medium text-sm">{l.testName}</p>
          <p className="text-xs text-muted-foreground">
            {(l.doctorId as Doctor)?.name} • {formatDateTime(l.createdAt)}
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (l) => <StatusBadge status={l.status} />,
    },
    {
      key: 'result',
      header: 'Result Summary',
      render: (l) => (
        <span className="text-xs text-muted-foreground block max-w-[200px]">
          {l.resultSummary || 'Pending'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (l) =>
        canUpdate ? (
          <Button
            variant="outline"
            size="xs"
            onClick={() => {
              setEditingLab(l);
              setNextStatus(l.status);
              setResultSummary(l.resultSummary ?? '');
            }}
          >
            Update Status
          </Button>
        ) : null,
    },
  ];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center flex-1">
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Search request # or test name..."
          />
          <FilterDropdown
            value={statusFilter}
            onChange={setStatusFilter}
            allLabel="All Lab Statuses"
            options={['Requested', 'Sample Collected', 'In Progress', 'Completed', 'Cancelled'].map(
              (s) => ({ label: s, value: s })
            )}
          />
        </div>
        {canCreateOrder && (
          <Button onClick={() => setCreateOpen(true)}>
            <Plus data-icon="inline-start" />
            New Lab Order
          </Button>
        )}
      </div>

      <DataTable
        data={labQuery.data?.data ?? []}
        columns={columns}
        keyExtractor={(l) => l._id}
        isLoading={labQuery.isLoading}
        error={labQuery.isError ? getApiErrorMessage(labQuery.error) : null}
        onRetry={() => labQuery.refetch()}
        emptyTitle="No diagnostic lab requests"
        emptyDescription="Create a lab order directly or request tests from an OPD consultation."
        emptyAction={
          canCreateOrder ? (
            <Button onClick={() => setCreateOpen(true)}>
              <FlaskConical data-icon="inline-start" />
              Order Lab Test
            </Button>
          ) : undefined
        }
      />

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Lab Request</DialogTitle>
            <DialogDescription>Order a diagnostic pathology or imaging test.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <Label>Patient *</Label>
              <Select value={patientId} onValueChange={setPatientId}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Choose patient" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {(patientsQuery.data?.data ?? []).map((p) => (
                      <SelectItem key={p._id} value={p._id}>
                        {p.uhid} — {p.fullName}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Ordering Doctor *</Label>
              <Select value={doctorId} onValueChange={setDoctorId}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Choose doctor" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {(doctorsQuery.data?.data ?? []).map((d) => (
                      <SelectItem key={d._id} value={d._id}>
                        {d.name} ({d.department})
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Test Name *</Label>
              <Input
                placeholder="e.g. Complete Blood Count (CBC)"
                value={testName}
                onChange={(e) => setTestName(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Priority</Label>
              <Select value={priority} onValueChange={(v) => setPriority(v as 'Routine' | 'Urgent')}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="Routine">Routine</SelectItem>
                    <SelectItem value="Urgent">Urgent</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button
                disabled={createMutation.isPending || !patientId || !doctorId || !testName.trim()}
                onClick={() => createMutation.mutate()}
              >
                Create Order
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(editingLab)} onOpenChange={(o) => !o && setEditingLab(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Update Lab Request — {editingLab?.requestNumber}</DialogTitle>
            <DialogDescription>{editingLab?.testName}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <Label>Workflow Status</Label>
              <Select
                value={nextStatus}
                onValueChange={(v) => setNextStatus(v as LabRequestStatus)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {['Requested', 'Sample Collected', 'In Progress', 'Completed', 'Cancelled'].map(
                      (s) => (
                        <SelectItem key={s} value={s}>
                          {s}
                        </SelectItem>
                      )
                    )}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Result Summary / Remarks</Label>
              <Textarea
                rows={3}
                placeholder="Enter reference findings or report notes..."
                value={resultSummary}
                onChange={(e) => setResultSummary(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setEditingLab(null)}>
                Cancel
              </Button>
              <Button disabled={updateMutation.isPending} onClick={() => updateMutation.mutate()}>
                Save Result
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
