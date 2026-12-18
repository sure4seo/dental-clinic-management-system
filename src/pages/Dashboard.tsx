import { useMemo, useState, useEffect } from 'react';
import {
  CalendarClock,
  Users,
  Bell,
  Plus,
  UserPlus,
  CalendarDays,
  ArrowRight,
  Clock,
  AlertTriangle,
  Stethoscope,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import type { PageKey } from '@/components/Layout';
import type { Appointment, Doctor, Patient } from '@/lib/types';
import { formatTime, isSameDay, startOfDay, endOfDay, addDays, formatDateShort } from '@/lib/datetime';

interface DashboardProps {
  onNavigate: (page: PageKey) => void;
  onOpenPatient: (id: string) => void;
  onNewAppointment: () => void;
  onNewPatient: () => void;
}

export default function Dashboard({ onNavigate, onOpenPatient, onNewAppointment, onNewPatient }: DashboardProps) {
  const { profile } = useAuth();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      setLoading(true);
      const weekStart = startOfDay(new Date());
      const weekEnd = endOfDay(addDays(new Date(), 7));

      const [apptsRes, patientsRes, doctorsRes, notifRes] = await Promise.all([
        supabase
          .from('appointments')
          .select('*, patient:patients(*), doctor:doctors(*)')
          .gte('start_at', weekStart.toISOString())
          .lte('start_at', weekEnd.toISOString())
          .order('start_at'),
        supabase.from('patients').select('id, full_name, created_at, allergies, medical_warnings').order('created_at', { ascending: false }),
        supabase.from('doctors').select('id, full_name, specialty, is_active').eq('is_active', true),
        supabase.from('notifications').select('id, is_read').eq('is_read', false),
      ]);

      setAppointments((apptsRes.data as Appointment[]) ?? []);
      setPatients((patientsRes.data as Patient[]) ?? []);
      setDoctors((doctorsRes.data as Doctor[]) ?? []);
      setUnread(notifRes.data?.length ?? 0);
      setLoading(false);
    })();
  }, []);

  const today = new Date();
  const todayAppts = useMemo(
    () => appointments.filter((a) => isSameDay(new Date(a.start_at), today) && a.status === 'scheduled'),
    [appointments]
  );
  const weekCount = appointments.filter((a) => a.status === 'scheduled').length;
  const warnings = patients.filter((p) => p.allergies || p.medical_warnings).length;

  const upcoming = todayAppts.slice(0, 5);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Good {today.getHours() < 12 ? 'morning' : today.getHours() < 18 ? 'afternoon' : 'evening'}, {profile?.full_name?.split(' ')[0] ?? 'there'}
          </h1>
          <p className="text-slate-500 mt-1">{formatDateShort(today) && today.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</p>
        </div>
        <div className="flex gap-2">
          <button onClick={onNewAppointment} className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-teal-700 transition">
            <Plus className="w-4 h-4" /> Book appointment
          </button>
          <button onClick={onNewPatient} className="inline-flex items-center gap-2 rounded-xl bg-white border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition">
            <UserPlus className="w-4 h-4" /> Add patient
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          icon={<CalendarClock className="w-5 h-5" />}
          label="Today's appointments"
          value={todayAppts.length}
          accent="bg-teal-50 text-teal-600"
          onClick={() => onNavigate('appointments')}
        />
        <StatCard
          icon={<CalendarDays className="w-5 h-5" />}
          label="Next 7 days"
          value={weekCount}
          accent="bg-sky-50 text-sky-600"
          onClick={() => onNavigate('appointments')}
        />
        <StatCard
          icon={<Users className="w-5 h-5" />}
          label="Total patients"
          value={patients.length}
          accent="bg-indigo-50 text-indigo-600"
          onClick={() => onNavigate('patients')}
        />
        <StatCard
          icon={<Bell className="w-5 h-5" />}
          label="Unread notifications"
          value={unread}
          accent="bg-amber-50 text-amber-600"
        />
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Today's schedule */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-100 shadow-sm">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="font-semibold text-slate-900">Today's schedule</h2>
            <button onClick={() => onNavigate('appointments')} className="text-sm font-medium text-teal-700 hover:text-teal-800 flex items-center gap-1">
              View all <ArrowRight className="w-4 h-4" />
            </button>
          </div>
          <div className="divide-y divide-slate-50">
            {loading && <p className="px-6 py-8 text-sm text-slate-400">Loading…</p>}
            {!loading && upcoming.length === 0 && (
              <div className="px-6 py-10 text-center">
                <CalendarClock className="w-10 h-10 text-slate-200 mx-auto mb-3" />
                <p className="text-sm text-slate-500">No appointments scheduled for today.</p>
              </div>
            )}
            {upcoming.map((a) => (
              <button
                key={a.id}
                onClick={() => a.patient && onOpenPatient(a.patient.id)}
                className="w-full px-6 py-4 flex items-center gap-4 hover:bg-slate-50 transition text-left"
              >
                <div
                  className="w-1 h-10 rounded-full shrink-0"
                  style={{ backgroundColor: a.doctor?.color ?? '#0d9488' }}
                />
                <div className="w-20 shrink-0">
                  <p className="text-sm font-bold text-slate-900">{formatTime(new Date(a.start_at))}</p>
                  <p className="text-xs text-slate-400">{a.duration_minutes} min</p>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-900 truncate">{a.patient?.full_name ?? 'Unknown patient'}</p>
                  <p className="text-sm text-slate-500 truncate">
                    {a.treatment_type} · {a.doctor?.full_name ?? 'Unassigned'}
                  </p>
                </div>
                <span className="shrink-0 inline-flex items-center gap-1 text-xs font-medium text-slate-500 bg-slate-100 rounded-full px-2.5 py-1">
                  <Clock className="w-3 h-3" /> {a.status === 'scheduled' ? 'Upcoming' : a.status}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Side column */}
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
            <h2 className="font-semibold text-slate-900 mb-4">Clinic at a glance</h2>
            <div className="space-y-3">
              <MiniRow
                icon={<Stethoscope className="w-4 h-4" />}
                label="Active doctors"
                value={doctors.length}
                onClick={() => onNavigate('doctors')}
              />
              <MiniRow
                icon={<CalendarDays className="w-4 h-4" />}
                label="Weekly schedules"
                value="Manage"
                onClick={() => onNavigate('schedules')}
              />
              <MiniRow
                icon={<AlertTriangle className="w-4 h-4" />}
                label="Patients with medical alerts"
                value={warnings}
                onClick={() => onNavigate('patients')}
              />
            </div>
          </div>

          <div className="rounded-2xl bg-gradient-to-br from-teal-600 to-cyan-700 text-white p-6 shadow-sm">
            <h3 className="font-semibold">Quick tips</h3>
            <ul className="mt-3 space-y-2 text-sm text-teal-50/90 leading-relaxed">
              <li>• Mark appointments completed to add them to patient history.</li>
              <li>• Check the tooth chart before starting a procedure.</li>
              <li>• Block time off so bookings avoid vacations.</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  accent,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  accent: string;
  onClick?: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5 text-left hover:shadow-md hover:-translate-y-0.5 transition"
    >
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${accent}`}>{icon}</div>
      <p className="mt-4 text-3xl font-bold text-slate-900">{value}</p>
      <p className="text-sm text-slate-500 mt-0.5">{label}</p>
    </button>
  );
}

function MiniRow({
  icon,
  label,
  value,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  value: number | string;
  onClick?: () => void;
}) {
  return (
    <button onClick={onClick} className="w-full flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-slate-50 transition text-left">
      <span className="text-slate-400">{icon}</span>
      <span className="text-sm text-slate-600 flex-1">{label}</span>
      <span className="text-sm font-semibold text-slate-900">{value}</span>
    </button>
  );
}
