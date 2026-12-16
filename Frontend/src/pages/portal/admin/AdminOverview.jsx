import { api } from '../../../lib/api';
import { REFRESH_INTERVALS, useApiData } from '../../../hooks/useApiData';
import PageHeader from '../../../components/ui/PageHeader';
import StatCard from '../../../components/ui/StatCard';
import { compactRupiah } from '../../../lib/format';

export default function AdminOverview() {
  const { data: stats } = useApiData(() => api.adminStats(), [], { interval: REFRESH_INTERVALS.normal });
  const { data: ktm } = useApiData(() => api.ktmVerifications(), [], { interval: REFRESH_INTERVALS.normal });

  const queue = ktm ?? [];

  return (
    <>
      <PageHeader
        eyebrow="Administration"
        heading="Platform overview"
        description="A snapshot of students, jobs, payments, and verification."
      />

      <div className="stats-row">
        <StatCard label="Total students" value={stats?.total_students ?? '—'} />
        <StatCard label="Pending KTM" value={stats?.pending_ktm ?? '—'} />
        <StatCard label="Open jobs" value={stats?.open_jobs ?? '—'} />
        <StatCard label="Revenue" value={compactRupiah(stats?.revenue ?? 0)} />
      </div>

      <div className="stats-row stats-row--two">
        <StatCard label="Workers" value={stats?.workers ?? '—'} />
        <StatCard label="Customers" value={stats?.customers ?? '—'} />
        <StatCard label="Completed jobs" value={stats?.completed_jobs ?? '—'} />
        <StatCard label="Accepted offers" value={stats?.accepted_offers ?? '—'} />
        <StatCard label="Reviews" value={stats?.total_reviews ?? '—'} />
        <StatCard label="Average rating" value={`${Number(stats?.average_rating ?? 0).toFixed(2)} / 5`} />
        <StatCard label="Pending payments" value={stats?.pending_payments ?? '—'} />
        <StatCard label="Categories" value={stats?.categories ?? '—'} />
      </div>

      <section className="panel panel--table">
        <h3 className="panel__title">KTM verification queue</h3>
        <p className="panel__subtitle">Students waiting for campus verification</p>

        {queue.length === 0 ? (
          <p className="page-desc">Nothing in the queue.</p>
        ) : (
          queue.slice(0, 6).map((user) => (
            <article key={user.id} className="job-row">
              <div className="job-row__main">
                <p className="job-row__title">{user.name}</p>
                <p className="job-row__meta">
                  {user.nim} • {user.role}
                </p>
              </div>
              <div className="job-row__side">
                <span className="badge badge--muted">{user.verification_status}</span>
              </div>
            </article>
          ))
        )}
      </section>
    </>
  );
}
