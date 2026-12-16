import { useState } from 'react';
import { api } from '../../../lib/api';
import { REFRESH_INTERVALS, useAction, useApiData } from '../../../hooks/useApiData';
import PageHeader from '../../../components/ui/PageHeader';
import StatCard from '../../../components/ui/StatCard';
import Field from '../../../components/ui/Field';
import {
  WITHDRAWAL_STATUS_TONE,
  formatDate,
  rupiah,
  withdrawalMethodLabel,
  withdrawalStatusLabel,
} from '../../../lib/format';

const EMPTY_FORM = {
  amount: '',
  account_name: '',
  account_number: '',
  bank_name: '',
  ewallet_provider: '',
};

export default function WorkerWallet() {
  const { notice, setNotice, busy, run } = useAction();
  const { data, loading, reload } = useApiData(() => api.workerWallet(), [], { interval: REFRESH_INTERVALS.normal });
  const [open, setOpen] = useState(false);
  const [method, setMethod] = useState('');
  const [form, setForm] = useState(EMPTY_FORM);

  const wallet = data ?? {};
  const transactions = wallet.transactions ?? [];
  const withdrawals = wallet.withdrawals ?? [];
  const options = wallet.options ?? {};
  const methods = options.methods ?? [];
  const available = Number(wallet.available_balance ?? 0);
  const credited = transactions.filter((transaction) => transaction.type === 'credit').length;

  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const chooseMethod = (value) => {
    setMethod(value);
    setForm((current) => ({
      ...current,
      bank_name: value === 'bank_transfer' ? current.bank_name : '',
      ewallet_provider: value === 'ewallet' ? current.ewallet_provider : '',
    }));
  };

  const submit = async (event) => {
    event.preventDefault();

    const payload = {
      amount: Number(form.amount),
      method,
      account_name: form.account_name,
      account_number: form.account_number,
      bank_name: method === 'bank_transfer' ? form.bank_name : null,
      ewallet_provider: method === 'ewallet' ? form.ewallet_provider : null,
    };

    const result = await run(() => api.requestWithdrawal(payload), 'Permintaan penarikan dikirim.');

    if (!result) return;

    setForm(EMPTY_FORM);
    setMethod('');
    setOpen(false);
    reload();
  };

  return (
    <>
      <PageHeader
        eyebrow="Worker space"
        heading="My wallet"
        description="Every payment lands in your balance once the job is finished, ready to be paid out."
      />

      {notice?.text ? <div className={`notice notice--${notice.type || 'success'}`}>{notice.text}</div> : null}

      <section className="wallet-hero">
        <div className="wallet-hero__body">
          <p className="wallet-hero__label">Total balance</p>
          <p className="wallet-hero__amount">{rupiah(wallet.balance ?? 0)}</p>
          <p className="wallet-hero__meta">
            {rupiah(available)} available to withdraw • {rupiah(wallet.pending_withdrawal ?? 0)} waiting for approval
          </p>
        </div>

        <button
          type="button"
          className="btn btn--primary wallet-hero__action"
          onClick={() => {
            setOpen((value) => !value);
            setNotice(null);
          }}
        >
          {open ? 'Close' : 'Withdraw balance'}
        </button>
      </section>

      <div className="stats-row stats-row--two">
        <StatCard label="Available to withdraw" value={rupiah(available)} />
        <StatCard label="Waiting for approval" value={rupiah(wallet.pending_withdrawal ?? 0)} />
        <StatCard label="Jobs credited" value={credited} />
      </div>

      <div className="form-layout">
        <section className="panel panel--pad">
          <h3 className="panel__title">Wallet activity</h3>
          <p className="panel__subtitle">Money coming in from finished jobs, and money going out</p>

          {loading ? (
            <p className="page-desc">Loading wallet…</p>
          ) : transactions.length === 0 ? (
            <p className="page-desc">Nothing yet. Finish a job and your earnings show up here.</p>
          ) : (
            transactions.map((transaction) => (
              <article key={transaction.id} className="job-row">
                <div className="job-row__main">
                  <p className="job-row__title">{transaction.description}</p>
                  <p className="job-row__meta">
                    {formatDate(transaction.created_at)} • balance {rupiah(transaction.balance_after)}
                  </p>
                </div>

                <div className="job-row__side">
                  <span className={`job-row__amount wallet-amount--${transaction.type}`}>
                    {transaction.type === 'credit' ? '+' : '−'}
                    {rupiah(transaction.amount)}
                  </span>
                  <span className={`badge ${transaction.type === 'credit' ? 'badge--success' : 'badge--muted'}`}>
                    {transaction.type === 'credit' ? 'Earned' : 'Withdrawal'}
                  </span>
                </div>
              </article>
            ))
          )}
        </section>

        <div className="wallet-side">
          {open ? (
            <section className="panel panel--pad">
              <h3 className="panel__title">Withdraw balance</h3>
              <p className="panel__subtitle">Pick where the money goes. An admin approves it before it is sent.</p>

              <div className="method-picker wallet-method-picker">
                {methods.map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    className={`method-option${method === item.value ? ' is-active' : ''}`}
                    onClick={() => chooseMethod(item.value)}
                  >
                    <span className="method-option__label">{item.label}</span>
                    <span className="method-option__detail">{item.detail}</span>
                  </button>
                ))}
              </div>

              {method ? (
                <form className="wallet-form" onSubmit={submit}>
                  <Field label={`Amount (${rupiah(available)} available)`}>
                    <input
                      className="input"
                      type="number"
                      min="10000"
                      step="1000"
                      value={form.amount}
                      onChange={(event) => update('amount', event.target.value)}
                      placeholder="20000"
                      required
                    />
                  </Field>

                  {method === 'ewallet' ? (
                    <Field label="E-wallet">
                      <select
                        className="input"
                        value={form.ewallet_provider}
                        onChange={(event) => update('ewallet_provider', event.target.value)}
                        required
                      >
                        <option value="">Choose your e-wallet</option>
                        {(options.ewallets ?? []).map((provider) => (
                          <option key={provider} value={provider}>
                            {provider}
                          </option>
                        ))}
                      </select>
                    </Field>
                  ) : null}

                  {method === 'bank_transfer' ? (
                    <Field label="Bank">
                      <select
                        className="input"
                        value={form.bank_name}
                        onChange={(event) => update('bank_name', event.target.value)}
                        required
                      >
                        <option value="">Choose your bank</option>
                        {(options.banks ?? []).map((bank) => (
                          <option key={bank} value={bank}>
                            {bank}
                          </option>
                        ))}
                      </select>
                    </Field>
                  ) : null}

                  <Field label="Account name">
                    <input
                      className="input"
                      value={form.account_name}
                      onChange={(event) => update('account_name', event.target.value)}
                      placeholder="Name on the account"
                      required
                    />
                  </Field>

                  <Field label={method === 'ewallet' ? 'E-wallet number' : 'Account number'}>
                    <input
                      className="input"
                      value={form.account_number}
                      onChange={(event) => update('account_number', event.target.value)}
                      placeholder="08xxxxxxxxxx"
                      required
                    />
                  </Field>

                  <button type="submit" className="btn btn--primary btn--block" disabled={busy}>
                    Send withdrawal request
                  </button>

                  <p className="field__note">
                    The amount stays in your balance until an admin approves the request.
                  </p>
                </form>
              ) : (
                <p className="field__note">Choose E-Wallet or Bank Transfer to continue.</p>
              )}
            </section>
          ) : null}

          <section className="panel panel--pad">
            <h3 className="panel__title">Withdrawal requests</h3>
            <p className="panel__subtitle">Where each request stands</p>

            {withdrawals.length === 0 ? (
              <p className="page-desc">No withdrawal requests yet.</p>
            ) : (
              withdrawals.map((withdrawal) => (
                <article key={withdrawal.id} className="job-row">
                  <div className="job-row__main">
                    <p className="job-row__title">{rupiah(withdrawal.amount)}</p>
                    <p className="job-row__meta">
                      {withdrawalMethodLabel(withdrawal.method)} •{' '}
                      {withdrawal.ewallet_provider ?? withdrawal.bank_name ?? '—'} • {withdrawal.account_number}
                    </p>
                    <p className="job-row__meta">Requested {formatDate(withdrawal.created_at)}</p>
                    {withdrawal.admin_note ? (
                      <p className="job-row__meta">Admin note: {withdrawal.admin_note}</p>
                    ) : null}
                  </div>

                  <div className="job-row__side">
                    <span className={`badge ${WITHDRAWAL_STATUS_TONE[withdrawal.status] ?? 'badge--muted'}`}>
                      {withdrawalStatusLabel(withdrawal.status)}
                    </span>
                  </div>
                </article>
              ))
            )}
          </section>
        </div>
      </div>
    </>
  );
}
