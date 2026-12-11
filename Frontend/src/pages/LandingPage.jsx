import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { useApiData } from '../hooks/useApiData';
import { useHealthCheck } from '../hooks/useHealthCheck';
import { useAuth } from '../context/AuthContext';
import { compactRupiah } from '../lib/format';

const STEPS = [
  {
    num: '01',
    title: 'Post your task',
    desc: 'Describe what you need, pick a campus location, and set a fair budget range.',
  },
  {
    num: '02',
    title: 'Compare helpers',
    desc: 'Verified students send you offers. Read their ratings and negotiate the price.',
  },
  {
    num: '03',
    title: 'Pay and rate',
    desc: 'Settle through Midtrans or in cash, then rate the helper you worked with.',
  },
];

export default function LandingPage() {
  const { user } = useAuth();
  const { data: catalog, unreachable, reload } = useApiData(() => api.categories(), []);
  const { offline, check } = useHealthCheck(reload);

  const serverDown = unreachable || offline;

  const categories = catalog?.categories ?? [];
  const locations = catalog?.locations ?? [];

  const destination = user
    ? `/portal/${user.role}`
    : '/login';

  const handleRetry = () => {
    check();
    reload();
  };

  return (
    <div className="landing">
      <header className="landing__header">
        <div className="hy-container landing__header-inner">
          <Link to="/" className="landing__brand">
            <img src="/hy-logo.svg" alt="HelpYuu" />
            <span>HelpYuu</span>
          </Link>

          <nav className="landing__nav">
            <a href="#services">Services</a>
            <a href="#how">How it works</a>
            <Link to="/register">For workers</Link>
            <Link className="btn btn--primary" to="/login">
              Log in
            </Link>
          </nav>
        </div>
      </header>

      {serverDown ? (
        <div className="landing__maintenance" role="status">
          <div className="hy-container landing__maintenance-inner">
            <div>
              <p className="landing__maintenance-title">Maaf server kami sedang maintenance.</p>
              <p className="landing__maintenance-text">
                HelpYuu sedang diperbarui dan belum bisa dilayani. Silakan coba lagi sebentar lagi.
              </p>
            </div>
            <button type="button" className="btn btn--outline" onClick={handleRetry}>
              Coba lagi
            </button>
          </div>
        </div>
      ) : null}

      <main>
        <section className="landing__hero">
          <div className="hy-container landing__hero-inner">
            <div>
              <p className="eyebrow">Telkom University campus services</p>
              <h1 className="landing__title">
                Need a <span>trusted hand</span> on campus?
              </h1>
              <p className="landing__lead">
                HelpYuu connects you with verified students who can run errands, deliver packages, and
                clean rooms — right around the campus.
              </p>
              <div className="landing__cta">
                <Link className="btn btn--primary" to={destination}>
                  Post a task
                </Link>
                <Link className="btn btn--outline" to="/register">
                  Become a helper
                </Link>
              </div>
            </div>

            <div className="landing__preview">
              <div className="preview-card">
                <p className="preview-card__tag">Antar Jemput</p>
                <p className="preview-card__title">Pick up lunch from GKU</p>
                <p className="preview-card__meta">GKU → Asrama • Today, 12:30</p>
                <p className="preview-card__price">Rp25.000–30.000</p>
              </div>
              <div className="preview-card preview-card--offset">
                <p className="preview-card__tag">Cleaning</p>
                <p className="preview-card__title">Clean a kost room</p>
                <p className="preview-card__meta">Asrama • 2 hours</p>
                <p className="preview-card__price">Rp40.000–50.000</p>
              </div>
            </div>
          </div>
        </section>

        <section className="landing__section" id="services">
          <div className="hy-container">
            <p className="eyebrow">What you can book</p>
            <h2 className="landing__heading">Services on campus</h2>
            <p className="landing__sub">Every category has its own price range, so budgets stay fair.</p>

            <div className="service-grid">
              {categories.map((category) => (
                <article key={category.id} className="service-card service-card--static">
                  <span className="service-card__name">{category.name}</span>
                  <span className="service-card__desc">{category.description}</span>
                  <span className="service-card__price">
                    {compactRupiah(category.min_price)} – {compactRupiah(category.max_price)}
                  </span>
                </article>
              ))}
            </div>

            {categories.length === 0 ? (
              <p className="landing__empty">
                {serverDown
                  ? 'Daftar layanan tidak dapat dimuat selama server dalam maintenance.'
                  : 'Belum ada layanan yang dipublikasikan.'}
              </p>
            ) : null}
          </div>
        </section>

        <section className="landing__section landing__section--alt" id="how">
          <div className="hy-container">
            <p className="eyebrow">How it works</p>
            <h2 className="landing__heading">Three steps from need to done</h2>

            <div className="step-grid">
              {STEPS.map((step) => (
                <article key={step.num} className="step-card">
                  <span className="step-card__num">{step.num}</span>
                  <h3 className="step-card__title">{step.title}</h3>
                  <p className="step-card__desc">{step.desc}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="landing__section">
          <div className="hy-container">
            <p className="eyebrow">Where we meet</p>
            <h2 className="landing__heading">Campus pickup points</h2>
            <div className="chip-row chip-row--light">
              {locations.map((location) => (
                <span key={location.id} className="badge badge--muted">
                  {location.code} — {location.name}
                </span>
              ))}
            </div>

            {locations.length === 0 ? (
              <p className="landing__empty">
                {serverDown
                  ? 'Titik pickup tidak dapat dimuat selama server dalam maintenance.'
                  : 'Belum ada titik pickup yang dipublikasikan.'}
              </p>
            ) : null}
          </div>
        </section>
      </main>

      <footer className="landing__footer">
        <div className="hy-container landing__footer-inner">
          <div>
            <p className="landing__footer-brand">HelpYuu</p>
            <p className="landing__footer-note">
              A campus service marketplace built by students of Telkom University.
            </p>
          </div>

          <div className="landing__footer-links">
            <Link to="/login">Log in</Link>
            <Link to="/register">Register</Link>
            <a href="#services">Services</a>
            <a href="#how">How it works</a>
          </div>
        </div>

        <div className="hy-container landing__footer-base">
          <span>© {new Date().getFullYear()} HelpYuu • Telkom University</span>
          <span>Made for campus life</span>
        </div>
      </footer>
    </div>
  );
}
