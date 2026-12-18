import { useCallback, useEffect, useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { Doctor, DoctorSchedule } from '@/lib/types';
import { DAY_NAMES } from '@/lib/types';
import ScheduleEditor from '@/pages/ScheduleEditor';

export default function SchedulesPage() {
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [schedules, setSchedules] = useState<DoctorSchedule[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const [d, s] = await Promise.all([
      supabase.from('doctors').select('*').eq('is_active', true).order('full_name'),
      supabase.from('doctor_schedules').select('*'),
    ]);
    setDoctors((d.data as Doctor[]) ?? []);
    setSchedules((s.data as DoctorSchedule[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Schedules</h1>
        <p className="text-slate-500 mt-1">Weekly working hours for the whole clinic. Click a doctor to edit hours and time off.</p>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <CalendarDays className="w-8 h-8 animate-pulse text-slate-300" />
        </div>
      ) : doctors.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-12 text-center">
          <p className="text-sm text-slate-500">Add a doctor first — then set their weekly hours here.</p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[720px]">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100">
                  <th className="text-left font-semibold text-slate-600 px-5 py-3 sticky left-0 bg-slate-50 z-10">Doctor</th>
                  {DAY_NAMES.map((d) => (
                    <th key={d} className="text-center font-semibold text-slate-600 px-3 py-3">
                      {d.slice(0, 3)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {doctors.map((doc) => (
                  <tr
                    key={doc.id}
                    onClick={() => setEditingId(doc.id)}
                    className="cursor-pointer hover:bg-teal-50/40 transition-colors"
                  >
                    <td className="px-5 py-3 sticky left-0 bg-white z-10">
                      <div className="flex items-center gap-3">
                        <span className="w-8 h-8 rounded-lg flex items-center justify-center text-white text-xs font-bold shrink-0" style={{ backgroundColor: doc.color }}>
                          {doc.full_name.split(' ').map((w) => w[0]).slice(0, 2).join('')}
                        </span>
                        <span className="font-medium text-slate-900">{doc.full_name}</span>
                      </div>
                    </td>
                    {DAY_NAMES.map((_, i) => {
                      const slots = schedules.filter((s) => s.doctor_id === doc.id && s.day_of_week === i);
                      return (
                        <td key={i} className="px-2 py-3 text-center">
                          {slots.length === 0 ? (
                            <span className="text-slate-300">—</span>
                          ) : (
                            <div className="flex flex-col items-center gap-1">
                              {slots.map((s) => (
                                <span key={s.id} className="inline-block text-xs bg-teal-50 text-teal-800 rounded-md px-2 py-0.5 font-medium">
                                  {s.start_time.slice(0, 5)}–{s.end_time.slice(0, 5)}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ScheduleEditor doctorId={editingId} onClose={() => setEditingId(null)} />
    </div>
  );
}
