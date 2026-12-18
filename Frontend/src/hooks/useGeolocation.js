import { useState } from 'react';

/**
 * The browser's own position, used to drop the pickup pin on the spot the
 * customer is standing and to show helpers how far they still have to walk.
 */
export function useGeolocation() {
  const [position, setPosition] = useState(null);
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState(null);

  const locate = (onFound) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setStatus('error');
      setError('Browser ini tidak mendukung pembacaan lokasi.');
      return;
    }

    setStatus('locating');

    navigator.geolocation.getCurrentPosition(
      (result) => {
        const point = {
          lat: Number(result.coords.latitude.toFixed(6)),
          lng: Number(result.coords.longitude.toFixed(6)),
          accuracy: Math.round(result.coords.accuracy),
        };

        setPosition(point);
        setStatus('ready');
        setError(null);
        onFound?.(point);
      },
      (failure) => {
        setStatus('error');
        setError(
          failure.code === 1
            ? 'Izin lokasi ditolak. Pilih titik manual di peta.'
            : 'Lokasi tidak bisa dibaca. Pilih titik manual di peta.',
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 },
    );
  };

  return { position, status, error, locate };
}
