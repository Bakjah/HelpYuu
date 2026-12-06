import { useNavigate } from 'react-router-dom';
import { useWorkerData } from '../hooks/useWorkerData';
import PageHeader from '../components/ui/PageHeader';
import StatCard from '../components/ui/StatCard';
import DataTable from '../components/ui/DataTable';
import { budgetRange, difficultyLabel, formatRating } from '../lib/format';

const COLUMNS = [
  { key: 'task', label: 'Task', width: '293fr' },
  { key: 'location', label: 'Location', width: '217fr' },
  { key: 'difficulty', label: 'Difficulty', width: '190fr' },
  { key: 'offer', label: 'Customer offer', width: '355fr' },
];

export default function WorkerDashboard() {
  const navigate = useNavigate();
  const { snapshot } = useWorkerData();

  if (!snapshot) return null;

  const { jobs, stats, profile } = snapshot;
  const openJobs = jobs.filter((job) => job.status === 'open');

  const rows = openJobs.slice(0, 4).map((job) => ({
    id: job.id,
    task: job.title,
    location: job.location?.short ?? job.location?.code ?? '—',
    difficulty: difficultyLabel(job.difficulty),
    offer: budgetRange(job.budget_min, job.budget_max, 'dense'),
  }));

  return (
    <>
      <PageHeader
        eyebrow="Worker space"
        heading="Find your next campus task"
        description="Explore requests, send a fair offer, and grow your reputation."
      />

      <div className="stats-row">
        <StatCard label="Available jobs" value={stats.availableJobs} onClick={() => navigate('/worker/find-jobs')} />
        <StatCard label="Active tasks" value={String(stats.activeTasks).padStart(2, '0')} />
        <StatCard label="Completed jobs" value={stats.completedJobs} onClick={() => navigate('/worker/work-history')} />
        <StatCard label="Your rating" value={formatRating(profile.rating)} />
      </div>

      <section className="panel panel--table panel--table--inset">
        <h3 className="panel__title">Jobs that match you</h3>
        <p className="panel__subtitle">Based on your selected service categories</p>
        <DataTable columns={COLUMNS} rows={rows} emptyText="No open jobs right now." ruled />
      </section>
    </>
  );
}
