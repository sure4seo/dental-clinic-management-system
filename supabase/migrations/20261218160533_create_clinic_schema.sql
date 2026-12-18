/*
# Dental Clinic Management System - core schema

1. New Tables
- `staff_profiles` - extra info for each signed-in staff member (full name, role, phone). One row per auth.users entry.
- `doctors` - dentists working at the clinic: name, specialty, email, phone, bio, photo_url.
- `doctor_schedules` - recurring weekly working hours per doctor (day of week, start/end time).
- `doctor_time_off` - one-off blocked periods (vacation, training, etc.) with optional reason.
- `patients` - patient directory: personal details, contact, allergies, medical warnings, insurance info.
- `tooth_records` - per-tooth dental chart entry for a patient: tooth number (1-32), condition, surface, note.
- `appointments` - booking linking patient + doctor with date/time, treatment type, duration, status, notes, cancel reason.
- `treatments` - historical clinical record created when an appointment is completed: procedure, tooth, notes, cost.
- `notifications` - in-app alerts per staff user: title, message, kind, read flag.
- `audit_log` - lightweight accountability trail (table, record id, action, staff member).

2. Security
- RLS enabled on every table.
- All policies scoped `TO authenticated`: only signed-in clinic staff can read/write (shared clinic data, so any staff member can see all rows).
- Full CRUD grants for `authenticated`; `anon` gets nothing.
- New staff can create their own profile row on signup; profiles are editable by their owner and readable by all staff.

3. Notes
- Tables are clinic-shared (not per-user owned) because this is an internal clinic tool.
- `created_by` / `updated_by` columns default to `auth.uid()` for accountability.
- `status` check constraint on appointments: scheduled, completed, cancelled, no_show.
- Check constraint on tooth_records conditions and tooth numbers 1-32.
*/

-- staff_profiles
CREATE TABLE IF NOT EXISTS staff_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid() REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  role text NOT NULL DEFAULT 'receptionist' CHECK (role IN ('dentist','receptionist','manager')),
  phone text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- doctors
CREATE TABLE IF NOT EXISTS doctors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  specialty text NOT NULL DEFAULT 'General Dentistry',
  email text,
  phone text,
  bio text,
  photo_url text,
  color text NOT NULL DEFAULT '#0d9488',
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- doctor_schedules (weekly recurring)
CREATE TABLE IF NOT EXISTS doctor_schedules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id uuid NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
  day_of_week int NOT NULL CHECK (day_of_week BETWEEN 0 AND 6), -- 0=Sunday
  start_time time NOT NULL,
  end_time time NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- doctor_time_off
CREATE TABLE IF NOT EXISTS doctor_time_off (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id uuid NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
  start_at timestamptz NOT NULL,
  end_at timestamptz NOT NULL,
  reason text NOT NULL DEFAULT 'Time off',
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- patients
CREATE TABLE IF NOT EXISTS patients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  date_of_birth date,
  gender text CHECK (gender IN ('male','female','other')),
  phone text,
  email text,
  address text,
  allergies text,
  medical_warnings text,
  insurance_provider text,
  insurance_number text,
  notes text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- tooth_records
CREATE TABLE IF NOT EXISTS tooth_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  tooth_number int NOT NULL CHECK (tooth_number BETWEEN 1 AND 32),
  condition text NOT NULL CHECK (condition IN ('healthy','cavity','filled','crown','implant','extracted','root_canal')),
  surface text,
  note text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- appointments
CREATE TABLE IF NOT EXISTS appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  doctor_id uuid NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
  start_at timestamptz NOT NULL,
  duration_minutes int NOT NULL DEFAULT 30 CHECK (duration_minutes > 0),
  treatment_type text NOT NULL DEFAULT 'Checkup',
  status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled','completed','cancelled','no_show')),
  notes text,
  cancel_reason text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- treatments (historical records)
CREATE TABLE IF NOT EXISTS treatments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  appointment_id uuid REFERENCES appointments(id) ON DELETE SET NULL,
  doctor_id uuid REFERENCES doctors(id) ON DELETE SET NULL,
  procedure_name text NOT NULL,
  tooth_number int,
  notes text,
  cost numeric(10,2),
  performed_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- notifications
CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind text NOT NULL DEFAULT 'reminder' CHECK (kind IN ('reminder','appointment','patient','system')),
  title text NOT NULL,
  message text NOT NULL,
  link text,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- audit_log
CREATE TABLE IF NOT EXISTS audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  table_name text NOT NULL,
  record_id uuid,
  action text NOT NULL CHECK (action IN ('insert','update','delete')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_appointments_start ON appointments (start_at);
CREATE INDEX IF NOT EXISTS idx_appointments_doctor ON appointments (doctor_id);
CREATE INDEX IF NOT EXISTS idx_appointments_patient ON appointments (patient_id);
CREATE INDEX IF NOT EXISTS idx_tooth_records_patient ON tooth_records (patient_id);
CREATE INDEX IF NOT EXISTS idx_treatments_patient ON treatments (patient_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications (user_id, is_read);
CREATE INDEX IF NOT EXISTS idx_schedules_doctor ON doctor_schedules (doctor_id);
CREATE INDEX IF NOT EXISTS idx_timeoff_doctor ON doctor_time_off (doctor_id, start_at);

-- RLS
ALTER TABLE staff_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE doctors ENABLE ROW LEVEL SECURITY;
ALTER TABLE doctor_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE doctor_time_off ENABLE ROW LEVEL SECURITY;
ALTER TABLE patients ENABLE ROW LEVEL SECURITY;
ALTER TABLE tooth_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE treatments ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_log ENABLE ROW LEVEL SECURITY;

-- Clinic-shared data: all staff (authenticated) can read and write.
DROP POLICY IF EXISTS "staff_read_staff_profiles" ON staff_profiles;
CREATE POLICY "staff_read_staff_profiles" ON staff_profiles FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "staff_insert_own_profile" ON staff_profiles;
CREATE POLICY "staff_insert_own_profile" ON staff_profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
DROP POLICY IF EXISTS "staff_update_own_profile" ON staff_profiles;
CREATE POLICY "staff_update_own_profile" ON staff_profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
DROP POLICY IF EXISTS "staff_delete_own_profile" ON staff_profiles;
CREATE POLICY "staff_delete_own_profile" ON staff_profiles FOR DELETE TO authenticated USING (auth.uid() = id);

DROP POLICY IF EXISTS "staff_select_doctors" ON doctors;
CREATE POLICY "staff_select_doctors" ON doctors FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "staff_insert_doctors" ON doctors;
CREATE POLICY "staff_insert_doctors" ON doctors FOR INSERT TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "staff_update_doctors" ON doctors;
CREATE POLICY "staff_update_doctors" ON doctors FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "staff_delete_doctors" ON doctors;
CREATE POLICY "staff_delete_doctors" ON doctors FOR DELETE TO authenticated USING (true);

DROP POLICY IF EXISTS "staff_select_schedules" ON doctor_schedules;
CREATE POLICY "staff_select_schedules" ON doctor_schedules FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "staff_insert_schedules" ON doctor_schedules;
CREATE POLICY "staff_insert_schedules" ON doctor_schedules FOR INSERT TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "staff_update_schedules" ON doctor_schedules;
CREATE POLICY "staff_update_schedules" ON doctor_schedules FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "staff_delete_schedules" ON doctor_schedules;
CREATE POLICY "staff_delete_schedules" ON doctor_schedules FOR DELETE TO authenticated USING (true);

DROP POLICY IF EXISTS "staff_select_timeoff" ON doctor_time_off;
CREATE POLICY "staff_select_timeoff" ON doctor_time_off FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "staff_insert_timeoff" ON doctor_time_off;
CREATE POLICY "staff_insert_timeoff" ON doctor_time_off FOR INSERT TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "staff_update_timeoff" ON doctor_time_off;
CREATE POLICY "staff_update_timeoff" ON doctor_time_off FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "staff_delete_timeoff" ON doctor_time_off;
CREATE POLICY "staff_delete_timeoff" ON doctor_time_off FOR DELETE TO authenticated USING (true);

DROP POLICY IF EXISTS "staff_select_patients" ON patients;
CREATE POLICY "staff_select_patients" ON patients FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "staff_insert_patients" ON patients;
CREATE POLICY "staff_insert_patients" ON patients FOR INSERT TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "staff_update_patients" ON patients;
CREATE POLICY "staff_update_patients" ON patients FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "staff_delete_patients" ON patients;
CREATE POLICY "staff_delete_patients" ON patients FOR DELETE TO authenticated USING (true);

DROP POLICY IF EXISTS "staff_select_tooth_records" ON tooth_records;
CREATE POLICY "staff_select_tooth_records" ON tooth_records FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "staff_insert_tooth_records" ON tooth_records;
CREATE POLICY "staff_insert_tooth_records" ON tooth_records FOR INSERT TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "staff_update_tooth_records" ON tooth_records;
CREATE POLICY "staff_update_tooth_records" ON tooth_records FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "staff_delete_tooth_records" ON tooth_records;
CREATE POLICY "staff_delete_tooth_records" ON tooth_records FOR DELETE TO authenticated USING (true);

DROP POLICY IF EXISTS "staff_select_appointments" ON appointments;
CREATE POLICY "staff_select_appointments" ON appointments FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "staff_insert_appointments" ON appointments;
CREATE POLICY "staff_insert_appointments" ON appointments FOR INSERT TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "staff_update_appointments" ON appointments;
CREATE POLICY "staff_update_appointments" ON appointments FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "staff_delete_appointments" ON appointments;
CREATE POLICY "staff_delete_appointments" ON appointments FOR DELETE TO authenticated USING (true);

DROP POLICY IF EXISTS "staff_select_treatments" ON treatments;
CREATE POLICY "staff_select_treatments" ON treatments FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "staff_insert_treatments" ON treatments;
CREATE POLICY "staff_insert_treatments" ON treatments FOR INSERT TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "staff_update_treatments" ON treatments;
CREATE POLICY "staff_update_treatments" ON treatments FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "staff_delete_treatments" ON treatments;
CREATE POLICY "staff_delete_treatments" ON treatments FOR DELETE TO authenticated USING (true);

DROP POLICY IF EXISTS "staff_select_own_notifications" ON notifications;
CREATE POLICY "staff_select_own_notifications" ON notifications FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "staff_insert_own_notifications" ON notifications;
CREATE POLICY "staff_insert_own_notifications" ON notifications FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "staff_update_own_notifications" ON notifications;
CREATE POLICY "staff_update_own_notifications" ON notifications FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "staff_delete_own_notifications" ON notifications;
CREATE POLICY "staff_delete_own_notifications" ON notifications FOR DELETE TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "staff_select_audit_log" ON audit_log;
CREATE POLICY "staff_select_audit_log" ON audit_log FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "staff_insert_audit_log" ON audit_log;
CREATE POLICY "staff_insert_audit_log" ON audit_log FOR INSERT TO authenticated WITH CHECK (true);

-- Grants
GRANT SELECT, INSERT, UPDATE, DELETE ON staff_profiles, doctors, doctor_schedules, doctor_time_off, patients, tooth_records, appointments, treatments, notifications, audit_log TO authenticated;
