import { useEffect, useState } from 'react';
import './index.css';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1';
const STORAGE_BASE = import.meta.env.VITE_STORAGE_URL || 'http://localhost:8000/storage';

const SERVICES = [
  { num: '01', title: 'Antar Jemput', desc: 'People, food, and item pick-up' },
  { num: '02', title: 'Pengiriman', desc: 'Packages and documents' },
  { num: '03', title: 'Cleaning', desc: 'Kost and room cleaning' },
  { num: '04', title: 'Pekerjaan Lainnya', desc: 'Custom campus requests' },
];

const ROLE_MENUS = {
  customer: [
    { id: 'overview', label: 'Overview' },
    { id: 'create_job', label: 'Create a Job' },
    { id: 'my_jobs', label: 'My Jobs' },
    { id: 'messages', label: 'Messages' },
    { id: 'payments', label: 'Payment History' },
    { id: 'reviews', label: 'My Reviews' },
    { id: 'profile', label: 'My Profile' },
  ],
  worker: [
    { id: 'overview', label: 'Overview' },
    { id: 'find_jobs', label: 'Find Jobs' },
    { id: 'my_offers', label: 'My Offers' },
    { id: 'active_jobs', label: 'Active Jobs' },
    { id: 'messages', label: 'Messages' },
    { id: 'history', label: 'Work History' },
    { id: 'profile', label: 'My Profile' },
  ],
  admin: [
    { id: 'overview', label: 'Overview' },
    { id: 'ktm', label: 'KTM Verification' },
    { id: 'users', label: 'Users' },
    { id: 'jobs', label: 'Job Management' },
    { id: 'payments', label: 'Payments' },
    { id: 'reports', label: 'Reports' },
    { id: 'categories', label: 'Categories' },
    { id: 'settings', label: 'Settings' },
  ],
};

const ROLE_HEADERS = {
  customer: {
    title: 'Customer Dashboard',
    subtitle: 'Telkom University campus services',
    eyebrow: 'CUSTOMER SPACE',
    heroTitle: 'Need a hand with something?',
    heroSub: 'Post a task and let trusted campus helpers come to you.',
  },
  worker: {
    title: 'Worker Dashboard',
    subtitle: 'Ready to help someone on campus?',
    eyebrow: 'WORKER SPACE',
    heroTitle: 'Find your next campus task',
    heroSub: 'Explore requests, send a fair offer, and grow your reputation.',
  },
  admin: {
    title: 'Admin Overview',
    subtitle: 'Monitor the HelpYuu campus marketplace.',
    eyebrow: 'ADMINISTRATION',
    heroTitle: 'Platform overview',
    heroSub: 'A snapshot of students, jobs, payments, and verification.',
  },
};

let midtransSdkPromise;

function loadMidtransSdk(clientKey, isProduction) {
  if (window.snap) return Promise.resolve();
  if (midtransSdkPromise) return midtransSdkPromise;

  midtransSdkPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const host = isProduction ? 'https://app.midtrans.com' : 'https://app.sandbox.midtrans.com';
    script.src = `${host}/snap/snap.js`;
    script.dataset.clientKey = clientKey;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Gagal memuat halaman pembayaran Midtrans.'));
    document.head.appendChild(script);
  }).catch((error) => {
    midtransSdkPromise = null;
    throw error;
  });

  return midtransSdkPromise;
}

export default function App() {
  const [view, setView] = useState('landing'); // 'landing' | 'login' | 'register' | 'dashboard'
  const [user, setUser] = useState(null);
  const [token, setToken] = useState('');
  const [activeMenu, setActiveMenu] = useState('overview');
  const [statusMsg, setStatusMsg] = useState({ type: '', text: '' });

  const [showLoginPw, setShowLoginPw] = useState(false);
  const [showRegPw, setShowRegPw] = useState(false);
  const [showRegConfirmPw, setShowRegConfirmPw] = useState(false);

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

  const [categories, setCategories] = useState([]);
  const [locations, setLocations] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [activeJobs, setActiveJobs] = useState([]);
  const [payments, setPayments] = useState([]);
  const [paymentBusyId, setPaymentBusyId] = useState(null);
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
      if (!ROLE_MENUS[user.role]?.some((m) => m.id === activeMenu)) {
        setActiveMenu('overview');
      }
      loadMarketplaceData();
    }
  }, [view, user]);

  async function loadMarketplaceData() {
    try {
      const authHeaders = { Authorization: `Bearer ${token}`, Accept: 'application/json' };
      const extraRequest = user.role === 'worker'
        ? fetch(`${API_BASE}/worker/active-jobs`, { headers: authHeaders })
        : user.role === 'customer'
          ? fetch(`${API_BASE}/payments`, { headers: authHeaders })
          : Promise.resolve(null);
      const [catRes, jobRes, extraRes] = await Promise.all([
        fetch(`${API_BASE}/categories`),
        fetch(`${API_BASE}/jobs${user.role === 'customer' ? `?customer_id=${user.id}` : '?status=open'}`, { headers: authHeaders }),
        extraRequest,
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

      if (extraRes) {
        const extraJson = await extraRes.json();
        if (!extraRes.ok) throw new Error(extraJson.message || 'Gagal memuat data dashboard.');
        if (user.role === 'worker') setActiveJobs(extraJson.data || []);
        if (user.role === 'customer') setPayments(extraJson.data || []);
      }

      if (user.role === 'admin') {
        const ktmRes = await fetch(`${API_BASE}/admin/ktm-verifications`, { headers: authHeaders });
        const ktmJson = await ktmRes.json();
        if (ktmJson.data) setKtmUsers(ktmJson.data);
      }
    } catch {
      setStatusMsg({ type: 'error', text: 'Gagal memuat data dari server.' });
    }
  }

  async function handleLogin(e) {
    e.preventDefault();
    setStatusMsg({ type: '', text: '' });
    if (loginForm.password.length < 8) {
      setStatusMsg({ type: 'error', text: 'Password minimal 8 karakter.' });
      return;
    }

    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(loginForm),
      });
      const json = await res.json();
      if (!res.ok) {
        setStatusMsg({ type: 'error', text: json.message || 'Email atau password salah.' });
        return;
      }
      setUser(json.data);
      setToken(json.token || '');
      setActiveMenu('overview');
      setView('dashboard');
      setStatusMsg({ type: '', text: '' });
    } catch {
      setStatusMsg({ type: 'error', text: 'Tidak dapat terhubung ke server backend.' });
    }
  }

  async function handleRegister(e) {
    e.preventDefault();
    setStatusMsg({ type: '', text: '' });

    if (regForm.password.length < 8) {
      setStatusMsg({ type: 'error', text: 'Password minimal 8 karakter.' });
      return;
    }
    if (regForm.password !== regForm.password_confirmation) {
      setStatusMsg({ type: 'error', text: 'Konfirmasi password tidak cocok.' });
      return;
    }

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
        setStatusMsg({ type: 'error', text: json.message || 'Pendaftaran gagal. Periksa data Anda.' });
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
    if (user.role !== 'customer') return;
    try {
      const res = await fetch(`${API_BASE}/jobs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ ...jobForm, customer_id: user.id }),
      });
      const json = await res.json();
      if (!res.ok) {
        setStatusMsg({ type: 'error', text: json.message || 'Gagal membuat tugas.' });
        return;
      }
      setStatusMsg({ type: 'success', text: json.message });
      setJobForm((f) => ({ ...f, title: '', description: '' }));
      setActiveMenu('my_jobs');
      loadMarketplaceData();
    } catch {
      setStatusMsg({ type: 'error', text: 'Gagal terhubung ke server.' });
    }
  }

  async function handleAcceptOffer(offerId) {
    if (user.role !== 'customer') return;
    try {
      const res = await fetch(`${API_BASE}/offers/${offerId}/accept`, {
        method: 'POST',
        headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (!res.ok) {
        setStatusMsg({ type: 'error', text: json.message || 'Gagal menerima penawaran.' });
        return;
      }
      setStatusMsg({ type: 'success', text: json.message });
      if (json.data?.payment) {
        setPayments((current) => [
          json.data.payment,
          ...current.filter((payment) => payment.id !== json.data.payment.id),
        ]);
        setActiveMenu('payments');
      }
      loadMarketplaceData();
    } catch {
      setStatusMsg({ type: 'error', text: 'Gagal terhubung ke server.' });
    }
  }

  async function handleCheckout(paymentId) {
    setPaymentBusyId(paymentId);
    setStatusMsg({ type: '', text: '' });
    try {
      const res = await fetch(`${API_BASE}/payments/${paymentId}/checkout`, {
        method: 'POST',
        headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Gagal menyiapkan pembayaran.');

      const { payment, snap_token: snapToken, client_key: clientKey, is_production: isProduction } = json.data;
      setPayments((current) => [
        payment,
        ...current.filter((item) => item.id !== paymentId && item.id !== payment.id),
      ]);
      await loadMidtransSdk(clientKey, isProduction);
      if (!window.snap) throw new Error('SDK Midtrans tidak tersedia.');

      window.snap.pay(snapToken, {
        onSuccess: () => { void handleSyncPayment(payment.id, 'Pembayaran berhasil dikonfirmasi.'); },
        onPending: () => { void handleSyncPayment(payment.id, 'Pembayaran sedang diproses Midtrans.'); },
        onError: () => setStatusMsg({ type: 'error', text: 'Pembayaran gagal. Coba kembali atau periksa statusnya.' }),
        onClose: () => setStatusMsg({ type: '', text: 'Pembayaran belum diselesaikan. Anda bisa melanjutkannya dari halaman Payments.' }),
      });
    } catch (exception) {
      setStatusMsg({ type: 'error', text: exception.message });
    } finally {
      setPaymentBusyId(null);
    }
  }

  async function handleSyncPayment(paymentId, successMessage = '') {
    setPaymentBusyId(paymentId);
    try {
      const res = await fetch(`${API_BASE}/payments/${paymentId}/sync`, {
        method: 'POST',
        headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Gagal memeriksa pembayaran.');

      const updatedPayment = json.data;
      setPayments((current) => current.map((payment) => (
        payment.id === updatedPayment.id ? updatedPayment : payment
      )));
      setStatusMsg({
        type: updatedPayment.status === 'paid' ? 'success' : '',
        text: updatedPayment.status === 'paid'
          ? successMessage || 'Pembayaran berhasil dikonfirmasi.'
          : `Status pembayaran: ${updatedPayment.status}.`,
      });
      if (updatedPayment.status === 'paid') loadMarketplaceData();
    } catch (exception) {
      setStatusMsg({ type: 'error', text: exception.message });
    } finally {
      setPaymentBusyId(null);
    }
  }

  async function handleUpdateActiveJob(jobId, status) {
    try {
      const res = await fetch(`${API_BASE}/worker/jobs/${jobId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status }),
      });
      const json = await res.json();
      if (!res.ok) {
        setStatusMsg({ type: 'error', text: json.message || 'Gagal memperbarui status tugas.' });
        return;
      }

      setStatusMsg({ type: 'success', text: json.message });
      loadMarketplaceData();
    } catch {
      setStatusMsg({ type: 'error', text: 'Gagal terhubung ke server.' });
    }
  }

  async function handleSendOffer(e, jobId) {
    e.preventDefault();
    if (user.role !== 'worker') return;
    try {
      const res = await fetch(`${API_BASE}/jobs/${jobId}/offers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json', Authorization: `Bearer ${token}` },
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
      setStatusMsg({ type: 'error', text: 'Gagal terhubung ke server.' });
    }
  }

  async function handleKtmDecision(targetUserId, decision) {
    if (user.role !== 'admin') return;
    try {
      const res = await fetch(`${API_BASE}/admin/ktm-verifications/${targetUserId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json', Authorization: `Bearer ${token}` },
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

  // Dashboard Layout matching Figma (230px Sidebar + 82px Topbar + #F7F7F8 Canvas)
  if (view === 'dashboard' && user) {
    const allowedMenus = ROLE_MENUS[user.role] || [];
    const headerInfo = ROLE_HEADERS[user.role];

    return (
      <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--hy-canvas)' }}>
        {/* Left Sidebar matching Figma */}
        <aside
          style={{
            width: 230,
            background: '#fff',
            borderRight: '1px solid var(--hy-border)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            padding: '28px 16px 24px',
            flexShrink: 0,
          }}
        >
          <div>
            {/* HY Logo Mark */}
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 28, cursor: 'pointer' }} onClick={() => setActiveMenu('overview')}>
              <img src="/hy-logo.svg" alt="HelpYuu Logo" style={{ width: 64, height: 64, objectFit: 'contain' }} />
            </div>

            <nav style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {allowedMenus.map((m) => (
                <button
                  key={m.id}
                  onClick={() => {
                    setActiveMenu(m.id);
                    if (m.id === 'active_jobs') loadMarketplaceData();
                  }}
                  style={{
                    width: '100%',
                    textAlign: 'left',
                    padding: '10px 14px',
                    borderRadius: 8,
                    border: 'none',
                    cursor: 'pointer',
                    fontSize: 14,
                    fontWeight: activeMenu === m.id ? 600 : 500,
                    background: activeMenu === m.id ? 'var(--hy-soft-red)' : 'transparent',
                    color: activeMenu === m.id ? 'var(--hy-red)' : 'var(--hy-muted)',
                  }}
                >
                  {m.label}
                </button>
              ))}
            </nav>
          </div>

          <div style={{ borderTop: '1px solid var(--hy-border)', paddingTop: 20 }}>
            <button
              className="hy-btn-primary"
              style={{ width: '100%', marginBottom: 14 }}
              onClick={() => { setUser(null); setView('landing'); setStatusMsg({ type: '', text: '' }); }}
            >
              Log out
            </button>
            <div style={{ fontSize: 10, fontWeight: 600, color: 'var(--hy-muted)', letterSpacing: '0.06em', paddingLeft: 4 }}>
              TELKOM UNIVERSITY
            </div>
          </div>
        </aside>

        {/* Right Main Area */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
          {/* Topbar 82px */}
          <header
            style={{
              height: 82,
              background: '#fff',
              borderBottom: '1px solid var(--hy-border)',
              padding: '0 40px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div>
              <h1 style={{ fontSize: 20, fontWeight: 700, color: 'var(--hy-ink)' }}>{headerInfo.title}</h1>
              <p style={{ fontSize: 13, color: 'var(--hy-muted)' }}>{headerInfo.subtitle}</p>
            </div>
            <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--hy-ink)' }}>
              {user.name} ({user.role})
            </div>
          </header>

          {/* Main Content */}
          <main style={{ padding: '32px 40px', flex: 1 }}>
            {statusMsg.text && (
              <div
                style={{
                  padding: '12px 16px',
                  borderRadius: 8,
                  fontSize: 14,
                  marginBottom: 20,
                  background: statusMsg.type === 'error' ? '#FDEBED' : '#ECFDF5',
                  color: statusMsg.type === 'error' ? '#99051F' : '#065F46',
                  border: `1px solid ${statusMsg.type === 'error' ? '#F8B4BD' : '#A7F3D0'}`,
                }}
              >
                {statusMsg.text}
              </div>
            )}

            <div style={{ marginBottom: 24 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--hy-red)', letterSpacing: '0.06em', marginBottom: 6 }}>
                {headerInfo.eyebrow}
              </div>
              <h2 style={{ fontSize: 26, fontWeight: 700, color: 'var(--hy-ink)', marginBottom: 4 }}>{headerInfo.heroTitle}</h2>
              <p style={{ fontSize: 14, color: 'var(--hy-muted)' }}>{headerInfo.heroSub}</p>
            </div>

            {/* CUSTOMER VIEWS */}
            {user.role === 'customer' && activeMenu === 'overview' && (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 20, marginBottom: 24 }}>
                  {SERVICES.map((s) => (
                    <div key={s.num} className="hy-card" style={{ cursor: 'pointer' }} onClick={() => setActiveMenu('create_job')}>
                      <div style={{ fontWeight: 600, fontSize: 16, marginBottom: 6 }}>{s.title}</div>
                      <div style={{ fontSize: 13, color: 'var(--hy-muted)' }}>{s.desc}</div>
                    </div>
                  ))}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 20 }}>
                  <div className="hy-card"><div style={{ fontSize: 12, color: 'var(--hy-muted)' }}>Active tasks</div><div style={{ fontSize: 26, fontWeight: 700, marginTop: 8 }}>{jobs.length}</div></div>
                  <div className="hy-card"><div style={{ fontSize: 12, color: 'var(--hy-muted)' }}>Offers received</div><div style={{ fontSize: 26, fontWeight: 700, marginTop: 8 }}>0</div></div>
                  <div className="hy-card"><div style={{ fontSize: 12, color: 'var(--hy-muted)' }}>Completed tasks</div><div style={{ fontSize: 26, fontWeight: 700, marginTop: 8 }}>0</div></div>
                  <div className="hy-card"><div style={{ fontSize: 12, color: 'var(--hy-muted)' }}>Average rating</div><div style={{ fontSize: 26, fontWeight: 700, marginTop: 8 }}>4.9 / 5</div></div>
                </div>
              </>
            )}

            {user.role === 'customer' && activeMenu === 'create_job' && (
              <form onSubmit={handleCreateJob} className="hy-card" style={{ maxWidth: 620 }}>
                <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 16 }}>Create a Job</h3>
                <label className="hy-label">Task Title</label>
                <input className="hy-input" type="text" required placeholder="e.g. Pick up lunch from GKU" value={jobForm.title} onChange={(e) => setJobForm({ ...jobForm, title: e.target.value })} style={{ marginBottom: 14 }} />
                <label className="hy-label">Category</label>
                <select className="hy-input" value={jobForm.category_id} onChange={(e) => setJobForm({ ...jobForm, category_id: e.target.value })} style={{ marginBottom: 14 }}>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <label className="hy-label">Campus Location</label>
                <select className="hy-input" value={jobForm.location_id} onChange={(e) => setJobForm({ ...jobForm, location_id: e.target.value })} style={{ marginBottom: 14 }}>
                  {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                </select>
                <label className="hy-label">Description</label>
                <textarea className="hy-input" required placeholder="Describe your task..." value={jobForm.description} onChange={(e) => setJobForm({ ...jobForm, description: e.target.value })} rows={3} style={{ marginBottom: 14 }} />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 18 }}>
                  <div>
                    <label className="hy-label">Min Budget (Rp)</label>
                    <input className="hy-input" type="number" required value={jobForm.budget_min} onChange={(e) => setJobForm({ ...jobForm, budget_min: Number(e.target.value) })} />
                  </div>
                  <div>
                    <label className="hy-label">Max Budget (Rp)</label>
                    <input className="hy-input" type="number" required value={jobForm.budget_max} onChange={(e) => setJobForm({ ...jobForm, budget_max: Number(e.target.value) })} />
                  </div>
                </div>
                <button type="submit" className="hy-btn-primary">Post Task</button>
              </form>
            )}

            {user.role === 'customer' && activeMenu === 'my_jobs' && (
              <div className="hy-card">
                <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 16 }}>My Jobs ({jobs.length})</h3>
                {jobs.length === 0 ? (
                  <p style={{ fontSize: 14, color: 'var(--hy-muted)' }}>No jobs posted yet.</p>
                ) : (
                  jobs.map((j) => (
                    <div key={j.id} style={{ padding: '16px 0', borderBottom: '1px solid var(--hy-border)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <div style={{ fontWeight: 600 }}>{j.title}</div>
                          <div style={{ fontSize: 13, color: 'var(--hy-muted)', marginTop: 4 }}>
                            {j.category?.name} • {j.location?.code} • Rp{j.budget_min.toLocaleString()}–Rp{j.budget_max.toLocaleString()}
                          </div>
                        </div>
                        <span className={`hy-badge hy-badge-${j.status === 'open' ? 'open' : 'pending'}`}>
                          {j.status} ({j.offers_count} offers)
                        </span>
                      </div>

                      {j.offers && j.offers.length > 0 && (
                        <div style={{ marginTop: 12, paddingLeft: 14, borderLeft: '2px solid var(--hy-soft-red)', display: 'flex', flexDirection: 'column', gap: 8 }}>
                          {j.offers.map((o) => (
                            <div key={o.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13, background: 'var(--hy-canvas)', padding: '8px 12px', borderRadius: 8 }}>
                              <div>
                                <span style={{ fontWeight: 600 }}>{o.worker?.name || 'Worker'}</span>
                                <span style={{ color: 'var(--hy-muted)', marginLeft: 8 }}>Rp{o.proposed_price.toLocaleString()}</span>
                                <span style={{ marginLeft: 8, fontSize: 11, color: 'var(--hy-muted)' }}>({o.status})</span>
                              </div>
                              {j.status === 'open' && o.status === 'pending' && (
                                <button className="hy-btn-primary" style={{ padding: '6px 12px', fontSize: 12 }} onClick={() => handleAcceptOffer(o.id)}>
                                  Accept Offer
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}

            {user.role === 'customer' && activeMenu === 'payments' && (
              <div className="hy-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, marginBottom: 16 }}>
                  <div>
                    <h3 style={{ fontSize: 18, fontWeight: 700 }}>Payments</h3>
                    <p style={{ fontSize: 13, color: 'var(--hy-muted)', marginTop: 4 }}>
                      Pay securely through Midtrans and check the latest transaction status.
                    </p>
                  </div>
                  <button className="hy-btn-outline" onClick={loadMarketplaceData}>Refresh</button>
                </div>
                {payments.length === 0 ? (
                  <p style={{ fontSize: 14, color: 'var(--hy-muted)' }}>No payments yet. Accept a worker offer to start checkout.</p>
                ) : (
                  payments.map((payment) => (
                    <div key={payment.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 20, padding: '16px 0', borderTop: '1px solid var(--hy-border)' }}>
                      <div>
                        <div style={{ fontWeight: 600 }}>{payment.job?.title || 'Campus task'}</div>
                        <div style={{ fontSize: 13, color: 'var(--hy-muted)', marginTop: 4 }}>
                          Worker: {payment.offer?.worker?.name || 'Assigned worker'} • Rp{Number(payment.amount).toLocaleString('id-ID')}
                        </div>
                        <span className={`hy-badge hy-badge-${payment.status}`} style={{ display: 'inline-block', marginTop: 8 }}>
                          {payment.status}
                        </span>
                      </div>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                        {payment.status !== 'paid' && (
                          <button
                            className="hy-btn-primary"
                            disabled={paymentBusyId === payment.id}
                            onClick={() => handleCheckout(payment.id)}
                          >
                            {paymentBusyId === payment.id ? 'Preparing…' : 'Pay with Midtrans'}
                          </button>
                        )}
                        {payment.status === 'pending' && (
                          <button
                            className="hy-btn-outline"
                            disabled={paymentBusyId === payment.id}
                            onClick={() => handleSyncPayment(payment.id)}
                          >
                            Check status
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* WORKER VIEWS */}
            {user.role === 'worker' && activeMenu === 'overview' && (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 20, marginBottom: 24 }}>
                  <div className="hy-card"><div style={{ fontSize: 12, color: 'var(--hy-muted)' }}>Available jobs</div><div style={{ fontSize: 26, fontWeight: 700, marginTop: 8 }}>{jobs.length}</div></div>
                  <div className="hy-card"><div style={{ fontSize: 12, color: 'var(--hy-muted)' }}>Active tasks</div><div style={{ fontSize: 26, fontWeight: 700, marginTop: 8 }}>02</div></div>
                  <div className="hy-card"><div style={{ fontSize: 12, color: 'var(--hy-muted)' }}>Completed jobs</div><div style={{ fontSize: 26, fontWeight: 700, marginTop: 8 }}>36</div></div>
                  <div className="hy-card"><div style={{ fontSize: 12, color: 'var(--hy-muted)' }}>Your rating</div><div style={{ fontSize: 26, fontWeight: 700, marginTop: 8 }}>4.8 / 5</div></div>
                </div>
                <div className="hy-card">
                  <h3 style={{ fontSize: 17, fontWeight: 700, marginBottom: 12 }}>Jobs that match you</h3>
                  {jobs.slice(0, 4).map((j) => (
                    <div key={j.id} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 1fr', padding: '14px 0', borderBottom: '1px solid var(--hy-border)', fontSize: 14 }}>
                      <span style={{ fontWeight: 500 }}>{j.title}</span>
                      <span style={{ color: 'var(--hy-muted)' }}>{j.location?.code}</span>
                      <span style={{ textTransform: 'capitalize' }}>{j.difficulty}</span>
                      <span>Rp{j.budget_min.toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              </>
            )}

            {user.role === 'worker' && activeMenu === 'find_jobs' && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 16 }}>
                {jobs.map((j) => (
                  <div key={j.id} className="hy-card">
                    <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--hy-red)' }}>{j.category?.name}</span>
                    <div style={{ fontWeight: 600, fontSize: 16, marginTop: 4 }}>{j.title}</div>
                    <div style={{ fontSize: 13, color: 'var(--hy-muted)', margin: '6px 0 14px' }}>
                      {j.location?.name} • Rp{j.budget_min.toLocaleString()}–Rp{j.budget_max.toLocaleString()}
                    </div>
                    {selectedJob === j.id ? (
                      <form onSubmit={(e) => handleSendOffer(e, j.id)} style={{ display: 'flex', gap: 8 }}>
                        <input className="hy-input" type="number" required value={offerForm.proposed_price} onChange={(e) => setOfferForm({ ...offerForm, proposed_price: Number(e.target.value) })} style={{ width: 130 }} />
                        <button type="submit" className="hy-btn-primary">Send Offer</button>
                      </form>
                    ) : (
                      <button className="hy-btn-primary" onClick={() => setSelectedJob(j.id)}>Make Offer</button>
                    )}
                  </div>
                ))}
              </div>
            )}

            {user.role === 'worker' && activeMenu === 'active_jobs' && (
              <div className="hy-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, marginBottom: 16 }}>
                  <div>
                    <h3 style={{ fontSize: 18, fontWeight: 700 }}>Active Jobs ({activeJobs.length})</h3>
                    <p style={{ fontSize: 13, color: 'var(--hy-muted)', marginTop: 4 }}>
                      Accepted offers and tasks assigned to you.
                    </p>
                  </div>
                  <button className="hy-btn-outline" onClick={loadMarketplaceData}>Refresh</button>
                </div>
                {activeJobs.length === 0 ? (
                  <p style={{ fontSize: 14, color: 'var(--hy-muted)' }}>No active jobs yet. Accepted offers will appear here.</p>
                ) : (
                  activeJobs.map((job) => {
                    const acceptedOffer = job.offers?.[0];
                    return (
                      <div key={job.id} style={{ padding: '18px 0', borderTop: '1px solid var(--hy-border)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }}>
                          <div>
                            <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--hy-red)' }}>{job.category?.name}</span>
                            <h4 style={{ fontSize: 16, fontWeight: 700, marginTop: 4 }}>{job.title}</h4>
                            <p style={{ fontSize: 13, color: 'var(--hy-muted)', marginTop: 6 }}>
                              {job.location?.name} • Customer: {job.customer?.name} • Offer: Rp{Number(acceptedOffer?.proposed_price || 0).toLocaleString('id-ID')}
                            </p>
                          </div>
                          <span className={`hy-badge hy-badge-${job.status}`}>{job.status.replace('_', ' ')}</span>
                        </div>
                        {job.status === 'assigned' && (
                          <p style={{ fontSize: 13, color: 'var(--hy-muted)', marginTop: 12 }}>Waiting for the customer to complete payment.</p>
                        )}
                        {job.status === 'paid' && (
                          <button className="hy-btn-primary" style={{ marginTop: 12 }} onClick={() => handleUpdateActiveJob(job.id, 'in_progress')}>
                            Start job
                          </button>
                        )}
                        {job.status === 'in_progress' && (
                          <button className="hy-btn-primary" style={{ marginTop: 12 }} onClick={() => handleUpdateActiveJob(job.id, 'completed')}>
                            Mark as completed
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {/* ADMIN VIEWS */}
            {user.role === 'admin' && activeMenu === 'overview' && (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 20, marginBottom: 24 }}>
                  <div className="hy-card"><div style={{ fontSize: 12, color: 'var(--hy-muted)' }}>Total students</div><div style={{ fontSize: 26, fontWeight: 700, marginTop: 8 }}>{ktmUsers.length}</div></div>
                  <div className="hy-card"><div style={{ fontSize: 12, color: 'var(--hy-muted)' }}>Pending KTM</div><div style={{ fontSize: 26, fontWeight: 700, marginTop: 8 }}>{ktmUsers.filter((u) => u.verification_status === 'pending').length}</div></div>
                  <div className="hy-card"><div style={{ fontSize: 12, color: 'var(--hy-muted)' }}>Open jobs</div><div style={{ fontSize: 26, fontWeight: 700, marginTop: 8 }}>{jobs.length}</div></div>
                  <div className="hy-card"><div style={{ fontSize: 12, color: 'var(--hy-muted)' }}>Categories</div><div style={{ fontSize: 26, fontWeight: 700, marginTop: 8 }}>{categories.length}</div></div>
                </div>
                <div className="hy-card">
                  <h3 style={{ fontSize: 17, fontWeight: 700, marginBottom: 14 }}>KTM verification queue</h3>
                  {ktmUsers.slice(0, 5).map((u) => (
                    <div key={u.id} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 1fr', padding: '12px 0', borderBottom: '1px solid var(--hy-border)', fontSize: 14, alignItems: 'center' }}>
                      <span style={{ fontWeight: 500 }}>{u.name}</span>
                      <span style={{ color: 'var(--hy-muted)' }}>{u.nim}</span>
                      <span style={{ textTransform: 'capitalize' }}>{u.role}</span>
                      <span className={`hy-badge hy-badge-${u.verification_status}`}>{u.verification_status}</span>
                    </div>
                  ))}
                </div>
              </>
            )}

            {user.role === 'admin' && activeMenu === 'ktm' && (
              <div className="hy-card">
                <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 16 }}>KTM Verification Queue</h3>
                {ktmUsers.map((u) => (
                  <div key={u.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 0', borderBottom: '1px solid var(--hy-border)', gap: 16 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                      {u.ktm_path ? (
                        <img src={`${STORAGE_BASE}/${u.ktm_path}`} alt={`KTM ${u.name}`} style={{ width: 96, height: 60, objectFit: 'cover', borderRadius: 8, border: '1px solid var(--hy-border)' }} />
                      ) : (
                        <div style={{ width: 96, height: 60, borderRadius: 8, background: 'var(--hy-canvas)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, color: 'var(--hy-muted)' }}>No KTM</div>
                      )}
                      <div>
                        <div style={{ fontWeight: 600 }}>{u.name} ({u.nim})</div>
                        <div style={{ fontSize: 13, color: 'var(--hy-muted)', marginTop: 2 }}>
                          {u.role} • <span className={`hy-badge hy-badge-${u.verification_status}`}>{u.verification_status}</span>
                        </div>
                      </div>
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

            {user.role === 'admin' && activeMenu === 'jobs' && (
              <div className="hy-card">
                <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 16 }}>Job Management ({jobs.length})</h3>
                {jobs.map((j) => (
                  <div key={j.id} style={{ padding: '12px 0', borderBottom: '1px solid var(--hy-border)' }}>
                    <div style={{ fontWeight: 600 }}>{j.title}</div>
                    <div style={{ fontSize: 13, color: 'var(--hy-muted)' }}>Customer: {j.customer?.name} • {j.location?.code} • Status: {j.status}</div>
                  </div>
                ))}
              </div>
            )}

            {!['overview', 'create_job', 'my_jobs', 'payments', 'find_jobs', 'active_jobs', 'ktm', 'jobs'].includes(activeMenu) && (
              <div className="hy-card">
                <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 8 }}>
                  {allowedMenus.find((m) => m.id === activeMenu)?.label}
                </h3>
              </div>
            )}
          </main>
        </div>
      </div>
    );
  }

  // Public / Auth Layout
  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <header style={{ borderBottom: '1px solid var(--hy-border)', background: '#fff' }}>
        <div className="hy-container" style={{ height: 82, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div onClick={() => setView('landing')} style={{ display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
            <img src="/hy-logo.svg" alt="HelpYuu Logo" style={{ width: 52, height: 52, objectFit: 'contain' }} />
          </div>
          <nav style={{ display: 'flex', alignItems: 'center', gap: 28, fontSize: 14, color: 'var(--hy-muted)' }}>
            <span style={{ cursor: 'pointer' }} onClick={() => setView('landing')}>How it works</span>
            <span style={{ cursor: 'pointer' }} onClick={() => setView('landing')}>Explore services</span>
            <span style={{ cursor: 'pointer' }} onClick={() => setView('register')}>For workers</span>
            <div style={{ display: 'flex', gap: 10 }}>
              <button className="hy-btn-outline" onClick={() => setView('login')}>Log in</button>
              <button className="hy-btn-soft" onClick={() => setView('register')}>Register</button>
            </div>
          </nav>
        </div>
      </header>

      {statusMsg.text && (
        <div className="hy-container" style={{ marginTop: 16, width: '100%' }}>
          <div style={{ padding: '12px 16px', borderRadius: 8, fontSize: 14, background: statusMsg.type === 'error' ? '#FDEBED' : '#ECFDF5', color: statusMsg.type === 'error' ? '#99051F' : '#065F46', border: `1px solid ${statusMsg.type === 'error' ? '#F8B4BD' : '#A7F3D0'}` }}>
            {statusMsg.text}
          </div>
        </div>
      )}

      <main style={{ flex: 1 }}>
        {view === 'landing' && (
          <>
            <section style={{ background: 'var(--hy-warm-bg)', padding: '68px 0' }}>
              <div className="hy-container" style={{ display: 'grid', gridTemplateColumns: '1.15fr 0.85fr', gap: 48, alignItems: 'center' }}>
                <div>
                  <span style={{ display: 'inline-block', background: 'var(--hy-soft-red)', color: 'var(--hy-red)', fontSize: 12, fontWeight: 600, padding: '5px 12px', borderRadius: 999, marginBottom: 18 }}>TELKOM UNIVERSITY COMMUNITY</span>
                  <h1 style={{ fontSize: 44, lineHeight: 1.15, fontWeight: 700, marginBottom: 16 }}>Need a <span style={{ color: 'var(--hy-red)' }}>trusted hand</span> on campus?</h1>
                  <p style={{ color: 'var(--hy-muted)', fontSize: 16, lineHeight: 1.6, marginBottom: 28, maxWidth: 480 }}>Find trusted student helpers for everyday tasks — from delivery and pick-up to room cleaning.</p>
                  <div style={{ display: 'flex', gap: 12 }}>
                    <button className="hy-btn-primary" onClick={() => setView('register')}>Post a task</button>
                    <button className="hy-btn-outline" onClick={() => setView('login')}>Explore services</button>
                  </div>
                </div>
                <div style={{ position: 'relative', display: 'flex', justifyContent: 'center' }}>
                  <div style={{ width: 260, height: 260, borderRadius: '50%', background: 'var(--hy-red)', opacity: 0.92 }} />
                  <div style={{ position: 'absolute', top: 22, width: 310, display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div className="hy-card" style={{ padding: 16, boxShadow: '0 10px 24px rgba(0,0,0,0.08)' }}>
                      <div style={{ fontWeight: 600, fontSize: 15 }}>Room cleaning</div>
                      <div style={{ fontSize: 13, color: 'var(--hy-muted)', marginTop: 4 }}>GKU • Today, 15:00 — Rp35–50K</div>
                    </div>
                    <div className="hy-card" style={{ padding: 16, boxShadow: '0 10px 24px rgba(0,0,0,0.08)', marginLeft: 20 }}>
                      <div style={{ fontWeight: 600, fontSize: 15 }}>Document delivery</div>
                      <div style={{ fontSize: 13, color: 'var(--hy-muted)', marginTop: 4 }}>TULT to GKU • 20 min — Negotiable</div>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}

        {view === 'login' && (
          <section style={{ padding: '56px 0', background: 'var(--hy-canvas)', minHeight: 'calc(100vh - 130px)' }}>
            <div className="hy-container" style={{ maxWidth: 440 }}>
              <form onSubmit={handleLogin} className="hy-card" style={{ padding: 32 }}>
                <h2 style={{ fontSize: 22, fontWeight: 700, marginBottom: 6 }}>Log in to HelpYuu</h2>
                <p style={{ fontSize: 14, color: 'var(--hy-muted)', marginBottom: 24 }}>Use your Telkom University student account.</p>
                <label className="hy-label">Email</label>
                <input className="hy-input" type="email" required value={loginForm.email} onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })} placeholder="name@student.telkomuniversity.ac.id" style={{ marginBottom: 16 }} />
                <label className="hy-label">Password</label>
                <div style={{ display: 'flex', gap: 8, marginBottom: 6 }}>
                  <input className="hy-input" type={showLoginPw ? 'text' : 'password'} required minLength={8} value={loginForm.password} onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })} />
                  <button type="button" className="hy-btn-outline" onClick={() => setShowLoginPw(!showLoginPw)}>{showLoginPw ? 'Hide' : 'Show'}</button>
                </div>
                {loginForm.password.length > 0 && loginForm.password.length < 8 && (
                  <div style={{ fontSize: 12, color: 'var(--hy-red)', marginBottom: 12 }}>Password minimal 8 karakter.</div>
                )}
                <button type="submit" className="hy-btn-primary" style={{ width: '100%', marginTop: 14 }}>Log in</button>
              </form>
            </div>
          </section>
        )}

        {view === 'register' && (
          <section style={{ padding: '44px 0', background: 'var(--hy-canvas)', minHeight: 'calc(100vh - 130px)' }}>
            <div className="hy-container" style={{ maxWidth: 500 }}>
              <form onSubmit={handleRegister} className="hy-card" style={{ padding: 32 }}>
                <h2 style={{ fontSize: 22, fontWeight: 700, marginBottom: 6 }}>Student Registration</h2>
                <p style={{ fontSize: 14, color: 'var(--hy-muted)', marginBottom: 24 }}>Upload your KTM photo for campus verification.</p>
                <label className="hy-label">Full Name</label>
                <input className="hy-input" type="text" required value={regForm.name} onChange={(e) => setRegForm({ ...regForm, name: e.target.value })} style={{ marginBottom: 14 }} />
                <label className="hy-label">Email</label>
                <input className="hy-input" type="email" required value={regForm.email} onChange={(e) => setRegForm({ ...regForm, email: e.target.value })} style={{ marginBottom: 14 }} />
                <label className="hy-label">NIM</label>
                <input className="hy-input" type="text" required value={regForm.nim} onChange={(e) => setRegForm({ ...regForm, nim: e.target.value })} style={{ marginBottom: 14 }} />
                <label className="hy-label">Account Type</label>
                <select className="hy-input" value={regForm.role} onChange={(e) => setRegForm({ ...regForm, role: e.target.value })} style={{ marginBottom: 14 }}>
                  <option value="customer">Customer (Post Tasks)</option>
                  <option value="worker">Worker (Student Helper)</option>
                </select>
                <label className="hy-label">KTM Photo (JPG/PNG, max 2MB)</label>
                <input type="file" accept="image/jpeg,image/png,image/webp" required onChange={(e) => setRegForm({ ...regForm, ktm_photo: e.target.files[0] || null })} style={{ width: '100%', marginBottom: 14, fontSize: 13 }} />
                <label className="hy-label">Password</label>
                <div style={{ display: 'flex', gap: 8, marginBottom: 6 }}>
                  <input className="hy-input" type={showRegPw ? 'text' : 'password'} required minLength={8} value={regForm.password} onChange={(e) => setRegForm({ ...regForm, password: e.target.value })} />
                  <button type="button" className="hy-btn-outline" onClick={() => setShowRegPw(!showRegPw)}>{showRegPw ? 'Hide' : 'Show'}</button>
                </div>
                {regForm.password.length > 0 && regForm.password.length < 8 && (
                  <div style={{ fontSize: 12, color: 'var(--hy-red)', marginBottom: 10 }}>Password minimal 8 karakter.</div>
                )}
                <label className="hy-label" style={{ marginTop: 10 }}>Confirm Password</label>
                <div style={{ display: 'flex', gap: 8, marginBottom: 6 }}>
                  <input className="hy-input" type={showRegConfirmPw ? 'text' : 'password'} required value={regForm.password_confirmation} onChange={(e) => setRegForm({ ...regForm, password_confirmation: e.target.value })} />
                  <button type="button" className="hy-btn-outline" onClick={() => setShowRegConfirmPw(!showRegConfirmPw)}>{showRegConfirmPw ? 'Hide' : 'Show'}</button>
                </div>
                {regForm.password_confirmation.length > 0 && regForm.password !== regForm.password_confirmation && (
                  <div style={{ fontSize: 12, color: 'var(--hy-red)', marginBottom: 12 }}>Konfirmasi password belum cocok.</div>
                )}
                <button type="submit" className="hy-btn-primary" style={{ width: '100%', marginTop: 14 }}>Create Account</button>
              </form>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
