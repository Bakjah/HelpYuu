import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { AuthProvider } from './context/AuthProvider';
import LandingPage from './pages/LandingPage';
import Login from './pages/Login';
import Register from './pages/Register';
import VerificationPending from './pages/VerificationPending';
import PortalLayout from './pages/portal/PortalLayout';
import PortalChat from './pages/portal/PortalChat';
import PortalCustomerService from './pages/portal/PortalCustomerService';
import PortalMessages from './pages/portal/PortalMessages';
import PortalProfile from './pages/portal/PortalProfile';
import CustomerOverview from './pages/portal/customer/CustomerOverview';
import CustomerCreateJob from './pages/portal/customer/CustomerCreateJob';
import CustomerMyJobs from './pages/portal/customer/CustomerMyJobs';
import CustomerCompareOffers from './pages/portal/customer/CustomerCompareOffers';
import CustomerPayments from './pages/portal/customer/CustomerPayments';
import CustomerReviews from './pages/portal/customer/CustomerReviews';
import WorkerOverview from './pages/portal/worker/WorkerOverview';
import WorkerFindJobs from './pages/portal/worker/WorkerFindJobs';
import WorkerJobDetails from './pages/portal/worker/WorkerJobDetails';
import WorkerMyOffers from './pages/portal/worker/WorkerMyOffers';
import WorkerActiveJobs from './pages/portal/worker/WorkerActiveJobs';
import WorkerWorkHistory from './pages/portal/worker/WorkerWorkHistory';
import WorkerWallet from './pages/portal/worker/WorkerWallet';
import AdminOverview from './pages/portal/admin/AdminOverview';
import AdminKtm from './pages/portal/admin/AdminKtm';
import AdminUsers from './pages/portal/admin/AdminUsers';
import AdminJobs from './pages/portal/admin/AdminJobs';
import AdminPayments from './pages/portal/admin/AdminPayments';
import AdminReports from './pages/portal/admin/AdminReports';
import AdminWithdrawals from './pages/portal/admin/AdminWithdrawals';
import AdminCategories from './pages/portal/admin/AdminCategories';
import AdminSettings from './pages/portal/admin/AdminSettings';

const ROLE_HOME = {
  customer: '/portal/customer/overview',
  worker: '/portal/worker/overview',
  admin: '/portal/admin/overview',
};

/** Sends a signed-in student to the home screen for their role. */
function RoleHome() {
  const { user } = useAuth();
  return <Navigate to={ROLE_HOME[user?.role ?? 'customer']} replace />;
}

/** Keeps a student inside the area that belongs to their role. */
function RoleGate({ role }) {
  const { user } = useAuth();

  if (user?.role !== role) {
    return <Navigate to={ROLE_HOME[user?.role ?? 'customer']} replace />;
  }

  return <Outlet />;
}

function PortalArea() {
  const { user } = useAuth();

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (user.verification_status !== 'approved' && user.role !== 'admin') {
    return <VerificationPending />;
  }

  return <Outlet />;
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        <Route path="/portal" element={<PortalArea />}>
          <Route index element={<RoleHome />} />

          <Route element={<PortalLayout />}>
            <Route element={<RoleGate role="customer" />}>
              <Route path="customer/overview" element={<CustomerOverview />} />
              <Route path="customer/create-job" element={<CustomerCreateJob />} />
              <Route path="customer/my-jobs" element={<CustomerMyJobs />} />
              <Route path="customer/jobs/:id/offers" element={<CustomerCompareOffers />} />
              <Route path="customer/payments" element={<CustomerPayments />} />
              <Route path="customer/reviews" element={<CustomerReviews />} />
              <Route path="customer/profile" element={<PortalProfile />} />
              <Route path="customer/messages" element={<PortalMessages />} />
              <Route path="customer/chat" element={<PortalChat />} />
              <Route path="customer/customer-service" element={<PortalCustomerService />} />
            </Route>

            <Route element={<RoleGate role="worker" />}>
              <Route path="worker/overview" element={<WorkerOverview />} />
              <Route path="worker/find-jobs" element={<WorkerFindJobs />} />
              <Route path="worker/jobs/:id" element={<WorkerJobDetails />} />
              <Route path="worker/offers" element={<WorkerMyOffers />} />
              <Route path="worker/active-jobs" element={<WorkerActiveJobs />} />
              <Route path="worker/work-history" element={<WorkerWorkHistory />} />
              <Route path="worker/wallet" element={<WorkerWallet />} />
              <Route path="worker/profile" element={<PortalProfile />} />
              <Route path="worker/messages" element={<PortalMessages />} />
              <Route path="worker/chat" element={<PortalChat />} />
              <Route path="worker/customer-service" element={<PortalCustomerService />} />
            </Route>

            <Route element={<RoleGate role="admin" />}>
              <Route path="admin/overview" element={<AdminOverview />} />
              <Route path="admin/ktm" element={<AdminKtm />} />
              <Route path="admin/users" element={<AdminUsers />} />
              <Route path="admin/jobs" element={<AdminJobs />} />
              <Route path="admin/payments" element={<AdminPayments />} />
              <Route path="admin/withdrawals" element={<AdminWithdrawals />} />
              <Route path="admin/reports" element={<AdminReports />} />
              <Route path="admin/categories" element={<AdminCategories />} />
              <Route path="admin/settings" element={<AdminSettings />} />
            </Route>
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  );
}
