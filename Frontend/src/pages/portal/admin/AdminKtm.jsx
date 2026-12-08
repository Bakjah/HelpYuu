import { useEffect, useState } from 'react';
import { api } from '../../../lib/api';
import { useAction, useApiData } from '../../../hooks/useApiData';
import PageHeader from '../../../components/ui/PageHeader';

const STORAGE_BASE = import.meta.env.VITE_STORAGE_URL || 'http://localhost:8000/storage';

function KtmPhoto({ user }) {
  const [src, setSrc] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!user.ktm_path) return undefined;

    let active = true;
    let objectUrl = null;

    api
      .ktmPhoto(user.id)
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setSrc(objectUrl);
      })
      .catch(() => {
        if (!active) return;
        setSrc(`${STORAGE_BASE}/${user.ktm_path}`);
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [user.id, user.ktm_path]);

  if (!user.ktm_path) return <div className="ktm-box">No KTM</div>;
  if (!src) return <div className="ktm-box">Loading…</div>;
  if (failed) return <div className="ktm-box">Failed</div>;

  return (
    <img
      src={src}
      alt={`KTM ${user.name}`}
      onError={() => setFailed(true)}
      className="ktm-photo"
    />
  );
}

export default function AdminKtm() {
  const { notice, busy, run } = useAction();
  const { data, reload } = useApiData(() => api.ktmVerifications(), []);
  const [filter, setFilter] = useState('pending');

  const users = data ?? [];
  const visible = filter ? users.filter((user) => user.verification_status === filter) : users;

  const decide = async (user, status) => {
    const payload = await run(() => api.updateKtmStatus(user.id, status), 'Verification status updated.');
    if (payload) reload();
  };

  return (
    <>
      <PageHeader
        eyebrow="Administration"
        heading="KTM verification"
        description="Check the student card photo before approving an account."
      />

      {notice ? <div className={`notice notice--${notice.type}`}>{notice.text}</div> : null}

      <div className="filter-bar">
        <div className="filter-bar__options">
          {['pending', 'approved', 'rejected', ''].map((status) => (
            <button
              key={status || 'all'}
              type="button"
              className={`filter-bar__option${filter === status ? ' is-active' : ''}`}
              onClick={() => setFilter(status)}
            >
              {status ? status.charAt(0).toUpperCase() + status.slice(1) : 'All'}
            </button>
          ))}
        </div>
        <span className="page-desc">{visible.length} students</span>
      </div>

      <section className="panel panel--pad">
        {visible.length === 0 ? (
          <p className="page-desc">Nothing in this queue.</p>
        ) : (
          visible.map((user) => (
            <article key={user.id} className="job-row">
              <div className="job-row__identity">
                <KtmPhoto user={user} />
                <div>
                  <p className="job-row__title">{user.name}</p>
                  <p className="job-row__meta">
                    {user.nim} • {user.role}
                  </p>
                  <span className="badge badge--muted">{user.verification_status}</span>
                </div>
              </div>

              <div className="job-row__side job-row__actions">
                <button
                  type="button"
                  className="btn btn--primary"
                  disabled={busy || user.verification_status === 'approved'}
                  onClick={() => decide(user, 'approved')}
                >
                  Approve
                </button>
                <button
                  type="button"
                  className="btn btn--outline"
                  disabled={busy || user.verification_status === 'rejected'}
                  onClick={() => decide(user, 'rejected')}
                >
                  Reject
                </button>
                <button
                  type="button"
                  className="btn btn--outline"
                  disabled={busy}
                  onClick={() => decide(user, 'pending')}
                >
                  Reset
                </button>
              </div>
            </article>
          ))
        )}
      </section>
    </>
  );
}
