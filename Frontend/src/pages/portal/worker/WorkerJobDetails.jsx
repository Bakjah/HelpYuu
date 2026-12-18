import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../../../lib/api';
import { REFRESH_INTERVALS, useAction, useApiData } from '../../../hooks/useApiData';
import { useGeolocation } from '../../../hooks/useGeolocation';
import { useAuth } from '../../../context/AuthContext';
import PageHeader from '../../../components/ui/PageHeader';
import LocationPreview from '../../../components/ui/LocationPreview';
import {
  budgetRange,
  difficultyLabel,
  distanceMeters,
  formatDistance,
  jobDestination,
  jobPickup,
  offerStatusLabel,
  rupiah,
} from '../../../lib/format';
import { googleMapsDirectionsUrl, googleMapsUrl } from '../../../lib/maps';

export default function WorkerJobDetails() {
  const { id } = useParams();
  const { user } = useAuth();
  const { notice, busy, run } = useAction();
  const { data: job, loading, refresh } = useApiData(() => api.job(id), [id], { interval: REFRESH_INTERVALS.fast });
  const [price, setPrice] = useState('');
  const [message, setMessage] = useState('');
  const [moved, setMoved] = useState(null);
  const [pointNotice, setPointNotice] = useState(null);

  const myOffer = (job?.offers ?? []).find((offer) => offer.worker?.id === user?.id);
  const pickup = jobPickup(job);
  const destination = jobDestination(job);
  const pickupPoint = moved?.pickup ?? pickup;
  const destinationPoint = moved?.destination ?? destination;
  const isOpenForHelpers = ['open', 'negotiating'].includes(job?.status);
  const canAdjust =
    isOpenForHelpers ||
    (myOffer?.status === 'accepted' && ['accepted', 'in_progress'].includes(job?.status));
  const { position: myLocation, status: locationStatus, error: locationError, locate } = useGeolocation();
  const walkDistance = distanceMeters(myLocation, pickupPoint);
  const tripDistance = distanceMeters(pickupPoint, destinationPoint);

  /**
   * The helper drags a pin to the exact meeting spot. The map keeps the new
   * position right away and the server confirms it in the background.
   */
  const handleMove = async (kind, point) => {
    const next = {
      pickup: kind === 'pickup' ? point : pickupPoint,
      destination: kind === 'destination' ? point : destinationPoint,
    };

    setMoved(next);
    setPointNotice(null);

    try {
      await api.updateJobPoints(job.id, {
        pickup_latitude: next.pickup?.lat ?? null,
        pickup_longitude: next.pickup?.lng ?? null,
        destination_latitude: next.destination?.lat ?? null,
        destination_longitude: next.destination?.lng ?? null,
      });
      setPointNotice({ type: 'success', text: 'Titik pertemuan berhasil diperbarui.' });
      await refresh();
      setMoved(null);
    } catch (exception) {
      setPointNotice({ type: 'error', text: exception.message });
      setMoved(null);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const payload = await run(
      () =>
        api.createOffer(job.id, {
          proposed_price: Number(price),
          message: message || null,
        }),
      'Your offer has been sent.',
    );

    if (payload) {
      setPrice('');
      setMessage('');
    }
  };

  if (loading) return <p className="page-desc">Loading job…</p>;
  if (!job) return <p className="page-desc">Job not found.</p>;

  return (
    <>
      <PageHeader
        eyebrow="Job details"
        heading={job.title}
        description={`Posted by ${job.customer?.name ?? 'a verified student'} • ${job.category?.name ?? ''}`}
      />

      <div className="detail-layout">
        <section className="panel panel--pad detail-card">
          <h3 className="panel__title">Task description</h3>
          <p className="detail-card__subtitle">
            {job.category?.name ?? '—'} • {job.location?.name ?? '—'}
          </p>

          <p className="detail-card__difficulty">{difficultyLabel(job.difficulty).toUpperCase()} DIFFICULTY</p>

          <p className="detail-card__body">{job.description ?? 'No description provided.'}</p>

          <div className="detail-card__row">
            <div>
              <p className="field__label">Location</p>
              <p className="input input--read">{job.location?.name ?? '—'}</p>
            </div>
            <div>
              <p className="field__label">Route</p>
              <p className="input input--read">{job.route ?? '—'}</p>
            </div>
          </div>

          <div className="detail-card__row">
            <div>
              <p className="field__label">Preferred schedule</p>
              <p className="input input--read">{job.schedule ?? '—'}</p>
            </div>
            <div>
              <p className="field__label">Estimated duration</p>
              <p className="input input--read">{job.estimated_duration ?? '—'}</p>
            </div>
          </div>

          {job.customer_note ? <p className="detail-card__note">{job.customer_note}</p> : null}

          <div className="detail-card__pickup">
            <div className="pickup__head">
              <p className="field__label">
                {destination ? 'Pickup & destination' : pickup ? 'Pickup point' : 'Campus location'}
              </p>

              <button
                type="button"
                className="btn btn--outline btn--compact"
                onClick={() => locate()}
                disabled={locationStatus === 'locating'}
              >
                {locationStatus === 'locating' ? 'Mencari lokasi…' : 'Show my location'}
              </button>
            </div>

            <LocationPreview
              location={job.location}
              pickup={pickupPoint}
              destination={destinationPoint}
              userPosition={myLocation}
              note={job.address_detail}
              editable={canAdjust}
              onMove={handleMove}
            />

            {canAdjust ? (
              <p className="field__note">
                {isOpenForHelpers
                  ? 'Geser pin merah atau hijau untuk proposes titik pertemuan yang lebih pas.'
                  : 'Geser pin merah atau hijau ke titik pertemuan yang paling pas.'}
              </p>
            ) : null}

            {pointNotice ? (
              <div className={`notice notice--${pointNotice.type}`} style={{ marginTop: 12 }}>
                {pointNotice.text}
              </div>
            ) : null}

            {job.points_adjusted_at ? (
              <p className="field__note">Titik pertemuan terakhir disesuaikan helper.</p>
            ) : null}

            {walkDistance !== null ? (
              <p className="field__note">
                You are {formatDistance(walkDistance)} away from the pickup point.
              </p>
            ) : null}

            {tripDistance !== null ? (
              <p className="field__note">
                The trip is about {formatDistance(tripDistance)} from the pickup point to the destination.
              </p>
            ) : null}

            {locationError ? <p className="field__note field__note--error">{locationError}</p> : null}

            {pickupPoint || destinationPoint ? (
              <div className="pickup__links">
                {walkDistance !== null ? (
                  <a
                    className="btn btn--outline btn--compact"
                    href={googleMapsDirectionsUrl(myLocation, pickupPoint)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Directions to pickup
                  </a>
                ) : null}

                {pickupPoint ? (
                  <a
                    className="btn btn--outline btn--compact"
                    href={googleMapsUrl(pickupPoint)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open pickup in Google Maps
                  </a>
                ) : null}

                {destinationPoint ? (
                  <a
                    className="btn btn--outline btn--compact"
                    href={googleMapsUrl(destinationPoint)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open destination in Google Maps
                  </a>
                ) : null}

                {pickupPoint && destinationPoint ? (
                  <a
                    className="btn btn--outline btn--compact"
                    href={googleMapsDirectionsUrl(pickupPoint, destinationPoint)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Directions pickup → destination
                  </a>
                ) : null}
              </div>
            ) : null}

            {job.address_detail ? <p className="detail-card__note">{job.address_detail}</p> : null}

            {job.destination_note ? (
              <p className="detail-card__note">Destination — {job.destination_note}</p>
            ) : null}
          </div>
        </section>

        <section className="panel panel--pad offer-panel">
          <h3 className="panel__title">Send your offer</h3>
          <p className="detail-card__subtitle">
            Customer budget {budgetRange(job.budget_min, job.budget_max)}
          </p>

          {myOffer ? (
            <>
              <p className="offer-panel__helper">
                You already offered {rupiah(myOffer.current_price ?? myOffer.proposed_price)}. The customer
                sees it on their side, and you can negotiate further in Messages.
              </p>

              <div className="offer-panel__summary">
                <span className="badge badge--muted">{offerStatusLabel(myOffer.status)}</span>
                <span className="offer-panel__price">
                  {rupiah(myOffer.current_price ?? myOffer.proposed_price)}
                </span>
              </div>

              <Link className="btn btn--primary btn--block" to="/portal/worker/messages" style={{ marginTop: 18 }}>
                Open negotiation
              </Link>
            </>
          ) : (
            <>
              <p className="offer-panel__helper">Enter the amount you can complete the task for.</p>

              <form onSubmit={handleSubmit}>
                <label className="field">
                  <span className="field__label">Your price</span>
                  <input
                    className="input"
                    type="number"
                    required
                    min={5000}
                    step={500}
                    placeholder="45000"
                    value={price}
                    onChange={(event) => setPrice(event.target.value)}
                  />
                </label>

                <label className="field" style={{ marginTop: 14 }}>
                  <span className="field__label">Note to the customer</span>
                  <textarea
                    className="input input--area"
                    rows={3}
                    maxLength={500}
                    placeholder="When can you do it?"
                    value={message}
                    onChange={(event) => setMessage(event.target.value)}
                  />
                </label>

                {notice ? <div className={`notice notice--${notice.type}`} style={{ marginTop: 12 }}>{notice.text}</div> : null}

                <button className="btn btn--primary btn--block" type="submit" disabled={busy} style={{ marginTop: 18 }}>
                  {busy ? 'Sending…' : 'Submit offer'}
                </button>
              </form>

              <p className="offer-panel__note">You can negotiate until both sides agree.</p>
            </>
          )}
        </section>
      </div>
    </>
  );
}
