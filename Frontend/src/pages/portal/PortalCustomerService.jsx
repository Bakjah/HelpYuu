import { useEffect, useRef, useState } from 'react';
import { api } from '../../lib/api';
import { useAction, useApiData } from '../../hooks/useApiData';
import PageHeader from '../../components/ui/PageHeader';
import { formatTime } from '../../lib/format';

const GREETING =
  'Hi, I am the HelpYuu assistant. Ask me about posting a job, how payments work, or how to withdraw your balance.';

/**
 * The Customer Service screen: a chat with the HelpYuu assistant, which is
 * backed by the OpenRouter model configured in the backend.
 */
export default function PortalCustomerService() {
  const { notice, setNotice } = useAction();
  const { data, loading } = useApiData(() => api.customerServiceInfo(), []);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const threadRef = useRef(null);

  const info = data ?? {};
  const ready = info.enabled === true;
  const suggestions = info.suggested_questions ?? [];

  useEffect(() => {
    threadRef.current?.scrollTo({ top: threadRef.current.scrollHeight });
  }, [messages]);

  const ask = async (question) => {
    const text = question.trim();

    if (!text || sending) return;

    const history = messages.map(({ role, content }) => ({ role, content }));

    setMessages((current) => [...current, { role: 'user', content: text, at: Date.now() }]);
    setDraft('');
    setSending(true);

    try {
      const payload = await api.askCustomerService({ message: text, history });

      setMessages((current) => [
        ...current,
        { role: 'assistant', content: payload.data.reply, at: Date.now() },
      ]);
    } catch (exception) {
      setNotice({ type: 'error', text: exception.message });
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    ask(draft);
  };

  return (
    <>
      <PageHeader
        eyebrow="Customer Service"
        heading="Customer Service"
        description="Ask our assistant anything about HelpYuu — jobs, payments, and the wallet."
      />

      {notice ? <div className={`notice notice--${notice.type}`}>{notice.text}</div> : null}

      <section className="panel panel--pad ai-chat">
        <div className="ai-chat__head">
          <span className="ai-chat__avatar">AI</span>

          <div>
            <h3 className="panel__title">HelpYuu Assistant</h3>
            <p className="panel__subtitle">
              {ready ? `Powered by ${info.model}` : 'Waiting for the AI service to be configured'}
            </p>
          </div>

          {ready ? <span className="badge badge--success">Online</span> : <span className="badge badge--muted">Offline</span>}
        </div>

        <div className="ai-chat__thread chat-messages" ref={threadRef}>
          {messages.length === 0 ? (
            <div className="ai-chat__intro">
              <p className="bubble__body">{GREETING}</p>

              {suggestions.length > 0 ? (
                <div className="ai-suggestions">
                  {suggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      className="ai-suggestion"
                      disabled={!ready || sending}
                      onClick={() => ask(suggestion)}
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          ) : (
            messages.map((message, index) => (
              <div key={`${message.at}-${index}`} className={`bubble${message.role === 'user' ? ' bubble--mine' : ''}`}>
                {message.role === 'assistant' ? <span className="ai-chat__who">AI</span> : null}

                <span className="bubble__body">{message.content}</span>
                <span className="bubble__meta">{formatTime(message.at)}</span>
              </div>
            ))
          )}

          {loading ? <p className="page-desc">Loading assistant…</p> : null}
        </div>

        {!ready ? (
          <p className="chat-locked">
            The assistant is not configured yet. Set OPENROUTER_API_KEY in the backend environment and it
            will start answering right away.
          </p>
        ) : (
          <form className="thread-view__composer chat-composer" onSubmit={handleSubmit}>
            <input
              className="input chat-composer__input"
              placeholder="Ask about jobs, payments, or your balance…"
              value={draft}
              maxLength={2000}
              onChange={(event) => setDraft(event.target.value)}
              aria-label="Your question"
            />
            <button className="btn btn--primary" type="submit" disabled={sending || !draft.trim()}>
              {sending ? 'Thinking…' : 'Send'}
            </button>
          </form>
        )}
      </section>
    </>
  );
}
