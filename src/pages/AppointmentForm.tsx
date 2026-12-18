import { useCallback, useEffect, useMemo, useState } from 'react';
import { Loader2, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { Modal } from '@/components/ui/Modal';
import { Field, inputClass, btnPrimary, btnSecondary, ErrorBanner } from '@/components/ui/forms';
import { useAuth } from '@/context/AuthContext';
import type { Appointment, Doctor, DoctorSchedule, DoctorTimeOff, Patient, ToothRecord } from '@/lib/types';
import { TREATMENT_TYPES } from '@/lib/types';
import { toLocalInputValue, timeToMinutes } from '@/lib/datetime';

interface AppointmentFormProps {
  open: boolean;
  onClose: () => void;
  onSaved: (notify: { patientName: string; when: Date } | null) => void;
  editing?: Appointment | null;
  defaultStart?: Date | null;
  presetPatientId?: string | null;
}

interface Conflict {
  kind: 'appointment' | 'outside_hours' | 'time_off';
  message: string;
}

export default function AppointmentForm({ open, onClose, onSaved, editing, defaultStart, presetPatientId }: AppointmentFormProps) {
  const { user } = useAuth();
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [schedules, setSchedules] = useState<DoctorSchedule[]>([]);
  const [timeOff, setTimeOff] = useState<DoctorTimeOff[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [teeth, setTeeth] = useState<ToothRecord[]>([]);
  const [patientId, setPatientId] = useState(presetPatientId ?? '');
  const [doctorId, setDoctorId] = useState('');
  const [startAt, setStartAt] = useState('');
  const [duration, setDuration] = useState(30);
  const [treatmentType, setTreatmentType] = useState('Checkup');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    (async () => {
      setLoading(true);
      const [d, s, t, a, p] = await Promise.all([
        supabase.from('doctors').select('*').eq('is_active', true).order('full_name'),
        supabase.from('doctor_schedules').select('*'),
        supabase.from('doctor_time_off').select('*').gte('end_at', new Date().toISOString()),
        supabase
          .from('appointments')
          .select('*, patient:patients(*), doctor:doctors(*)')
          .in('status', ['scheduled'])
          .gte('start_at', new Date(Date.now() - 86400_000 * 30).toISOString()),
        supabase.from('patients').select('*').order('full_name'),
      ]);
      setDoctors((d.data as Doctor[]) ?? []);
      setSchedules((s.data as DoctorSchedule[]) ?? []);
      setTimeOff((t.data as DoctorTimeOff[]) ?? []);
      setAppointments((a.data as Appointment[]) ?? []);
      setPatients((p.data as Patient[]) ?? []);
      setPatientId(editing?.patient_id ?? presetPatientId ?? '');
      setDoctorId(editing?.doctor_id ?? '');
      setStartAt(toLocalInputValue(editing ? new Date(editing.start_at) : defaultStart ?? new Date(Date.now() + 3600_000)));
      setDuration(editing?.duration_minutes ?? 30);
      setTreatmentType(editing?.treatment_type ?? 'Checkup');
      setNotes(editing?.notes ?? '');
      setLoading(false);
    })();
  }, [open, editing, defaultStart, presetPatientId]);

  // Load tooth chart of selected patient for the dentist's reference
  useEffect(() => {
    if (!patientId) {
      setTeeth([]);
      return;
    }
    supabase
      .from('tooth_records')
      .select('*')
      .eq('patient_id', patientId)
      .then(({ data }) => setTeeth((data as ToothRecord[]) ?? []));
  }, [patientId]);

  const startDate = useMemo(() => (startAt ? new Date(startAt) : null), [startAt]);
  const endDate = useMemo(
    () => (startDate ? new Date(startDate.getTime() + duration * 60_000) : null),
    [startDate, duration]
  );

  const conflicts = useMemo((): Conflict[] => {
    const out: Conflict[] = [];
    if (!doctorId || !startDate || !endDate) return out;

    for (const t of timeOff) {
      if (t.doctor_id !== doctorId) continue;
      if (startDate < new Date(t.end_at) && endDate > new Date(t.start_at)) {
        out.push({ kind: 'time_off', message: `Doctor is off: ${t.reason} until ${new Date(t.end_at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}.` });
      }
    }

    const daySchedule = schedules.filter((s) => s.doctor_id === doctorId && s.day_of_week === startDate.getDay());
    if (daySchedule.length === 0) {
      out.push({ kind: 'outside_hours', message: 'Doctor has no working hours on this day.' });
    } else {
      const startMin = startDate.getHours() * 60 + startDate.getMinutes();
      const endMin = startMin + duration;
      const within = daySchedule.some(
        (s) => startMin >= timeToMinutes(s.start_time) && endMin <= timeToMinutes(s.end_time)
      );
      if (!within) {
        out.push({
          kind: 'outside_hours',
          message: `Outside working hours: ${daySchedule.map((s) => `${s.start_time.slice(0, 5)}–${s.end_time.slice(0, 5)}`).join(', ')}.`,
        });
      }
    }

    const overlapping = appointments.filter(
      (a) =>
        a.doctor_id === doctorId &&
        a.id !== editing?.id &&
        startDate < new Date(new Date(a.start_at).getTime() + a.duration_minutes * 60_000) &&
        endDate > new Date(a.start_at)
    );
    for (const a of overlapping) {
      out.push({
        kind: 'appointment',
        message: `Conflicts with ${a.patient?.full_name ?? 'another patient'} at ${new Date(a.start_at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}.`,
      });
    }
    return out;
  }, [doctorId, startDate, endDate, duration, timeOff, schedules, appointments, editing]);

  const patient = patients.find((p) => p.id === patientId);
  const blocking = conflicts.filter((c) => c.kind === 'appointment');
  const warnings = conflicts.filter((c) => c.kind !== 'appointment');

  const save = useCallback(async () => {
    if (!patientId || !doctorId || !startDate) {
      setError('Please pick a patient, doctor, and time.');
      return;
    }
    if (blocking.length > 0) return;
    setSaving(true);
    setError(null);
    const payload = {
      patient_id: patientId,
      doctor_id: doctorId,
      start_at: startDate.toISOString(),
      duration_minutes: duration,
      treatment_type: treatmentType,
      notes: notes || null,
      status: editing?.status ?? 'scheduled',
    };
    let err;
    if (editing) {
      ({ error: err } = await supabase.from('appointments').update(payload).eq('id', editing.id));
    } else {
      ({ error: err } = await supabase.from('appointments').insert({ ...payload, created_by: user?.id }));
    }
    setSaving(false);
    if (err) {
      setError(err.message);
      return;
    }
    // Create a reminder notification for the staff member who booked it
    if (!editing && user) {
      await supabase.from('notifications').insert({
        user_id: user.id,
        kind: 'appointment',
        title: 'Appointment booked',
        message: `${patient?.full_name ?? 'Patient'} — ${treatmentType} on ${startDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} at ${startDate.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}.`,
        link: `/appointments`,
      });
    }
    onSaved(editing ? null : { patientName: patient?.full_name ?? 'Patient', when: startDate });
  }, [patientId, doctorId, startDate, duration, treatmentType, notes, blocking.length, editing, user, patient, onSaved]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Edit appointment' : 'Book appointment'}
      subtitle={editing ? 'Update the details below.' : 'Availability is checked against the doctor\'s schedule.'}
      wide
    >
      {loading ? (
        <div className="flex justify-center py-10">
          <Loader2 className="w-6 h-6 animate-spin text-teal-600" />
        </div>
      ) : (
        <div className="space-y-4">
          {doctors.length === 0 && <ErrorBanner message="No active doctors. Add a doctor first." />}
          {patients.length === 0 && <ErrorBanner message="No patients yet. Add a patient first." />}

          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Patient" required>
              <select className={inputClass} value={patientId} onChange={(e) => setPatientId(e.target.value)}>
                <option value="">Select patient…</option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>{p.full_name}</option>
                ))}
              </select>
            </Field>
            <Field label="Doctor" required>
              <select className={inputClass} value={doctorId} onChange={(e) => setDoctorId(e.target.value)}>
                <option value="">Select doctor…</option>
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>{d.full_name} — {d.specialty}</option>
                ))}
              </select>
            </Field>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <Field label="Date & time" required>
              <input type="datetime-local" className={inputClass} value={startAt} onChange={(e) => setStartAt(e.target.value)} />
            </Field>
            <Field label="Duration">
              <select className={inputClass} value={duration} onChange={(e) => setDuration(Number(e.target.value))}>
                {[15, 30, 45, 60, 90, 120].map((m) => (
                  <option key={m} value={m}>{m} minutes</option>
                ))}
              </select>
            </Field>
            <Field label="Treatment type">
              <select className={inputClass} value={treatmentType} onChange={(e) => setTreatmentType(e.target.value)}>
                {TREATMENT_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </Field>
          </div>

          <Field label="Notes">
            <textarea className={inputClass} rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Reason for visit, special instructions…" />
          </Field>

          {/* Medical alert banner */}
          {patient && (patient.allergies || patient.medical_warnings) && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-800 flex gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold">Medical alert:</span>{' '}
                {patient.allergies && <span>Allergies: {patient.allergies}. </span>}
                {patient.medical_warnings && <span>{patient.medical_warnings}</span>}
              </div>
            </div>
          )}

          {/* Tooth chart summary */}
          {teeth.length > 0 && (
            <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1.5">Tooth chart notes</p>
              <div className="flex flex-wrap gap-1.5">
                {teeth.map((t) => (
                  <span key={t.id} className="text-xs bg-white border border-slate-200 rounded-lg px-2 py-1">
                    <span className="font-semibold">#{t.tooth_number}</span> {t.condition.replace('_', ' ')}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Conflicts */}
          {blocking.length > 0 && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 space-y-1.5">
              {blocking.map((c, i) => (
                <p key={i} className="text-sm text-rose-700 font-medium flex gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" /> {c.message}
                </p>
              ))}
            </div>
          )}
          {warnings.length > 0 && (
            <div className="rounded-xl bg-amber-50 border border-amber-100 px-4 py-3 space-y-1.5">
              {warnings.map((c, i) => (
                <p key={i} className="text-sm text-amber-700 flex gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" /> {c.message}
                </p>
              ))}
            </div>
          )}
          {conflicts.length === 0 && doctorId && startDate && (
            <p className="rounded-xl bg-emerald-50 border border-emerald-100 px-4 py-3 text-sm text-emerald-700 flex gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" /> Time slot is available.
            </p>
          )}

          {error && <ErrorBanner message={error} />}

          <div className="flex justify-end gap-2 pt-1">
            <button className={btnSecondary} onClick={onClose}>Cancel</button>
            <button className={btnPrimary} onClick={save} disabled={saving || blocking.length > 0 || !patientId || !doctorId}>
              {saving && <Loader2 className="w-4 h-4 animate-spin" />} {editing ? 'Save changes' : 'Book appointment'}
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
