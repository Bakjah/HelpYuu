import { useState } from 'react';
import { api } from '../../../lib/api';
import { REFRESH_INTERVALS, useAction, useApiData } from '../../../hooks/useApiData';
import PageHeader from '../../../components/ui/PageHeader';
import { formatRating } from '../../../lib/format';

export default function AdminUsers() {
  const { notice, busy, run } = useAction();
  const [filters, setFilters] = useState({ role: '', verification_status: '', search: '' });
  const { data, reload } = useApiData(() => api.adminUsers(filters), [filters.role, filters.verification_status, filters.search], {
    interval: REFRESH_INTERVALS.normal,
  });

  const users = data ?? [];

  const update = async (user, verificationStatus) => {
    const payload = await run(
      () => api.updateAdminUser(user.id, { verification_status: verificationStatus }),
      'Account status updated.',
    );
    if (payload) reload();
  };

  return (
    <>
      <PageHeader
        eyebrow="Administration"
        heading="Users"
        description="Manage student accounts and their marketplace access."
      />

      {notice ? <div className={`notice notice--${notice.type}`}>{notice.text}</div> : null}

      <div className="filter-bar">
        <div className="filter-bar__options">
          <input
            className="input"
            style={{ width: 220 }}
            placeholder="Search name, email, NIM"
            value={filters.search}
            onChange={(event) => setFilters({ ...filters, search: event.target.value })}
          />

          <select
            className="filter-bar__option"
            value={filters.role}
            onChange={(event) => setFilters({ ...filters, role: event.target.value })}
          >
            <option value="">All roles</option>
            <option value="customer">Customer</option>
            <option value="worker">Worker</option>
          </select>

          <select
            className="filter-bar__option"
            value={filters.verification_status}
            onChange={(event) => setFilters({ ...filters, verification_status: event.target.value })}
          >
            <option value="">Any verification</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>

        <span className="page-desc">{users.length} students</span>
      </div>

      <section className="panel panel--pad">
        {users.length === 0 ? (
          <p className="page-desc">No students match these filters.</p>
        ) : (
          users.map((user) => (
            <article key={user.id} className="job-row">
              <div className="job-row__main">
                <p className="job-row__title">{user.name}</p>
                <p className="job-row__meta">
                  {user.nim} • {user.email} • {user.role}
                </p>
                <p className="job-row__meta">Rating {formatRating(user.rating_avg)}</p>
              </div>

              <div className="job-row__side job-row__actions">
                <span className="badge badge--muted">{user.verification_status}</span>
                <button
                  type="button"
                  className="btn btn--primary"
                  disabled={busy}
                  onClick={() => update(user, 'approved')}
                >
                  Approve
                </button>
                <button
                  type="button"
                  className="btn btn--outline"
                  disabled={busy}
                  onClick={() => update(user, 'rejected')}
                >
                  Suspend
                </button>
              </div>
            </article>
          ))
        )}
      </section>
    </>
  );
}
