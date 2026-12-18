import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../../lib/api';
import { REFRESH_INTERVALS, useAction, useApiData } from '../../../hooks/useApiData';
import PageHeader from '../../../components/ui/PageHeader';
import { MY_JOB_TABS, budgetRange, jobDestination, jobPickup, jobStatusLabel } from '../../../lib/format';

export default function CustomerMyJobs() {
  const { notice, busy, run } = useAction();
  const { data, loading, reload } = useApiData(() => api.customerJobs(), [], { interval: REFRESH_INTERVALS.fast });
  const [tab, setTab] = useState('finding_helper');

  const tabs = data?.tabs ?? {};
  const counts = data?.counts ?? {};
  const jobs = tabs[tab] ?? [];

  const handleCancel = async (job) => {
    const payload = await run(() => api.cancelJob(job.id), 'Tugas berhasil dibatalkan.');
    if (payload) reload();
  };

  return (
    <>
      <PageHeader
        eyebrow="Customer space"
        heading="My jobs"
        description="Track every task from posting to payment."
      />

      {notice ? <div className={`notice notice--${notice.type}`}>{notice.text}</div> : null}

      <div className="tab-row">
        {MY_JOB_TABS.map((item) => (
          <button
            key={item.key}
            type="button"
            className={`tab${tab === item.key ? ' is-active' : ''}`}
            onClick={() => setTab(item.key)}
          >
            {item.label}
            <span className="tab__count">{counts[item.key] ?? 0}</span>
          </button>
        ))}
      </div>

      {loading ? (
        <p className="page-desc">Loading your jobs…</p>
      ) : jobs.length === 0 ? (
        <section className="panel panel--pad">
          <p className="page-desc">Nothing in this tab yet.</p>
        </section>
      ) : (
        <section className="panel panel--pad">
          {jobs.map((job) => (
            <article key={job.id} className="job-row">
              <div className="job-row__main">
                <p className="job-row__title">{job.title}</p>
                <p className="job-row__meta">
                  {job.category?.name} • {job.location?.code} •{' '}
                  {budgetRange(job.budget_min, job.budget_max, 'dense')}
                </p>
                <p className="job-row__meta">
                  {job.schedule ?? 'Flexible schedule'} • {job.offers?.length ?? 0} offer
                  {(job.offers?.length ?? 0) === 1 ? '' : 's'} received
                </p>

                {jobPickup(job) ? (
                  <p className="job-row__meta">
                    Pickup {job.address_detail ? `— ${job.address_detail}` : 'pinned on the map'}
                  </p>
                ) : null}

                {jobDestination(job) ? (
                  <p className="job-row__meta">
                    Destination {job.destination_note ? `— ${job.destination_note}` : 'pinned on the map'}
                  </p>
                ) : null}

                {job.points_adjusted_at ? (
                  <p className="job-row__meta">Your helper adjusted the meeting point</p>
                ) : null}
              </div>

              <div className="job-row__side">
                <span className="badge badge--muted">{jobStatusLabel(job.status)}</span>

                {['finding_helper', 'choosing_helper'].includes(tab) ? (
                  <div className="job-row__actions">
                    {job.offers?.length ? (
                      <Link className="btn btn--primary" to={`/portal/customer/jobs/${job.id}/offers`}>
                        Compare offers
                      </Link>
                    ) : null}
                    <button
                      type="button"
                      className="btn btn--outline"
                      disabled={busy}
                      onClick={() => handleCancel(job)}
                    >
                      Cancel task
                    </button>
                  </div>
                ) : null}

                {tab === 'completed' ? (
                  <Link className="btn btn--outline" to="/portal/customer/reviews">
                    Leave a review
                  </Link>
                ) : null}
              </div>
            </article>
          ))}
        </section>
      )}
    </>
  );
}
