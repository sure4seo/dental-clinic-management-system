import { useState, type ReactNode } from 'react';
import {
  LayoutDashboard,
  CalendarClock,
  Users,
  Stethoscope,
  CalendarDays,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import NotificationsBell from '@/components/NotificationsBell';

export type PageKey = 'dashboard' | 'appointments' | 'patients' | 'patient-detail' | 'doctors' | 'schedules';

interface LayoutProps {
  page: PageKey;
  onNavigate: (page: PageKey) => void;
  children: ReactNode;
}

const NAV: { key: PageKey; label: string; icon: typeof LayoutDashboard }[] = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'appointments', label: 'Appointments', icon: CalendarClock },
  { key: 'patients', label: 'Patients', icon: Users },
  { key: 'doctors', label: 'Doctors', icon: Stethoscope },
  { key: 'schedules', label: 'Schedules', icon: CalendarDays },
];

export default function Layout({ page, onNavigate, children }: LayoutProps) {
  const { profile, signOut, user } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const activeKey: PageKey = page === 'patient-detail' ? 'patients' : page;

  const nav = (
    <nav className="flex-1 px-3 py-4 space-y-1">
      {NAV.map(({ key, label, icon: Icon }) => (
        <button
          key={key}
          onClick={() => {
            onNavigate(key);
            setMobileOpen(false);
          }}
          className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
            activeKey === key
              ? 'bg-teal-50 text-teal-800'
              : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Icon className={`w-5 h-5 ${activeKey === key ? 'text-teal-600' : 'text-slate-400'}`} />
          {label}
        </button>
      ))}
    </nav>
  );

  const brand = (
    <div className="flex items-center gap-3 px-5 h-16 border-b border-slate-100 shrink-0">
      <div className="w-9 h-9 rounded-xl bg-teal-600 flex items-center justify-center text-white">
        <Stethoscope className="w-5 h-5" />
      </div>
      <span className="font-bold text-slate-900 tracking-tight">BrightSmile Clinic</span>
    </div>
  );

  const footer = (
    <div className="px-3 py-4 border-t border-slate-100 shrink-0">
      <div className="flex items-center gap-3 px-2.5 py-2">
        <div className="w-9 h-9 rounded-full bg-teal-100 text-teal-700 flex items-center justify-center text-sm font-bold shrink-0">
          {profile?.full_name?.[0]?.toUpperCase() ?? user?.email?.[0]?.toUpperCase() ?? '?'}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-slate-900 truncate">{profile?.full_name ?? 'Staff member'}</p>
          <p className="text-xs text-slate-400 capitalize">{profile?.role ?? 'staff'}</p>
        </div>
        <button
          onClick={signOut}
          className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
          aria-label="Sign out"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Desktop sidebar */}
      <aside className="hidden md:flex fixed inset-y-0 left-0 w-64 bg-white border-r border-slate-100 flex-col">
        {brand}
        {nav}
        {footer}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="md:hidden fixed inset-0 z-50">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 bg-white flex flex-col animate-slide-in">
            <div className="flex items-center justify-between pr-3">
              {brand}
              <button onClick={() => setMobileOpen(false)} className="p-2 text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            {nav}
            {footer}
          </aside>
        </div>
      )}

      <div className="md:pl-64 flex flex-col min-h-screen">
        <header className="sticky top-0 z-40 h-16 bg-white/90 backdrop-blur border-b border-slate-100 flex items-center gap-3 px-4 md:px-8">
          <button
            onClick={() => setMobileOpen(true)}
            className="md:hidden p-2 -ml-2 rounded-lg text-slate-500 hover:bg-slate-100"
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex-1" />
          <NotificationsBell />
        </header>
        <main className="flex-1 p-4 md:p-8">{children}</main>
      </div>
    </div>
  );
}
