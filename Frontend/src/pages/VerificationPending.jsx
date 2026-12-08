import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import logo from '../assets/brand/logo.png';

/**
 * Shown to students whose KTM has not been reviewed by an admin yet. Every
 * marketplace endpoint is blocked for them, so this is a waiting room rather
 * than an error.
 */
export default function VerificationPending() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleCheck = async () => {
    try {
      const payload = await api.me();
      if (payload.data?.verification_status === 'approved') {
        window.location.reload();
        return;
      }
    } catch {
      // Fall through — the screen stays as-is.
    }
    navigate('/login');
  };

  return (
    <div className="verify">
      <div className="verify__card">
        <img src={logo} alt="HelpYuu" style={{ width: 48, height: 48, marginBottom: 16 }} />

        <div className="verify__icon">!</div>

        <h1 className="verify__title">Verification in progress</h1>
        <p className="verify__body">
          Thanks for registering{user?.name ? `, ${user.name}` : ''}. An admin is checking your KTM photo, and
          you will get access to the marketplace as soon as it is approved.
        </p>

        <div className="verify__actions">
          <button type="button" className="btn btn--outline" onClick={handleCheck}>
            Check status
          </button>
          <button type="button" className="btn btn--primary" onClick={logout}>
            Log out
          </button>
        </div>
      </div>
    </div>
  );
}
