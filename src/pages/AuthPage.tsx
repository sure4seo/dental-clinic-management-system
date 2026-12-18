import { useEffect, useState, type FormEvent } from 'react';
import { Stethoscope, Mail, Lock, User as UserIcon, ShieldCheck, Loader2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Field, inputClass, btnPrimary, ErrorBanner } from '@/components/ui/forms';

type Mode = 'signin' | 'signup';

export default function AuthPage() {
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState('receptionist');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => setError(null), [mode]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    if (mode === 'signin') {
      const { error: err } = await signIn(email, password);
      if (err) setError(err);
    } else {
      if (!fullName.trim()) {
        setError('Please enter your full name.');
        setBusy(false);
        return;
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters.');
        setBusy(false);
        return;
      }
      const { error: err } = await signUp(email, password, fullName.trim(), role);
      if (err) setError(err);
    }
    setBusy(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Left brand panel */}
      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-teal-700 via-teal-600 to-cyan-700 relative overflow-hidden">
        <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-white/10" />
        <div className="absolute bottom-0 -left-24 w-[28rem] h-[28rem] rounded-full bg-white/5" />
        <div className="relative z-10 flex flex-col justify-between p-12 w-full text-white">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-white/15 backdrop-blur flex items-center justify-center">
              <Stethoscope className="w-6 h-6" />
            </div>
            <span className="text-xl font-bold tracking-tight">BrightSmile Clinic</span>
          </div>
          <div>
            <h1 className="text-4xl font-bold leading-tight max-w-md">
              Everything your clinic needs, in one calm place.
            </h1>
            <p className="mt-4 text-teal-50/90 max-w-md leading-relaxed">
              Schedules, patient records, appointments and reminders — built for the front desk and the operatory alike.
            </p>
            <div className="mt-8 grid grid-cols-3 gap-4 max-w-md">
              {['Doctors & schedules', 'Dental charts', 'Smart reminders'].map((f) => (
                <div key={f} className="rounded-xl bg-white/10 backdrop-blur px-4 py-3 text-sm font-medium">
                  {f}
                </div>
              ))}
            </div>
          </div>
          <p className="text-sm text-teal-100/70">Staff access only — patient data stays protected.</p>
        </div>
      </div>

      {/* Right form panel */}
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          <div className="lg:hidden flex items-center gap-3 mb-8">
            <div className="w-10 h-10 rounded-xl bg-teal-600 flex items-center justify-center text-white">
              <Stethoscope className="w-5 h-5" />
            </div>
            <span className="text-lg font-bold text-slate-900">BrightSmile Clinic</span>
          </div>

          <div className="bg-white rounded-2xl shadow-xl shadow-slate-200/60 border border-slate-100 p-8">
            <div className="flex rounded-xl bg-slate-100 p-1 mb-6">
              {(['signin', 'signup'] as Mode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={`flex-1 rounded-lg py-2 text-sm font-semibold transition ${
                    mode === m ? 'bg-white text-teal-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  {m === 'signin' ? 'Sign in' : 'Create account'}
                </button>
              ))}
            </div>

            <h2 className="text-xl font-bold text-slate-900">
              {mode === 'signin' ? 'Welcome back' : 'Join the clinic'}
            </h2>
            <p className="text-sm text-slate-500 mt-1 mb-6">
              {mode === 'signin'
                ? 'Sign in with your staff account.'
                : 'Create your staff account to get started.'}
            </p>

            <form onSubmit={submit} className="space-y-4">
              {mode === 'signup' && (
                <>
                  <Field label="Full name" required>
                    <div className="relative">
                      <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                      <input
                        className={`${inputClass} pl-9`}
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Dr. Jane Smith"
                        required
                      />
                    </div>
                  </Field>
                  <Field label="Role">
                    <select className={inputClass} value={role} onChange={(e) => setRole(e.target.value)}>
                      <option value="receptionist">Receptionist</option>
                      <option value="dentist">Dentist</option>
                      <option value="manager">Manager</option>
                    </select>
                  </Field>
                </>
              )}
              <Field label="Email" required>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="email"
                    className={`${inputClass} pl-9`}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@clinic.com"
                    required
                  />
                </div>
              </Field>
              <Field label="Password" required hint={mode === 'signup' ? 'At least 6 characters.' : undefined}>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="password"
                    className={`${inputClass} pl-9`}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                  />
                </div>
              </Field>

              {error && <ErrorBanner message={error} />}

              <button type="submit" className={`${btnPrimary} w-full`} disabled={busy}>
                {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                {mode === 'signin' ? 'Sign in' : 'Create account'}
              </button>
            </form>

            <div className="mt-6 flex items-center gap-2 text-xs text-slate-400">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              Patient records are protected — access is limited to signed-in staff.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
