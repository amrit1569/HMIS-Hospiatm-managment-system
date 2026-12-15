import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { SearchBar } from '@/components/common/SearchBar';
import { StatusBadge } from '@/components/common/StatusBadge';
import { DischargeForm } from '@/components/forms/DischargeForm';
import { ColumnDef, DataTable } from '@/components/tables/DataTable';
import { PERMISSIONS } from '@/config/permissions';
import { useAuth } from '@/context/AuthContext';
import { getApiErrorMessage } from '@/services/api';
import { admissionsApi, billsApi, dischargesApi } from '@/services/himsApi';
import { Admission, Bill, Discharge, Patient } from '@/types/hims';
import { formatDateTime, formatINR } from '@/utils/format';

export function DischargePage() {
  const { hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const defaultAdmId = searchParams.get('admissionId') ?? '';

  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const canCreate = hasPermission(PERMISSIONS.DISCHARGES_CREATE);

  const admissionsQuery = useQuery({
    queryKey: ['admissions', 'for-discharge'],
    queryFn: () => admissionsApi.list({ status: 'Admitted', limit: 100 }),
  });

  const billsQuery = useQuery({
    queryKey: ['bills', 'for-discharge'],
    queryFn: () => billsApi.list({ limit: 200 }),
  });

  const dischargesQuery = useQuery({
    queryKey: ['discharges', { search, page }],
    queryFn: () => dischargesApi.list({ search: search || undefined, page, limit: 15 }),
  });

  const dischargeMutation = useMutation({
    mutationFn: dischargesApi.create,
    onSuccess: () => {
      toast.success('Patient discharged and bed released to Available');
      queryClient.invalidateQueries({ queryKey: ['discharges'] });
      queryClient.invalidateQueries({ queryKey: ['admissions'] });
      queryClient.invalidateQueries({ queryKey: ['beds'] });
      queryClient.invalidateQueries({ queryKey: ['wards'] });
      queryClient.invalidateQueries({ queryKey: ['bills'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const billsByAdmission = new Map<string, Bill>();
  for (const b of billsQuery.data?.data ?? []) {
    const admId =
      typeof b.admissionId === 'object' ? (b.admissionId as Admission)._id : b.admissionId;
    billsByAdmission.set(admId, b);
  }

  const columns: ColumnDef<Discharge>[] = [
    {
      key: 'patient',
      header: 'Patient',
      render: (d) => {
        const p = d.patientId as Patient;
        return (
          <div>
            <p className="font-semibold text-sm">{p?.fullName}</p>
            <p className="font-mono text-xs text-muted-foreground">{p?.uhid}</p>
          </div>
        );
      },
    },
    {
      key: 'admission',
      header: 'Admission #',
      render: (d) => {
        const a = d.admissionId as Admission;
        return <span className="font-mono text-xs">{a?.admissionNumber}</span>;
      },
    },
    {
      key: 'diagnosis',
      header: 'Final Diagnosis',
      render: (d) => <span className="text-sm">{d.diagnosis}</span>,
    },
    {
      key: 'dischargeAt',
      header: 'Discharged On',
      render: (d) => (
        <span className="text-xs text-muted-foreground">{formatDateTime(d.dischargeAt)}</span>
      ),
    },
    {
      key: 'status',
      header: 'Status / Audit',
      render: (d) => (
        <div className="flex flex-col gap-1 items-start">
          <StatusBadge status={d.finalStatus} />
          {d.overrideUsed && (
            <Badge variant="outline" className="text-[10px] bg-amber-50 border-amber-300 text-amber-900">
              <ShieldAlert className="size-3 mr-1" />
              Due at override: {formatINR(d.outstandingAtDischarge)}
            </Badge>
          )}
        </div>
      ),
    },
  ];

  return (
    <Tabs defaultValue={canCreate ? 'initiate' : 'history'} className="w-full">
      <TabsList className="mb-4">
        {canCreate && <TabsTrigger value="initiate">Initiate Discharge</TabsTrigger>}
        <TabsTrigger value="history">
          Discharge History ({dischargesQuery.data?.meta?.total ?? 0})
        </TabsTrigger>
      </TabsList>

      {canCreate && (
        <TabsContent value="initiate">
          <Card>
            <CardHeader>
              <CardTitle>IPD Discharge & Bed Release Workflow</CardTitle>
              <CardDescription>
                Verifies final bill clearance before updating admission status to Discharged and
                releasing the allocated bed to Available.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <DischargeForm
                admissions={admissionsQuery.data?.data ?? []}
                billsByAdmission={billsByAdmission}
                defaultAdmissionId={defaultAdmId}
                isSubmitting={dischargeMutation.isPending}
                onSubmit={async (payload) => {
                  await dischargeMutation.mutateAsync(payload);
                }}
              />
            </CardContent>
          </Card>
        </TabsContent>
      )}

      <TabsContent value="history" className="flex flex-col gap-4">
        <SearchBar
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search diagnosis, patient name, UHID..."
        />

        <DataTable
          data={dischargesQuery.data?.data ?? []}
          columns={columns}
          keyExtractor={(d) => d._id}
          isLoading={dischargesQuery.isLoading}
          error={dischargesQuery.isError ? getApiErrorMessage(dischargesQuery.error) : null}
          onRetry={() => dischargesQuery.refetch()}
          meta={dischargesQuery.data?.meta}
          onPageChange={setPage}
          emptyTitle="No discharges completed yet"
          emptyDescription="Completed IPD discharges and any audited Admin overrides appear here."
        />
      </TabsContent>
    </Tabs>
  );
}
