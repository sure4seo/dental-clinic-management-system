import { useCallback, useEffect, useState } from 'react';
import { Plus, Phone, Mail, Loader2, Trash2, CalendarOff, Pencil } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { Modal } from '@/components/ui/Modal';
import { Field, inputClass, btnPrimary, btnSecondary, ErrorBanner } from '@/components/ui/forms';
import type { Doctor, DoctorSchedule, DoctorTimeOff } from '@/lib/types';
import { DAY_NAMES } from '@/lib/types';

const COLOR_OPTIONS = ['#0d9488', '#2563eb', '#7c3aed', '#db2777', '#ea580c', '#16a34a'];

interface DoctorsPageProps {
  onEditSchedule: (doctorId: string) => void;
}

export default function DoctorsPage({ onEditSchedule }: DoctorsPageProps) {
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [schedules, setSchedules] = useState<DoctorSchedule[]>([]);
  const [loading, setLoading] = useState(true);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<Doctor | null>(null);
  const [form, setForm] = useState({ full_name: '', specialty: 'General Dentistry', email: '', phone: '', bio: '', color: COLOR_OPTIONS[0] });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const [d, s] = await Promise.all([
      supabase.from('doctors').select('*').order('full_name'),
      supabase.from('doctor_schedules').select('*'),
    ]);
    setDoctors((d.data as Doctor[]) ?? []);
    setSchedules((s.data as DoctorSchedule[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openEditor = (doctor?: Doctor) => {
    setEditing(doctor ?? null);
    setForm(
      doctor
        ? {
            full_name: doctor.full_name,
            specialty: doctor.specialty,
            email: doctor.email ?? '',
            phone: doctor.phone ?? '',
            bio: doctor.bio ?? '',
            color: doctor.color,
          }
        : { full_name: '', specialty: 'General Dentistry', email: '', phone: '', bio: '', color: COLOR_OPTIONS[0] }
    );
    setError(null);
    setEditorOpen(true);
  };

  const save = async () => {
    if (!form.full_name.trim()) {
      setError('Name is required.');
      return;
    }
    setSaving(true);
    const payload = {
      full_name: form.full_name.trim(),
      specialty: form.specialty,
      email: form.email || null,
      phone: form.phone || null,
      bio: form.bio || null,
      color: form.color,
    };
    const { error: err } = editing
      ? await supabase.from('doctors').update(payload).eq('id', editing.id)
      : await supabase.from('doctors').insert(payload);
    setSaving(false);
    if (err) {
      setError(err.message);
      return;
    }
    setEditorOpen(false);
    load();
  };

  const toggleActive = async (doctor: Doctor) => {
    await supabase.from('doctors').update({ is_active: !doctor.is_active }).eq('id', doctor.id);
    load();
  };

  const remove = async (doctor: Doctor) => {
    if (!confirm(`Remove ${doctor.full_name} from the doctors list? Their schedule will also be removed.`)) return;
    await supabase.from('doctors').delete().eq('id', doctor.id);
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Doctors</h1>
          <p className="text-slate-500 mt-1">Your dentists, their specialties and working hours.</p>
        </div>
        <button onClick={() => openEditor()} className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-teal-700 transition">
          <Plus className="w-4 h-4" /> Add doctor
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="w-6 h-6 animate-spin text-teal-600" />
        </div>
      ) : doctors.length === 0 ? (
        <EmptyState onAdd={() => openEditor()} />
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
          {doctors.map((d) => {
            const days = schedules.filter((s) => s.doctor_id === d.id).sort((a, b) => a.day_of_week - b.day_of_week);
            return (
              <div key={d.id} className={`bg-white rounded-2xl border shadow-sm p-6 flex flex-col ${d.is_active ? 'border-slate-100' : 'border-slate-200 opacity-70'}`}>
                <div className="flex items-start gap-4">
                  <div
                    className="w-12 h-12 rounded-2xl flex items-center justify-center text-white text-lg font-bold shrink-0"
                    style={{ backgroundColor: d.color }}
                  >
                    {d.full_name.split(' ').map((w) => w[0]).slice(0, 2).join('')}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold text-slate-900 truncate">{d.full_name}</h3>
                    <p className="text-sm text-slate-500">{d.specialty}</p>
                  </div>
                  <span className={`shrink-0 text-xs font-medium rounded-full px-2 py-0.5 ${d.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                    {d.is_active ? 'Active' : 'Inactive'}
                  </span>
                </div>

                <div className="mt-4 space-y-1.5 text-sm text-slate-600">
                  {d.phone && (
                    <p className="flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5 text-slate-400" /> {d.phone}
                    </p>
                  )}
                  {d.email && (
                    <p className="flex items-center gap-2">
                      <Mail className="w-3.5 h-3.5 text-slate-400" /> {d.email}
                    </p>
                  )}
                </div>

                <div className="mt-4 flex-1">
                  <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-2">Working hours</p>
                  {days.length === 0 ? (
                    <p className="text-sm text-slate-400 italic">No weekly hours set yet.</p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {days.map((s) => (
                        <span key={s.id} className="text-xs bg-slate-100 rounded-lg px-2 py-1 text-slate-600">
                          {DAY_NAMES[s.day_of_week].slice(0, 3)} {s.start_time.slice(0, 5)}–{s.end_time.slice(0, 5)}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 flex items-center gap-1.5">
                  <button onClick={() => onEditSchedule(d.id)} className="text-xs font-semibold text-teal-700 hover:text-teal-800 px-2 py-1.5 rounded-lg hover:bg-teal-50 transition">
                    Hours & time off
                  </button>
                  <div className="flex-1" />
                  <button onClick={() => openEditor(d)} className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition" aria-label="Edit">
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button onClick={() => toggleActive(d)} className="p-2 rounded-lg text-slate-400 hover:text-amber-600 hover:bg-amber-50 transition" aria-label="Toggle active">
                    <CalendarOff className="w-4 h-4" />
                  </button>
                  <button onClick={() => remove(d)} className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition" aria-label="Delete">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={editorOpen} onClose={() => setEditorOpen(false)} title={editing ? 'Edit doctor' : 'Add doctor'} subtitle="Profile details shown across the clinic.">
        <div className="space-y-4">
          <Field label="Full name" required>
            <input className={inputClass} value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} placeholder="Dr. Jane Smith" />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Specialty">
              <input className={inputClass} value={form.specialty} onChange={(e) => setForm({ ...form, specialty: e.target.value })} />
            </Field>
            <Field label="Calendar color">
              <div className="flex gap-2 pt-1">
                {COLOR_OPTIONS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setForm({ ...form, color: c })}
                    className={`w-8 h-8 rounded-full transition ${form.color === c ? 'ring-2 ring-offset-2 ring-slate-400' : ''}`}
                    style={{ backgroundColor: c }}
                    aria-label={`Color ${c}`}
                  />
                ))}
              </div>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Email">
              <input type="email" className={inputClass} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </Field>
            <Field label="Phone">
              <input className={inputClass} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </Field>
          </div>
          <Field label="Bio">
            <textarea className={inputClass} rows={2} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} placeholder="Short background, certifications…" />
          </Field>
          {error && <ErrorBanner message={error} />}
          <div className="flex justify-end gap-2 pt-2">
            <button className={btnSecondary} onClick={() => setEditorOpen(false)}>Cancel</button>
            <button className={btnPrimary} onClick={save} disabled={saving}>
              {saving && <Loader2 className="w-4 h-4 animate-spin" />} {editing ? 'Save changes' : 'Add doctor'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function EmptyState({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-12 text-center">
      <div className="w-14 h-14 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center mx-auto mb-4">
        <Plus className="w-7 h-7" />
      </div>
      <h3 className="font-semibold text-slate-900">No doctors yet</h3>
      <p className="text-sm text-slate-500 mt-1 mb-5">Add your first dentist to start booking appointments.</p>
      <button onClick={onAdd} className={btnPrimary}>Add doctor</button>
    </div>
  );
}
