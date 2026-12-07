import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { AuthProvider } from './context/AuthProvider';
import { WorkerDataProvider } from './hooks/WorkerDataProvider';
import AppShell from './components/layout/AppShell';
import Login from './pages/Login';
import WorkerDashboard from './pages/WorkerDashboard';
import FindJobs from './pages/FindJobs';
import JobDetails from './pages/JobDetails';
import WorkHistory from './pages/WorkHistory';
import MyOffers from './pages/MyOffers';
import WorkerProfile from './pages/WorkerProfile';
import LandingPage from './pages/LandingPage';

function WorkerArea() {
  const { user } = useAuth();

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (user.role !== 'worker') {
    return <Navigate to="/portal" replace />;
  }

  return (
    <WorkerDataProvider user={user}>
      <AppShell />
    </WorkerDataProvider>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<Login />} />
        <Route path="/portal" element={<LandingPage />} />
        <Route path="/worker" element={<WorkerArea />}>
          <Route index element={<Navigate to="/worker/overview" replace />} />
          <Route path="overview" element={<WorkerDashboard />} />
          <Route path="find-jobs" element={<FindJobs />} />
          <Route path="jobs/:id" element={<JobDetails />} />
          <Route path="offers" element={<MyOffers />} />
          <Route path="work-history" element={<WorkHistory />} />
          <Route path="profile" element={<WorkerProfile />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  );
}
