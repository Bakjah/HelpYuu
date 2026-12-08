import { useState } from 'react';
import { api } from '../../lib/api';
import { useAction, useApiData } from '../../hooks/useApiData';
import { useAuth } from '../../context/AuthContext';
import PageHeader from '../../components/ui/PageHeader';
import Field from '../../components/ui/Field';
import { formatRatingScale, initials } from '../../lib/format';

export default function PortalProfile() {
  const { user } = useAuth();
  const { data: catalog } = useApiData(() => api.categories(), []);

  const categories = catalog?.categories ?? [];

  return (
    <>
      <PageHeader
        eyebrow="Account"
        heading="My profile"
        description="Keep your campus contact details and public info up to date."
      />

      <div className="profile-layout">
        <ProfileForm
          key={user?.id ?? 'guest'}
          user={user}
          categories={categories}
          isWorker={user?.role === 'worker'}
        />

        <section className="panel panel--pad reputation">
          <div>
            <h3 className="panel__title">Public reputation</h3>
            <p className="panel__subtitle">What customers see</p>
          </div>

          <p className="reputation__score">{Number(user?.rating_avg ?? 0).toFixed(1)}</p>
          <p className="reputation__scale">{formatRatingScale(user?.rating_avg ?? 0)}</p>
          <p className="reputation__count">
            {user?.rating_count ?? 0} {(user?.rating_count ?? 0) === 1 ? 'review' : 'reviews'}
          </p>
          {user?.bio ? <p className="reputation__review">“{user.bio}”</p> : null}
        </section>
      </div>
    </>
  );
}

/**
 * The editable half of the profile. It is keyed by user id, so switching
 * accounts resets the draft instead of keeping the previous person's typing.
 */
function ProfileForm({ user, categories, isWorker }) {
  const { notice, busy, run } = useAction();
  const [form, setForm] = useState({
    name: user?.name ?? '',
    phone: user?.phone ?? '',
    bio: user?.bio ?? '',
    services: Array.isArray(user?.services) ? user.services : [],
  });

  const toggleService = (slug) => {
    setForm((current) => ({
      ...current,
      services: current.services.includes(slug)
        ? current.services.filter((item) => item !== slug)
        : [...current.services, slug],
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const payload = await run(
      () =>
        api.updateProfile({
          name: form.name,
          phone: form.phone || null,
          bio: form.bio || null,
          ...(isWorker ? { services: form.services } : {}),
        }),
      'Profil berhasil diperbarui.',
    );

    if (payload) {
      window.dispatchEvent(
        new CustomEvent('helpyuu:session', {
          detail: { ...user, ...payload.data },
        }),
      );
    }
  };

  return (
    <section className="panel panel--pad profile-card">
      <h3 className="panel__title">Profile information</h3>
      <p className="panel__subtitle">Only verified students can be hired</p>

      {notice ? <div className={`notice notice--${notice.type}`}>{notice.text}</div> : null}

      <form className="profile-card__body" onSubmit={handleSubmit}>
        <div className="profile-card__identity">
          <div className="avatar">{initials(form.name || user?.name)}</div>
          <div>
            <p className="profile-card__name">{form.name || user?.name}</p>
            {user?.verification_status === 'approved' ? (
              <span className="badge badge--success profile-card__badge">KTM VERIFIED</span>
            ) : (
              <span className="badge badge--brand profile-card__badge">
                {String(user?.verification_status ?? 'pending').toUpperCase()}
              </span>
            )}
          </div>
        </div>

        <div className="profile-card__fields">
          <Field label="NIM">
            <p className="input input--read">{user?.nim ?? '—'}</p>
          </Field>

          <Field label="Student email">
            <p className="input input--read">{user?.email ?? '—'}</p>
          </Field>
        </div>

        <div className="profile-card__fields">
          <Field label="Full name">
            <input
              className="input"
              required
              maxLength={120}
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
            />
          </Field>

          <Field label="Phone number">
            <input
              className="input"
              maxLength={32}
              placeholder="08xxxxxxxxxx"
              value={form.phone}
              onChange={(event) => setForm({ ...form, phone: event.target.value })}
            />
          </Field>
        </div>

        {isWorker ? (
          <>
            <p className="field__label profile-card__services">Services I offer</p>
            <div className="profile-card__tags">
              {categories.map((category) => (
                <button
                  key={category.id}
                  type="button"
                  className={`badge badge--brand tag-toggle${form.services.includes(category.slug) ? ' is-on' : ''}`}
                  onClick={() => toggleService(category.slug)}
                >
                  {category.name}
                </button>
              ))}
            </div>
          </>
        ) : null}

        <Field label="Short bio">
          <textarea
            className="input input--area"
            rows={3}
            maxLength={500}
            placeholder="Tell helpers a little about yourself"
            value={form.bio}
            onChange={(event) => setForm({ ...form, bio: event.target.value })}
          />
        </Field>

        <button className="btn btn--primary profile-card__save" type="submit" disabled={busy}>
          {busy ? 'Saving…' : 'Save profile'}
        </button>
      </form>
    </section>
  );
}
