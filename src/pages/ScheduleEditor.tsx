import { useCallback, useEffect, useMemo, useState } from 'react';
import { Loader2, Plus, Trash2, CalendarOff, AlertTriangle } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { Modal } from '@/components/ui/Modal';
import { Field, inputClass, btnPrimary, btnSecondary, ErrorBanner } from '@/components/ui/forms';
import type { Doctor, DoctorSchedule, DoctorTimeOff } from '@/lib/types';
import { DAY_NAMES } from '@/lib/types';

interface ScheduleEditorProps {
  doctorId: string | null;
  onClose: () => void;
}

export default function ScheduleEditor({ doctorId, onClose }: ScheduleEditorProps) {
  const [doctor, setDoctor] = useState<Doctor | null>(null);
  const [schedules, setSchedules] = useState<DoctorSchedule[]>([]);
  const [timeOff, setTimeOff] = useState<DoctorTimeOff[]>([]);
  const [loading, setLoading] = useState(true);
  const [addingSlot, setAddingSlot] = useState(false);
  const [slotForm, setSlotForm] = useState({ day_of_week: 1, start_time: '09:00', end_time: '17:00' });
  const [error, setError] = useState<string | null>(null);

  // time-off form
  const [offOpen, setOffOpen] = useState(false);
  const [offForm, setOffForm] = useState({ start_at: '', end_at: '', reason: 'Vacation' });
  const [offError, setOffError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!doctorId) return;
    setLoading(true);
    const [d, s, t] = await Promise.all([
      supabase.from('doctors').select('*').eq('id', doctorId).maybeSingle(),
      supabase.from('doctor_schedules').select('*').eq('doctor_id', doctorId).order('day_of_week').order('start_time'),
      supabase.from('doctor_time_off').select('*').eq('doctor_id', doctorId).gte('end_at', new Date().toISOString()).order('start_at'),
    ]);
    setDoctor((d.data as Doctor) ?? null);
    setSchedules((s.data as DoctorSchedule[]) ?? []);
    setTimeOff((t.data as DoctorTimeOff[]) ?? []);
    setLoading(false);
  }, [doctorId]);

  useEffect(() => {
    load();
  }, [load]);

  const overlapping = useMemo(() => {
    const start = slotForm.start_time;
    const end = slotForm.end_time;
    if (start >= end) return true;
    return schedules.some(
      (s) =>
        s.day_of_week === Number(slotForm.day_of_week) &&
        start < s.end_time.slice(0, 5) &&
        end > s.start_time.slice(0, 5)
    );
  }, [schedules, slotForm]);

  if (!doctorId) return null;

  const addSlot = async () => {
    if (overlapping) return;
    setError(null);
    const { error: err } = await supabase.from('doctor_schedules').insert({
      doctor_id: doctorId,
      day_of_week: Number(slotForm.day_of_week),
      start_time: `${slotForm.start_time}:00`,
      end_time: `${slotForm.end_time}:00`,
    });
    if (err) setError(err.message);
    else {
      setAddingSlot(false);
      load();
    }
  };

  const removeSlot = async (id: string) => {
    await supabase.from('doctor_schedules').delete().eq('id', id);
    load();
  };

  const addTimeOff = async () => {
    setOffError(null);
    if (!offForm.start_at || !offForm.end_at) {
      setOffError('Pick both start and end times.');
      return;
    }
    if (new Date(offForm.start_at) >= new Date(offForm.end_at)) {
      setOffError('End must be after start.');
      return;
    }
    const { error: err } = await supabase.from('doctor_time_off').insert({
      doctor_id: doctorId,
      start_at: new Date(offForm.start_at).toISOString(),
      end_at: new Date(offForm.end_at).toISOString(),
      reason: offForm.reason || 'Time off',
    });
    if (err) setOffError(err.message);
    else {
      setOffOpen(false);
      setOffForm({ start_at: '', end_at: '', reason: 'Vacation' });
      load();
    }
  };

  const removeTimeOff = async (id: string) => {
    await supabase.from('doctor_time_off').delete().eq('id', id);
    load();
  };

  return (
    <Modal open={!!doctorId} onClose={onClose} title={doctor ? `${doctor.full_name} — schedule` : 'Schedule'} subtitle="Weekly working hours and upcoming time off." wide>
      {loading ? (
        <div className="flex justify-center py-10">
          <Loader2 className="w-6 h-6 animate-spin text-teal-600" />
        </div>
      ) : (
        <div className="space-y-8">
          {/* Weekly hours */}
          <section>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold text-slate-900 text-sm uppercase tracking-wide">Weekly hours</h3>
              <button onClick={() => setAddingSlot((v) => !v)} className="text-sm font-semibold text-teal-700 hover:text-teal-800 inline-flex items-center gap-1">
                <Plus className="w-4 h-4" /> Add hours
              </button>
            </div>

            {addingSlot && (
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 mb-3">
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <Field label="Day">
                    <select className={inputClass} value={slotForm.day_of_week} onChange={(e) => setSlotForm({ ...slotForm, day_of_week: Number(e.target.value) })}>
                      {DAY_NAMES.map((d, i) => (
                        <option key={d} value={i}>{d}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="From">
                    <input type="time" className={inputClass} value={slotForm.start_time} onChange={(e) => setSlotForm({ ...slotForm, start_time: e.target.value })} />
                  </Field>
                  <Field label="To">
                    <input type="time" className={inputClass} value={slotForm.end_time} onChange={(e) => setSlotForm({ ...slotForm, end_time: e.target.value })} />
                  </Field>
                  <div className="flex items-end gap-2">
                    <button className={btnPrimary} onClick={addSlot} disabled={overlapping}>Add</button>
                    <button className={btnSecondary} onClick={() => setAddingSlot(false)}>Cancel</button>
                  </div>
                </div>
                {(slotForm.start_time >= slotForm.end_time) && (
                  <p className="text-xs text-rose-600 mt-2">End time must be after start time.</p>
                )}
                {slotForm.start_time < slotForm.end_time && overlapping && (
                  <p className="text-xs text-amber-600 mt-2 flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5" /> This overlaps an existing block of hours.
                  </p>
                )}
              </div>
            )}

            {error && <ErrorBanner message={error} />}

            {schedules.length === 0 ? (
              <p className="text-sm text-slate-400 italic py-2">No weekly hours set. Appointments cannot be booked outside these hours.</p>
            ) : (
              <div className="rounded-xl border border-slate-100 divide-y divide-slate-50">
                {DAY_NAMES.map((day, i) => {
                  const daySlots = schedules.filter((s) => s.day_of_week === i);
                  return (
                    <div key={day} className="flex items-center px-4 py-2.5">
                      <span className={`w-24 text-sm ${daySlots.length ? 'font-semibold text-slate-900' : 'text-slate-400'}`}>{day}</span>
                      <div className="flex-1 flex flex-wrap gap-2">
                        {daySlots.length === 0 && <span className="text-sm text-slate-300">Closed</span>}
                        {daySlots.map((s) => (
                          <span key={s.id} className="inline-flex items-center gap-1.5 text-xs bg-teal-50 text-teal-800 rounded-lg px-2.5 py-1 font-medium">
                            {s.start_time.slice(0, 5)}–{s.end_time.slice(0, 5)}
                            <button onClick={() => removeSlot(s.id)} className="text-teal-400 hover:text-rose-600" aria-label="Remove hours">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Time off */}
          <section>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold text-slate-900 text-sm uppercase tracking-wide">Upcoming time off</h3>
              <button onClick={() => setOffOpen((v) => !v)} className="text-sm font-semibold text-teal-700 hover:text-teal-800 inline-flex items-center gap-1">
                <Plus className="w-4 h-4" /> Block time
              </button>
            </div>

            {offOpen && (
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 mb-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Field label="Starts">
                    <input type="datetime-local" className={inputClass} value={offForm.start_at} onChange={(e) => setOffForm({ ...offForm, start_at: e.target.value })} />
                  </Field>
                  <Field label="Ends">
                    <input type="datetime-local" className={inputClass} value={offForm.end_at} onChange={(e) => setOffForm({ ...offForm, end_at: e.target.value })} />
                  </Field>
                </div>
                <div className="mt-3">
                  <Field label="Reason">
                    <select className={inputClass} value={offForm.reason} onChange={(e) => setOffForm({ ...offForm, reason: e.target.value })}>
                      {['Vacation', 'Training', 'Conference', 'Sick leave', 'Personal', 'Other'].map((r) => (
                        <option key={r} value={r}>{r}</option>
                      ))}
                    </select>
                  </Field>
                </div>
                {offError && <div className="mt-3"><ErrorBanner message={offError} /></div>}
                <div className="flex justify-end gap-2 mt-4">
                  <button className={btnSecondary} onClick={() => setOffOpen(false)}>Cancel</button>
                  <button className={btnPrimary} onClick={addTimeOff}>Block time</button>
                </div>
              </div>
            )}

            {timeOff.length === 0 ? (
              <p className="text-sm text-slate-400 italic py-2">No upcoming time off.</p>
            ) : (
              <div className="space-y-2">
                {timeOff.map((t) => (
                  <div key={t.id} className="flex items-center gap-3 rounded-xl border border-amber-100 bg-amber-50/60 px-4 py-3">
                    <CalendarOff className="w-4 h-4 text-amber-600 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-900">{t.reason}</p>
                      <p className="text-xs text-slate-500">
                        {new Date(t.start_at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
                        {' — '}
                        {new Date(t.end_at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
                      </p>
                    </div>
                    <button onClick={() => removeTimeOff(t.id)} className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-white transition" aria-label="Remove time off">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </Modal>
  );
}
