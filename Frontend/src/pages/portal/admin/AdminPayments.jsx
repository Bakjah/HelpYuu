import { useState } from 'react';
import { api } from '../../../lib/api';
import { REFRESH_INTERVALS, useApiData } from '../../../hooks/useApiData';
import PageHeader from '../../../components/ui/PageHeader';
import StatCard from '../../../components/ui/StatCard';
import { compactRupiah, formatDate, paymentStatusLabel, rupiah } from '../../../lib/format';

export default function AdminPayments() {
  const [status, setStatus] = useState('');
  const { data } = useApiData(() => api.adminPayments({ status }), [status], { interval: REFRESH_INTERVALS.normal });

  const payments = data ?? [];
  const paid = payments.filter((payment) => payment.status === 'paid');
  const pending = payments.filter((payment) => payment.status === 'pending');

  return (
    <>
      <PageHeader
        eyebrow="Administration"
        heading="Payments"
        description="Every transaction flowing through the marketplace."
      />

      <div className="stats-row">
        <StatCard label="Transactions" value={payments.length} />
        <StatCard label="Paid" value={paid.length} />
        <StatCard label="Pending" value={pending.length} />
        <StatCard label="Paid volume" value={compactRupiah(paid.reduce((total, p) => total + Number(p.amount ?? 0), 0))} />
      </div>

      <div className="filter-bar">
        <div className="filter-bar__options">
          {['', 'pending', 'paid', 'failed', 'expired'].map((option) => (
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
        <span className="page-desc">{payments.length} transactions</span>
      </div>

      <section className="panel panel--pad">
        {payments.length === 0 ? (
          <p className="page-desc">No transactions yet.</p>
        ) : (
          payments.map((payment) => (
            <article key={payment.id} className="job-row">
              <div className="job-row__main">
                <p className="job-row__title">{payment.job?.title ?? 'Campus task'}</p>
                <p className="job-row__meta">
                  Helper: {payment.offer?.worker?.name ?? '—'} • {payment.method ?? 'ewallet'} •{' '}
                  {formatDate(payment.paid_at ?? payment.created_at)}
                </p>
                <p className="job-row__meta">{payment.midtrans_order_id}</p>
                {payment.status === 'paid' ? (
                  <p className="job-row__meta">
                    {payment.wallet_transaction_exists
                      ? 'Credited to the helper’s wallet'
                      : 'Waiting for the job to be finished before it reaches the wallet'}
                  </p>
                ) : null}
              </div>

              <div className="job-row__side">
                <span className="badge badge--muted">{paymentStatusLabel(payment.status)}</span>
                <span className="job-row__amount">{rupiah(payment.amount)}</span>
              </div>
            </article>
          ))
        )}
      </section>
    </>
  );
}
