import { ChevronRight, LogOut, Menu, Settings, User as UserIcon } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ROLE_LABELS } from '@/config/permissions';
import { useAuth } from '@/context/AuthContext';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

const ROUTE_TITLES: Record<string, string> = {
  '/dashboard': 'Hospital Overview Dashboard',
  '/patients': 'Patient Registry',
  '/appointments': 'Appointment & OPD Schedule',
  '/doctors': 'Doctors & Clinical Directory',
  '/consultations': 'OPD Consultations',
  '/admissions': 'IPD Admissions',
  '/beds': 'Ward & Bed Management',
  '/billing': 'Billing & Charge Ledger',
  '/payments': 'Payment Transactions',
  '/discharge': 'Discharge & Bed Release',
  '/lab': 'Diagnostic Lab Queue',
  '/reports': 'Operational & Financial Reports',
  '/users': 'User & Access Management',
  '/settings': 'Hospital Settings',
};

function getInitials(name?: string): string {
  if (!name) return 'U';
  const cleaned = name
    .replace(/^(dr|mr|mrs|ms|prof)\.?\s+/i, '')
    .trim();
  const parts = (cleaned || name).split(/\s+/).filter(Boolean);
  return parts
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
}

export function Header({ onOpenMobileMenu }: { onOpenMobileMenu: () => void }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const segments = location.pathname.split('/').filter(Boolean);
  const basePath = `/${segments[0] ?? 'dashboard'}`;
  const pageTitle = ROUTE_TITLES[basePath] ?? 'HIMS Workspace';

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200/80 bg-white/90 backdrop-blur-md px-4 sm:px-6">
      <div className="flex items-center gap-3 min-w-0">
        <Button
          variant="outline"
          size="icon-sm"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="md:hidden shrink-0"
        >
          <Menu className="size-4" />
        </Button>

        <div className="min-w-0">
          <nav aria-label="Breadcrumb" className="hidden sm:flex items-center gap-1 text-xs text-muted-foreground">
            <Link to="/dashboard" className="hover:text-foreground transition-colors">
              HIMS
            </Link>
            {segments.map((seg, idx) => {
              const isLast = idx === segments.length - 1;
              const target = `/${segments.slice(0, idx + 1).join('/')}`;
              const label =
                idx === 0
                  ? seg.charAt(0).toUpperCase() + seg.slice(1)
                  : seg.length > 16
                    ? 'Details'
                    : seg;
              return (
                <span key={target} className="flex items-center gap-1">
                  <ChevronRight className="size-3" />
                  {isLast ? (
                    <span className="font-medium text-foreground">{label}</span>
                  ) : (
                    <Link to={target} className="hover:text-foreground transition-colors">
                      {label}
                    </Link>
                  )}
                </span>
              );
            })}
          </nav>
          <h1 className="text-base sm:text-lg font-bold text-foreground truncate">{pageTitle}</h1>
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        {user && (
          <Badge
            variant="secondary"
            className="hidden sm:inline-flex items-center gap-1.5 rounded-full font-semibold px-3 py-1 bg-teal-50 text-teal-800 border border-teal-200/80"
          >
            <span className="size-1.5 rounded-full bg-teal-500 animate-pulse" />
            {ROLE_LABELS[user.role] ?? user.role}
          </Badge>
        )}

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              className="flex items-center gap-2.5 px-2 h-10 rounded-full hover:bg-slate-100/80"
            >
              <Avatar className="size-8 ring-2 ring-slate-200">
                <AvatarFallback className="bg-gradient-to-br from-[#0f2942] to-teal-700 text-white text-xs font-bold">
                  {getInitials(user?.name)}
                </AvatarFallback>
              </Avatar>
              <div className="hidden sm:flex flex-col items-start text-left">
                <span className="text-sm font-semibold leading-none text-slate-900">{user?.name}</span>
                <span className="text-[11px] text-slate-500 mt-0.5">{user?.email}</span>
              </div>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel>
              <div className="flex flex-col gap-0.5">
                <span className="font-semibold">{user?.name}</span>
                <span className="text-xs font-normal text-muted-foreground">{user?.role}</span>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem onClick={() => navigate('/settings')}>
                <UserIcon />
                Profile & Settings
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => navigate('/settings')}>
                <Settings />
                Hospital Preferences
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleLogout} className="text-destructive focus:text-destructive">
              <LogOut />
              Logout
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
