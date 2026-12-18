export type StaffRole = 'dentist' | 'receptionist' | 'manager';

export interface StaffProfile {
  id: string;
  full_name: string;
  role: StaffRole;
  phone: string | null;
  created_at: string;
  updated_at: string;
}

export interface Doctor {
  id: string;
  full_name: string;
  specialty: string;
  email: string | null;
  phone: string | null;
  bio: string | null;
  photo_url: string | null;
  color: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface DoctorSchedule {
  id: string;
  doctor_id: string;
  day_of_week: number; // 0 = Sunday
  start_time: string; // "09:00:00"
  end_time: string;
}

export interface DoctorTimeOff {
  id: string;
  doctor_id: string;
  start_at: string;
  end_at: string;
  reason: string;
}

export interface Patient {
  id: string;
  full_name: string;
  date_of_birth: string | null;
  gender: 'male' | 'female' | 'other' | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  allergies: string | null;
  medical_warnings: string | null;
  insurance_provider: string | null;
  insurance_number: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export type ToothCondition =
  | 'healthy'
  | 'cavity'
  | 'filled'
  | 'crown'
  | 'implant'
  | 'extracted'
  | 'root_canal';

export interface ToothRecord {
  id: string;
  patient_id: string;
  tooth_number: number;
  condition: ToothCondition;
  surface: string | null;
  note: string | null;
  created_at: string;
  updated_at: string;
}

export type AppointmentStatus = 'scheduled' | 'completed' | 'cancelled' | 'no_show';

export interface Appointment {
  id: string;
  patient_id: string;
  doctor_id: string;
  start_at: string;
  duration_minutes: number;
  treatment_type: string;
  status: AppointmentStatus;
  notes: string | null;
  cancel_reason: string | null;
  created_at: string;
  updated_at: string;
  // Joined
  patient?: Patient;
  doctor?: Doctor;
}

export interface Treatment {
  id: string;
  patient_id: string;
  appointment_id: string | null;
  doctor_id: string | null;
  procedure_name: string;
  tooth_number: number | null;
  notes: string | null;
  cost: number | null;
  performed_at: string;
  doctor?: Doctor;
}

export type NotificationKind = 'reminder' | 'appointment' | 'patient' | 'system';

export interface Notification {
  id: string;
  user_id: string;
  kind: NotificationKind;
  title: string;
  message: string;
  link: string | null;
  is_read: boolean;
  created_at: string;
}

export const TOOTH_CONDITIONS: { value: ToothCondition; label: string; color: string; text: string }[] = [
  { value: 'healthy', label: 'Healthy', color: 'bg-emerald-100', text: 'text-emerald-700' },
  { value: 'cavity', label: 'Cavity', color: 'bg-rose-500', text: 'text-rose-700' },
  { value: 'filled', label: 'Filled', color: 'bg-sky-500', text: 'text-sky-700' },
  { value: 'crown', label: 'Crown', color: 'bg-amber-400', text: 'text-amber-700' },
  { value: 'implant', label: 'Implant', color: 'bg-slate-500', text: 'text-slate-700' },
  { value: 'extracted', label: 'Extracted', color: 'bg-zinc-300', text: 'text-zinc-600' },
  { value: 'root_canal', label: 'Root Canal', color: 'bg-violet-400', text: 'text-violet-700' },
];

export const TREATMENT_TYPES = [
  'Checkup',
  'Cleaning',
  'Filling',
  'Root Canal',
  'Extraction',
  'Crown',
  'Implant',
  'Whitening',
  'Braces Adjustment',
  'Consultation',
  'X-Ray',
  'Other',
];

export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
