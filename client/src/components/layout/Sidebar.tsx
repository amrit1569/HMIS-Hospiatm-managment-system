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
  Hospital,
  LayoutDashboard,
  LogOut,
  ReceiptText,
  Settings,
  ShieldCheck,
  Stethoscope,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { NavLink, useNavigate } from 'react-router-dom';
import { PERMISSIONS } from '@/config/permissions';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

interface NavItemConfig {
  label: string;
  to: string;
  icon: typeof LayoutDashboard;
  permission?: string;
}

interface NavGroupConfig {
  heading: string;
  items: NavItemConfig[];
}

const NAV_GROUPS: NavGroupConfig[] = [
  {
    heading: 'Clinical',
    items: [
      { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard, permission: PERMISSIONS.DASHBOARD_READ },
      { label: 'Patients', to: '/patients', icon: Users, permission: PERMISSIONS.PATIENTS_READ },
      { label: 'Appointments', to: '/appointments', icon: CalendarClock, permission: PERMISSIONS.APPOINTMENTS_READ },
      { label: 'Doctors', to: '/doctors', icon: UserCog, permission: PERMISSIONS.DOCTORS_READ },
      { label: 'Consultations', to: '/consultations', icon: Stethoscope, permission: PERMISSIONS.CONSULTATIONS_READ },
    ],
  },
  {
    heading: 'IPD & Revenue',
    items: [
      { label: 'Admissions', to: '/admissions', icon: Hospital, permission: PERMISSIONS.ADMISSIONS_READ },
      { label: 'Bed Management', to: '/beds', icon: BedDouble, permission: PERMISSIONS.BEDS_READ },
      { label: 'Billing', to: '/billing', icon: ReceiptText, permission: PERMISSIONS.BILLS_READ },
      { label: 'Payments', to: '/payments', icon: CreditCard, permission: PERMISSIONS.PAYMENTS_READ },
      { label: 'Discharge', to: '/discharge', icon: FileCheck2, permission: PERMISSIONS.DISCHARGES_READ },
      { label: 'Lab Requests', to: '/lab', icon: FlaskConical, permission: PERMISSIONS.LAB_READ },
    ],
  },
  {
    heading: 'System',
    items: [
      { label: 'Reports', to: '/reports', icon: BarChart3, permission: PERMISSIONS.REPORTS_READ },
      { label: 'User Management', to: '/users', icon: ShieldCheck, permission: PERMISSIONS.USERS_MANAGE },
      { label: 'Settings', to: '/settings', icon: Settings },
    ],
  },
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

  const visibleGroups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => !item.permission || hasPermission(item.permission)),
  })).filter((group) => group.items.length > 0);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <aside
      className={cn(
        'flex h-full flex-col bg-gradient-to-b from-[#0b1e33] via-[#0d243d] to-[#091829] text-sidebar-foreground border-r border-sidebar-border transition-all duration-200 select-none',
        !isMobile && (collapsed ? 'w-[74px]' : 'w-60')
      )}
    >
      {/* Brand header */}
      <div
        className={cn(
          'flex h-16 items-center justify-between border-b border-white/10 shrink-0',
          collapsed && !isMobile ? 'px-2 gap-1' : 'px-3.5'
        )}
      >
        <div className="flex items-center gap-2.5 overflow-hidden">
          <div
            className={cn(
              'flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-teal-400 to-teal-600 text-white shadow-sm ring-1 ring-white/20',
              collapsed && !isMobile ? 'size-8' : 'size-9'
            )}
          >
            <Activity className={cn(collapsed && !isMobile ? 'size-4' : 'size-5')} />
          </div>
          {(!collapsed || isMobile) && (
            <div className="min-w-0">
              <p className="text-sm font-bold tracking-tight text-white truncate">
                MedCore HIMS
              </p>
              <p className="text-[10px] font-medium uppercase tracking-wider text-teal-300/90 truncate">
                Clinical Platform
              </p>
            </div>
          )}
        </div>
        {isMobile ? (
          <Button
            variant="ghost"
            size="icon-xs"
            onClick={onNavigate}
            aria-label="Close navigation menu"
            className="text-slate-300 hover:bg-white/10 hover:text-white"
          >
            <X className="size-4" />
          </Button>
        ) : (
          onToggleCollapse && (
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={onToggleCollapse}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="text-slate-300 hover:bg-white/10 hover:text-white"
            >
              {collapsed ? <ChevronRight className="size-4" /> : <ChevronLeft className="size-4" />}
            </Button>
          )
        )}
      </div>

      {/* Navigation */}
      <nav
        className="flex-1 overflow-y-auto sidebar-scroll px-2.5 py-2.5 flex flex-col gap-2.5"
        aria-label="Main Navigation"
      >
        {visibleGroups.map((group, groupIdx) => (
          <div key={group.heading} className="flex flex-col gap-0.5">
            {collapsed && !isMobile ? (
              groupIdx > 0 && <div className="my-1 mx-2 border-t border-white/10" />
            ) : (
              <p className="px-2.5 pb-0.5 text-[10px] font-semibold uppercase tracking-widest text-slate-400/80">
                {group.heading}
              </p>
            )}
            {group.items.map((item) => {
              const Icon = item.icon;
              const link = (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    cn(
                      'group relative flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition-all duration-150',
                      isActive
                        ? 'bg-teal-500/18 text-teal-200 shadow-xs ring-1 ring-teal-400/25'
                        : 'text-slate-300/90 hover:bg-white/8 hover:text-white',
                      collapsed && !isMobile && 'justify-center px-2'
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive && (!collapsed || isMobile) && (
                        <span className="absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded-r bg-teal-400" />
                      )}
                      <Icon
                        className={cn(
                          'size-4 shrink-0 transition-colors',
                          isActive ? 'text-teal-300' : 'text-slate-400 group-hover:text-white'
                        )}
                      />
                      {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
                    </>
                  )}
                </NavLink>
              );

              if (collapsed && !isMobile) {
                return (
                  <Tooltip key={item.to} delayDuration={120}>
                    <TooltipTrigger asChild>{link}</TooltipTrigger>
                    <TooltipContent side="right" className="font-medium">
                      {item.label}
                    </TooltipContent>
                  </Tooltip>
                );
              }
              return link;
            })}
          </div>
        ))}
      </nav>

      {/* Footer / Logout */}
      <div className="border-t border-white/10 p-2.5 flex flex-col gap-1.5 shrink-0 bg-[#081626]/60">
        {(!collapsed || isMobile) && user && (
          <div className="rounded-lg bg-white/5 border border-white/10 px-2.5 py-2 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white truncate">{user.name}</p>
              <p className="text-[10px] font-medium uppercase tracking-wider text-teal-300 truncate">
                {user.role}
              </p>
            </div>
            <span className="size-2 rounded-full bg-emerald-400 shrink-0 ring-4 ring-emerald-400/15" />
          </div>
        )}
        <Button
          variant="ghost"
          size="sm"
          onClick={handleLogout}
          className={cn(
            'w-full justify-start gap-2.5 text-rose-200/90 hover:bg-rose-500/15 hover:text-rose-100 h-8',
            collapsed && !isMobile && 'justify-center px-2'
          )}
        >
          <LogOut className="size-4 shrink-0" />
          {(!collapsed || isMobile) && <span className="text-xs font-medium">Logout</span>}
        </Button>
      </div>
    </aside>
  );
}
