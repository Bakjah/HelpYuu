import { useEffect, useState } from 'react';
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
    { label: 'Customer Service', to: '/portal/customer/customer-service' },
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
    { label: 'Customer Service', to: '/portal/worker/customer-service' },
    { label: 'Work History', to: '/portal/worker/work-history' },
    { label: 'My Wallet', to: '/portal/worker/wallet' },
    { label: 'My Profile', to: '/portal/worker/profile' },
  ],
  admin: [
    { label: 'Overview', to: '/portal/admin/overview' },
    { label: 'KTM Verification', to: '/portal/admin/ktm' },
    { label: 'Users', to: '/portal/admin/users' },
    { label: 'Job Management', to: '/portal/admin/jobs' },
    { label: 'Payments', to: '/portal/admin/payments' },
    { label: 'Withdrawals', to: '/portal/admin/withdrawals' },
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
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return undefined;

    const onKeyDown = (event) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };

    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = '';
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  const role = user?.role ?? 'customer';
  const items = NAV[role] ?? [];
  const header = HEADERS[role] ?? HEADERS.customer;

  return (
    <div className="app">
      <header className="topbar">
        <img className="brand-logo" src={logo} alt="HelpYuu" />
        <div className="topbar__inner">
          <h1 className="topbar__title">{header.title}</h1>
          <p className="topbar__subtitle">{header.subtitle}</p>
        </div>
        <div className="topbar__account">
          <span className="topbar__name">{user?.name}</span>
          <span className="badge badge--muted">{role}</span>
        </div>
        <button
          type="button"
          className="topbar__toggle"
          aria-expanded={menuOpen}
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <line className="topbar__toggle-bar topbar__toggle-bar--top" x1="5" y1="7.5" x2="19" y2="7.5" />
            <line className="topbar__toggle-bar topbar__toggle-bar--mid" x1="5" y1="12" x2="19" y2="12" />
            <line className="topbar__toggle-bar topbar__toggle-bar--bottom" x1="5" y1="16.5" x2="19" y2="16.5" />
          </svg>
        </button>
      </header>

      <aside className={`sidebar${menuOpen ? ' is-open' : ''}`}>
        <div className="sidebar__head">
          <span className="sidebar__head-title">Menu</span>
          <button
            type="button"
            className="sidebar__close"
            aria-label="Close navigation menu"
            onClick={() => setMenuOpen(false)}
          >
            ×
          </button>
        </div>

        <nav className="sidebar__nav">
          {items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `nav-item${isActive ? ' is-active' : ''}`}
              onClick={() => setMenuOpen(false)}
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

      {menuOpen ? (
        <div className="sidebar__backdrop" onClick={() => setMenuOpen(false)} />
      ) : null}

      <main className="main">
        <div className="main__content" key={pathname}>
          <Outlet />
        </div>
      </main>
    </div>
  );
}
