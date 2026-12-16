import { api } from '../../../lib/api';
import { REFRESH_INTERVALS, useApiData } from '../../../hooks/useApiData';
import PageHeader from '../../../components/ui/PageHeader';
import StatCard from '../../../components/ui/StatCard';
import { compactRupiah, formatDate, rupiah } from '../../../lib/format';

export default function WorkerWorkHistory() {
  const { data: stats } = useApiData(() => api.workerStats(), [], { interval: REFRESH_INTERVALS.slow });
  const { data: offers } = useApiData(() => api.workerOffers(), [], { interval: REFRESH_INTERVALS.fast });

  const completed = (offers ?? []).filter((offer) => offer.status === 'accepted');

  return (
    <>
      <PageHeader
        eyebrow="Your performance"
        heading="Work history & reputation"
        description="Build trust with consistent, high-quality campus service."
      />

      <div className="stats-row">
        <StatCard label="Completed jobs" value={stats?.completed_jobs ?? '—'} />
        <StatCard label="Cancelled jobs" value={stats?.cancelled_jobs ?? '—'} />
        <StatCard label="Your rating" value={`${Number(stats?.rating ?? 0).toFixed(1)} / 5`} />
        <StatCard label="Total earnings" value={compactRupiah(stats?.total_earnings ?? 0)} />
      </div>

      <section className="panel panel--pad">
        <h3 className="panel__title">Accepted work</h3>
        <p className="panel__subtitle">Your accepted tasks and their earnings</p>

        {completed.length === 0 ? (
          <p className="page-desc">No completed tasks yet.</p>
        ) : (
          completed.map((offer) => (
            <article key={offer.id} className="job-row">
              <div className="job-row__main">
                <p className="job-row__title">{offer.job?.title ?? 'Campus task'}</p>
                <p className="job-row__meta">{offer.job?.location?.code ?? '—'}</p>
                <p className="job-row__meta">Updated {formatDate(offer.updated_at ?? offer.created_at)}</p>
              </div>
              <div className="job-row__side">
                <span className="badge badge--success">{rupiah(offer.proposed_price)}</span>
              </div>
            </article>
          ))
        )}
      </section>
    </>
  );
}
