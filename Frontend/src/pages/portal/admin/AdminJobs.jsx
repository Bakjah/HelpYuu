import { useState } from 'react';
import { api } from '../../../lib/api';
import { REFRESH_INTERVALS, useAction, useApiData } from '../../../hooks/useApiData';
import PageHeader from '../../../components/ui/PageHeader';
import { budgetRange, jobStatusLabel } from '../../../lib/format';

const STATUSES = ['open', 'negotiating', 'accepted', 'in_progress', 'completed', 'cancelled'];

export default function AdminJobs() {
  const { notice, busy, run } = useAction();
  const [filters, setFilters] = useState({ status: '', search: '' });
  const { data, reload } = useApiData(() => api.adminJobs(filters), [filters.status, filters.search], {
    interval: REFRESH_INTERVALS.normal,
  });

  const jobs = data ?? [];

  const update = async (job, status) => {
    const payload = await run(() => api.updateAdminJob(job.id, status), 'Job status updated.');
    if (payload) reload();
  };

  return (
    <>
      <PageHeader
        eyebrow="Administration"
        heading="Job management"
        description="Every task posted on the platform, and where it stands."
      />

      {notice ? <div className={`notice notice--${notice.type}`}>{notice.text}</div> : null}

      <div className="filter-bar">
        <div className="filter-bar__options">
          <input
            className="input"
            style={{ width: 220 }}
            placeholder="Search job title"
            value={filters.search}
            onChange={(event) => setFilters({ ...filters, search: event.target.value })}
          />

          <select
            className="filter-bar__option"
            value={filters.status}
            onChange={(event) => setFilters({ ...filters, status: event.target.value })}
          >
            <option value="">Any status</option>
            {STATUSES.map((status) => (
              <option key={status} value={status}>
                {jobStatusLabel(status)}
              </option>
            ))}
          </select>
        </div>

        <span className="page-desc">{jobs.length} jobs</span>
      </div>

      <section className="panel panel--pad">
        {jobs.length === 0 ? (
          <p className="page-desc">No jobs match these filters.</p>
        ) : (
          jobs.map((job) => (
            <article key={job.id} className="job-row">
              <div className="job-row__main">
                <p className="job-row__title">{job.title}</p>
                <p className="job-row__meta">
                  {job.customer?.name ?? '—'} • {job.category?.name ?? '—'} • {job.location?.code ?? '—'}
                </p>
                <p className="job-row__meta">
                  {budgetRange(job.budget_min, job.budget_max, 'dense')} • {job.offers_count ?? 0} offers
                </p>
              </div>

              <div className="job-row__side job-row__actions">
                <span className="badge badge--muted">{jobStatusLabel(job.status)}</span>
                <select
                  className="input input--compact"
                  value={job.status}
                  disabled={busy}
                  onChange={(event) => update(job, event.target.value)}
                >
                  {STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {jobStatusLabel(status)}
                    </option>
                  ))}
                </select>
              </div>
            </article>
          ))
        )}
      </section>
    </>
  );
}
