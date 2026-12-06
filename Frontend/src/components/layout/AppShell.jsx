import { Outlet, useLocation } from 'react-router-dom';
import Topbar from './Topbar';
import Sidebar from './Sidebar';
import { useAuth } from '../../context/AuthContext';
import logo from '../../assets/brand/logo.png';

const PAGE_META = {
  '/worker/find-jobs': {
    title: 'Find Jobs',
    subtitle: 'Browse open tasks posted by verified Telkom University students.',
  },
  '/worker/offers': {
    title: 'My Offers',
    subtitle: 'Track your price proposals and customer responses.',
  },
  '/worker/work-history': {
    title: 'Work History',
    subtitle: 'Your completed tasks, earnings, and student reviews.',
  },
  '/worker/profile': {
    title: 'Worker Profile',
    subtitle: 'Manage your services and public reputation.',
  },
};

export default function AppShell() {
  const { pathname } = useLocation();
  const { user } = useAuth();

  const meta =
    pathname === '/worker/overview'
      ? {
          title: 'Worker Dashboard',
          subtitle: `Good afternoon, ${user?.name?.split(' ')[0] ?? 'there'}. Ready to help someone on campus?`,
        }
      : (PAGE_META[pathname] ?? {
          title: 'Job Details',
          subtitle: 'Review the request and send your price offer.',
        });

  return (
    <div className="app">
      <img className="brand-logo" src={logo} alt="HelpYuu" />
      <Topbar title={meta.title} subtitle={meta.subtitle} />
      <Sidebar />
      <main className="main">
        <div className="main__content">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
