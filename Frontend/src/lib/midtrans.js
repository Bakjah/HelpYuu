let sdkPromise;

export const midtransConfigured = () => Boolean(import.meta.env.VITE_MIDTRANS_CLIENT_KEY);

const host = (isProduction) => (isProduction ? 'https://app.midtrans.com' : 'https://app.sandbox.midtrans.com');

export function loadMidtransSdk(clientKey, isProduction) {
  if (window.snap) return Promise.resolve();
  if (sdkPromise) return sdkPromise;

  sdkPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = `${host(isProduction)}/snap/snap.js`;
    script.dataset.clientKey = clientKey;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Gagal memuat halaman pembayaran Midtrans.'));
    document.head.appendChild(script);
  }).catch((error) => {
    sdkPromise = null;
    throw error;
  });

  return sdkPromise;
}
