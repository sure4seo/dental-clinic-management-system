import { useCallback, useEffect, useMemo, useState } from 'react';
import { Search, UserPlus, Loader2, Phone, Mail, AlertTriangle, Pencil, ArrowRight, ShieldCheck } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { Modal } from '@/components/ui/Modal';
import { Field, inputClass, btnPrimary, btnSecondary, ErrorBanner } from '@/components/ui/forms';
import type { Patient } from '@/lib/types';
import { ageFromDob, toDateInputValue } from '@/lib/datetime';

interface PatientsPageProps {
  onOpenPatient: (id: string) => void;
  newPatientOpen: boolean;
  onCloseNewPatient: () => void;
}

const EMPTY_FORM = {
  full_name: '',
  date_of_birth: '',
  gender: '',
  phone: '',
  email: '',
  address: '',
  allergies: '',
  medical_warnings: '',
  insurance_provider: '',
  insurance_number: '',
  notes: '',
};

export default function PatientsPage({ onOpenPatient, newPatientOpen, onCloseNewPatient }: PatientsPageProps) {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState<'name' | 'recent'>('name');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<Patient | null>(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase.from('patients').select('*').order('full_name');
    setPatients((data as Patient[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (newPatientOpen) {
      setEditing(null);
      setForm({ ...EMPTY_FORM });
      setError(null);
      setEditorOpen(true);
    }
  }, [newPatientOpen]);

  const openEditor = (patient: Patient) => {
    setEditing(patient);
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
      notes: patient.notes ?? '',
    });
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
      date_of_birth: form.date_of_birth || null,
      gender: form.gender || null,
      phone: form.phone || null,
      email: form.email || null,
      address: form.address || null,
      allergies: form.allergies || null,
      medical_warnings: form.medical_warnings || null,
      insurance_provider: form.insurance_provider || null,
      insurance_number: form.insurance_number || null,
      notes: form.notes || null,
    };
    const { error: err } = editing
      ? await supabase.from('patients').update(payload).eq('id', editing.id)
      : await supabase.from('patients').insert(payload);
    setSaving(false);
    if (err) {
      setError(err.message);
      return;
    }
    setEditorOpen(false);
    onCloseNewPatient();
    load();
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = patients;
    if (q) {
      list = list.filter(
        (p) =>
          p.full_name.toLowerCase().includes(q) ||
          p.phone?.toLowerCase().includes(q) ||
          p.email?.toLowerCase().includes(q)
      );
    }
    if (sortKey === 'recent') {
      list = [...list].sort((a, b) => (b.created_at > a.created_at ? 1 : -1));
    } else {
      list = [...list].sort((a, b) => a.full_name.localeCompare(b.full_name));
    }
    return list;
  }, [patients, query, sortKey]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Patients</h1>
          <p className="text-slate-500 mt-1">{patients.length} registered patients</p>
        </div>
        <button
          onClick={() => {
            setEditing(null);
            setForm({ ...EMPTY_FORM });
            setError(null);
            setEditorOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-teal-700 transition"
        >
          <UserPlus className="w-4 h-4" /> Add patient
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            className={`${inputClass} pl-10`}
            placeholder="Search by name, phone or email…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <select className={`${inputClass} sm:w-48`} value={sortKey} onChange={(e) => setSortKey(e.target.value as 'name' | 'recent')}>
          <option value="name">Sort by name</option>
          <option value="recent">Newest first</option>
        </select>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="w-6 h-6 animate-spin text-teal-600" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-12 text-center">
          <p className="text-sm text-slate-500">{query ? 'No patients match your search.' : 'No patients yet. Add your first patient to get started.'}</p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((p) => {
            const hasAlerts = !!(p.allergies || p.medical_warnings);
            return (
              <button
                key={p.id}
                onClick={() => onOpenPatient(p.id)}
                className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5 text-left hover:shadow-md hover:-translate-y-0.5 transition group"
              >
                <div className="flex items-start gap-4">
                  <div className="w-11 h-11 rounded-full bg-teal-50 text-teal-700 flex items-center justify-center font-bold shrink-0">
                    {p.full_name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-slate-900 truncate">{p.full_name}</h3>
                      {hasAlerts && <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />}
                    </div>
                    <p className="text-sm text-slate-500">
                      {ageFromDob(p.date_of_birth)}
                      {p.gender ? ` · ${p.gender}` : ''}
                    </p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-teal-600 transition-colors shrink-0 mt-1" />
                </div>
                <div className="mt-3 space-y-1 text-sm text-slate-600">
                  {p.phone && (
                    <p className="flex items-center gap-2 truncate">
                      <Phone className="w-3.5 h-3.5 text-slate-400" /> {p.phone}
                    </p>
                  )}
                  {p.email && (
                    <p className="flex items-center gap-2 truncate">
                      <Mail className="w-3.5 h-3.5 text-slate-400" /> {p.email}
                    </p>
                  )}
                </div>
                {p.insurance_provider && (
                  <div className="mt-3 flex items-center gap-1.5 text-xs text-slate-500">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                    {p.insurance_provider}
                  </div>
                )}
                <div className="mt-3 flex justify-end">
                  <span
                    role="button"
                    tabIndex={0}
                    onClick={(e) => {
                      e.stopPropagation();
                      openEditor(p);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.stopPropagation();
                        openEditor(p);
                      }
                    }}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
                    aria-label={`Edit ${p.full_name}`}
                  >
                    <Pencil className="w-4 h-4" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      <Modal open={editorOpen} onClose={() => { setEditorOpen(false); onCloseNewPatient(); }} title={editing ? 'Edit patient' : 'Add patient'} subtitle="Personal, medical and insurance details." wide>
        <div className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Full name" required>
              <input className={inputClass} value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} placeholder="John Doe" />
            </Field>
            <Field label="Date of birth">
              <input type="date" className={inputClass} max={toDateInputValue(new Date())} value={form.date_of_birth} onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })} />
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
            <p className="text-xs font-semibold text-amber-700 uppercase tracking-wide flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5" /> Medical alerts
            </p>
            <Field label="Allergies" hint="e.g. Penicillin, latex, anesthesia.">
              <input className={inputClass} value={form.allergies} onChange={(e) => setForm({ ...form, allergies: e.target.value })} />
            </Field>
            <Field label="Medical warnings" hint="e.g. blood thinner medication, heart condition, pregnancy.">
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
          <Field label="General notes">
            <textarea className={inputClass} rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </Field>
          {error && <ErrorBanner message={error} />}
          <div className="flex justify-end gap-2 pt-2">
            <button className={btnSecondary} onClick={() => { setEditorOpen(false); onCloseNewPatient(); }}>Cancel</button>
            <button className={btnPrimary} onClick={save} disabled={saving}>
              {saving && <Loader2 className="w-4 h-4 animate-spin" />} {editing ? 'Save changes' : 'Add patient'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
