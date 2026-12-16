import { Link } from 'react-router-dom';
import { api } from '../../../lib/api';
import { REFRESH_INTERVALS, useApiData } from '../../../hooks/useApiData';
import PageHeader from '../../../components/ui/PageHeader';
import StatCard from '../../../components/ui/StatCard';
import { compactRupiah } from '../../../lib/format';

export default function CustomerOverview() {
  const { data: stats } = useApiData(() => api.customerStats(), [], { interval: REFRESH_INTERVALS.normal });
  const { data: catalog } = useApiData(() => api.categories(), [], { interval: REFRESH_INTERVALS.slow });

  const categories = catalog?.categories ?? [];
  const locations = catalog?.locations ?? [];

  return (
    <>
      <PageHeader
        eyebrow="Customer space"
        heading="Need a hand with something?"
        description="Post a task and let trusted campus helpers come to you."
      />

      <div className="stats-row">
        <StatCard label="Active tasks" value={stats?.active_jobs ?? '—'} />
        <StatCard label="Offers received" value={stats?.offers_received ?? '—'} />
        <StatCard label="Completed tasks" value={stats?.completed_jobs ?? '—'} />
        <StatCard label="Total spent" value={compactRupiah(stats?.total_spent ?? 0)} />
      </div>

      <section className="panel panel--table">
        <h3 className="panel__title">Pick a service</h3>
        <p className="panel__subtitle">Start a task in the category that fits you best</p>

        <div className="service-grid">
          {categories.map((category) => (
            <Link key={category.id} to="/portal/customer/create-job" className="service-card">
              <span className="service-card__name">{category.name}</span>
              <span className="service-card__desc">{category.description}</span>
              <span className="service-card__price">
                {compactRupiah(category.min_price)} – {compactRupiah(category.max_price)}
              </span>
            </Link>
          ))}
        </div>
      </section>

      {stats?.unreviewed_jobs > 0 ? (
        <section className="panel panel--table">
          <h3 className="panel__title">Waiting for your review</h3>
          <p className="panel__subtitle">
            {stats.unreviewed_jobs} completed {stats.unreviewed_jobs === 1 ? 'task has' : 'tasks have'} no rating yet.
          </p>
          <Link className="btn btn--primary" to="/portal/customer/reviews" style={{ marginTop: 14 }}>
            Leave a review
          </Link>
        </section>
      ) : null}

      <section className="panel panel--table">
        <h3 className="panel__title">Campus pickup points</h3>
        <p className="panel__subtitle">Where helpers meet you</p>
        <div className="chip-row">
          {locations.map((location) => (
            <span key={location.id} className="badge badge--muted">
              {location.code}
            </span>
          ))}
        </div>
      </section>
    </>
  );
}
