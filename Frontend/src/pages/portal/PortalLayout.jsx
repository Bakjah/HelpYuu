import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import logo from '../../assets/brand/logo.png';

const NAV = {
  customer: [
    { label: 'Overview', to: '/portal/customer/overview' },
    { label: 'Create a Job', to: '/portal/customer/create-job' },
    { label: 'My Jobs', to: '/portal/customer/my-jobs' },
    { label: 'Messages', to: '/portal/customer/messages' },
    { label: 'Chat', to: '/portal/customer/chat' },
    { label: 'Payment History', to: '/portal/customer/payments' },
    { label: 'My Reviews', to: '/portal/customer/reviews' },
    { label: 'My Profile', to: '/portal/customer/profile' },
  ],
  worker: [
    { label: 'Overview', to: '/portal/worker/overview' },
    { label: 'Find Jobs', to: '/portal/worker/find-jobs' },
    { label: 'My Offers', to: '/portal/worker/offers' },
    { label: 'Active Jobs', to: '/portal/worker/active-jobs' },
    { label: 'Messages', to: '/portal/worker/messages' },
    { label: 'Chat', to: '/portal/worker/chat' },
    { label: 'Work History', to: '/portal/worker/work-history' },
    { label: 'My Profile', to: '/portal/worker/profile' },
  ],
  admin: [
    { label: 'Overview', to: '/portal/admin/overview' },
    { label: 'KTM Verification', to: '/portal/admin/ktm' },
    { label: 'Users', to: '/portal/admin/users' },
    { label: 'Job Management', to: '/portal/admin/jobs' },
    { label: 'Payments', to: '/portal/admin/payments' },
    { label: 'Reports', to: '/portal/admin/reports' },
    { label: 'Categories', to: '/portal/admin/categories' },
    { label: 'Settings', to: '/portal/admin/settings' },
  ],
};

const HEADERS = {
  customer: {
    title: 'Customer Dashboard',
    subtitle: 'Telkom University campus services',
  },
  worker: {
    title: 'Worker Dashboard',
    subtitle: 'Ready to help someone on campus?',
  },
  admin: {
    title: 'Admin Console',
    subtitle: 'Monitor the HelpYuu campus marketplace.',
  },
};

export default function PortalLayout() {
  const { pathname } = useLocation();
  const { user, logout } = useAuth();

  const role = user?.role ?? 'customer';
  const items = NAV[role] ?? [];
  const header = HEADERS[role] ?? HEADERS.customer;

  return (
    <div className="app">
      <img className="brand-logo" src={logo} alt="HelpYuu" />
      <header className="topbar">
        <div className="topbar__inner">
          <h1 className="topbar__title">{header.title}</h1>
          <p className="topbar__subtitle">{header.subtitle}</p>
        </div>
        <div className="topbar__account">
          <span className="topbar__name">{user?.name}</span>
          <span className="badge badge--muted">{role}</span>
        </div>
      </header>

      <aside className="sidebar">
        <nav className="sidebar__nav">
          {items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `nav-item${isActive ? ' is-active' : ''}`}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar__footer">
          <div className="sidebar__divider" />
          <p className="sidebar__campus">TELKOM UNIVERSITY</p>
          <button type="button" className="sidebar__logout" onClick={logout}>
            Log out
          </button>
        </div>
      </aside>

      <main className="main">
        <div className="main__content" key={pathname}>
          <Outlet />
        </div>
      </main>
    </div>
  );
}
