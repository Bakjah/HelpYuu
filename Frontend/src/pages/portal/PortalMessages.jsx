import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { REFRESH_INTERVALS, useAction, useApiData } from '../../hooks/useApiData';
import { useAutoRefresh } from '../../hooks/useAutoRefresh';
import { useAuth } from '../../context/AuthContext';
import PageHeader from '../../components/ui/PageHeader';
import { customerOfferStatusLabel, formatDate, offerStatusLabel, rupiah } from '../../lib/format';

const KIND_LABEL = {
  offer: 'Offered',
  counter: 'Counter offer',
  message: 'Message',
  accept: 'Accepted',
  reject: 'Rejected',
};

/**
 * The negotiation thread behind one offer. Both sides read the same history and
 * answer with the move that fits their role.
 */
export default function PortalMessages() {
  const { user } = useAuth();
  const { notice, busy, run } = useAction();
  const isWorker = user?.role === 'worker';

  const { data, loading, refresh } = useApiData(
    () => (isWorker ? api.workerOffers() : api.customerJobs()),
    [isWorker],
    { interval: REFRESH_INTERVALS.fast },
  );

  const [activeId, setActiveId] = useState(null);
  const [loaded, setLoaded] = useState(null);
  const [price, setPrice] = useState('');
  const [body, setBody] = useState('');
  const priceTouched = useRef(false);

  const thread = loaded?.id === activeId ? loaded.data : null;

  const statusLabel = isWorker ? offerStatusLabel : customerOfferStatusLabel;

  const conversations = isWorker
    ? (data ?? []).map((offer) => ({
        id: offer.id,
        title: offer.job?.title ?? 'Campus task',
        partner: offer.job?.customer?.name ?? offer.job?.location?.code ?? '—',
        price: offer.current_price ?? offer.proposed_price,
        status: offer.status,
        updatedAt: offer.updated_at ?? offer.created_at,
      }))
    : (data?.tabs?.choosing_helper ?? [])
        .concat(data?.tabs?.active ?? [], data?.tabs?.completed ?? [])
        .flatMap((job) =>
          (job.offers ?? []).map((offer) => ({
            id: offer.id,
            title: job.title,
            partner: offer.worker?.name ?? 'Helper',
            price: offer.counter_price ?? offer.proposed_price,
            status: offer.status,
            updatedAt: offer.created_at,
          })),
        );

  const applyThread = useCallback((conversationId, data, { syncPrice = false } = {}) => {
    setLoaded({ id: conversationId, data });

    if (syncPrice && !priceTouched.current) {
      setPrice(String(data.current_price ?? data.proposed_price));
    }
  }, []);

  const loadThread = useCallback(
    async (conversationId, options) => {
      const payload = await api.offer(conversationId).catch(() => null);
      if (!payload) return null;

      applyThread(conversationId, payload.data, options);

      return payload.data;
    },
    [applyThread],
  );

  useEffect(() => {
    if (!activeId) return undefined;

    let active = true;
    priceTouched.current = false;

    api
      .offer(activeId)
      .then((payload) => {
        if (!active) return;
        applyThread(activeId, payload.data, { syncPrice: true });
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [activeId, applyThread]);

  // The other side can answer at any moment, so the thread keeps itself current.
  useAutoRefresh(() => loadThread(activeId), REFRESH_INTERVALS.live, { enabled: Boolean(activeId) });

  const handleSend = async (event, action) => {
    event.preventDefault();

    const payload = isWorker
      ? await run(
          () =>
            api.respondToOffer(activeId, {
              action,
              price: action === 'counter' ? Number(price) : null,
              body: body || null,
            }),
          'Tawaran diperbarui.',
        )
      : await run(
          () => api.counterOffer(activeId, { price: Number(price), body: body || null }),
          'Tawaran balasan terkirim.',
        );

    if (payload) {
      setBody('');
      priceTouched.current = false;
      refresh();
      await loadThread(activeId, { syncPrice: true });
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="Negotiation"
        heading="Messages"
        description="Every offer, counter-offer, and decision for your tasks."
      />

      {notice ? <div className={`notice notice--${notice.type}`}>{notice.text}</div> : null}

      <div className="thread-layout">
        <section className="panel panel--pad thread-list">
          <h3 className="panel__title">Conversations</h3>
          <p className="panel__subtitle">{conversations.length} active</p>

          {loading ? (
            <p className="page-desc">Loading…</p>
          ) : conversations.length === 0 ? (
            <p className="page-desc">No conversations yet.</p>
          ) : (
            conversations.map((conversation) => (
              <button
                key={conversation.id}
                type="button"
                className={`thread-item${activeId === conversation.id ? ' is-active' : ''}`}
                onClick={() => setActiveId(conversation.id)}
              >
                <span className="thread-item__title">{conversation.title}</span>
                <span className="thread-item__meta">
                  {conversation.partner} • {rupiah(conversation.price)}
                </span>
                <span className="thread-item__meta">
                  {statusLabel(conversation.status)} • {formatDate(conversation.updatedAt)}
                </span>
              </button>
            ))
          )}
        </section>

        <section className="panel panel--pad thread-view">
          {!thread ? (
            <p className="page-desc">Select a conversation to read the negotiation.</p>
          ) : (
            <>
              <div className="thread-view__head">
                <div>
                  <h3 className="panel__title">{thread.job?.title}</h3>
                  <p className="panel__subtitle">
                    {isWorker ? `Customer: ${thread.job?.customer?.name ?? '—'}` : `Helper: ${thread.worker?.name ?? '—'}`}
                  </p>
                </div>
                <span className="badge badge--muted">{statusLabel(thread.status)}</span>
              </div>

              <div className="thread-view__messages">
                {(thread.messages ?? []).map((message) => (
                  <div
                    key={message.id}
                    className={`bubble${message.sender_id === user.id ? ' bubble--mine' : ''}`}
                  >
                    <span className="bubble__meta">
                      {message.sender?.name ?? '—'} • {formatDate(message.created_at)}
                    </span>
                    {message.price ? <span className="bubble__price">{rupiah(message.price)}</span> : null}
                    {message.body ? <span className="bubble__body">{message.body}</span> : null}
                    <span className="bubble__kind">{KIND_LABEL[message.kind] ?? message.kind}</span>
                  </div>
                ))}
              </div>

              {isWorker ? (
                thread.status === 'countered' ? (
                  <form className="thread-view__composer" onSubmit={(event) => handleSend(event, 'counter')}>
                    <input
                      className="input"
                      type="number"
                      min={5000}
                      step={500}
                      value={price}
                      onChange={(event) => {
                        priceTouched.current = true;
                        setPrice(event.target.value);
                      }}
                      aria-label="Price"
                    />
                    <input
                      className="input"
                      placeholder="Reply to the customer"
                      value={body}
                      onChange={(event) => setBody(event.target.value)}
                      aria-label="Message"
                    />
                    <div className="thread-view__actions">
                      <button
                        className="btn btn--primary"
                        type="button"
                        disabled={busy}
                        onClick={(event) => handleSend(event, 'accept')}
                      >
                        {busy ? 'Sending…' : 'Accept'}
                      </button>
                      <button className="btn btn--outline" type="submit" disabled={busy}>
                        Counter
                      </button>
                    </div>
                  </form>
                ) : null
              ) : thread.status === 'pending' ? (
                <form className="thread-view__composer" onSubmit={(event) => handleSend(event, 'counter')}>
                  <input
                    className="input"
                    type="number"
                    min={5000}
                    step={500}
                    value={price}
                    onChange={(event) => setPrice(event.target.value)}
                    aria-label="Price"
                  />
                  <input
                    className="input"
                    placeholder="Add a note for the helper"
                    value={body}
                    onChange={(event) => setBody(event.target.value)}
                    aria-label="Message"
                  />
                  <div className="thread-view__actions">
                    <Link className="btn btn--outline" to={`/portal/customer/jobs/${thread.job?.id}/offers`}>
                      Compare &amp; accept
                    </Link>
                    <button className="btn btn--primary" type="submit" disabled={busy}>
                      {busy ? 'Sending…' : 'Counter'}
                    </button>
                  </div>
                </form>
              ) : null}
            </>
          )}
        </section>
      </div>
    </>
  );
}
