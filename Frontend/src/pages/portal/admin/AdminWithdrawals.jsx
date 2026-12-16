import { useState } from 'react';
import { api } from '../../../lib/api';
import { REFRESH_INTERVALS, useAction, useApiData } from '../../../hooks/useApiData';
import PageHeader from '../../../components/ui/PageHeader';
import StatCard from '../../../components/ui/StatCard';
import {
  WITHDRAWAL_STATUS_TONE,
  compactRupiah,
  formatDate,
  rupiah,
  withdrawalMethodLabel,
  withdrawalStatusLabel,
} from '../../../lib/format';

const FILTERS = ['', 'pending', 'approved', 'rejected'];

export default function AdminWithdrawals() {
  const { notice, busy, run } = useAction();
  const [status, setStatus] = useState('');
  const [notes, setNotes] = useState({});
  const { data, reload } = useApiData(() => api.adminWithdrawals({ status }), [status], {
    interval: REFRESH_INTERVALS.normal,
  });

  const withdrawals = data ?? [];
  const pending = withdrawals.filter((withdrawal) => withdrawal.status === 'pending');
  const approved = withdrawals.filter((withdrawal) => withdrawal.status === 'approved');
  const rejected = withdrawals.filter((withdrawal) => withdrawal.status === 'rejected');
  const paidOut = approved.reduce((total, withdrawal) => total + Number(withdrawal.amount ?? 0), 0);

  const review = async (withdrawal, decision) => {
    const payload = await run(
      () =>
        api.reviewWithdrawal(withdrawal.id, {
          status: decision,
          admin_note: notes[withdrawal.id]?.trim() || null,
        }),
      decision === 'approved' ? 'Withdrawal approved and paid out.' : 'Withdrawal rejected.',
    );

    if (payload) reload();
  };

  return (
    <>
      <PageHeader
        eyebrow="Administration"
        heading="Withdrawals"
        description="Requests from helpers to be paid out of their wallet balance."
      />

      {notice ? <div className={`notice notice--${notice.type}`}>{notice.text}</div> : null}

      <div className="stats-row">
        <StatCard label="Waiting" value={pending.length} />
        <StatCard label="Approved" value={approved.length} />
        <StatCard label="Rejected" value={rejected.length} />
        <StatCard label="Paid out" value={compactRupiah(paidOut)} />
      </div>

      <div className="filter-bar">
        <div className="filter-bar__options">
          {FILTERS.map((option) => (
            <button
              key={option || 'all'}
              type="button"
              className={`filter-bar__option${status === option ? ' is-active' : ''}`}
              onClick={() => setStatus(option)}
            >
              {option ? option.charAt(0).toUpperCase() + option.slice(1) : 'All'}
            </button>
          ))}
        </div>
        <span className="page-desc">{withdrawals.length} requests</span>
      </div>

      <section className="panel panel--pad">
        {withdrawals.length === 0 ? (
          <p className="page-desc">No withdrawal requests yet.</p>
        ) : (
          withdrawals.map((withdrawal) => (
            <article key={withdrawal.id} className="job-row">
              <div className="job-row__main">
                <p className="job-row__title">{withdrawal.worker?.name ?? 'Helper'}</p>
                <p className="job-row__meta">
                  {withdrawal.worker?.nim ?? '—'} • {withdrawal.worker?.email ?? '—'}
                </p>
                <p className="job-row__meta">
                  {withdrawalMethodLabel(withdrawal.method)} •{' '}
                  {withdrawal.ewallet_provider ?? withdrawal.bank_name ?? '—'} • {withdrawal.account_number}
                </p>
                <p className="job-row__meta">
                  {withdrawal.account_name} • requested {formatDate(withdrawal.created_at)}
                </p>
                {withdrawal.admin_note ? (
                  <p className="job-row__meta">Admin note: {withdrawal.admin_note}</p>
                ) : null}
              </div>

              <div className="job-row__side">
                <span className="job-row__amount">{rupiah(withdrawal.amount)}</span>
                <span className={`badge ${WITHDRAWAL_STATUS_TONE[withdrawal.status] ?? 'badge--muted'}`}>
                  {withdrawalStatusLabel(withdrawal.status)}
                </span>

                {withdrawal.status === 'pending' ? (
                  <>
                    <input
                      className="input input--compact admin-note"
                      value={notes[withdrawal.id] ?? ''}
                      onChange={(event) => setNotes((current) => ({ ...current, [withdrawal.id]: event.target.value }))}
                      placeholder="Note for the helper (optional)"
                    />

                    <div className="job-row__actions">
                      <button
                        type="button"
                        className="btn btn--primary"
                        disabled={busy}
                        onClick={() => review(withdrawal, 'approved')}
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        className="btn btn--outline"
                        disabled={busy}
                        onClick={() => review(withdrawal, 'rejected')}
                      >
                        Reject
                      </button>
                    </div>
                  </>
                ) : null}
              </div>
            </article>
          ))
        )}
      </section>
    </>
  );
}
