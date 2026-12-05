import { useState } from 'react';
import './index.css';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1';

const SERVICES = [
  { num: '01', title: 'Antar Jemput', desc: 'People, food, and item pick-up' },
  { num: '02', title: 'Pengiriman', desc: 'Packages and documents' },
  { num: '03', title: 'Cleaning', desc: 'Kost and room cleaning' },
  { num: '04', title: 'Pekerjaan Lainnya', desc: 'Custom campus requests' },
];

export default function App() {
  const [view, setView] = useState('landing'); // 'landing' | 'login' | 'register'
  const [user, setUser] = useState(null);
  const [statusMsg, setStatusMsg] = useState({ type: '', text: '' });

  // Login state
  const [loginForm, setLoginForm] = useState({ email: '', password: '' });

  // Register state
  const [regForm, setRegForm] = useState({
    name: '',
    email: '',
    nim: '',
    role: 'customer',
    password: '',
    password_confirmation: '',
    ktm_photo: null,
  });

  async function handleLogin(e) {
    e.preventDefault();
    setStatusMsg({ type: '', text: '' });
    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(loginForm),
      });
      const json = await res.json();
      if (!res.ok) {
        setStatusMsg({ type: 'error', text: json.message || 'Login gagal.' });
        return;
      }
      setUser(json.data);
      setStatusMsg({ type: 'success', text: `Selamat datang, ${json.data.name} (${json.data.role}).` });
    } catch {
      setStatusMsg({ type: 'error', text: 'Tidak dapat terhubung ke server backend.' });
    }
  }

  async function handleRegister(e) {
    e.preventDefault();
    setStatusMsg({ type: '', text: '' });
    const formData = new FormData();
    Object.entries(regForm).forEach(([k, v]) => {
      if (v !== null) formData.append(k, v);
    });

    try {
      const res = await fetch(`${API_BASE}/auth/register`, {
        method: 'POST',
        headers: { Accept: 'application/json' },
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) {
        setStatusMsg({ type: 'error', text: json.message || 'Registrasi gagal. Periksa kembali input Anda.' });
        return;
      }
      setStatusMsg({ type: 'success', text: json.message });
      setView('login');
    } catch {
      setStatusMsg({ type: 'error', text: 'Tidak dapat terhubung ke server backend.' });
    }
  }

  return (
    <div>
      {/* Navbar */}
      <header style={{ borderBottom: '1px solid var(--hy-border)', background: '#fff' }}>
        <div className="hy-container" style={{ height: 76, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div
            onClick={() => setView('landing')}
            style={{ fontWeight: 700, fontSize: 20, color: 'var(--hy-red)', cursor: 'pointer', letterSpacing: '-0.02em' }}
          >
            HelpYuu
          </div>
          <nav style={{ display: 'flex', alignItems: 'center', gap: 24, fontSize: 14, color: 'var(--hy-muted)' }}>
            <span style={{ cursor: 'pointer' }} onClick={() => setView('landing')}>How it works</span>
            <span style={{ cursor: 'pointer' }} onClick={() => setView('landing')}>Explore services</span>
            {user ? (
              <span style={{ fontWeight: 600, color: 'var(--hy-ink)' }}>{user.name} ({user.role})</span>
            ) : (
              <div style={{ display: 'flex', gap: 10 }}>
                <button className="hy-btn-outline" onClick={() => setView('login')}>Log in</button>
                <button className="hy-btn-soft" onClick={() => setView('register')}>Register</button>
              </div>
            )}
          </nav>
        </div>
      </header>

      {statusMsg.text && (
        <div className="hy-container" style={{ marginTop: 16 }}>
          <div
            style={{
              padding: '12px 16px',
              borderRadius: 8,
              fontSize: 14,
              background: statusMsg.type === 'error' ? '#FDEBED' : '#ECFDF5',
              color: statusMsg.type === 'error' ? '#99051F' : '#065F46',
              border: `1px solid ${statusMsg.type === 'error' ? '#F8B4BD' : '#A7F3D0'}`,
            }}
          >
            {statusMsg.text}
          </div>
        </div>
      )}

      {view === 'landing' && (
        <>
          {/* Hero */}
          <section style={{ background: 'var(--hy-warm-bg)', padding: '72px 0' }}>
            <div className="hy-container" style={{ display: 'grid', gridTemplateColumns: '1.1fr 0.9fr', gap: 48, alignItems: 'center' }}>
              <div>
                <span
                  style={{
                    display: 'inline-block',
                    background: 'var(--hy-soft-red)',
                    color: 'var(--hy-red)',
                    fontSize: 12,
                    fontWeight: 600,
                    padding: '6px 12px',
                    borderRadius: 999,
                    marginBottom: 20,
                  }}
                >
                  TELKOM UNIVERSITY COMMUNITY
                </span>
                <h1 style={{ fontSize: 48, lineHeight: 1.15, fontWeight: 700, marginBottom: 16 }}>
                  Need a <span style={{ color: 'var(--hy-red)' }}>trusted hand</span> on campus?
                </h1>
                <p style={{ color: 'var(--hy-muted)', fontSize: 16, lineHeight: 1.6, marginBottom: 28, maxWidth: 500 }}>
                  Find trusted student helpers for everyday tasks — from delivery and pick-up to room cleaning.
                </p>
                <div style={{ display: 'flex', gap: 12 }}>
                  <button className="hy-btn-primary" onClick={() => setView('register')}>Post a task</button>
                  <button className="hy-btn-outline" onClick={() => setView('login')}>Explore services</button>
                </div>
              </div>

              <div style={{ position: 'relative', display: 'flex', justifyContent: 'center' }}>
                <div style={{ width: 280, height: 280, borderRadius: '50%', background: 'var(--hy-red)', opacity: 0.92 }} />
                <div style={{ position: 'absolute', top: 24, width: 320, display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div style={{ background: '#fff', padding: 16, borderRadius: 12, border: '1px solid var(--hy-border)', boxShadow: '0 10px 24px rgba(0,0,0,0.08)' }}>
                    <div style={{ fontWeight: 600, fontSize: 15 }}>Room cleaning</div>
                    <div style={{ fontSize: 13, color: 'var(--hy-muted)', marginTop: 4 }}>GKU • Today, 15:00 — Rp35–50K</div>
                  </div>
                  <div style={{ background: '#fff', padding: 16, borderRadius: 12, border: '1px solid var(--hy-border)', boxShadow: '0 10px 24px rgba(0,0,0,0.08)', marginLeft: 24 }}>
                    <div style={{ fontWeight: 600, fontSize: 15 }}>Document delivery</div>
                    <div style={{ fontSize: 13, color: 'var(--hy-muted)', marginTop: 4 }}>TULT to GKU • 20 min — Negotiable</div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Services */}
          <section style={{ padding: '64px 0' }}>
            <div className="hy-container">
              <div style={{ textAlign: 'center', marginBottom: 40 }}>
                <h2 style={{ fontSize: 28, fontWeight: 700, marginBottom: 8 }}>Popular campus services</h2>
                <p style={{ color: 'var(--hy-muted)', fontSize: 15 }}>Small tasks become easier when the right helper is nearby.</p>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 20 }}>
                {SERVICES.map((s) => (
                  <div key={s.num} style={{ border: '1px solid var(--hy-border)', borderRadius: 12, padding: 24, background: '#fff' }}>
                    <span style={{ display: 'inline-block', background: 'var(--hy-soft-red)', color: 'var(--hy-red)', fontWeight: 700, fontSize: 12, padding: '6px 10px', borderRadius: 8, marginBottom: 16 }}>
                      {s.num}
                    </span>
                    <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 6 }}>{s.title}</h3>
                    <p style={{ fontSize: 13, color: 'var(--hy-muted)' }}>{s.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </>
      )}

      {view === 'login' && (
        <section style={{ padding: '64px 0', background: 'var(--hy-canvas)', minHeight: 'calc(100vh - 76px)' }}>
          <div className="hy-container" style={{ maxWidth: 440 }}>
            <form onSubmit={handleLogin} style={{ background: '#fff', padding: 32, borderRadius: 14, border: '1px solid var(--hy-border)' }}>
              <h2 style={{ fontSize: 22, fontWeight: 700, marginBottom: 6 }}>Log in to HelpYuu</h2>
              <p style={{ fontSize: 14, color: 'var(--hy-muted)', marginBottom: 24 }}>Use your Telkom University student account.</p>

              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Email</label>
              <input
                type="email"
                required
                value={loginForm.email}
                onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })}
                placeholder="name@student.telkomuniversity.ac.id"
                style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid var(--hy-border)', marginBottom: 16 }}
              />

              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Password</label>
              <input
                type="password"
                required
                value={loginForm.password}
                onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid var(--hy-border)', marginBottom: 24 }}
              />

              <button type="submit" className="hy-btn-primary" style={{ width: '100%' }}>Log in</button>
            </form>
          </div>
        </section>
      )}

      {view === 'register' && (
        <section style={{ padding: '48px 0', background: 'var(--hy-canvas)', minHeight: 'calc(100vh - 76px)' }}>
          <div className="hy-container" style={{ maxWidth: 500 }}>
            <form onSubmit={handleRegister} style={{ background: '#fff', padding: 32, borderRadius: 14, border: '1px solid var(--hy-border)' }}>
              <h2 style={{ fontSize: 22, fontWeight: 700, marginBottom: 6 }}>Student Registration</h2>
              <p style={{ fontSize: 14, color: 'var(--hy-muted)', marginBottom: 24 }}>Upload your KTM photo for campus verification.</p>

              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Full Name</label>
              <input
                type="text"
                required
                value={regForm.name}
                onChange={(e) => setRegForm({ ...regForm, name: e.target.value })}
                style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid var(--hy-border)', marginBottom: 14 }}
              />

              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Email</label>
              <input
                type="email"
                required
                value={regForm.email}
                onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid var(--hy-border)', marginBottom: 14 }}
              />

              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>NIM</label>
              <input
                type="text"
                required
                value={regForm.nim}
                onChange={(e) => setRegForm({ ...regForm, nim: e.target.value })}
                style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid var(--hy-border)', marginBottom: 14 }}
              />

              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Account Type</label>
              <select
                value={regForm.role}
                onChange={(e) => setRegForm({ ...regForm, role: e.target.value })}
                style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid var(--hy-border)', marginBottom: 14 }}
              >
                <option value="customer">Customer (Post Tasks)</option>
                <option value="worker">Worker (Student Helper)</option>
              </select>

              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>KTM Photo (JPG/PNG, max 2MB)</label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                required
                onChange={(e) => setRegForm({ ...regForm, ktm_photo: e.target.files[0] || null })}
                style={{ width: '100%', marginBottom: 14 }}
              />

              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Password</label>
              <input
                type="password"
                required
                value={regForm.password}
                onChange={(e) => setRegForm({ ...regForm, password: e.target.value })}
                style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid var(--hy-border)', marginBottom: 14 }}
              />

              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Confirm Password</label>
              <input
                type="password"
                required
                value={regForm.password_confirmation}
                onChange={(e) => setRegForm({ ...regForm, password_confirmation: e.target.value })}
                style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid var(--hy-border)', marginBottom: 24 }}
              />

              <button type="submit" className="hy-btn-primary" style={{ width: '100%' }}>Create Account</button>
            </form>
          </div>
        </section>
      )}
    </div>
  );
}
