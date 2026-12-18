import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../../lib/api';
import { useAction, useApiData } from '../../../hooks/useApiData';
import { useGeolocation } from '../../../hooks/useGeolocation';
import PageHeader from '../../../components/ui/PageHeader';
import Field from '../../../components/ui/Field';
import LocationPicker from '../../../components/ui/LocationPicker';
import { rupiah } from '../../../lib/format';

const DIFFICULTIES = [
  { value: 'easy', label: 'Easy' },
  { value: 'medium', label: 'Medium' },
  { value: 'hard', label: 'Hard' },
];

export default function CustomerCreateJob() {
  const navigate = useNavigate();
  const { notice, busy, run } = useAction();
  const { data: catalog } = useApiData(() => api.categories(), []);

  const categories = useMemo(() => catalog?.categories ?? [], [catalog]);
  const locations = useMemo(() => catalog?.locations ?? [], [catalog]);

  const [form, setForm] = useState({
    category_id: '',
    location_id: '',
    title: '',
    description: '',
    difficulty: 'easy',
    budget_min: '',
    budget_max: '',
    schedule: '',
    route: '',
    estimated_duration: '',
    customer_note: '',
    address_detail: '',
    destination_note: '',
  });
  const [suggestion, setSuggestion] = useState(null);
  const [pin, setPin] = useState(null);
  const [drop, setDrop] = useState(null);
  const [target, setTarget] = useState('pickup');
  const { position: myLocation, status: locationStatus, error: locationError, locate } = useGeolocation();

  // The first category and location stand in until the user picks their own.
  const categoryId = form.category_id || (categories[0] ? String(categories[0].id) : '');
  const locationId = form.location_id || (locations[0] ? String(locations[0].id) : '');

  useEffect(() => {
    if (!categoryId) return undefined;

    let active = true;
    api
      .suggestedPrice(categoryId, form.difficulty)
      .then((payload) => {
        if (!active) return;
        const data = payload.data;
        setSuggestion(data);
        setForm((current) => ({
          ...current,
          budget_min: String(data.min_price),
          budget_max: String(data.max_price),
        }));
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [categoryId, form.difficulty]);

  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  // The pin follows the chosen campus until the customer moves it themselves.
  const campusPoint = useMemo(() => {
    const campus = locations.find((location) => String(location.id) === String(locationId));
    if (campus?.latitude === null || campus?.latitude === undefined) return null;
    if (campus?.longitude === null || campus?.longitude === undefined) return null;

    const lat = Number(campus.latitude);
    const lng = Number(campus.longitude);

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

    return { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
  }, [locationId, locations]);

  const pickupPoint = pin ?? campusPoint;
  const destinationPoint = drop;

  const handleCampusChange = (event) => {
    setPin(null);
    setForm((current) => ({ ...current, location_id: event.target.value }));
  };

  // The map drops a pin for whichever point the customer is setting.
  const handlePick = (point) => {
    if (target === 'destination') {
      setDrop(point);
      return;
    }

    setPin(point);
  };

  // Dropping the pin on the spot the customer is standing on right now.
  const handleLocate = () => {
    locate((point) => {
      const spot = { lat: point.lat, lng: point.lng };

      if (target === 'destination') {
        setDrop(spot);
        return;
      }

      setPin(spot);
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const payload = await run(
      () =>
        api.createJob({
          category_id: Number(categoryId),
          location_id: Number(locationId),
          title: form.title,
          description: form.description,
          difficulty: form.difficulty,
          budget_min: Number(form.budget_min),
          budget_max: Number(form.budget_max),
          schedule: form.schedule || null,
          route: form.route || null,
          estimated_duration: form.estimated_duration || null,
          customer_note: form.customer_note || null,
          address_detail: form.address_detail || null,
          pickup_latitude: pickupPoint?.lat ?? null,
          pickup_longitude: pickupPoint?.lng ?? null,
          destination_latitude: destinationPoint?.lat ?? null,
          destination_longitude: destinationPoint?.lng ?? null,
          destination_note: form.destination_note || null,
        }),
      'Tugas berhasil diposting.',
    );

    if (payload) navigate('/portal/customer/my-jobs');
  };

  return (
    <>
      <PageHeader
        eyebrow="Customer space"
        heading="Create a job"
        description="Tell helpers what you need and set a fair budget."
      />

      {notice ? <div className={`notice notice--${notice.type}`}>{notice.text}</div> : null}

      <form className="form-layout" onSubmit={handleSubmit}>
        <section className="panel panel--pad">
          <h3 className="panel__title">Task details</h3>
          <p className="panel__subtitle">What do you need done?</p>

          <div className="form-grid">
            <Field label="Task title">
              <input
                className="input"
                required
                maxLength={150}
                placeholder="e.g. Pick up lunch from GKU"
                value={form.title}
                onChange={update('title')}
              />
            </Field>

            <Field label="Category">
              <select className="input" value={categoryId} onChange={update('category_id')}>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Campus location">
              <select className="input" value={locationId} onChange={handleCampusChange}>
                {locations.map((location) => (
                  <option key={location.id} value={location.id}>
                    {location.name}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Difficulty">
              <select className="input" value={form.difficulty} onChange={update('difficulty')}>
                {DIFFICULTIES.map((difficulty) => (
                  <option key={difficulty.value} value={difficulty.value}>
                    {difficulty.label}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <Field label="Description">
            <textarea
              className="input input--area"
              required
              maxLength={2000}
              rows={4}
              placeholder="Describe your task..."
              value={form.description}
              onChange={update('description')}
            />
          </Field>

          <div className="form-grid">
            <Field label="Schedule">
              <input
                className="input"
                placeholder="e.g. Today, 12:30"
                value={form.schedule}
                onChange={update('schedule')}
              />
            </Field>

            <Field label="Route">
              <input
                className="input"
                placeholder="e.g. GKU → Asrama"
                value={form.route}
                onChange={update('route')}
              />
            </Field>

            <Field label="Estimated duration">
              <input
                className="input"
                placeholder="e.g. 30 minutes"
                value={form.estimated_duration}
                onChange={update('estimated_duration')}
              />
            </Field>

            <Field label="Note for the helper">
              <input
                className="input"
                placeholder="Anything they should know"
                value={form.customer_note}
                onChange={update('customer_note')}
              />
            </Field>
          </div>

          <div className="pickup">
            <div className="pickup__head">
              <p className="field__label">Pickup &amp; destination</p>

              <button
                type="button"
                className="btn btn--outline btn--compact"
                onClick={handleLocate}
                disabled={locationStatus === 'locating'}
              >
                {locationStatus === 'locating' ? 'Mencari lokasi…' : 'Use my location'}
              </button>
            </div>

            <div className="pickup__targets">
              <button
                type="button"
                className={`pickup__target${target === 'pickup' ? ' is-active' : ''}`}
                onClick={() => setTarget('pickup')}
              >
                <span className="pickup__target-name">Pickup point</span>
                <span className="pickup__target-state">{pickupPoint ? 'pinned' : 'not set'}</span>
              </button>

              <button
                type="button"
                className={`pickup__target${target === 'destination' ? ' is-active' : ''}`}
                onClick={() => setTarget('destination')}
              >
                <span className="pickup__target-name">Destination point</span>
                <span className="pickup__target-state">
                  {destinationPoint ? 'pinned' : 'not set'}
                </span>
              </button>
            </div>

            <p className="field__note">
              Click the map to drop the {target === 'destination' ? 'destination' : 'pickup'} pin, or tap
              one of the campus markers.
            </p>

            {locationError ? <p className="field__note field__note--error">{locationError}</p> : null}

            <LocationPicker
              locations={locations}
              pickup={pickupPoint}
              destination={destinationPoint}
              onPick={handlePick}
              userPosition={myLocation}
            />

            <Field label="Pickup note">
              <input
                className="input"
                maxLength={200}
                placeholder="e.g. In front of the GTU glass door"
                value={form.address_detail}
                onChange={update('address_detail')}
              />
            </Field>

            <Field label="Destination note">
              <input
                className="input"
                maxLength={200}
                placeholder="e.g. Dormitory B, second floor"
                value={form.destination_note}
                onChange={update('destination_note')}
              />
            </Field>
          </div>
        </section>

        <section className="panel panel--pad">
          <h3 className="panel__title">Budget</h3>
          <p className="panel__subtitle">A fair range keeps helpers interested</p>

          {suggestion ? (
            <div className="notice notice--success">
              Suggested for {form.difficulty}: {rupiah(suggestion.min_price)} – {rupiah(suggestion.max_price)}
            </div>
          ) : null}

          <div className="form-grid">
            <Field label="Minimum budget">
              <input
                className="input"
                type="number"
                min={5000}
                step={1000}
                required
                value={form.budget_min}
                onChange={update('budget_min')}
              />
            </Field>

            <Field label="Maximum budget">
              <input
                className="input"
                type="number"
                min={5000}
                step={1000}
                required
                value={form.budget_max}
                onChange={update('budget_max')}
              />
            </Field>
          </div>

          {suggestion ? (
            <p className="field__note">
              Allowed for this category: {rupiah(suggestion.limit_min)} – {rupiah(suggestion.limit_max)}
            </p>
          ) : null}

          <button className="btn btn--primary btn--block" type="submit" disabled={busy} style={{ marginTop: 20 }}>
            {busy ? 'Posting…' : 'Post task'}
          </button>
        </section>
      </form>
    </>
  );
}
