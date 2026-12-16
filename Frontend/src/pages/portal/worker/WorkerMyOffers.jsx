import { useState } from 'react';
import { api } from '../../../lib/api';
import { REFRESH_INTERVALS, useAction, useApiData } from '../../../hooks/useApiData';
import PageHeader from '../../../components/ui/PageHeader';
import { formatDate, offerStatusLabel, rupiah } from '../../../lib/format';

export default function WorkerMyOffers() {
  const { notice, busy, run } = useAction();
  const { data, reload } = useApiData(() => api.workerOffers(), [], { interval: REFRESH_INTERVALS.fast });
  const [respondFor, setRespondFor] = useState(null);
  const [price, setPrice] = useState('');

  const offers = data ?? [];

  const handleRespond = async (offer, action) => {
    const payload = await run(
      () =>
        api.respondToOffer(offer.id, {
          action,
          price: action === 'counter' ? Number(price) : null,
        }),
      'Tawaran diperbarui.',
    );

    if (payload) {
      setRespondFor(null);
      setPrice('');
      reload();
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="Worker activity"
        heading="My submitted offers"
        description="Keep track of offers, counter-offers, and accepted tasks."
      />

      {notice ? <div className={`notice notice--${notice.type}`}>{notice.text}</div> : null}

      <section className="panel panel--pad">
        {offers.length === 0 ? (
          <p className="page-desc">You have not sent any offer yet.</p>
        ) : (
          offers.map((offer) => (
            <article key={offer.id} className="job-row">
              <div className="job-row__main">
                <p className="job-row__title">{offer.job?.title ?? 'Campus task'}</p>
                <p className="job-row__meta">
                  {offer.job?.location?.code ?? '—'} • {rupiah(offer.counter_price ?? offer.proposed_price)}
                </p>
                <p className="job-row__meta">Sent {formatDate(offer.created_at)}</p>
              </div>

              <div className="job-row__side">
                <span className="badge badge--muted">{offerStatusLabel(offer.status)}</span>

                {offer.status === 'countered' ? (
                  respondFor === offer.id ? (
                    <div className="offer-card__counter">
                      <label className="field">
                        <span className="field__label">Your new price</span>
                        <input
                          className="input"
                          type="number"
                          min={5000}
                          step={500}
                          value={price}
                          onChange={(event) => setPrice(event.target.value)}
                        />
                      </label>
                      <div className="offer-card__actions">
                        <button
                          type="button"
                          className="btn btn--primary"
                          disabled={busy}
                          onClick={() => handleRespond(offer, 'accept')}
                        >
                          Accept {rupiah(offer.counter_price)}
                        </button>
                        <button
                          type="button"
                          className="btn btn--outline"
                          disabled={busy || !price}
                          onClick={() => handleRespond(offer, 'counter')}
                        >
                          Counter
                        </button>
                        <button type="button" className="btn btn--outline" onClick={() => setRespondFor(null)}>
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="btn btn--primary"
                      onClick={() => {
                        setRespondFor(offer.id);
                        setPrice(String(offer.counter_price ?? offer.proposed_price));
                      }}
                    >
                      Respond to counter
                    </button>
                  )
                ) : null}
              </div>
            </article>
          ))
        )}
      </section>
    </>
  );
}
