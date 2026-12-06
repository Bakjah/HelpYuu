import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const NAV_ITEMS = [
  { label: 'Overview', to: '/worker/overview' },
  { label: 'Find Jobs', to: '/worker/find-jobs' },
  { label: 'My Offers', to: '/worker/offers' },
  { label: 'Active Jobs', to: null },
  { label: 'Messages', to: null },
  { label: 'Work History', to: '/worker/work-history' },
  { label: 'My Profile', to: '/worker/profile' },
];

const isActive = (item, pathname) => {
  if (!item.to) return false;
  if (item.to === '/worker/find-jobs') {
    return pathname.startsWith('/worker/find-jobs') || pathname.startsWith('/worker/jobs');
  }
  return pathname === item.to;
};

export default function Sidebar() {
  const { pathname } = useLocation();
  const { logout } = useAuth();

  return (
    <aside className="sidebar">
      <nav className="sidebar__nav">
        {NAV_ITEMS.map((item) =>
          item.to ? (
            <NavLink
              key={item.label}
              to={item.to}
              className={`nav-item${isActive(item, pathname) ? ' is-active' : ''}`}
            >
              {item.label}
            </NavLink>
          ) : (
            <span key={item.label} className="nav-item is-disabled">
              {item.label}
            </span>
          ),
        )}
      </nav>

      <div className="sidebar__footer">
        <div className="sidebar__divider" />
        <p className="sidebar__campus">TELKOM UNIVERSITY</p>
        <button type="button" className="sidebar__logout" onClick={logout}>
          Log out
        </button>
      </div>
    </aside>
  );
}
