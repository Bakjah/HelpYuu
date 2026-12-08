import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Field from '../components/ui/Field';
import logo from '../assets/brand/logo.png';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const profile = await login(form);
      const role = profile?.role ?? 'customer';
      navigate(`/portal/${role}/overview`, { replace: true });
    } catch (exception) {
      setError(exception.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth">
      <div className="auth__card">
        <div className="auth__brand">
          <img src={logo} alt="HelpYuu" />
          <span>HelpYuu</span>
        </div>

        <h1 className="auth__title">Log in to HelpYuu</h1>
        <p className="auth__subtitle">Use your Telkom University student account.</p>

        <form className="auth__form" onSubmit={handleSubmit}>
          {error ? <div className="notice notice--error">{error}</div> : null}

          <Field label="Email">
            <input
              className="input"
              type="email"
              required
              autoComplete="email"
              placeholder="name@student.telkomuniversity.ac.id"
              value={form.email}
              onChange={(event) => setForm({ ...form, email: event.target.value })}
            />
          </Field>

          <Field label="Password">
            <input
              className="input"
              type="password"
              required
              autoComplete="current-password"
              value={form.password}
              onChange={(event) => setForm({ ...form, password: event.target.value })}
            />
          </Field>

          <button className="btn btn--primary btn--block" type="submit" disabled={submitting}>
            {submitting ? 'Logging in…' : 'Log in'}
          </button>
        </form>
      </div>
    </div>
  );
}
