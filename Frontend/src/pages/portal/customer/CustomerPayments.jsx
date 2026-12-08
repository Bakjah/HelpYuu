import { useState } from 'react';
import { api } from '../../../lib/api';
import { useAction, useApiData } from '../../../hooks/useApiData';
import PageHeader from '../../../components/ui/PageHeader';
import { loadMidtransSdk } from '../../../lib/midtrans';
import { paymentStatusLabel, rupiah } from '../../../lib/format';

export default function CustomerPayments() {
  const { notice, setNotice, busy, run } = useAction();
  const { data, loading, reload } = useApiData(() => api.payments(), []);
  const { data: methods } = useApiData(() => api.paymentMethods(), []);
  const [methodFor, setMethodFor] = useState(null);

  const payments = data ?? [];
  const methodList = methods ?? [];

  const handleCheckout = async (payment, method) => {
    const payload = await run(() => api.checkout(payment.id, method), 'Sesi pembayaran dibuka.');

    if (!payload) return;

    const { payment: updated, snap_token: snapToken, client_key: clientKey, is_production: isProduction, requires_gateway: requiresGateway } =
      payload.data;

    if (!requiresGateway) {
      setNotice({ type: 'success', text: 'Bayar secara tunai ke helper, lalu konfirmasi pembayaran Anda.' });
      reload();
      return;
    }

    try {
      await loadMidtransSdk(clientKey, isProduction);
      if (!window.snap) throw new Error('SDK Midtrans tidak tersedia.');

      window.snap.pay(snapToken, {
        onSuccess: () => handleSync(updated.id),
        onPending: () => handleSync(updated.id),
        onError: () => setNotice({ type: 'error', text: 'Pembayaran gagal. Coba kembali atau periksa statusnya.' }),
        onClose: () => setNotice({ type: '', text: 'Pembayaran belum diselesaikan. Anda bisa melanjutkannya kapan saja.' }),
      });
    } catch (exception) {
      setNotice({ type: 'error', text: exception.message });
    }
  };

  const handleSync = async (paymentId) => {
    const payload = await run(() => api.syncPayment(paymentId), 'Pembayaran berhasil dikonfirmasi.');

    if (payload) {
      setNotice({
        type: payload.data.status === 'paid' ? 'success' : '',
        text:
          payload.data.status === 'paid'
            ? 'Pembayaran berhasil dikonfirmasi.'
            : `Status pembayaran: ${paymentStatusLabel(payload.data.status)}.`,
      });
      reload();
    }
  };

  const handleConfirmCash = async (payment) => {
    const payload = await run(() => api.confirmCashPayment(payment.id), 'Pembayaran tunai dikonfirmasi.');
    if (payload) {
      setMethodFor(null);
      reload();
    }
  };

  /**
   * Cash is settled in person, so choosing it only marks the payment as cash.
   * The customer confirms it here once they have handed the money over.
   */
  const handlePickCash = async (payment) => {
    const payload = await run(() => api.checkout(payment.id, 'cash'), 'Metode tunai dipilih.');
    if (!payload) return;

    setMethodFor(null);
    setNotice({
      type: 'success',
      text: 'Bayar secara tunai ke helper, lalu tekan "Konfirmasi tunai" di sini.',
    });
    reload();
  };

  const openMethods = (payment) => {
    setMethodFor(methodFor === payment.id ? null : payment.id);
  };

  return (
    <>
      <PageHeader
        eyebrow="Customer space"
        heading="Payment history"
        description="Pay securely through Midtrans, or settle in cash and confirm here."
      />

      {notice?.text ? (
        <div className={`notice notice--${notice.type || 'success'}`}>{notice.text}</div>
      ) : null}

      {loading ? (
        <p className="page-desc">Loading payments…</p>
      ) : payments.length === 0 ? (
        <section className="panel panel--pad">
          <p className="page-desc">No payments yet. Accept a helper offer to start checkout.</p>
        </section>
      ) : (
        <section className="panel panel--pad">
          {payments.map((payment) => (
            <article key={payment.id} className="job-row">
              <div className="job-row__main">
                <p className="job-row__title">{payment.job?.title ?? 'Campus task'}</p>
                <p className="job-row__meta">
                  Helper: {payment.offer?.worker?.name ?? 'Assigned helper'} • {rupiah(payment.amount)}
                </p>
                <p className="job-row__meta">Method: {payment.method ?? 'ewallet'}</p>
              </div>

              <div className="job-row__side">
                <span className="badge badge--muted">{paymentStatusLabel(payment.status)}</span>

                <div className="job-row__actions">
                  {payment.status !== 'paid' && payment.method !== 'cash' ? (
                    <button
                      type="button"
                      className="btn btn--primary"
                      disabled={busy}
                      onClick={() => openMethods(payment)}
                    >
                      Pay now
                    </button>
                  ) : null}

                  {payment.status === 'pending' && payment.method === 'cash' ? (
                    <button
                      type="button"
                      className="btn btn--primary"
                      disabled={busy}
                      onClick={() => handleConfirmCash(payment)}
                    >
                      Confirm cash
                    </button>
                  ) : null}

                  {payment.status === 'pending' && payment.method !== 'cash' ? (
                    <button
                      type="button"
                      className="btn btn--outline"
                      disabled={busy}
                      onClick={() => handleSync(payment.id)}
                    >
                      Check status
                    </button>
                  ) : null}
                </div>

                {methodFor === payment.id ? (
                  <div className="method-picker">
                    {methodList.map((method) => (
                      <button
                        key={method.value}
                        type="button"
                        className="method-option"
                        disabled={busy}
                        onClick={() =>
                          method.value === 'cash'
                            ? handlePickCash(payment)
                            : handleCheckout(payment, method.value)
                        }
                      >
                        <span className="method-option__label">{method.label}</span>
                        <span className="method-option__detail">{method.detail}</span>
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            </article>
          ))}
        </section>
      )}
    </>
  );
}
