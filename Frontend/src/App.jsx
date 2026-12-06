import { useEffect, useState } from 'react';
import './index.css';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1';

const SERVICES = [
  { num: '01', title: 'Antar Jemput', desc: 'People, food, and item pick-up' },
  { num: '02', title: 'Pengiriman', desc: 'Packages and documents' },
  { num: '03', title: 'Cleaning', desc: 'Kost and room cleaning' },
  { num: '04', title: 'Pekerjaan Lainnya', desc: 'Custom campus requests' },
];

export default function App() {
  const [view, setView] = useState('landing'); // 'landing' | 'login' | 'register' | 'dashboard'
  const [user, setUser] = useState(null);
  const [statusMsg, setStatusMsg] = useState({ type: '', text: '' });

  const [loginForm, setLoginForm] = useState({ email: '', password: '' });
  const [regForm, setRegForm] = useState({
    name: '',
    email: '',
    nim: '',
    role: 'customer',
    password: '',
    password_confirmation: '',
    ktm_photo: null,
  });

  // Marketplace data
  const [categories, setCategories] = useState([]);
  const [locations, setLocations] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [ktmUsers, setKtmUsers] = useState([]);
  const [selectedJob, setSelectedJob] = useState(null);

  const [jobForm, setJobForm] = useState({
    category_id: '',
    location_id: '',
    title: '',
    description: '',
    difficulty: 'easy',
    budget_min: 15000,
    budget_max: 30000,
  });
  const [offerForm, setOfferForm] = useState({ proposed_price: 20000, message: '' });

  useEffect(() => {
    if (view === 'dashboard' && user) {
      loadMarketplaceData();
    }
  }, [view, user]);

  async function loadMarketplaceData() {
    try {
      const [catRes, jobRes] = await Promise.all([
        fetch(`${API_BASE}/categories`),
        fetch(`${API_BASE}/jobs${user.role === 'customer' ? `?customer_id=${user.id}` : '?status=open'}`),
      ]);
      const catJson = await catRes.json();
      const jobJson = await jobRes.json();
      if (catJson.data) {
        setCategories(catJson.data.categories || []);
        setLocations(catJson.data.locations || []);
        if (!jobForm.category_id && catJson.data.categories?.length) {
          setJobForm((f) => ({
            ...f,
            category_id: catJson.data.categories[0].id,
            location_id: catJson.data.locations[0]?.id || '',
          }));
        }
      }
      if (jobJson.data) setJobs(jobJson.data);

      if (user.role === 'admin') {
        const ktmRes = await fetch(`${API_BASE}/admin/ktm-verifications`);
        const ktmJson = await ktmRes.json();
        if (ktmJson.data) setKtmUsers(ktmJson.data);
      }
    } catch {
      setStatusMsg({ type: 'error', text: 'Gagal memuat data dari backend.' });
    }
  }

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
      setView('dashboard');
      setStatusMsg({ type: 'success', text: `Selamat datang, ${json.data.name}.` });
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
        setStatusMsg({ type: 'error', text: json.message || 'Registrasi gagal.' });
        return;
      }
      setStatusMsg({ type: 'success', text: json.message });
      setView('login');
    } catch {
      setStatusMsg({ type: 'error', text: 'Tidak dapat terhubung ke server backend.' });
    }
  }

  async function handleCreateJob(e) {
    e.preventDefault();
    try {
      const res = await fetch(`${API_BASE}/jobs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ ...jobForm, customer_id: user.id }),
      });
      const json = await res.json();
      if (!res.ok) {
        setStatusMsg({ type: 'error', text: json.message || 'Gagal membuat tugas.' });
        return;
      }
      setStatusMsg({ type: 'success', text: json.message });
      setJobForm((f) => ({ ...f, title: '', description: '' }));
      loadMarketplaceData();
    } catch {
      setStatusMsg({ type: 'error', text: 'Gagal terhubung ke backend.' });
    }
  }

  async function handleSendOffer(e, jobId) {
    e.preventDefault();
    try {
      const res = await fetch(`${API_BASE}/jobs/${jobId}/offers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ ...offerForm, worker_id: user.id }),
      });
      const json = await res.json();
      if (!res.ok) {
        setStatusMsg({ type: 'error', text: json.message || 'Gagal mengirim penawaran.' });
        return;
      }
      setStatusMsg({ type: 'success', text: json.message });
      setSelectedJob(null);
      loadMarketplaceData();
    } catch {
      setStatusMsg({ type: 'error', text: 'Gagal terhubung ke backend.' });
    }
  }

  async function handleKtmDecision(targetUserId, decision) {
    try {
      const res = await fetch(`${API_BASE}/admin/ktm-verifications/${targetUserId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ verification_status: decision }),
      });
      const json = await res.json();
      if (res.ok) {
        setStatusMsg({ type: 'success', text: json.message });
        loadMarketplaceData();
      }
    } catch {
      setStatusMsg({ type: 'error', text: 'Gagal memperbarui status KTM.' });
    }
  }

  return (
    <div>
      {/* Navbar */}
      <header style={{ borderBottom: '1px solid var(--hy-border)', background: '#fff' }}>
        <div className="hy-container" style={{ height: 76, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div
            onClick={() => setView(user ? 'dashboard' : 'landing')}
            style={{ fontWeight: 700, fontSize: 20, color: 'var(--hy-red)', cursor: 'pointer', letterSpacing: '-0.02em' }}
          >
            HelpYuu
          </div>
          <nav style={{ display: 'flex', alignItems: 'center', gap: 20, fontSize: 14, color: 'var(--hy-muted)' }}>
            {user ? (
              <>
                <span style={{ fontWeight: 600, color: 'var(--hy-ink)' }}>{user.name} ({user.role})</span>
                <button className="hy-btn-outline" onClick={() => { setUser(null); setView('landing'); }}>Log out</button>
              </>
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
          <section style={{ background: 'var(--hy-warm-bg)', padding: '72px 0' }}>
            <div className="hy-container" style={{ display: 'grid', gridTemplateColumns: '1.1fr 0.9fr', gap: 48, alignItems: 'center' }}>
              <div>
                <span style={{ display: 'inline-block', background: 'var(--hy-soft-red)', color: 'var(--hy-red)', fontSize: 12, fontWeight: 600, padding: '6px 12px', borderRadius: 999, marginBottom: 20 }}>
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

          <section style={{ padding: '64px 0' }}>
            <div className="hy-container">
              <div style={{ textAlign: 'center', marginBottom: 40 }}>
                <h2 style={{ fontSize: 28, fontWeight: 700, marginBottom: 8 }}>Popular campus services</h2>
                <p style={{ color: 'var(--hy-muted)', fontSize: 15 }}>Small tasks become easier when the right helper is nearby.</p>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 20 }}>
                {SERVICES.map((s) => (
                  <div key={s.num} style={{ border: '1px solid var(--hy-border)', borderRadius: 12, padding: 24, background: '#fff' }}>
                    <span style={{ display: 'inline-block', background: 'var(--hy-soft-red)', color: 'var(--hy-red)', fontWeight: 700, fontSize: 12, padding: '6px 10px', borderRadius: 8, marginBottom: 16 }}>{s.num}</span>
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
              <input type="email" required value={loginForm.email} onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })} placeholder="name@student.telkomuniversity.ac.id" style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid var(--hy-border)', marginBottom: 16 }} />
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Password</label>
              <input type="password" required value={loginForm.password} onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })} style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid var(--hy-border)', marginBottom: 24 }} />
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
              <input type="text" required value={regForm.name} onChange={(e) => setRegForm({ ...regForm, name: e.target.value })} style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid var(--hy-border)', marginBottom: 14 }} />
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Email</label>
              <input type="email" required value={regForm.email} onChange={(e) => setRegForm({ ...regForm, email: e.target.value })} style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid var(--hy-border)', marginBottom: 14 }} />
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>NIM</label>
              <input type="text" required value={regForm.nim} onChange={(e) => setRegForm({ ...regForm, nim: e.target.value })} style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid var(--hy-border)', marginBottom: 14 }} />
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Account Type</label>
              <select value={regForm.role} onChange={(e) => setRegForm({ ...regForm, role: e.target.value })} style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid var(--hy-border)', marginBottom: 14 }}>
                <option value="customer">Customer (Post Tasks)</option>
                <option value="worker">Worker (Student Helper)</option>
              </select>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>KTM Photo (JPG/PNG, max 2MB)</label>
              <input type="file" accept="image/jpeg,image/png,image/webp" required onChange={(e) => setRegForm({ ...regForm, ktm_photo: e.target.files[0] || null })} style={{ width: '100%', marginBottom: 14 }} />
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Password</label>
              <input type="password" required value={regForm.password} onChange={(e) => setRegForm({ ...regForm, password: e.target.value })} style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid var(--hy-border)', marginBottom: 14 }} />
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Confirm Password</label>
              <input type="password" required value={regForm.password_confirmation} onChange={(e) => setRegForm({ ...regForm, password_confirmation: e.target.value })} style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid var(--hy-border)', marginBottom: 24 }} />
              <button type="submit" className="hy-btn-primary" style={{ width: '100%' }}>Create Account</button>
            </form>
          </div>
        </section>
      )}

      {view === 'dashboard' && user && (
        <section style={{ padding: '40px 0', background: 'var(--hy-canvas)', minHeight: 'calc(100vh - 76px)' }}>
          <div className="hy-container">
            {user.role === 'customer' && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.4fr', gap: 24 }}>
                <form onSubmit={handleCreateJob} style={{ background: '#fff', padding: 24, borderRadius: 12, border: '1px solid var(--hy-border)' }}>
                  <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 16 }}>Create a Job</h3>
                  <input type="text" required placeholder="Task title (e.g. Pick up lunch from GKU)" value={jobForm.title} onChange={(e) => setJobForm({ ...jobForm, title: e.target.value })} style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid var(--hy-border)', marginBottom: 12 }} />
                  <select value={jobForm.category_id} onChange={(e) => setJobForm({ ...jobForm, category_id: e.target.value })} style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid var(--hy-border)', marginBottom: 12 }}>
                    {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                  <select value={jobForm.location_id} onChange={(e) => setJobForm({ ...jobForm, location_id: e.target.value })} style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid var(--hy-border)', marginBottom: 12 }}>
                    {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                  </select>
                  <textarea required placeholder="Task details..." value={jobForm.description} onChange={(e) => setJobForm({ ...jobForm, description: e.target.value })} rows={3} style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid var(--hy-border)', marginBottom: 12 }} />
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 16 }}>
                    <input type="number" required value={jobForm.budget_min} onChange={(e) => setJobForm({ ...jobForm, budget_min: Number(e.target.value) })} style={{ padding: 10, borderRadius: 8, border: '1px solid var(--hy-border)' }} />
                    <input type="number" required value={jobForm.budget_max} onChange={(e) => setJobForm({ ...jobForm, budget_max: Number(e.target.value) })} style={{ padding: 10, borderRadius: 8, border: '1px solid var(--hy-border)' }} />
                  </div>
                  <button type="submit" className="hy-btn-primary" style={{ width: '100%' }}>Post Task</button>
                </form>

                <div style={{ background: '#fff', padding: 24, borderRadius: 12, border: '1px solid var(--hy-border)' }}>
                  <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 16 }}>My Jobs ({jobs.length})</h3>
                  {jobs.map((j) => (
                    <div key={j.id} style={{ padding: '14px 0', borderBottom: '1px solid var(--hy-border)' }}>
                      <div style={{ fontWeight: 600 }}>{j.title}</div>
                      <div style={{ fontSize: 13, color: 'var(--hy-muted)', marginTop: 4 }}>
                        {j.category?.name} • {j.location?.code} • Rp{j.budget_min.toLocaleString()}–Rp{j.budget_max.toLocaleString()} • Status: {j.status} ({j.offers_count} offers)
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {user.role === 'worker' && (
              <div style={{ background: '#fff', padding: 24, borderRadius: 12, border: '1px solid var(--hy-border)' }}>
                <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 16 }}>Open Campus Jobs ({jobs.length})</h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 16 }}>
                  {jobs.map((j) => (
                    <div key={j.id} style={{ padding: 20, borderRadius: 10, border: '1px solid var(--hy-border)' }}>
                      <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--hy-red)' }}>{j.category?.name}</span>
                      <div style={{ fontWeight: 600, fontSize: 16, marginTop: 4 }}>{j.title}</div>
                      <div style={{ fontSize: 13, color: 'var(--hy-muted)', margin: '6px 0 12px' }}>{j.location?.name} • Rp{j.budget_min.toLocaleString()}–Rp{j.budget_max.toLocaleString()}</div>
                      {selectedJob === j.id ? (
                        <form onSubmit={(e) => handleSendOffer(e, j.id)} style={{ display: 'flex', gap: 8 }}>
                          <input type="number" required value={offerForm.proposed_price} onChange={(e) => setOfferForm({ ...offerForm, proposed_price: Number(e.target.value) })} style={{ padding: 8, borderRadius: 6, border: '1px solid var(--hy-border)', width: 120 }} />
                          <button type="submit" className="hy-btn-primary">Send Offer</button>
                        </form>
                      ) : (
                        <button className="hy-btn-primary" onClick={() => setSelectedJob(j.id)}>Make Offer</button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {user.role === 'admin' && (
              <div style={{ background: '#fff', padding: 24, borderRadius: 12, border: '1px solid var(--hy-border)' }}>
                <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 16 }}>KTM Verification Queue</h3>
                {ktmUsers.map((u) => (
                  <div key={u.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 0', borderBottom: '1px solid var(--hy-border)' }}>
                    <div>
                      <div style={{ fontWeight: 600 }}>{u.name} ({u.nim})</div>
                      <div style={{ fontSize: 13, color: 'var(--hy-muted)' }}>{u.role} • Status: {u.verification_status}</div>
                    </div>
                    {u.verification_status === 'pending' && (
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button className="hy-btn-primary" onClick={() => handleKtmDecision(u.id, 'approved')}>Approve</button>
                        <button className="hy-btn-outline" onClick={() => handleKtmDecision(u.id, 'rejected')}>Reject</button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
