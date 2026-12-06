import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useWorkerData } from '../hooks/useWorkerData';
import PageHeader from '../components/ui/PageHeader';
import { formatRatingScale, initials } from '../lib/format';

export default function WorkerProfile() {
  const { user } = useAuth();
  const { snapshot } = useWorkerData();
  const [notice, setNotice] = useState(null);

  if (!snapshot) return null;

  const { profile } = snapshot;
  const verified = user?.verification_status === 'approved';

  return (
    <>
      <PageHeader
        eyebrow="Worker account"
        heading="Your helper profile"
        description="Show campus customers what you can help with."
      />

      <div className="profile-layout">
        <section className="panel panel--pad profile-card">
          <div className="profile-card__head">
            <h3 className="panel__title">Profile information</h3>
            <p className="detail-card__subtitle">Public profile details</p>
          </div>

          <div className="profile-card__body">
            <div className="profile-card__identity">
              <div className="avatar">{initials(profile.name)}</div>
              <div>
                <p className="profile-card__name">{profile.name}</p>
                {verified ? <span className="badge badge--success profile-card__badge">KTM VERIFIED</span> : null}
              </div>
            </div>

            <div className="profile-card__fields">
              <div>
                <p className="field__label">NIM</p>
                <p className="input input--read">{profile.nim}</p>
              </div>
              <div>
                <p className="field__label">Student email</p>
                <p className="input input--read">{profile.email}</p>
              </div>
            </div>

            <div className="profile-card__fields">
              <div>
                <p className="field__label">Phone number</p>
                <p className="input input--read">{profile.phone}</p>
              </div>
            </div>

            <p className="profile-card__section-label profile-card__services">Services I offer</p>
            <div className="profile-card__tags">
              {profile.services.map((service) => (
                <span key={service} className="badge badge--brand">
                  {service}
                </span>
              ))}
            </div>

            {notice ? <div className={`notice notice--${notice.type}`}>{notice.text}</div> : null}

            <button
              type="button"
              className="btn btn--primary profile-card__save"
              onClick={() => setNotice({ type: 'success', text: 'Profile updates are not available yet.' })}
            >
              Save profile
            </button>
          </div>
        </section>

        <section className="panel panel--pad reputation">
          <div>
            <h3 className="panel__title">Public reputation</h3>
            <p className="detail-card__subtitle">What customers see</p>
          </div>

          <p className="reputation__score">{Number(profile.rating ?? 0).toFixed(1)}</p>
          <p className="reputation__scale">{formatRatingScale(profile.rating)}</p>
          <p className="reputation__count">
            {profile.completedTasks} completed {profile.completedTasks === 1 ? 'task' : 'tasks'}
          </p>
          <p className="reputation__review">“{profile.review}”</p>
        </section>
      </div>
    </>
  );
}
