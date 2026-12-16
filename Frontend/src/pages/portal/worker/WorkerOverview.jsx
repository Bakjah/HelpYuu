import { Link } from 'react-router-dom';
import { api } from '../../../lib/api';
import { REFRESH_INTERVALS, useApiData } from '../../../hooks/useApiData';
import PageHeader from '../../../components/ui/PageHeader';
import StatCard from '../../../components/ui/StatCard';
import { budgetRange, compactRupiah } from '../../../lib/format';

export default function WorkerOverview() {
  const { data: stats } = useApiData(() => api.workerStats(), [], { interval: REFRESH_INTERVALS.normal });
  const { data: jobs } = useApiData(() => api.jobs(), [], { interval: REFRESH_INTERVALS.fast });

  const openJobs = (jobs ?? []).filter((job) => ['open', 'negotiating'].includes(job.status));

  return (
    <>
      <PageHeader
        eyebrow="Worker space"
        heading="Find your next campus task"
        description="Explore requests, send a fair offer, and grow your reputation."
      />

      <div className="stats-row">
        <StatCard label="Available jobs" value={stats?.available_jobs ?? '—'} />
        <StatCard label="Active tasks" value={stats?.active_tasks ?? '—'} />
        <StatCard label="Completed jobs" value={stats?.completed_jobs ?? '—'} />
        <StatCard label="Total earnings" value={compactRupiah(stats?.total_earnings ?? 0)} />
      </div>

      <section className="panel panel--table">
        <h3 className="panel__title">Jobs that match you</h3>
        <p className="panel__subtitle">Open requests from verified students</p>

        {openJobs.length === 0 ? (
          <p className="page-desc">No open jobs right now.</p>
        ) : (
          openJobs.slice(0, 6).map((job) => (
            <article key={job.id} className="job-row">
              <div className="job-row__main">
                <p className="job-row__title">{job.title}</p>
                <p className="job-row__meta">
                  {job.category?.name} • {job.location?.code} •{' '}
                  {budgetRange(job.budget_min, job.budget_max, 'dense')}
                </p>
                <p className="job-row__meta">
                  {job.schedule ?? 'Flexible schedule'} • {job.difficulty}
                </p>
              </div>
              <div className="job-row__side">
                <Link className="btn btn--primary" to={`/portal/worker/jobs/${job.id}`}>
                  Make an offer
                </Link>
              </div>
            </article>
          ))
        )}
      </section>
    </>
  );
}
