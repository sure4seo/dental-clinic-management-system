import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Phone, Mail, MapPin, AlertTriangle, ShieldCheck, Pencil, CalendarClock, StickyNote, Loader2, Plus } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { Modal } from '@/components/ui/Modal';
import { Field, inputClass, btnPrimary, btnSecondary, ErrorBanner } from '@/components/ui/forms';
import DentalChart from '@/components/DentalChart';
import type { Appointment, Doctor, Patient, Treatment, ToothRecord } from '@/lib/types';
import { ageFromDob, formatTime } from '@/lib/datetime';

interface PatientDetailProps {
  patientId: string;
  onBack: () => void;
}

export default function PatientDetail({ patientId, onBack }: PatientDetailProps) {
  const [patient, setPatient] = useState<Patient | null>(null);
  const [teeth, setTeeth] = useState<ToothRecord[]>([]);
  const [treatments, setTreatments] = useState<Treatment[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const [p, t, tr, ap] = await Promise.all([
      supabase.from('patients').select('*').eq('id', patientId).maybeSingle(),
      supabase.from('tooth_records').select('*').eq('patient_id', patientId).order('tooth_number'),
      supabase
        .from('treatments')
        .select('*, doctor:doctors(*)')
        .eq('patient_id', patientId)
        .order('performed_at', { ascending: false }),
      supabase
        .from('appointments')
        .select('*, doctor:doctors(*)')
        .eq('patient_id', patientId)
        .order('start_at', { ascending: false })
        .limit(10),
    ]);
    setPatient((p.data as Patient) ?? null);
    setTeeth((t.data as ToothRecord[]) ?? []);
    setTreatments((tr.data as Treatment[]) ?? []);
    setAppointments((ap.data as Appointment[]) ?? []);
    setLoading(false);
  }, [patientId]);

  useEffect(() => {
    load();
  }, [load]);

  const saveNote = async () => {
    if (!patient) return;
    setSavingNote(true);
    const merged = [patient.notes, noteText.trim()].filter(Boolean).join('\n\n---\n\n');
    const { error: err } = await supabase
      .from('patients')
      .update({ notes: merged, updated_at: new Date().toISOString() })
      .eq('id', patient.id);
    setSavingNote(false);
    if (err) {
      setError(err.message);
      return;
    }
    setNoteOpen(false);
    setNoteText('');
    load();
  };

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="w-6 h-6 animate-spin text-teal-600" />
      </div>
    );
  }

  if (!patient) {
    return (
      <div className="text-center py-24">
        <p className="text-slate-500">Patient not found.</p>
        <button onClick={onBack} className="mt-3 text-teal-700 font-medium">Back to patients</button>
      </div>
    );
  }

  const upcoming = appointments
    .filter((a) => a.status === 'scheduled' && new Date(a.start_at) >= new Date(Date.now() - 3600_000))
    .sort((a, b) => (new Date(a.start_at) > new Date(b.start_at) ? 1 : -1));
  const past = appointments.filter((a) => !(a.status === 'scheduled' && new Date(a.start_at) >= new Date(Date.now() - 3600_000)));
  const totalSpent = treatments.reduce((sum, t) => sum + (t.cost ?? 0), 0);

  return (
    <div className="space-y-6 max-w-6xl">
      <button onClick={onBack} className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-slate-800 transition">
        <ArrowLeft className="w-4 h-4" /> All patients
      </button>

      {/* Header card */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
        <div className="flex flex-wrap items-start gap-5">
          <div className="w-16 h-16 rounded-2xl bg-teal-50 text-teal-700 flex items-center justify-center text-xl font-bold shrink-0">
            {patient.full_name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight">{patient.full_name}</h1>
              {(patient.allergies || patient.medical_warnings) && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
                  <AlertTriangle className="w-3.5 h-3.5" /> Medical alert
                </span>
              )}
            </div>
            <p className="text-sm text-slate-500 mt-1">
              {ageFromDob(patient.date_of_birth)}
              {patient.date_of_birth && ` · born ${new Date(patient.date_of_birth).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`}
              {patient.gender && ` · ${patient.gender}`}
            </p>
            <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1.5 text-sm text-slate-600">
              {patient.phone && (
                <span className="inline-flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-slate-400" /> {patient.phone}
                </span>
              )}
              {patient.email && (
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-slate-400" /> {patient.email}
                </span>
              )}
              {patient.address && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-slate-400" /> {patient.address}
                </span>
              )}
              {patient.insurance_provider && (
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" /> {patient.insurance_provider} {patient.insurance_number && `· ${patient.insurance_number}`}
                </span>
              )}
            </div>
            {(patient.allergies || patient.medical_warnings) && (
              <div className="mt-4 rounded-xl bg-amber-50 border border-amber-100 px-4 py-3 text-sm space-y-1">
                {patient.allergies && (
                  <p className="text-amber-800">
                    <span className="font-semibold">Allergies:</span> {patient.allergies}
                  </p>
                )}
                {patient.medical_warnings && (
                  <p className="text-amber-800">
                    <span className="font-semibold">Warnings:</span> {patient.medical_warnings}
                  </p>
                )}
              </div>
            )}
          </div>
          <div className="flex flex-col gap-2 shrink-0">
            <button onClick={() => setEditOpen(true)} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition">
              <Pencil className="w-4 h-4" /> Edit
            </button>
            <button onClick={() => setNoteOpen(true)} className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700 transition">
              <StickyNote className="w-4 h-4" /> Add note
            </button>
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Dental chart */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
          <h2 className="font-semibold text-slate-900 mb-4">Dental chart</h2>
          <DentalChart patientId={patient.id} records={teeth} onChanged={load} />
        </div>

        {/* History timeline */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-slate-900">Treatment history</h2>
            {totalSpent > 0 && <span className="text-sm text-slate-500">Total: <span className="font-semibold text-slate-900">${totalSpent.toFixed(2)}</span></span>}
          </div>
          {treatments.length === 0 ? (
            <p className="text-sm text-slate-400 italic py-6 text-center">
              No treatments recorded yet. Complete an appointment to build the history.
            </p>
          ) : (
            <div className="relative pl-6 space-y-5 before:absolute before:left-[7px] before:top-1 before:bottom-1 before:w-px before:bg-slate-200">
              {treatments.map((t) => (
                <div key={t.id} className="relative">
                  <span className="absolute -left-6 top-1 w-3.5 h-3.5 rounded-full bg-teal-500 ring-4 ring-teal-50" />
                  <p className="text-sm font-semibold text-slate-900">{t.procedure_name}</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {new Date(t.performed_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                    {t.doctor && ` · ${t.doctor.full_name}`}
                    {t.tooth_number != null && ` · Tooth ${t.tooth_number}`}
                    {t.cost != null && ` · $${Number(t.cost).toFixed(2)}`}
                  </p>
                  {t.notes && <p className="text-sm text-slate-600 mt-1 leading-snug">{t.notes}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Appointments */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
        <h2 className="font-semibold text-slate-900 mb-4">Appointments</h2>
        {upcoming.length > 0 && (
          <>
            <p className="text-xs font-semibold text-teal-700 uppercase tracking-wide mb-2">Upcoming</p>
            <div className="space-y-2 mb-5">
              {upcoming.map((a) => (
                <ApptRow key={a.id} appt={a} />
              ))}
            </div>
          </>
        )}
        {past.length > 0 && (
          <>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-2">Past</p>
            <div className="space-y-2">
              {past.map((a) => (
                <ApptRow key={a.id} appt={a} />
              ))}
            </div>
          </>
        )}
        {appointments.length === 0 && (
          <p className="text-sm text-slate-400 italic py-4 text-center">No appointments yet.</p>
        )}
      </div>

      {/* Notes history */}
      {patient.notes && (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
          <h2 className="font-semibold text-slate-900 mb-3">Notes</h2>
          <div className="space-y-3">
            {patient.notes.split('\n\n---\n\n').map((n, i) => (
              <p key={i} className="text-sm text-slate-600 leading-relaxed whitespace-pre-wrap rounded-xl bg-slate-50 px-4 py-3">
                {n}
              </p>
            ))}
          </div>
        </div>
      )}

      <EditPatientModal
        open={editOpen}
        patient={patient}
        onClose={() => setEditOpen(false)}
        onSaved={load}
      />

      <Modal open={noteOpen} onClose={() => setNoteOpen(false)} title="Add note" subtitle="Appended to the patient's note history.">
        <div className="space-y-4">
          <Field label="Note">
            <textarea className={inputClass} rows={4} value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder="Observation, follow-up plan, phone call summary…" />
          </Field>
          {error && <ErrorBanner message={error} />}
          <div className="flex justify-end gap-2">
            <button className={btnSecondary} onClick={() => setNoteOpen(false)}>Cancel</button>
            <button className={btnPrimary} onClick={saveNote} disabled={savingNote || !noteText.trim()}>
              {savingNote && <Loader2 className="w-4 h-4 animate-spin" />} Save note
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function ApptRow({ appt }: { appt: Appointment }) {
  const statusStyle: Record<string, string> = {
    scheduled: 'bg-teal-50 text-teal-700',
    completed: 'bg-emerald-50 text-emerald-700',
    cancelled: 'bg-rose-50 text-rose-700',
    no_show: 'bg-slate-100 text-slate-500',
  };
  const statusLabel: Record<string, string> = {
    scheduled: 'Scheduled',
    completed: 'Completed',
    cancelled: 'Cancelled',
    no_show: 'No-show',
  };
  const d = new Date(appt.start_at);
  return (
    <div className="flex items-center gap-3 rounded-xl border border-slate-100 px-4 py-3">
      <div className="w-10 text-center shrink-0">
        <p className="text-xs font-bold text-slate-900 uppercase">{d.toLocaleDateString('en-US', { month: 'short' })}</p>
        <p className="text-lg font-bold text-slate-900 leading-none">{d.getDate()}</p>
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-slate-900 truncate">
          {appt.treatment_type} · {formatTime(d)}
        </p>
        <p className="text-xs text-slate-500 truncate">{appt.doctor?.full_name ?? 'Unassigned'}</p>
      </div>
      <span className={`shrink-0 text-xs font-semibold rounded-full px-2.5 py-1 ${statusStyle[appt.status]}`}>
        {statusLabel[appt.status]}
      </span>
    </div>
  );
}

function EditPatientModal({
  open,
  patient,
  onClose,
  onSaved,
}: {
  open: boolean;
  patient: Patient;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState({
    full_name: patient.full_name,
    date_of_birth: patient.date_of_birth ?? '',
    gender: patient.gender ?? '',
    phone: patient.phone ?? '',
    email: patient.email ?? '',
    address: patient.address ?? '',
    allergies: patient.allergies ?? '',
    medical_warnings: patient.medical_warnings ?? '',
    insurance_provider: patient.insurance_provider ?? '',
    insurance_number: patient.insurance_number ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setForm({
      full_name: patient.full_name,
      date_of_birth: patient.date_of_birth ?? '',
      gender: patient.gender ?? '',
      phone: patient.phone ?? '',
      email: patient.email ?? '',
      address: patient.address ?? '',
      allergies: patient.allergies ?? '',
      medical_warnings: patient.medical_warnings ?? '',
      insurance_provider: patient.insurance_provider ?? '',
      insurance_number: patient.insurance_number ?? '',
    });
  }, [patient]);

  const save = async () => {
    if (!form.full_name.trim()) {
      setError('Name is required.');
      return;
    }
    setSaving(true);
    setError(null);
    const { error: err } = await supabase
      .from('patients')
      .update({
        full_name: form.full_name.trim(),
        date_of_birth: form.date_of_birth || null,
        gender: form.gender || null,
        phone: form.phone || null,
        email: form.email || null,
        address: form.address || null,
        allergies: form.allergies || null,
        medical_warnings: form.medical_warnings || null,
        insurance_provider: form.insurance_provider || null,
        insurance_number: form.insurance_number || null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', patient.id);
    setSaving(false);
    if (err) {
      setError(err.message);
      return;
    }
    onClose();
    onSaved();
  };

  return (
    <Modal open={open} onClose={onClose} title="Edit patient" wide>
      <div className="space-y-4">
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Full name" required>
            <input className={inputClass} value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
          </Field>
          <Field label="Date of birth">
            <input type="date" className={inputClass} value={form.date_of_birth} onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })} />
          </Field>
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Phone">
            <input className={inputClass} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </Field>
          <Field label="Email">
            <input type="email" className={inputClass} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </Field>
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Gender">
            <select className={inputClass} value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
              <option value="">Prefer not to say</option>
              <option value="female">Female</option>
              <option value="male">Male</option>
              <option value="other">Other</option>
            </select>
          </Field>
          <Field label="Address">
            <input className={inputClass} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
          </Field>
        </div>
        <div className="rounded-xl bg-amber-50/60 border border-amber-100 p-4 space-y-4">
          <Field label="Allergies">
            <input className={inputClass} value={form.allergies} onChange={(e) => setForm({ ...form, allergies: e.target.value })} />
          </Field>
          <Field label="Medical warnings">
            <input className={inputClass} value={form.medical_warnings} onChange={(e) => setForm({ ...form, medical_warnings: e.target.value })} />
          </Field>
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Insurance provider">
            <input className={inputClass} value={form.insurance_provider} onChange={(e) => setForm({ ...form, insurance_provider: e.target.value })} />
          </Field>
          <Field label="Insurance number">
            <input className={inputClass} value={form.insurance_number} onChange={(e) => setForm({ ...form, insurance_number: e.target.value })} />
          </Field>
        </div>
        {error && <ErrorBanner message={error} />}
        <div className="flex justify-end gap-2 pt-2">
          <button className={btnSecondary} onClick={onClose}>Cancel</button>
          <button className={btnPrimary} onClick={save} disabled={saving}>
            {saving && <Loader2 className="w-4 h-4 animate-spin" />} Save changes
          </button>
        </div>
      </div>
    </Modal>
  );
}
