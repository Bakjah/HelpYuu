import { Link } from 'react-router-dom';
import { api } from '../../../lib/api';
import { REFRESH_INTERVALS, useAction, useApiData } from '../../../hooks/useApiData';
import PageHeader from '../../../components/ui/PageHeader';
import { jobDestination, jobPickup, jobStatusLabel, rupiah } from '../../../lib/format';

export default function WorkerActiveJobs() {
  const { notice, busy, run } = useAction();
  const { data, loading, reload } = useApiData(() => api.activeJobs(), [], { interval: REFRESH_INTERVALS.fast });

  const jobs = data ?? [];

  const handleStatus = async (job, status) => {
    const payload = await run(
      () => api.updateWorkerJobStatus(job.id, status),
      'Status tugas berhasil diperbarui.',
    );
    if (payload) reload();
  };

  const handleConfirmCash = async (job) => {
    const payload = await run(
      () => api.confirmCashPayment(job.payment.id),
      'Pembayaran tunai dikonfirmasi.',
    );
    if (payload) reload();
  };

  return (
    <>
      <PageHeader
        eyebrow="Worker space"
        heading="Active jobs"
        description="Accepted offers and tasks assigned to you."
      />

      {notice ? <div className={`notice notice--${notice.type}`}>{notice.text}</div> : null}

      <section className="panel panel--pad">
        {loading ? (
          <p className="page-desc">Loading your tasks…</p>
        ) : jobs.length === 0 ? (
          <p className="page-desc">No active jobs yet. Accepted offers will appear here.</p>
        ) : (
          jobs.map((job) => {
            const acceptedOffer = (job.offers ?? [])[0];
            const price = acceptedOffer?.proposed_price ?? acceptedOffer?.counter_price;

            return (
              <article key={job.id} className="job-row">
                <div className="job-row__main">
                  <p className="job-row__title">{job.title}</p>
                  <p className="job-row__meta">
                    {job.category?.name} • {job.location?.name} • Customer: {job.customer?.name}
                  </p>
                  <p className="job-row__meta">
                    Agreed price {rupiah(price)} • {job.schedule ?? 'Flexible schedule'}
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
                </div>

                <div className="job-row__side">
                  <span className="badge badge--muted">{jobStatusLabel(job.status)}</span>

                  <Link className="btn btn--outline" to={`/portal/worker/jobs/${job.id}`}>
                    Open details
                  </Link>

                  {job.payment?.method === 'cash' && job.payment?.status === 'pending' ? (
                    <button
                      type="button"
                      className="btn btn--outline"
                      disabled={busy}
                      onClick={() => handleConfirmCash(job)}
                    >
                      Confirm cash received
                    </button>
                  ) : null}

                  {job.status === 'accepted' ? (
                    <button
                      type="button"
                      className="btn btn--primary"
                      disabled={busy}
                      onClick={() => handleStatus(job, 'in_progress')}
                    >
                      Start job
                    </button>
                  ) : null}

                  {job.status === 'in_progress' ? (
                    <button
                      type="button"
                      className="btn btn--primary"
                      disabled={busy}
                      onClick={() => handleStatus(job, 'completed')}
                    >
                      Mark as completed
                    </button>
                  ) : null}
                </div>
              </article>
            );
          })
        )}
      </section>
    </>
  );
}
