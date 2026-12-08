import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { useAction } from '../hooks/useApiData';
import Field from '../components/ui/Field';
import logo from '../assets/brand/logo.png';

const ROLES = [
  {
    value: 'customer',
    title: 'Customer',
    desc: 'Post tasks and hire campus helpers for errands, deliveries, and cleaning.',
  },
  {
    value: 'worker',
    title: 'Worker',
    desc: 'Offer your time and skills, build a rating, and earn on every task.',
  },
];

export default function Register() {
  const navigate = useNavigate();
  const { notice, busy, run } = useAction();
  const [form, setForm] = useState({
    name: '',
    email: '',
    nim: '',
    phone: '',
    role: 'customer',
    password: '',
    password_confirmation: '',
  });
  const [ktmPhoto, setKtmPhoto] = useState(null);

  const handleSubmit = async (event) => {
    event.preventDefault();

    const payload = new FormData();
    Object.entries(form).forEach(([key, value]) => payload.append(key, value));
    if (ktmPhoto) payload.append('ktm_photo', ktmPhoto);

    const result = await run(() => api.register(payload), 'Pendaftaran berhasil.');
    if (result) navigate('/login');
  };

  return (
    <div className="auth">
      <div className="auth__card auth__card--wide">
        <div className="auth__brand">
          <img src={logo} alt="HelpYuu" />
          <span>HelpYuu</span>
        </div>

        <h1 className="auth__title">Student registration</h1>
        <p className="auth__subtitle">
          Upload your KTM photo so admins can verify your campus account.
        </p>

        {notice ? <div className={`notice notice--${notice.type}`}>{notice.text}</div> : null}

        <form className="auth__form" onSubmit={handleSubmit}>
          <div className="role-picker">
            <span className="field__label">I want to join as</span>
            <div className="role-picker__options">
              {ROLES.map((role) => (
                <button
                  key={role.value}
                  type="button"
                  className={`role-option${form.role === role.value ? ' is-active' : ''}`}
                  onClick={() => setForm({ ...form, role: role.value })}
                >
                  <span className="role-option__title">{role.title}</span>
                  <span className="role-option__desc">{role.desc}</span>
                </button>
              ))}
            </div>
          </div>

          <Field label="Full name">
            <input
              className="input"
              required
              maxLength={120}
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
            />
          </Field>

          <Field label="Email">
            <input
              className="input"
              type="email"
              required
              placeholder="name@student.telkomuniversity.ac.id"
              value={form.email}
              onChange={(event) => setForm({ ...form, email: event.target.value })}
            />
          </Field>

          <div className="auth__row">
            <Field label="NIM">
              <input
                className="input"
                required
                maxLength={32}
                value={form.nim}
                onChange={(event) => setForm({ ...form, nim: event.target.value })}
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

          <Field label="KTM photo (JPG/PNG, max 2MB)">
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              required
              onChange={(event) => setKtmPhoto(event.target.files?.[0] ?? null)}
            />
          </Field>

          <Field label="Password">
            <input
              className="input"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={form.password}
              onChange={(event) => setForm({ ...form, password: event.target.value })}
            />
          </Field>

          <Field label="Confirm password">
            <input
              className="input"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={form.password_confirmation}
              onChange={(event) => setForm({ ...form, password_confirmation: event.target.value })}
            />
          </Field>

          <button className="btn btn--primary btn--block" type="submit" disabled={busy}>
            {busy ? 'Creating account…' : 'Create account'}
          </button>
        </form>
      </div>
    </div>
  );
}
