import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { LoadingState } from '@/components/common/LoadingState';
import { PERMISSIONS } from '@/config/permissions';
import { useAuth } from '@/context/AuthContext';
import { getApiErrorMessage } from '@/services/api';
import { settingsApi } from '@/services/himsApi';
import { paiseToRupees, rupeesToPaise } from '@/utils/format';

export function SettingsPage() {
  const { user, hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const canEdit = hasPermission(PERMISSIONS.SETTINGS_MANAGE);

  const settingsQuery = useQuery({
    queryKey: ['settings'],
    queryFn: settingsApi.get,
  });

  const [hospitalName, setHospitalName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [defaultTaxPercent, setDefaultTaxPercent] = useState('0');
  const [defaultFeeRupees, setDefaultFeeRupees] = useState('600');

  useEffect(() => {
    if (settingsQuery.data) {
      setHospitalName(settingsQuery.data.hospitalName);
      setPhone(settingsQuery.data.phone);
      setEmail(settingsQuery.data.email);
      setAddress(settingsQuery.data.address);
      setDefaultTaxPercent(String(settingsQuery.data.defaultTaxPercent));
      setDefaultFeeRupees(paiseToRupees(settingsQuery.data.defaultConsultationFee));
    }
  }, [settingsQuery.data]);

  const updateMutation = useMutation({
    mutationFn: () =>
      settingsApi.update({
        hospitalName,
        phone,
        email,
        address,
        defaultTaxPercent: Number(defaultTaxPercent),
        defaultConsultationFee: rupeesToPaise(defaultFeeRupees),
      }),
    onSuccess: () => {
      toast.success('Hospital settings saved');
      queryClient.invalidateQueries({ queryKey: ['settings'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  if (settingsQuery.isLoading) return <LoadingState rows={4} />;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Signed-In Staff Profile</CardTitle>
          <CardDescription>Active RBAC role and granted permissions</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 text-sm">
          <div>
            <span className="text-xs text-muted-foreground">Name</span>
            <p className="font-semibold">{user?.name}</p>
          </div>
          <div>
            <span className="text-xs text-muted-foreground">Email</span>
            <p className="font-medium">{user?.email}</p>
          </div>
          <div>
            <span className="text-xs text-muted-foreground">Role</span>
            <div className="mt-1">
              <Badge>{user?.role}</Badge>
            </div>
          </div>
          <div>
            <span className="text-xs text-muted-foreground">Granted Capabilities</span>
            <div className="mt-1.5 flex flex-wrap gap-1">
              {(user?.permissions ?? []).slice(0, 12).map((perm) => (
                <Badge key={perm} variant="outline" className="text-[10px] font-mono">
                  {perm}
                </Badge>
              ))}
              {(user?.permissions?.length ?? 0) > 12 && (
                <Badge variant="secondary" className="text-[10px]">
                  +{(user?.permissions?.length ?? 0) - 12} more
                </Badge>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle className="text-base">Hospital Configuration & Default Rates</CardTitle>
          <CardDescription>
            {canEdit
              ? 'Manage hospital details and sample rate defaults.'
              : 'Read-only view (Admin role required to update hospital settings).'}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <Label>Hospital Name</Label>
            <Input
              value={hospitalName}
              onChange={(e) => setHospitalName(e.target.value)}
              disabled={!canEdit}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Contact Phone</Label>
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} disabled={!canEdit} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Contact Email</Label>
            <Input value={email} onChange={(e) => setEmail(e.target.value)} disabled={!canEdit} />
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <Label>Address</Label>
            <Input value={address} onChange={(e) => setAddress(e.target.value)} disabled={!canEdit} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Default Tax Rate (%)</Label>
            <Input
              type="number"
              min={0}
              max={28}
              value={defaultTaxPercent}
              onChange={(e) => setDefaultTaxPercent(e.target.value)}
              disabled={!canEdit}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Default Consultation Fee (₹)</Label>
            <Input
              type="number"
              min={0}
              value={defaultFeeRupees}
              onChange={(e) => setDefaultFeeRupees(e.target.value)}
              disabled={!canEdit}
            />
          </div>

          {canEdit && (
            <div className="sm:col-span-2 flex justify-end pt-2 border-t">
              <Button disabled={updateMutation.isPending} onClick={() => updateMutation.mutate()}>
                {updateMutation.isPending ? 'Saving...' : 'Save Settings'}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
