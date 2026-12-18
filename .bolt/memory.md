# Project memory

## Product intent & audience

- Dental Clinic Management System for clinic staff (receptionists, dentists, managers), not patients.
- Modules: dashboard, doctors & schedules, patients with historical dental records, appointments, in-app notifications. Pharmacy explicitly excluded.
- Supabase backend planned: staff-only auth (email/password) with row-level security; audit fields (created/changed by) for accountability.
- Awaiting user answers on: mandatory login, billing/invoicing scope, file uploads (X-rays) vs. notes + tooth chart.

## Brand personality & voice

- Clinical yet approachable; trustworthy, clean, professional healthcare tone.
- UI copy should be plain and reassuring; data-dense screens kept scannable.

## Visual design & UX direction

- Vite + React (JSX), Tailwind CSS, lucide-react icons only; `@/` path alias for imports.
- Layout: sidebar navigation around a main content area with dashboard home.
- Dashboard: stat cards (today's patients, weekly appointments, unread notifications), quick-action buttons (book appointment, add patient, check schedule).
- Doctors: profile cards (photo, specialty, contact, working days/hours) + weekly shift/break/time-off calendar.
- Patients: searchable/sortable list; profile with allergies, medical warnings, insurance; interactive per-tooth dental chart (cavity, extracted, crown, implant); treatment history timeline.
- Appointments: day/week/list views, filter by doctor/status (scheduled, completed, cancelled, no-show), availability-checked booking with double-booking warnings, reschedule/cancel with recorded reason.
- Notifications: bell icon with unread badge; auto-generated reminders from appointment data (no external email/SMS in v1); mark read individually or all.
- Aim for polished, non-generic visual design suitable for production.

## Decisions, constraints & rationale

- Completed appointments should flow automatically into patient treatment history.
- Booking must respect doctor working hours and block-outs (vacation/training).
- Notifications generated locally from data — no third-party messaging integrations initially.
- Patient data sensitivity drives auth-on-every-page; default recommendation is required sign-in.

## Open questions & assumptions

- Assumed Supabase is acceptable for DB/auth; confirm if user prefers another backend.
- Unresolved: billing/invoices and payments module scope.
- Unresolved: file upload support (X-rays/images) in patient records.
- Unresolved: whether staff account creation is open or admin-restricted.