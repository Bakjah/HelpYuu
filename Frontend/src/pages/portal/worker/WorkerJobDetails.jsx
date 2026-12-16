import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../../../lib/api';
import { REFRESH_INTERVALS, useAction, useApiData } from '../../../hooks/useApiData';
import { useAuth } from '../../../context/AuthContext';
import PageHeader from '../../../components/ui/PageHeader';
import { budgetRange, difficultyLabel, offerStatusLabel, rupiah } from '../../../lib/format';

export default function WorkerJobDetails() {
  const { id } = useParams();
  const { user } = useAuth();
  const { notice, busy, run } = useAction();
  const { data: job, loading } = useApiData(() => api.job(id), [id], { interval: REFRESH_INTERVALS.fast });
  const [price, setPrice] = useState('');
  const [message, setMessage] = useState('');

  const myOffer = (job?.offers ?? []).find((offer) => offer.worker?.id === user?.id);

  const handleSubmit = async (event) => {
    event.preventDefault();

    const payload = await run(
      () =>
        api.createOffer(job.id, {
          proposed_price: Number(price),
          message: message || null,
        }),
      'Your offer has been sent.',
    );

    if (payload) {
      setPrice('');
      setMessage('');
    }
  };

  if (loading) return <p className="page-desc">Loading job…</p>;
  if (!job) return <p className="page-desc">Job not found.</p>;

  return (
    <>
      <PageHeader
        eyebrow="Job details"
        heading={job.title}
        description={`Posted by ${job.customer?.name ?? 'a verified student'} • ${job.category?.name ?? ''}`}
      />

      <div className="detail-layout">
        <section className="panel panel--pad detail-card">
          <h3 className="panel__title">Task description</h3>
          <p className="detail-card__subtitle">
            {job.category?.name ?? '—'} • {job.location?.name ?? '—'}
          </p>

          <p className="detail-card__difficulty">{difficultyLabel(job.difficulty).toUpperCase()} DIFFICULTY</p>

          <p className="detail-card__body">{job.description ?? 'No description provided.'}</p>

          <div className="detail-card__row">
            <div>
              <p className="field__label">Location</p>
              <p className="input input--read">{job.location?.name ?? '—'}</p>
            </div>
            <div>
              <p className="field__label">Route</p>
              <p className="input input--read">{job.route ?? '—'}</p>
            </div>
          </div>

          <div className="detail-card__row">
            <div>
              <p className="field__label">Preferred schedule</p>
              <p className="input input--read">{job.schedule ?? '—'}</p>
            </div>
            <div>
              <p className="field__label">Estimated duration</p>
              <p className="input input--read">{job.estimated_duration ?? '—'}</p>
            </div>
          </div>

          {job.customer_note ? <p className="detail-card__note">{job.customer_note}</p> : null}
        </section>

        <section className="panel panel--pad offer-panel">
          <h3 className="panel__title">Send your offer</h3>
          <p className="detail-card__subtitle">
            Customer budget {budgetRange(job.budget_min, job.budget_max)}
          </p>

          {myOffer ? (
            <>
              <p className="offer-panel__helper">
                You already offered {rupiah(myOffer.current_price ?? myOffer.proposed_price)}. The customer
                sees it on their side, and you can negotiate further in Messages.
              </p>

              <div className="offer-panel__summary">
                <span className="badge badge--muted">{offerStatusLabel(myOffer.status)}</span>
                <span className="offer-panel__price">
                  {rupiah(myOffer.current_price ?? myOffer.proposed_price)}
                </span>
              </div>

              <Link className="btn btn--primary btn--block" to="/portal/worker/messages" style={{ marginTop: 18 }}>
                Open negotiation
              </Link>
            </>
          ) : (
            <>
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

                <label className="field" style={{ marginTop: 14 }}>
                  <span className="field__label">Note to the customer</span>
                  <textarea
                    className="input input--area"
                    rows={3}
                    maxLength={500}
                    placeholder="When can you do it?"
                    value={message}
                    onChange={(event) => setMessage(event.target.value)}
                  />
                </label>

                {notice ? <div className={`notice notice--${notice.type}`} style={{ marginTop: 12 }}>{notice.text}</div> : null}

                <button className="btn btn--primary btn--block" type="submit" disabled={busy} style={{ marginTop: 18 }}>
                  {busy ? 'Sending…' : 'Submit offer'}
                </button>
              </form>

              <p className="offer-panel__note">You can negotiate until both sides agree.</p>
            </>
          )}
        </section>
      </div>
    </>
  );
}
