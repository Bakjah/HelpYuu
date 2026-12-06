import { useWorkerData } from '../hooks/useWorkerData';
import PageHeader from '../components/ui/PageHeader';
import StatCard from '../components/ui/StatCard';
import DataTable from '../components/ui/DataTable';
import { compactRupiah, formatDate, formatRating, rupiah } from '../lib/format';

const COLUMNS = [
  { key: 'task', label: 'Task', width: '306fr' },
  { key: 'customer', label: 'Customer', width: '227fr' },
  { key: 'completed', label: 'Completed', width: '216fr' },
  { key: 'earned', label: 'Earned', width: '162fr' },
  { key: 'rating', label: 'Rating', width: '143fr' },
];

export default function WorkHistory() {
  const { snapshot } = useWorkerData();

  if (!snapshot) return null;

  const { stats, history, profile } = snapshot;

  const rows = history.map((entry) => ({
    id: entry.id,
    task: entry.task,
    customer: entry.customer,
    completed: formatDate(entry.completedAt),
    earned: rupiah(entry.earned),
    rating: `${Number(entry.rating ?? 0).toFixed(1)} / 5`,
  }));

  return (
    <>
      <PageHeader
        eyebrow="Your performance"
        heading="Work history & reputation"
        description="Build trust with consistent, high-quality campus service."
      />

      <div className="stats-row">
        <StatCard label="Completed jobs" value={stats.completedJobs} />
        <StatCard label="Cancelled jobs" value={String(stats.cancelledJobs).padStart(2, '0')} />
        <StatCard label="Average rating" value={formatRating(profile.rating)} />
        <StatCard label="Total earnings" value={compactRupiah(stats.totalEarnings)} />
      </div>

      <section className="panel panel--table">
        <h3 className="panel__title">Completed work</h3>
        <p className="panel__subtitle">Your recent completed tasks</p>
        <DataTable columns={COLUMNS} rows={rows} emptyText="No completed tasks yet." />
      </section>
    </>
  );
}
