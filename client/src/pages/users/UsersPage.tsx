import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, UserCheck, UserX } from 'lucide-react';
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
import { FilterDropdown } from '@/components/common/FilterDropdown';
import { SearchBar } from '@/components/common/SearchBar';
import { StatusBadge } from '@/components/common/StatusBadge';
import { ColumnDef, DataTable } from '@/components/tables/DataTable';
import { useAuth } from '@/context/AuthContext';
import { getApiErrorMessage } from '@/services/api';
import { doctorsApi, usersApi } from '@/services/himsApi';
import { AuthUser, UserRole } from '@/types/hims';
import { formatDate } from '@/utils/format';

export function UsersPage() {
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [createOpen, setCreateOpen] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('RECEPTION');
  const [doctorId, setDoctorId] = useState('');

  const usersQuery = useQuery({
    queryKey: ['users', { search, roleFilter }],
    queryFn: () =>
      usersApi.list({ search: search || undefined, role: roleFilter || undefined, limit: 50 }),
  });

  const doctorsQuery = useQuery({
    queryKey: ['doctors', 'for-users'],
    queryFn: () => doctorsApi.list({ limit: 100 }),
    enabled: createOpen && role === 'DOCTOR',
  });

  const createMutation = useMutation({
    mutationFn: () =>
      usersApi.create({
        name,
        email,
        password,
        role,
        ...(role === 'DOCTOR' && doctorId ? { doctorId } : {}),
      }),
    onSuccess: () => {
      toast.success('Staff user account created');
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setCreateOpen(false);
      setName('');
      setEmail('');
      setPassword('');
      setDoctorId('');
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const toggleActiveMutation = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      usersApi.update(id, { active }),
    onSuccess: (_, vars) => {
      toast.success(vars.active ? 'User activated' : 'User deactivated');
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const columns: ColumnDef<AuthUser>[] = [
    {
      key: 'name',
      header: 'Staff Name',
      render: (u) => (
        <div>
          <p className="font-semibold text-sm">{u.name}</p>
          <p className="text-xs text-muted-foreground">{u.email}</p>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      render: (u) => <span className="font-mono text-xs font-semibold">{u.role}</span>,
    },
    {
      key: 'linkedDoctor',
      header: 'Linked Doctor Profile',
      render: (u) =>
        u.doctorId && typeof u.doctorId === 'object' ? (
          <span className="text-xs">{u.doctorId.name}</span>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        ),
    },
    {
      key: 'status',
      header: 'Account Status',
      render: (u) => <StatusBadge status={u.active ? 'Active' : 'Inactive'} />,
    },
    {
      key: 'created',
      header: 'Created',
      render: (u) => <span className="text-xs text-muted-foreground">{formatDate(u.createdAt)}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (u) => {
        const uid = u._id ?? u.id;
        const isSelf = uid === currentUser?.id;
        return (
          <Button
            variant="outline"
            size="xs"
            disabled={isSelf || toggleActiveMutation.isPending}
            onClick={() => toggleActiveMutation.mutate({ id: uid, active: !u.active })}
          >
            {u.active ? (
              <>
                <UserX data-icon="inline-start" />
                Deactivate
              </>
            ) : (
              <>
                <UserCheck data-icon="inline-start" />
                Activate
              </>
            )}
          </Button>
        );
      },
    },
  ];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center flex-1">
          <SearchBar value={search} onChange={setSearch} placeholder="Search staff name or email..." />
          <FilterDropdown
            value={roleFilter}
            onChange={setRoleFilter}
            allLabel="All Roles"
            options={['ADMIN', 'RECEPTION', 'DOCTOR', 'NURSE', 'BILLING', 'LAB'].map((r) => ({
              label: r,
              value: r,
            }))}
          />
        </div>

        <Button onClick={() => setCreateOpen(true)}>
          <Plus data-icon="inline-start" />
          Add Staff User
        </Button>
      </div>

      <DataTable
        data={usersQuery.data?.data ?? []}
        columns={columns}
        keyExtractor={(u) => u._id ?? u.id}
        isLoading={usersQuery.isLoading}
        error={usersQuery.isError ? getApiErrorMessage(usersQuery.error) : null}
        onRetry={() => usersQuery.refetch()}
        emptyTitle="No staff users found"
        emptyDescription="Create staff accounts and assign role-based permissions."
      />

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Staff Account</DialogTitle>
            <DialogDescription>
              Passwords are securely hashed with bcrypt on the backend.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <Label>Full Name *</Label>
              <Input placeholder="e.g. Sunita Rao" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Email *</Label>
              <Input
                type="email"
                placeholder="sunita@hims.demo"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Initial Password (min 8 chars) *</Label>
              <Input
                type="password"
                placeholder="Minimum 8 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Role *</Label>
              <Select value={role} onValueChange={(v) => setRole(v as UserRole)}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {['ADMIN', 'RECEPTION', 'DOCTOR', 'NURSE', 'BILLING', 'LAB'].map((r) => (
                      <SelectItem key={r} value={r}>
                        {r}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
            {role === 'DOCTOR' && (
              <div className="flex flex-col gap-1.5">
                <Label>Link to Doctor Profile (Optional)</Label>
                <Select value={doctorId} onValueChange={setDoctorId}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Choose doctor profile" />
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
            )}
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button
                disabled={createMutation.isPending || !name.trim() || !email.trim() || password.length < 8}
                onClick={() => createMutation.mutate()}
              >
                Create User
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
