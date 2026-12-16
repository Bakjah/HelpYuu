import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../../../lib/api';
import { REFRESH_INTERVALS, useAction, useApiData } from '../../../hooks/useApiData';
import PageHeader from '../../../components/ui/PageHeader';
import { budgetRange, customerOfferStatusLabel, formatRating, rupiah } from '../../../lib/format';

export default function CustomerCompareOffers() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { notice, busy, run } = useAction();
  const { data, loading, reload } = useApiData(() => api.jobOffers(id), [id], { interval: REFRESH_INTERVALS.live });
  const [counterFor, setCounterFor] = useState(null);
  const [counterPrice, setCounterPrice] = useState('');
  const [counterBody, setCounterBody] = useState('');

  const job = data?.job;
  const offers = data?.offers ?? [];

  const handleAccept = async (offer) => {
    const payload = await run(() => api.acceptOffer(offer.id), 'Penawaran diterima.');
    if (payload?.data?.payment) navigate('/portal/customer/payments');
  };

  const handleReject = async (offer) => {
    const payload = await run(() => api.rejectOffer(offer.id), 'Penawaran ditolak.');
    if (payload) reload();
  };

  const handleCounter = async (offer) => {
    const payload = await run(
      () =>
        api.counterOffer(offer.id, {
          price: Number(counterPrice),
          body: counterBody || null,
        }),
      'Tawaran balasan terkirim.',
    );

    if (payload) {
      setCounterFor(null);
      setCounterPrice('');
      setCounterBody('');
      reload();
    }
  };

  if (loading) return <p className="page-desc">Loading offers…</p>;

  return (
    <>
      <PageHeader
        eyebrow="Customer space"
        heading={job?.title ?? 'Compare offers'}
        description={
          job
            ? `${job.category?.name} • ${job.location?.name} • ${budgetRange(job.budget_min, job.budget_max)}`
            : 'Pick the helper that fits your task best.'
        }
      />

      {notice ? <div className={`notice notice--${notice.type}`}>{notice.text}</div> : null}

      {offers.length === 0 ? (
        <section className="panel panel--pad">
          <p className="page-desc">No offers yet. Helpers are still reviewing your task.</p>
        </section>
      ) : (
        <div className="offer-compare">
          {offers.map((offer) => (
            <article key={offer.id} className="panel panel--pad offer-card">
              <div className="offer-card__head">
                <div>
                  <p className="offer-card__name">{offer.worker?.name ?? 'Helper'}</p>
                  <p className="offer-card__meta">
                    NIM {offer.worker?.nim ?? '—'} •{' '}
                    {offer.worker?.rating_count
                      ? formatRating(offer.worker.rating_avg)
                      : 'No rating yet'}
                  </p>
                </div>
                <span className="badge badge--muted">{customerOfferStatusLabel(offer.status)}</span>
              </div>

              <p className="offer-card__price">
                {rupiah(offer.counter_price ?? offer.proposed_price)}
              </p>

              {offer.message ? <p className="offer-card__message">“{offer.message}”</p> : null}

              {offer.worker?.receivedReviews?.length ? (
                <div className="offer-card__reviews">
                  {offer.worker.receivedReviews.slice(0, 2).map((review) => (
                    <p key={review.id} className="offer-card__review">
                      {review.rating}/5 — {review.comment}
                    </p>
                  ))}
                </div>
              ) : null}

              {offer.status === 'pending' ? (
                counterFor === offer.id ? (
                  <div className="offer-card__counter">
                    <label className="field">
                      <span className="field__label">Your counter price</span>
                      <input
                        className="input"
                        type="number"
                        min={5000}
                        step={500}
                        value={counterPrice}
                        onChange={(event) => setCounterPrice(event.target.value)}
                      />
                    </label>

                    <label className="field">
                      <span className="field__label">Message</span>
                      <input
                        className="input"
                        placeholder="Optional note"
                        value={counterBody}
                        onChange={(event) => setCounterBody(event.target.value)}
                      />
                    </label>

                    <div className="offer-card__actions">
                      <button
                        type="button"
                        className="btn btn--primary"
                        disabled={busy || !counterPrice}
                        onClick={() => handleCounter(offer)}
                      >
                        Send counter
                      </button>
                      <button type="button" className="btn btn--outline" onClick={() => setCounterFor(null)}>
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="offer-card__actions">
                    <button
                      type="button"
                      className="btn btn--primary"
                      disabled={busy}
                      onClick={() => handleAccept(offer)}
                    >
                      Accept offer
                    </button>
                    <button
                      type="button"
                      className="btn btn--outline"
                      disabled={busy}
                      onClick={() => {
                        setCounterFor(offer.id);
                        setCounterPrice(String(offer.proposed_price));
                      }}
                    >
                      Counter
                    </button>
                    <button
                      type="button"
                      className="btn btn--outline"
                      disabled={busy}
                      onClick={() => handleReject(offer)}
                    >
                      Reject
                    </button>
                  </div>
                )
              ) : offer.status === 'countered' ? (
                <p className="page-desc offer-card__waiting">Menunggu balasan helper.</p>
              ) : null}
            </article>
          ))}
        </div>
      )}
    </>
  );
}
