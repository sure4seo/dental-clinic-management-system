import { useEffect, useState, type ReactNode } from 'react';
import { supabase } from '@/lib/supabase';
import type { ToothCondition, ToothRecord } from '@/lib/types';
import { TOOTH_CONDITIONS } from '@/lib/types';

interface DentalChartProps {
  patientId: string;
  records: ToothRecord[];
  onChanged: () => void;
}

const UPPER: number[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16];
const LOWER: number[] = [32, 31, 30, 29, 28, 27, 26, 25, 24, 23, 22, 21, 20, 19, 18, 17];

function conditionStyle(condition: ToothCondition | null): string {
  if (!condition || condition === 'healthy') return 'bg-white border-slate-300 text-slate-500 hover:border-teal-400';
  const entry = TOOTH_CONDITIONS.find((c) => c.value === condition);
  if (!entry) return 'bg-white border-slate-300';
  if (condition === 'cavity') return 'bg-rose-500 border-rose-500 text-white';
  if (condition === 'filled') return 'bg-sky-500 border-sky-500 text-white';
  if (condition === 'crown') return 'bg-amber-400 border-amber-400 text-white';
  if (condition === 'implant') return 'bg-slate-500 border-slate-500 text-white';
  if (condition === 'extracted') return 'bg-zinc-300 border-zinc-300 text-zinc-600 line-through';
  if (condition === 'root_canal') return 'bg-violet-400 border-violet-400 text-white';
  return 'bg-white border-slate-300';
}

export default function DentalChart({ patientId, records, onChanged }: DentalChartProps) {
  const [selected, setSelected] = useState<number | null>(null);
  const [condition, setCondition] = useState<ToothCondition>('cavity');
  const [note, setNote] = useState('');
  const [surface, setSurface] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSelected(null);
  }, [patientId]);

  const recordFor = (num: number) => records.find((r) => r.tooth_number === num);

  const openTooth = (num: number) => {
    const existing = recordFor(num);
    setSelected(num);
    setCondition(existing?.condition ?? 'healthy');
    setNote(existing?.note ?? '');
    setSurface(existing?.surface ?? '');
    setError(null);
  };

  const saveTooth = async () => {
    if (selected == null) return;
    setSaving(true);
    setError(null);
    const existing = recordFor(selected);
    if (condition === 'healthy' && !note.trim()) {
      if (existing) {
        await supabase.from('tooth_records').delete().eq('id', existing.id);
      }
      setSaving(false);
      setSelected(null);
      onChanged();
      return;
    }
    const payload = {
      patient_id: patientId,
      tooth_number: selected,
      condition,
      surface: surface || null,
      note: note || null,
    };
    const { error: err } = existing
      ? await supabase.from('tooth_records').update(payload).eq('id', existing.id)
      : await supabase.from('tooth_records').insert(payload);
    setSaving(false);
    if (err) {
      setError(err.message);
      return;
    }
    setSelected(null);
    onChanged();
  };

  const Tooth = ({ num }: { num: number }) => {
    const rec = recordFor(num);
    return (
      <button
        onClick={() => openTooth(num)}
        className={`w-9 h-11 sm:w-10 sm:h-12 rounded-t-xl rounded-b-lg border-2 flex items-center justify-center text-[10px] font-semibold transition hover:scale-110 ${conditionStyle(rec?.condition ?? null)}`}
        title={rec ? `${rec.condition}${rec.note ? ` — ${rec.note}` : ''}` : `Tooth ${num}: healthy`}
      >
        {num}
      </button>
    );
  };

  const Row = ({ nums, label }: { nums: number[]; label: ReactNode }) => (
    <div>
      {label}
      <div className="flex gap-1 justify-center flex-wrap">
        {nums.map((n) => (
          <Tooth key={n} num={n} />
        ))}
      </div>
    </div>
  );

  return (
    <div>
      <div className="flex flex-col gap-4">
        <Row nums={UPPER} label={<p className="text-xs text-slate-400 text-center mb-1 uppercase tracking-wide">Upper</p>} />
        <div className="border-t border-dashed border-slate-200 relative">
          <span className="absolute left-1/2 -translate-x-1/2 -top-2 bg-white px-2 text-[10px] text-slate-300 uppercase">Center line</span>
        </div>
        <Row nums={LOWER} label={<p className="text-xs text-slate-400 text-center mb-1 uppercase tracking-wide">Lower</p>} />
      </div>

      <div className="mt-5 flex flex-wrap gap-3">
        {TOOTH_CONDITIONS.filter((c) => c.value !== 'healthy').map((c) => (
          <span key={c.value} className="inline-flex items-center gap-1.5 text-xs text-slate-600">
            <span className={`w-3.5 h-3.5 rounded ${c.color}`} /> {c.label}
          </span>
        ))}
      </div>

      {selected != null && (
        <div className="mt-5 rounded-xl border border-teal-200 bg-teal-50/50 p-4">
          <div className="flex items-center justify-between mb-3">
            <p className="font-semibold text-slate-900 text-sm">Tooth {selected}</p>
            <button onClick={() => setSelected(null)} className="text-xs text-slate-500 hover:text-slate-800">
              Cancel
            </button>
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            <label className="block">
              <span className="block text-xs font-medium text-slate-600 mb-1">Condition</span>
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value as ToothCondition)}
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/40"
              >
                {TOOTH_CONDITIONS.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="block text-xs font-medium text-slate-600 mb-1">Surface</span>
              <input
                value={surface}
                onChange={(e) => setSurface(e.target.value)}
                placeholder="e.g. occlusal"
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/40"
              />
            </label>
            <label className="block">
              <span className="block text-xs font-medium text-slate-600 mb-1">Note</span>
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Optional note"
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/40"
              />
            </label>
          </div>
          {error && <p className="text-xs text-rose-600 mt-2">{error}</p>}
          <button
            onClick={saveTooth}
            disabled={saving}
            className="mt-3 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700 transition disabled:opacity-50"
          >
            {saving ? 'Saving…' : 'Save tooth record'}
          </button>
        </div>
      )}

      {records.length > 0 && selected == null && (
        <div className="mt-5 space-y-1.5">
          {records
            .slice()
            .sort((a, b) => a.tooth_number - b.tooth_number)
            .map((r) => {
              const entry = TOOTH_CONDITIONS.find((c) => c.value === r.condition);
              return (
                <div key={r.id} className="flex items-center gap-2 text-xs text-slate-600">
                  <span className={`w-2.5 h-2.5 rounded ${entry?.color ?? 'bg-slate-300'}`} />
                  <span className="font-semibold">Tooth {r.tooth_number}</span>
                  <span>{entry?.label}</span>
                  {r.surface && <span className="text-slate-400">({r.surface})</span>}
                  {r.note && <span className="text-slate-500 truncate">— {r.note}</span>}
                </div>
              );
            })}
        </div>
      )}
    </div>
  );
}
