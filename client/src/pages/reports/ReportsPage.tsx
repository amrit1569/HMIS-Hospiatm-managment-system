import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { FilterDropdown } from '@/components/common/FilterDropdown';
import { ErrorState, LoadingState } from '@/components/common/LoadingState';
import { SearchBar } from '@/components/common/SearchBar';
import { StatusBadge } from '@/components/common/StatusBadge';
import { getApiErrorMessage } from '@/services/api';
import { reportsApi } from '@/services/himsApi';
import { Admission, Doctor, Patient, Ward } from '@/types/hims';
import { formatDate, formatDateTime, formatINR } from '@/utils/format';

export function ReportsPage() {
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [activeTab, setActiveTab] = useState('patients');

  const patientsReport = useQuery({
    queryKey: ['reports', 'patients', { fromDate, toDate, search }],
    queryFn: () =>
      reportsApi.patients({
        from: fromDate || undefined,
        to: toDate || undefined,
        search: search || undefined,
      }),
    enabled: activeTab === 'patients',
  });

  const appointmentsReport = useQuery({
    queryKey: ['reports', 'appointments', { fromDate, toDate, statusFilter }],
    queryFn: () =>
      reportsApi.appointments({
        from: fromDate || undefined,
        to: toDate || undefined,
        status: statusFilter || undefined,
      }),
    enabled: activeTab === 'appointments',
  });

  const admissionsReport = useQuery({
    queryKey: ['reports', 'admissions', { fromDate, toDate, statusFilter }],
    queryFn: () =>
      reportsApi.admissions({
        from: fromDate || undefined,
        to: toDate || undefined,
        status: statusFilter || undefined,
      }),
    enabled: activeTab === 'admissions',
  });

  const bedReport = useQuery({
    queryKey: ['reports', 'bed-occupancy'],
    queryFn: reportsApi.bedOccupancy,
    enabled: activeTab === 'beds',
  });

  const revenueReport = useQuery({
    queryKey: ['reports', 'revenue', { fromDate, toDate }],
    queryFn: () =>
      reportsApi.revenue({
        from: fromDate || undefined,
        to: toDate || undefined,
      }),
    enabled: activeTab === 'revenue',
  });

  const duesReport = useQuery({
    queryKey: ['reports', 'outstanding-dues', { fromDate, toDate }],
    queryFn: () =>
      reportsApi.outstandingDues({
        from: fromDate || undefined,
        to: toDate || undefined,
      }),
    enabled: activeTab === 'dues',
  });

  const dischargesReport = useQuery({
    queryKey: ['reports', 'discharges', { fromDate, toDate }],
    queryFn: () =>
      reportsApi.discharges({
        from: fromDate || undefined,
        to: toDate || undefined,
      }),
    enabled: activeTab === 'discharges',
  });

  return (
    <div className="flex flex-col gap-5">
      {/* Shared Report Filters */}
      <Card>
        <CardContent className="p-4 flex flex-wrap items-end gap-3">
          <div className="flex flex-col gap-1">
            <Label className="text-xs">From Date</Label>
            <Input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-40"
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label className="text-xs">To Date</Label>
            <Input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="w-40"
            />
          </div>
          {activeTab === 'patients' && (
            <SearchBar
              value={search}
              onChange={setSearch}
              placeholder="Filter patients..."
              className="w-full sm:w-64"
            />
          )}
          {activeTab === 'appointments' && (
            <FilterDropdown
              value={statusFilter}
              onChange={setStatusFilter}
              allLabel="All Statuses"
              options={['Booked', 'Confirmed', 'Checked-in', 'Completed', 'Cancelled'].map(
                (s) => ({ label: s, value: s })
              )}
            />
          )}
          {activeTab === 'admissions' && (
            <FilterDropdown
              value={statusFilter}
              onChange={setStatusFilter}
              allLabel="All Admissions"
              options={[
                { label: 'Admitted', value: 'Admitted' },
                { label: 'Discharged', value: 'Discharged' },
              ]}
            />
          )}
        </CardContent>
      </Card>

      <Tabs
        value={activeTab}
        onValueChange={(v) => {
          setActiveTab(v);
          setStatusFilter('');
        }}
      >
        <TabsList className="flex flex-wrap h-auto gap-1 bg-muted/60 p-1">
          <TabsTrigger value="patients">Patients</TabsTrigger>
          <TabsTrigger value="appointments">Appointments</TabsTrigger>
          <TabsTrigger value="admissions">Admissions</TabsTrigger>
          <TabsTrigger value="beds">Bed Occupancy</TabsTrigger>
          <TabsTrigger value="revenue">Revenue</TabsTrigger>
          <TabsTrigger value="dues">Outstanding Dues</TabsTrigger>
          <TabsTrigger value="discharges">Discharges</TabsTrigger>
        </TabsList>

        <TabsContent value="patients" className="mt-4">
          {patientsReport.isLoading ? (
            <LoadingState rows={5} />
          ) : patientsReport.isError ? (
            <ErrorState message={getApiErrorMessage(patientsReport.error)} />
          ) : (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Patient Registration Report ({patientsReport.data?.total ?? 0})
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0 overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>UHID</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Age / Gender</TableHead>
                      <TableHead>Phone</TableHead>
                      <TableHead>Registered</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(patientsReport.data?.items ?? []).map((p) => (
                      <TableRow key={p._id}>
                        <TableCell className="font-mono text-xs">{p.uhid}</TableCell>
                        <TableCell className="font-medium">{p.fullName}</TableCell>
                        <TableCell>
                          {p.age} / {p.gender}
                        </TableCell>
                        <TableCell className="tabular-nums">{p.phone}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {formatDate(p.createdAt)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="appointments" className="mt-4">
          {appointmentsReport.isLoading ? (
            <LoadingState rows={5} />
          ) : appointmentsReport.isError ? (
            <ErrorState message={getApiErrorMessage(appointmentsReport.error)} />
          ) : (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Appointment Report ({appointmentsReport.data?.total ?? 0})
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0 overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Appt #</TableHead>
                      <TableHead>Patient</TableHead>
                      <TableHead>Doctor</TableHead>
                      <TableHead>Date & Slot</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(appointmentsReport.data?.items ?? []).map((a) => (
                      <TableRow key={a._id}>
                        <TableCell className="font-mono text-xs">{a.appointmentNumber}</TableCell>
                        <TableCell>{(a.patientId as Patient)?.fullName}</TableCell>
                        <TableCell>{(a.doctorId as Doctor)?.name}</TableCell>
                        <TableCell className="tabular-nums">
                          {a.appointmentDateKey} {a.timeSlot}
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={a.status} />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="admissions" className="mt-4">
          {admissionsReport.isLoading ? (
            <LoadingState rows={5} />
          ) : admissionsReport.isError ? (
            <ErrorState message={getApiErrorMessage(admissionsReport.error)} />
          ) : (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  IPD Admission Report ({admissionsReport.data?.total ?? 0})
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0 overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Adm #</TableHead>
                      <TableHead>Patient</TableHead>
                      <TableHead>Department</TableHead>
                      <TableHead>Admitted</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(admissionsReport.data?.items ?? []).map((a) => (
                      <TableRow key={a._id}>
                        <TableCell className="font-mono text-xs">{a.admissionNumber}</TableCell>
                        <TableCell>{(a.patientId as Patient)?.fullName}</TableCell>
                        <TableCell>{a.department}</TableCell>
                        <TableCell className="text-xs">{formatDateTime(a.admissionAt)}</TableCell>
                        <TableCell>
                          <StatusBadge status={a.status} />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="beds" className="mt-4">
          {bedReport.isLoading ? (
            <LoadingState rows={5} />
          ) : bedReport.isError ? (
            <ErrorState message={getApiErrorMessage(bedReport.error)} />
          ) : (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Bed Occupancy Report</CardTitle>
                <CardDescription>
                  Total: {bedReport.data?.stats.total} • Available:{' '}
                  {bedReport.data?.stats.available} • Occupied: {bedReport.data?.stats.occupied} •
                  Cleaning: {bedReport.data?.stats.cleaning} • Maintenance:{' '}
                  {bedReport.data?.stats.maintenance}
                </CardDescription>
              </CardHeader>
              <CardContent className="p-0 overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Bed #</TableHead>
                      <TableHead>Ward</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Current Occupant</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(bedReport.data?.items ?? []).map((b) => (
                      <TableRow key={b._id}>
                        <TableCell className="font-mono font-semibold">{b.bedNumber}</TableCell>
                        <TableCell>{(b.wardId as Ward)?.name}</TableCell>
                        <TableCell>{b.type}</TableCell>
                        <TableCell>
                          <StatusBadge status={b.status} />
                        </TableCell>
                        <TableCell>
                          {b.currentPatientId
                            ? `${(b.currentPatientId as Patient).fullName} (${
                                (b.currentPatientId as Patient).uhid
                              })`
                            : '—'}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="revenue" className="mt-4">
          {revenueReport.isLoading ? (
            <LoadingState rows={5} />
          ) : revenueReport.isError ? (
            <ErrorState message={getApiErrorMessage(revenueReport.error)} />
          ) : (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Revenue Report — Collected: {formatINR(revenueReport.data?.totalCollected ?? 0)}
                </CardTitle>
                <CardDescription>
                  {revenueReport.data?.total ?? 0} verified payment transactions
                </CardDescription>
              </CardHeader>
              <CardContent className="p-0 overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Reference</TableHead>
                      <TableHead>Patient</TableHead>
                      <TableHead>Mode</TableHead>
                      <TableHead>Paid At</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(revenueReport.data?.items ?? []).map((p) => (
                      <TableRow key={p._id}>
                        <TableCell className="font-mono text-xs">{p.reference}</TableCell>
                        <TableCell>{(p.patientId as Patient)?.fullName}</TableCell>
                        <TableCell>{p.mode}</TableCell>
                        <TableCell className="text-xs">{formatDateTime(p.paidAt)}</TableCell>
                        <TableCell className="text-right font-semibold text-emerald-700 tabular-nums">
                          {formatINR(p.amount)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="dues" className="mt-4">
          {duesReport.isLoading ? (
            <LoadingState rows={5} />
          ) : duesReport.isError ? (
            <ErrorState message={getApiErrorMessage(duesReport.error)} />
          ) : (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Outstanding Dues Report — Total Pending:{' '}
                  {formatINR(duesReport.data?.totalOutstanding ?? 0)}
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0 overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Bill #</TableHead>
                      <TableHead>Patient</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Grand Total</TableHead>
                      <TableHead className="text-right">Outstanding</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(duesReport.data?.items ?? []).map((b) => (
                      <TableRow key={b._id}>
                        <TableCell className="font-mono text-xs">{b.billNumber}</TableCell>
                        <TableCell>{(b.patientId as Patient)?.fullName}</TableCell>
                        <TableCell>
                          <StatusBadge status={b.paymentStatus} />
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatINR(b.grandTotal)}
                        </TableCell>
                        <TableCell className="text-right font-bold text-rose-700 tabular-nums">
                          {formatINR(b.outstandingBalance)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="discharges" className="mt-4">
          {dischargesReport.isLoading ? (
            <LoadingState rows={5} />
          ) : dischargesReport.isError ? (
            <ErrorState message={getApiErrorMessage(dischargesReport.error)} />
          ) : (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Discharge Report ({dischargesReport.data?.total ?? 0})
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0 overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Patient</TableHead>
                      <TableHead>Admission #</TableHead>
                      <TableHead>Diagnosis</TableHead>
                      <TableHead>Discharged At</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(dischargesReport.data?.items ?? []).map((d) => (
                      <TableRow key={d._id}>
                        <TableCell>{(d.patientId as Patient)?.fullName}</TableCell>
                        <TableCell className="font-mono text-xs">
                          {(d.admissionId as Admission)?.admissionNumber}
                        </TableCell>
                        <TableCell>{d.diagnosis}</TableCell>
                        <TableCell className="text-xs">{formatDateTime(d.dischargeAt)}</TableCell>
                        <TableCell>
                          <StatusBadge status={d.finalStatus} />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
