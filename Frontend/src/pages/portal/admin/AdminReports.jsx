import { api } from '../../../lib/api';
import { REFRESH_INTERVALS, useApiData } from '../../../hooks/useApiData';
import PageHeader from '../../../components/ui/PageHeader';
import StatCard from '../../../components/ui/StatCard';
import { compactRupiah, rupiah } from '../../../lib/format';

export default function AdminReports() {
  const { data } = useApiData(() => api.adminReports(), [], { interval: REFRESH_INTERVALS.slow });

  const days = data?.days ?? [];
  const topWorkers = data?.top_workers ?? [];
  const breakdown = data?.category_breakdown ?? [];
  const totals = data?.totals ?? {};

  const peak = Math.max(...days.map((day) => day.jobs), 1);

  return (
    <>
      <PageHeader
        eyebrow="Administration"
        heading="Reports"
        description="Activity over the last seven days and who is doing the work."
      />

      <div className="stats-row">
        <StatCard label="Total jobs" value={totals.jobs ?? '—'} />
        <StatCard label="Total offers" value={totals.offers ?? '—'} />
        <StatCard label="Revenue" value={compactRupiah(totals.revenue ?? 0)} />
        <StatCard label="Reviews" value={totals.reviews ?? '—'} />
      </div>

      <section className="panel panel--table">
        <h3 className="panel__title">Jobs posted per day</h3>
        <p className="panel__subtitle">Last seven days</p>

        <div className="bar-chart">
          {days.map((day) => (
            <div key={day.date} className="bar-chart__column">
              <span className="bar-chart__value">{day.jobs}</span>
              <div className="bar-chart__bar" style={{ height: `${(day.jobs / peak) * 100}%` }} />
              <span className="bar-chart__label">{day.label}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="panel panel--table">
        <h3 className="panel__title">Top helpers</h3>
        <p className="panel__subtitle">Ranked by rating</p>

        {topWorkers.length === 0 ? (
          <p className="page-desc">No rated helpers yet.</p>
        ) : (
          topWorkers.map((worker, index) => (
            <article key={worker.id} className="job-row">
              <div className="job-row__main">
                <p className="job-row__title">
                  {index + 1}. {worker.name}
                </p>
                <p className="job-row__meta">{worker.rating_count} reviews</p>
              </div>
              <div className="job-row__side">
                <span className="badge badge--brand">{Number(worker.rating_avg ?? 0).toFixed(1)} / 5</span>
              </div>
            </article>
          ))
        )}
      </section>

      <section className="panel panel--table">
        <h3 className="panel__title">Jobs per category</h3>
        <p className="panel__subtitle">Where the demand is</p>

        {breakdown.map((category) => (
          <div key={category.id} className="breakdown-row">
            <span className="breakdown-row__name">{category.name}</span>
            <span className="breakdown-row__bar">
              <span
                className="breakdown-row__fill"
                style={{
                  width: `${(category.jobs_count / Math.max(...breakdown.map((c) => c.jobs_count), 1)) * 100}%`,
                }}
              />
            </span>
            <span className="breakdown-row__count">{category.jobs_count}</span>
          </div>
        ))}

        <p className="page-desc">Revenue collected: {rupiah(totals.revenue ?? 0)}</p>
      </section>
    </>
  );
}
