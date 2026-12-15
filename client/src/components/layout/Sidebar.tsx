import {
  Activity,
  BarChart3,
  BedDouble,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  FileCheck2,
  FlaskConical,
  LayoutDashboard,
  LogOut,
  ReceiptText,
  Settings,
  ShieldCheck,
  Stethoscope,
  UserCog,
  Users,
  Hospital,
} from 'lucide-react';
import { NavLink, useNavigate } from 'react-router-dom';
import { PERMISSIONS } from '@/config/permissions';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

export interface NavItemConfig {
  label: string;
  to: string;
  icon: typeof LayoutDashboard;
  permission?: string;
}

export const NAV_ITEMS: NavItemConfig[] = [
  { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard, permission: PERMISSIONS.DASHBOARD_READ },
  { label: 'Patients', to: '/patients', icon: Users, permission: PERMISSIONS.PATIENTS_READ },
  { label: 'Appointments', to: '/appointments', icon: CalendarClock, permission: PERMISSIONS.APPOINTMENTS_READ },
  { label: 'Doctors', to: '/doctors', icon: UserCog, permission: PERMISSIONS.DOCTORS_READ },
  { label: 'Consultations', to: '/consultations', icon: Stethoscope, permission: PERMISSIONS.CONSULTATIONS_READ },
  { label: 'Admissions', to: '/admissions', icon: Hospital, permission: PERMISSIONS.ADMISSIONS_READ },
  { label: 'Bed Management', to: '/beds', icon: BedDouble, permission: PERMISSIONS.BEDS_READ },
  { label: 'Billing', to: '/billing', icon: ReceiptText, permission: PERMISSIONS.BILLS_READ },
  { label: 'Payments', to: '/payments', icon: CreditCard, permission: PERMISSIONS.PAYMENTS_READ },
  { label: 'Discharge', to: '/discharge', icon: FileCheck2, permission: PERMISSIONS.DISCHARGES_READ },
  { label: 'Lab Requests', to: '/lab', icon: FlaskConical, permission: PERMISSIONS.LAB_READ },
  { label: 'Reports', to: '/reports', icon: BarChart3, permission: PERMISSIONS.REPORTS_READ },
  { label: 'User Management', to: '/users', icon: ShieldCheck, permission: PERMISSIONS.USERS_MANAGE },
  { label: 'Settings', to: '/settings', icon: Settings },
];

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse?: () => void;
  onNavigate?: () => void;
  isMobile?: boolean;
}

export function Sidebar({
  collapsed,
  onToggleCollapse,
  onNavigate,
  isMobile = false,
}: SidebarProps) {
  const { hasPermission, logout, user } = useAuth();
  const navigate = useNavigate();

  const visibleItems = NAV_ITEMS.filter(
    (item) => !item.permission || hasPermission(item.permission)
  );

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <aside
      className={cn(
        'flex h-full flex-col bg-sidebar text-sidebar-foreground border-r border-sidebar-border transition-all duration-200',
        !isMobile && (collapsed ? 'w-[72px]' : 'w-64')
      )}
    >
      {/* Brand header */}
      <div className="flex h-16 items-center justify-between px-4 border-b border-sidebar-border">
        <div className="flex items-center gap-2.5 overflow-hidden">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-teal-500 text-white shadow-xs">
            <Activity className="size-5" />
          </div>
          {(!collapsed || isMobile) && (
            <div className="min-w-0">
              <p className="text-sm font-bold tracking-tight text-white truncate">
                MedCore HIMS
              </p>
              <p className="text-[11px] text-teal-300/90 truncate">Clinical Care Platform</p>
            </div>
          )}
        </div>
        {!isMobile && onToggleCollapse && (
          <Button
            variant="ghost"
            size="icon-xs"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-white"
          >
            {collapsed ? <ChevronRight className="size-4" /> : <ChevronLeft className="size-4" />}
          </Button>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-3 flex flex-col gap-1" aria-label="Main Navigation">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const link = (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onNavigate}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-teal-600 text-white shadow-xs'
                    : 'text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-white',
                  collapsed && !isMobile && 'justify-center px-2'
                )
              }
            >
              <Icon className="size-4 shrink-0" />
              {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
            </NavLink>
          );

          if (collapsed && !isMobile) {
            return (
              <Tooltip key={item.to} delayDuration={150}>
                <TooltipTrigger asChild>{link}</TooltipTrigger>
                <TooltipContent side="right">{item.label}</TooltipContent>
              </Tooltip>
            );
          }
          return link;
        })}
      </nav>

      {/* Footer / Logout */}
      <div className="border-t border-sidebar-border p-3 flex flex-col gap-2">
        {(!collapsed || isMobile) && user && (
          <div className="rounded-lg bg-sidebar-accent/70 px-3 py-2">
            <p className="text-xs font-semibold text-white truncate">{user.name}</p>
            <p className="text-[11px] text-teal-300 truncate">{user.role}</p>
          </div>
        )}
        <Button
          variant="ghost"
          onClick={handleLogout}
          className={cn(
            'w-full justify-start gap-3 text-rose-200 hover:bg-rose-950/60 hover:text-rose-100',
            collapsed && !isMobile && 'justify-center px-2'
          )}
        >
          <LogOut className="size-4 shrink-0" />
          {(!collapsed || isMobile) && <span>Logout</span>}
        </Button>
      </div>
    </aside>
  );
}
