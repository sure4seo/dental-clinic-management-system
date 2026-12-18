import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import AuthPage from '@/pages/AuthPage';
import Layout, { type PageKey } from '@/components/Layout';
import Dashboard from '@/pages/Dashboard';
import DoctorsPage from '@/pages/DoctorsPage';
import SchedulesPage from '@/pages/SchedulesPage';
import PatientsPage from '@/pages/PatientsPage';
import PatientDetail from '@/pages/PatientDetail';
import AppointmentsPage from '@/pages/AppointmentsPage';

type Overlay = 'new-appointment' | 'new-patient' | null;

function ClinicApp() {
  const { session, loading } = useAuth();
  const [page, setPage] = useState<PageKey>('dashboard');
  const [patientId, setPatientId] = useState<string | null>(null);
  const [overlay, setOverlay] = useState<Overlay>(null);

  useEffect(() => {
    if (!session) {
      setPage('dashboard');
      setPatientId(null);
      setOverlay(null);
    }
  }, [session]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-teal-600" />
      </div>
    );
  }

  if (!session) return <AuthPage />;

  const openPatient = (id: string) => {
    setPatientId(id);
    setPage('patient-detail');
  };

  return (
    <Layout page={page} onNavigate={(p) => { setPage(p); if (p !== 'patient-detail') setPatientId(null); }}>
      {page === 'dashboard' && (
        <Dashboard
          onNavigate={(p) => setPage(p)}
          onOpenPatient={openPatient}
          onNewAppointment={() => setOverlay('new-appointment')}
          onNewPatient={() => setOverlay('new-patient')}
        />
      )}
      {page === 'appointments' && (
        <AppointmentsPage
          bookingOpen={overlay === 'new-appointment'}
          onCloseBooking={() => setOverlay((o) => (o === 'new-appointment' ? null : o))}
        />
      )}
      {page === 'patients' && (
        <PatientsPage
          onOpenPatient={openPatient}
          newPatientOpen={overlay === 'new-patient'}
          onCloseNewPatient={() => setOverlay((o) => (o === 'new-patient' ? null : o))}
        />
      )}
      {page === 'patient-detail' && patientId && (
        <PatientDetail patientId={patientId} onBack={() => setPage('patients')} />
      )}
      {page === 'doctors' && <DoctorsPage onEditSchedule={() => setPage('schedules')} />}
      {page === 'schedules' && <SchedulesPage />}
    </Layout>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <ClinicApp />
    </AuthProvider>
  );
}
