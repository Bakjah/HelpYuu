import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useWorkerData } from '../hooks/useWorkerData';
import { withDemoMeta } from '../lib/derive';
import PageHeader from '../components/ui/PageHeader';
import { budgetRange, difficultyLabel } from '../lib/format';

export default function JobDetails() {
  const { id } = useParams();
  const { user } = useAuth();
  const { snapshot, refresh } = useWorkerData();
  const [fetchedJob, setFetchedJob] = useState(null);
  const [price, setPrice] = useState('');
  const [status, setStatus] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;

    api
      .job(id)
      .then((payload) => {
        if (active) setFetchedJob(withDemoMeta(payload.data));
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [id]);

  const job = snapshot?.jobs?.find((item) => String(item.id) === String(id)) ?? fetchedJob;

  if (!job) {
    return <p className="page-desc">Job not found.</p>;
  }

  const suggested = budgetRange(job.budget_min, job.budget_max);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setStatus(null);
    setSubmitting(true);

    try {
      await api.createOffer(job.id, {
        worker_id: user.id,
        proposed_price: Number(price),
      });
      setStatus({ type: 'success', text: 'Your offer has been sent.' });
      setPrice('');
      refresh();
    } catch (exception) {
      setStatus({ type: 'error', text: exception.message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="Job details"
        heading={job.title}
        description={`Posted by a verified Telkom University student • ${job.customer?.name ?? 'Customer'}`}
      />

      <div className="detail-layout">
        <section className="panel panel--pad detail-card">
          <div className="detail-card__head">
            <h3 className="panel__title">Task description</h3>
            <p className="detail-card__subtitle">
              {job.category?.name ?? '—'} • {job.location?.name ?? '—'}
            </p>
          </div>

          <p className="detail-card__difficulty">{difficultyLabel(job.difficulty).toUpperCase()} DIFFICULTY</p>

          <p className="detail-card__body">{job.description ?? 'No description provided.'}</p>

          <div className="detail-card__fields">
            <p className="field__label">Location</p>
            <p className="input input--read">{job.location?.name ?? '—'}</p>
          </div>

          <div className="detail-card__row">
            <div>
              <p className="field__label">Preferred schedule</p>
              <p className="input input--read">{job.preferred_schedule ?? job.schedule ?? '—'}</p>
            </div>
            <div>
              <p className="field__label">Estimated duration</p>
              <p className="input input--read">{job.estimated_duration ?? '—'}</p>
            </div>
          </div>

          {job.customer_note ? <p className="detail-card__note">{job.customer_note}</p> : null}
        </section>

        <section className="panel panel--pad offer-panel">
          <div className="offer-panel__head">
            <h3 className="panel__title">Send your offer</h3>
            <p className="detail-card__subtitle">Customer suggested {suggested}</p>
          </div>

          <p className="offer-panel__helper">Enter the amount you can complete the task for.</p>

          <form onSubmit={handleSubmit}>
            <label className="field">
              <span className="field__label">Your price</span>
              <input
                className="input"
                type="number"
                required
                min={5000}
                step={500}
                placeholder="45000"
                value={price}
                onChange={(event) => setPrice(event.target.value)}
              />
            </label>

            {status ? (
              <div className={`notice notice--${status.type}`} style={{ marginTop: 12 }}>
                {status.text}
              </div>
            ) : null}

            <button className="btn btn--primary" type="submit" disabled={submitting} style={{ marginTop: 3 }}>
              {submitting ? 'Sending…' : 'Submit offer'}
            </button>
          </form>

          <p className="offer-panel__note">You can negotiate until both sides agree.</p>
        </section>
      </div>
    </>
  );
}
