import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Loader2, CalendarDays, List, XCircle, Ban, UserX, CheckCircle2, Pencil, DollarSign } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { Modal } from '@/components/ui/Modal';
import { Field, inputClass, btnPrimary, btnSecondary, ErrorBanner } from '@/components/ui/forms';
import AppointmentForm from '@/pages/AppointmentForm';
import type { Appointment, Doctor } from '@/lib/types';
import { formatTime, formatDate, isSameDay, startOfWeek, addDays, startOfDay, endOfDay } from '@/lib/datetime';

type ViewMode = 'day' | 'week' | 'list';

const STATUS_STYLE: Record<string, { chip: string; label: string }> = {
  scheduled: { chip: 'bg-teal-50 text-teal-700 border-teal-200', label: 'Scheduled' },
  completed: { chip: 'bg-emerald-50 text-emerald-700 border-emerald-200', label: 'Completed' },
  cancelled: { chip: 'bg-rose-50 text-rose-700 border-rose-200', label: 'Cancelled' },
  no_show: { chip: 'bg-slate-100 text-slate-500 border-slate-200', label: 'No-show' },
};

interface AppointmentsPageProps {
  bookingOpen: boolean;
  onCloseBooking: () => void;
  presetPatientId?: string | null;
}

export default function AppointmentsPage({ bookingOpen, onCloseBooking, presetPatientId }: AppointmentsPageProps) {
  const [view, setView] = useState<ViewMode>('day');
  const [cursor, setCursor] = useState(startOfDay(new Date()));
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [doctorFilter, setDoctorFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [completing, setCompleting] = useState<Appointment | null>(null);
  const [editing, setEditing] = useState<Appointment | null>(null);
  const [cancelling, setCancelling] = useState<Appointment | null>(null);
  const [localBooking, setLocalBooking] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [justBooked, setJustBooked] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from('appointments')
      .select('*, patient:patients(*), doctor:doctors(*)')
      .order('start_at');
    setAppointments((data as Appointment[]) ?? []);
    const d = await supabase.from('doctors').select('*').eq('is_active', true).order('full_name');
    setDoctors((d.data as Doctor[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(
    () =>
      appointments.filter(
        (a) =>
          (doctorFilter === 'all' || a.doctor_id === doctorFilter) &&
          (statusFilter === 'all' || a.status === statusFilter)
      ),
    [appointments, doctorFilter, statusFilter]
  );

  const rangeDays = useMemo((): Date[] => {
    if (view === 'day') return [cursor];
    if (view === 'week') {
      const ws = startOfWeek(cursor);
      return Array.from({ length: 7 }, (_, i) => addDays(ws, i));
    }
    return [];
  }, [view, cursor]);

  const ranged = useMemo(() => {
    if (view === 'list') {
      return filtered.filter((a) => new Date(a.start_at) >= startOfDay(new Date()));
    }
    return filtered.filter((a) => rangeDays.some((d) => isSameDay(new Date(a.start_at), d)));
  }, [filtered, view, rangeDays]);

  const shift = (dir: number) => {
    if (view === 'day') setCursor((c) => addDays(c, dir));
    else if (view === 'week') setCursor((c) => addDays(c, dir * 7));
    else setCursor((c) => addDays(c, dir * 30));
  };

  const setStatus = async (appt: Appointment, status: 'cancelled' | 'no_show', reason?: string) => {
    setError(null);
    const { error: err } = await supabase
      .from('appointments')
      .update({ status, cancel_reason: reason ?? null, updated_at: new Date().toISOString() })
      .eq('id', appt.id);
    if (err) setError(err.message);
    load();
  };

  const completeAppointment = async (procedureName: string, cost: string, tooth: string, notes: string) => {
    if (!completing) return;
    setError(null);
    const { error: err } = await supabase.from('appointments').update({ status: 'completed', updated_at: new Date().toISOString() }).eq('id', completing.id);
    if (err) {
      setError(err.message);
      return;
    }
    const { error: terr } = await supabase.from('treatments').insert({
      patient_id: completing.patient_id,
      appointment_id: completing.id,
      doctor_id: completing.doctor_id,
      procedure_name: procedureName || completing.treatment_type,
      tooth_number: tooth ? Number(tooth) : null,
      notes: notes || null,
      cost: cost ? Number(cost) : null,
      performed_at: completing.start_at,
    });
    if (terr) {
      setError(terr.message);
      return;
    }
    setCompleting(null);
    load();
  };

  const rangeLabel =
    view === 'day'
      ? formatDate(cursor)
      : view === 'week'
      ? `${startOfWeek(cursor).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – ${addDays(startOfWeek(cursor), 6).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`
      : 'Upcoming';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Appointments</h1>
          <p className="text-slate-500 mt-1">Book, reschedule and track every visit.</p>
        </div>
        <button
          onClick={() => {
            setEditing(null);
            setLocalBooking(true);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-teal-700 transition"
        >
          <Plus className="w-4 h-4" /> New appointment
        </button>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex rounded-xl bg-white border border-slate-200 p-1">
          {([['day', 'Day'], ['week', 'Week'], ['list', 'List']] as [ViewMode, string][]).map(([v, label]) => (
            <button
              key={v}
              onClick={() => setView(v)}
              className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition flex items-center gap-1.5 ${
                view === v ? 'bg-teal-600 text-white shadow-sm' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {v === 'list' ? <List className="w-4 h-4" /> : <CalendarDays className="w-4 h-4" />} {label}
            </button>
          ))}
        </div>

        {view !== 'list' && (
          <div className="flex items-center gap-1">
            <button onClick={() => shift(-1)} className="p-2 rounded-xl bg-white border border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition" aria-label="Previous">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button onClick={() => setCursor(startOfDay(new Date()))} className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-sm font-medium text-slate-600 hover:bg-slate-50 transition">
              Today
            </button>
            <button onClick={() => shift(1)} className="p-2 rounded-xl bg-white border border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition" aria-label="Next">
              <ChevronRight className="w-4 h-4" />
            </button>
            <span className="ml-2 text-sm font-semibold text-slate-700">{rangeLabel}</span>
          </div>
        )}

        <div className="flex-1" />
        <select className={`${inputClass} w-auto`} value={doctorFilter} onChange={(e) => setDoctorFilter(e.target.value)}>
          <option value="all">All doctors</option>
          {doctors.map((d) => (
            <option key={d.id} value={d.id}>{d.full_name}</option>
          ))}
        </select>
        <select className={`${inputClass} w-auto`} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="all">All statuses</option>
          <option value="scheduled">Scheduled</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
          <option value="no_show">No-show</option>
        </select>
      </div>

      {error && <ErrorBanner message={error} />}
      {justBooked && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-100 px-4 py-3 text-sm text-emerald-700 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> {justBooked}
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="w-6 h-6 animate-spin text-teal-600" />
        </div>
      ) : (
        <>
          {/* Day view */}
          {view === 'day' && <DayView appts={ranged} onEdit={setEditing} onComplete={setCompleting} onCancel={setCancelling} onNoShow={(a) => setStatus(a, 'no_show')} />}

          {/* Week view */}
          {view === 'week' && <WeekView days={rangeDays} appts={ranged} onEdit={setEditing} onComplete={setCompleting} onCancel={setCancelling} onNoShow={(a) => setStatus(a, 'no_show')} />}

          {/* List view */}
          {view === 'list' && (
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm divide-y divide-slate-50">
              {ranged.length === 0 && <p className="px-6 py-10 text-center text-sm text-slate-400">No upcoming appointments.</p>}
              {ranged.map((a) => (
                <AppointmentRow key={a.id} appt={a} onEdit={setEditing} onComplete={setCompleting} onCancel={setCancelling} onNoShow={() => setStatus(a, 'no_show')} />
              ))}
            </div>
          )}
        </>
      )}

      <AppointmentForm
        open={bookingOpen || localBooking || !!editing}
        editing={editing}
        presetPatientId={presetPatientId}
        onClose={() => {
          setEditing(null);
          setLocalBooking(false);
          onCloseBooking();
        }}
        onSaved={(notify) => {
          setEditing(null);
          setLocalBooking(false);
          onCloseBooking();
          if (notify) {
            setJustBooked(`Booked ${notify.patientName} for ${formatDate(notify.when)} at ${formatTime(notify.when)}.`);
          }
          load();
        }}
      />

      {/* Complete dialog */}
      <CompleteModal appt={completing} onClose={() => setCompleting(null)} onConfirm={completeAppointment} />

      {/* Cancel dialog */}
      <Modal open={!!cancelling} onClose={() => setCancelling(null)} title="Cancel appointment" subtitle={cancelling ? `${cancelling.patient?.full_name} — ${formatDate(new Date(cancelling.start_at))} ${formatTime(new Date(cancelling.start_at))}` : ''}>
        <div className="space-y-4">
          <Field label="Reason (recorded with the appointment)">
            <select className={inputClass} value={cancelReason} onChange={(e) => setCancelReason(e.target.value)}>
              <option value="">Select reason…</option>
              <option>Patient requested</option>
              <option>Doctor unavailable</option>
              <option>Emergency case took priority</option>
              <option>Weather / clinic closed</option>
              <option>Other</option>
            </select>
          </Field>
          <div className="flex justify-end gap-2">
            <button className={btnSecondary} onClick={() => setCancelling(null)}>Keep appointment</button>
            <button
              className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 transition"
              onClick={() => {
                if (cancelling) setStatus(cancelling, 'cancelled', cancelReason || 'Other');
                setCancelling(null);
                setCancelReason('');
              }}
            >
              <Ban className="w-4 h-4" /> Cancel appointment
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

interface RowActions {
  onEdit: (a: Appointment) => void;
  onComplete: (a: Appointment) => void;
  onCancel: (a: Appointment) => void;
  onNoShow: (a: Appointment) => void;
}

function StatusChip({ status }: { status: string }) {
  const s = STATUS_STYLE[status] ?? STATUS_STYLE.scheduled;
  return <span className={`shrink-0 text-xs font-semibold rounded-full px-2.5 py-1 border ${s.chip}`}>{s.label}</span>;
}

function ActionButtons({ appt, onEdit, onComplete, onCancel, onNoShow, compact }: RowActions & { appt: Appointment; compact?: boolean }) {
  if (appt.status !== 'scheduled') {
    return (
      <button onClick={() => onEdit(appt)} className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition" aria-label="Edit">
        <Pencil className="w-4 h-4" />
      </button>
    );
  }
  return (
    <div className="flex items-center gap-1">
      <button onClick={() => onComplete(appt)} className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 rounded-lg px-2.5 py-1.5 transition" title="Mark completed">
        <CheckCircle2 className="w-4 h-4" /> {!compact && 'Complete'}
      </button>
      <button onClick={() => onEdit(appt)} className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition" aria-label="Reschedule">
        <Pencil className="w-4 h-4" />
      </button>
      <button onClick={() => onCancel(appt)} className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition" aria-label="Cancel">
        <XCircle className="w-4 h-4" />
      </button>
      <button onClick={() => onNoShow(appt)} className="p-2 rounded-lg text-slate-400 hover:text-amber-600 hover:bg-amber-50 transition" aria-label="Mark no-show">
        <UserX className="w-4 h-4" />
      </button>
    </div>
  );
}

function AppointmentRow({ appt, onEdit, onComplete, onCancel, onNoShow }: RowActions & { appt: Appointment }) {
  const d = new Date(appt.start_at);
  return (
    <div className="px-6 py-4 flex flex-wrap items-center gap-4">
      <div className="w-24 shrink-0">
        <p className="text-sm font-bold text-slate-900">{formatTime(d)}</p>
        <p className="text-xs text-slate-400">{d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} · {appt.duration_minutes} min</p>
      </div>
      <div className="w-1 h-9 rounded-full shrink-0" style={{ backgroundColor: appt.doctor?.color ?? '#0d9488' }} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-slate-900 truncate">{appt.patient?.full_name ?? 'Unknown'}</p>
        <p className="text-sm text-slate-500 truncate">
          {appt.treatment_type} · {appt.doctor?.full_name ?? 'Unassigned'}
          {appt.notes ? ` — ${appt.notes}` : ''}
          {appt.cancel_reason ? ` (${appt.cancel_reason})` : ''}
        </p>
      </div>
      <StatusChip status={appt.status} />
      <ActionButtons appt={appt} onEdit={onEdit} onComplete={onComplete} onCancel={onCancel} onNoShow={onNoShow} />
    </div>
  );
}

function DayView({ appts, ...actions }: { appts: Appointment[] } & RowActions) {
  const sorted = [...appts].sort((a, b) => (new Date(a.start_at) > new Date(b.start_at) ? 1 : -1));
  if (sorted.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-12 text-center">
        <CalendarDays className="w-10 h-10 text-slate-200 mx-auto mb-3" />
        <p className="text-sm text-slate-500">No appointments this day.</p>
      </div>
    );
  }
  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm divide-y divide-slate-50">
      {sorted.map((a) => (
        <AppointmentRow key={a.id} appt={a} {...actions} />
      ))}
    </div>
  );
}

function WeekView({ days, appts, ...actions }: { days: Date[]; appts: Appointment[] } & RowActions) {
  const hours = Array.from({ length: 12 }, (_, i) => i + 8); // 8:00 – 19:00
  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
      <div className="overflow-x-auto">
        <div className="min-w-[760px]">
          <div className="grid" style={{ gridTemplateColumns: '70px repeat(7, 1fr)' }}>
            <div className="border-b border-slate-100" />
            {days.map((d) => (
              <div key={d.toISOString()} className={`border-b border-slate-100 px-2 py-2.5 text-center ${isSameDay(d, new Date()) ? 'bg-teal-50/60' : ''}`}>
                <p className="text-xs text-slate-400 uppercase">{d.toLocaleDateString('en-US', { weekday: 'short' })}</p>
                <p className={`text-sm font-bold ${isSameDay(d, new Date()) ? 'text-teal-700' : 'text-slate-900'}`}>{d.getDate()}</p>
              </div>
            ))}
            {hours.map((h) => (
              <div key={h} className="contents">
                <div className="border-t border-slate-50 px-2 py-1 text-[10px] text-slate-400 text-right pr-2">
                  {h > 12 ? `${h - 12} PM` : `${h} AM`}
                </div>
                {days.map((d) => {
                  const cell = appts.filter((a) => {
                    const ad = new Date(a.start_at);
                    return isSameDay(ad, d) && ad.getHours() === h;
                  });
                  return (
                    <div key={`${d.toISOString()}-${h}`} className="border-t border-slate-50 border-l border-l-slate-50 min-h-[44px] p-1 space-y-1">
                      {cell.map((a) => (
                        <button
                          key={a.id}
                          onClick={() => actions.onEdit(a)}
                          className="w-full text-left rounded-lg px-2 py-1.5 text-[11px] leading-tight text-white shadow-sm hover:opacity-90 transition"
                          style={{ backgroundColor: a.doctor?.color ?? '#0d9488' }}
                        >
                          <span className="font-bold block truncate">{formatTime(new Date(a.start_at))} {a.patient?.full_name ?? ''}</span>
                          <span className="opacity-90 block truncate">{a.treatment_type}</span>
                        </button>
                      ))}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function CompleteModal({
  appt,
  onClose,
  onConfirm,
}: {
  appt: Appointment | null;
  onClose: () => void;
  onConfirm: (procedure: string, cost: string, tooth: string, notes: string) => void;
}) {
  const [procedure, setProcedure] = useState('');
  const [cost, setCost] = useState('');
  const [tooth, setTooth] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (appt) {
      setProcedure(appt.treatment_type);
      setCost('');
      setTooth('');
      setNotes(appt.notes ?? '');
    }
  }, [appt]);

  return (
    <Modal
      open={!!appt}
      onClose={onClose}
      title="Complete appointment"
      subtitle={appt ? `${appt.patient?.full_name} — this visit will be added to the treatment history.` : ''}
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <Field label="Procedure" required>
            <input className={inputClass} value={procedure} onChange={(e) => setProcedure(e.target.value)} />
          </Field>
          <Field label="Tooth number" hint="Leave empty if not applicable.">
            <input type="number" min={1} max={32} className={inputClass} value={tooth} onChange={(e) => setTooth(e.target.value)} />
          </Field>
        </div>
        <Field label="Cost" hint="Optional — recorded in the history total.">
          <div className="relative">
            <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input type="number" min={0} step="0.01" className={`${inputClass} pl-9`} value={cost} onChange={(e) => setCost(e.target.value)} placeholder="0.00" />
          </div>
        </Field>
        <Field label="Clinical notes">
          <textarea className={inputClass} rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="What was done, materials used, follow-up…" />
        </Field>
        <div className="flex justify-end gap-2 pt-1">
          <button className={btnSecondary} onClick={onClose}>Not yet</button>
          <button
            className={btnPrimary}
            disabled={saving || !procedure.trim()}
            onClick={() => {
              setSaving(true);
              onConfirm(procedure, cost, tooth, notes);
            }}
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />} Complete & record
          </button>
        </div>
      </div>
    </Modal>
  );
}
