import { useCallback, useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { REFRESH_INTERVALS, useAction, useApiData } from '../../hooks/useApiData';
import { useAutoRefresh } from '../../hooks/useAutoRefresh';
import { useAuth } from '../../context/AuthContext';
import PageHeader from '../../components/ui/PageHeader';
import { formatCountdown, formatDate, formatTime, initials } from '../../lib/format';

/**
 * A WhatsApp-flavoured chat between a customer and a helper. Every
 * conversation closes 24 hours after its last message and then stays readable.
 */
export default function PortalChat() {
  const { user } = useAuth();
  const { notice, busy, run } = useAction();

  const { data, loading, refresh, setData } = useApiData(() => api.chatConversations(), [], {
    interval: REFRESH_INTERVALS.fast,
  });
  const [contacts, setContacts] = useState(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [activeId, setActiveId] = useState(null);
  const [thread, setThread] = useState(null);
  const [draft, setDraft] = useState('');
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);

    return () => clearInterval(timer);
  }, []);

  const loadThread = useCallback(async (conversationId) => {
    const payload = await api.chatConversation(conversationId).catch(() => null);
    if (!payload) return null;

    setThread(payload.data);

    if (!payload.data.is_locked) {
      api.markChatRead(conversationId).catch(() => {});
      setData((previous) =>
        (previous ?? []).map((conversation) =>
          conversation.id === conversationId ? { ...conversation, unread: 0 } : conversation,
        ),
      );
    }

    return payload.data;
  }, [setData]);

  useEffect(() => {
    if (!activeId) return undefined;

    let active = true;

    api
      .chatConversation(activeId)
      .then((payload) => {
        if (!active) return;
        setThread(payload.data);
      })
      .catch(() => {});

    api.markChatRead(activeId).catch(() => {});

    setData((previous) =>
      (previous ?? []).map((conversation) =>
        conversation.id === activeId ? { ...conversation, unread: 0 } : conversation,
      ),
    );

    return () => {
      active = false;
    };
  }, [activeId, setData]);

  // New messages land on their own, so an open chat never sits on a stale thread.
  useAutoRefresh(() => loadThread(activeId), REFRESH_INTERVALS.live, { enabled: Boolean(activeId) });

  const remainingFor = (conversation) => {
    if (!conversation?.expires_at) return 0;

    return Math.max(0, Math.floor((new Date(conversation.expires_at).getTime() - now) / 1000));
  };

  const isLocked = (conversation) => Boolean(conversation?.is_locked) || remainingFor(conversation) === 0;

  const conversations = data ?? [];

  const handleOpenPicker = async () => {
    setPickerOpen((open) => !open);

    if (!contacts) {
      const payload = await api.chatContacts().catch(() => null);
      setContacts(payload?.data ?? []);
    }
  };

  const handleStartChat = async (contact) => {
    const payload = await run(
      () => api.startChat(contact.job.id, contact.partner.id),
      'Percakapan dibuka.',
    );

    if (payload) {
      setPickerOpen(false);
      await refresh();
      setActiveId(payload.data.id);
    }
  };

  const handleSend = async (event) => {
    event.preventDefault();

    const body = draft.trim();
    if (!body) return;

    const payload = await run(() => api.sendChatMessage(activeId, body), 'Pesan terkirim.');

    if (payload) {
      setDraft('');
      await loadThread(activeId);
      refresh();
    }
  };

  const locked = thread ? isLocked(thread) : false;
  const remaining = thread ? remainingFor(thread) : 0;

  return (
    <>
      <PageHeader
        eyebrow="Chat"
        heading="Chat"
        description="Talk about the job with your helper. A conversation closes 24 hours after the last message."
      />

      {notice ? <div className={`notice notice--${notice.type}`}>{notice.text}</div> : null}

      <div className="thread-layout">
        <section className="panel panel--pad thread-list">
          <div className="chat-list__head">
            <h3 className="panel__title">Conversations</h3>
            <button type="button" className="btn btn--outline chat-list__new" onClick={handleOpenPicker}>
              {pickerOpen ? 'Close' : 'New chat'}
            </button>
          </div>

          {pickerOpen ? (
            <div className="chat-contacts">
              {contacts === null ? (
                <p className="page-desc">Loading contacts…</p>
              ) : contacts.length === 0 ? (
                <p className="page-desc">No one to chat with yet.</p>
              ) : (
                contacts.map((contact) => (
                  <button
                    key={`${contact.job.id}-${contact.partner.id}`}
                    type="button"
                    className="chat-contact"
                    disabled={busy}
                    onClick={() => handleStartChat(contact)}
                  >
                    <span className="chat-contact__name">{contact.partner.name}</span>
                    <span className="chat-contact__meta">{contact.job.title}</span>
                  </button>
                ))
              )}
            </div>
          ) : null}

          {loading ? (
            <p className="page-desc">Loading…</p>
          ) : conversations.length === 0 ? (
            <p className="page-desc">No conversations yet. Start one with a helper.</p>
          ) : (
            conversations.map((conversation) => (
              <button
                key={conversation.id}
                type="button"
                className={`chat-item${activeId === conversation.id ? ' is-active' : ''}`}
                onClick={() => setActiveId(conversation.id)}
              >
                <span className="chat-item__avatar">{initials(conversation.partner?.name ?? '')}</span>

                <span className="chat-item__body">
                  <span className="chat-item__top">
                    <span className="chat-item__name">{conversation.partner?.name ?? '—'}</span>
                    <span className="chat-item__time">{formatTime(conversation.last_message_at)}</span>
                  </span>
                  <span className="chat-item__preview">
                    {conversation.last_message?.body ?? 'No messages yet'}
                  </span>
                  <span className="chat-item__foot">
                    <span className="chat-item__job">{conversation.job?.title ?? 'Campus task'}</span>
                    {isLocked(conversation) ? (
                      <span className="badge badge--muted">Locked</span>
                    ) : (
                      <span className="chat-item__countdown">{formatCountdown(remainingFor(conversation))}</span>
                    )}
                    {conversation.unread > 0 ? (
                      <span className="chat-item__unread">{conversation.unread}</span>
                    ) : null}
                  </span>
                </span>
              </button>
            ))
          )}
        </section>

        <section className="panel panel--pad thread-view chat-view">
          {!thread ? (
            <p className="page-desc">Select a conversation to read the chat.</p>
          ) : (
            <>
              <div className="thread-view__head">
                <div>
                  <h3 className="panel__title">{thread.partner?.name ?? '—'}</h3>
                  <p className="panel__subtitle">
                    {thread.job?.title ?? 'Campus task'} • {formatDate(thread.last_message_at)}
                  </p>
                </div>
                <span className={`badge ${locked ? 'badge--muted' : 'badge--success'}`}>
                  {locked ? 'Locked' : formatCountdown(remaining)}
                </span>
              </div>

              <div className="thread-view__messages chat-messages">
                {(thread.messages ?? []).map((message) => (
                  <div
                    key={message.id}
                    className={`bubble${message.sender_id === user.id ? ' bubble--mine' : ''}`}
                  >
                    <span className="bubble__body">{message.body}</span>
                    <span className="bubble__meta">
                      {formatTime(message.created_at)}
                      {message.sender_id === user.id && message.read_at ? ' • Read' : ''}
                    </span>
                  </div>
                ))}
              </div>

              {locked ? (
                <p className="chat-locked">
                  This conversation is locked. It became read-only 24 hours after the last message, and
                  the history stays available.
                </p>
              ) : (
                <form className="thread-view__composer chat-composer" onSubmit={handleSend}>
                  <input
                    className="input chat-composer__input"
                    placeholder="Write a message…"
                    value={draft}
                    maxLength={1000}
                    onChange={(event) => setDraft(event.target.value)}
                    aria-label="Message"
                  />
                  <button className="btn btn--primary" type="submit" disabled={busy || !draft.trim()}>
                    {busy ? 'Sending…' : 'Send'}
                  </button>
                </form>
              )}
            </>
          )}
        </section>
      </div>
    </>
  );
}
