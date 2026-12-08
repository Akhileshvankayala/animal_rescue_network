import React, { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { ArrowLeft, PawPrint } from 'lucide-react';
import LandingPage from './components/LandingPage.jsx';
import AuthModal from './components/AuthModal.jsx';
import VolunteerTrainingGate from './components/VolunteerTrainingGate.jsx';
import RescueDashboard from './components/RescueDashboard.jsx';
import GpsTrackerSection from './components/GpsTrackerSection.jsx';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';
const TOKEN_KEY = 'animal_rescue_token';

export default function App() {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY) || '');
  const [user, setUser] = useState(null);
  const [socket, setSocket] = useState(null);
  const [authModalRole, setAuthModalRole] = useState(null);
  const [publicTrackerOpen, setPublicTrackerOpen] = useState(false);
  const [gpsActive, setGpsActive] = useState(false);

  // Connect Socket.io once & monitor whether any GPS collar is actively tracked
  useEffect(() => {
    const s = io(API_URL, { transports: ['websocket', 'polling'] });
    setSocket(s);

    fetch(`${API_URL}/api/health`)
      .then((r) => (r.ok ? r.json() : null))
      .then((h) => {
        if (h) setGpsActive(Boolean(h.gpsActive));
      })
      .catch(() => {});

    s.on('location:update', () => setGpsActive(true));
    s.on('gps:status', (payload) => setGpsActive(Boolean(payload?.gpsActive)));

    return () => s.disconnect();
  }, []);

  // Restore session if token exists
  useEffect(() => {
    if (!token) {
      setUser(null);
      return;
    }
    fetch(`${API_URL}/api/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((data) => setUser(data.user))
      .catch(() => {
        localStorage.removeItem(TOKEN_KEY);
        setToken('');
        setUser(null);
      });
  }, [token]);

  function handleAuthSuccess(newToken, newUser) {
    localStorage.setItem(TOKEN_KEY, newToken);
    setToken(newToken);
    setUser(newUser);
    setAuthModalRole(null);
    setPublicTrackerOpen(false);
  }

  function handleLogout() {
    localStorage.removeItem(TOKEN_KEY);
    setToken('');
    setUser(null);
  }

  async function handleCompleteTraining() {
    const res = await fetch(`${API_URL}/api/auth/complete-training`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      const data = await res.json();
      setUser(data.user);
    }
  }

  // 1. Logged-in New Volunteer -> Must complete First-Aid Training Video first
  if (user && user.role === 'volunteer' && !user.trainingCompleted) {
    return (
      <VolunteerTrainingGate
        user={user}
        onCompleteTraining={handleCompleteTraining}
        onLogout={handleLogout}
      />
    );
  }

  // 2. Logged-in User -> Role-based Rescue Network Dashboard
  if (user) {
    return (
      <RescueDashboard
        token={token}
        user={user}
        socket={socket}
        gpsActive={gpsActive}
        onLogout={handleLogout}
      />
    );
  }

  // 3. Public GPS Collar Tracker view (only when an animal is actively tracked)
  if (publicTrackerOpen && gpsActive) {
    return (
      <div style={{ minHeight: '100vh', background: 'var(--cream)' }}>
        <nav className="site-nav">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <PawPrint size={20} color="#10b981" />
            <strong className="font-display">Animal Rescue · Live GPS Neck-Tag Tracker</strong>
          </div>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button
              type="button"
              className="neo-btn"
              onClick={() => setPublicTrackerOpen(false)}
            >
              <ArrowLeft size={15} /> Back to Home
            </button>
            <button
              type="button"
              className="neo-btn neo-btn-primary"
              onClick={() => setAuthModalRole('volunteer')}
            >
              Sign In to Rescue Portal
            </button>
          </div>
        </nav>
        <div style={{ maxWidth: '1240px', margin: '0 auto', padding: '24px' }}>
          <GpsTrackerSection socket={socket} />
        </div>
        {authModalRole && (
          <AuthModal
            initialRole={authModalRole}
            onClose={() => setAuthModalRole(null)}
            onAuthSuccess={handleAuthSuccess}
          />
        )}
      </div>
    );
  }

  // 4. Wisprflow + Neo-Brutalist Landing Page
  return (
    <>
      <LandingPage
        gpsActive={gpsActive}
        onOpenAuth={(_mode, role = 'volunteer') => setAuthModalRole(role)}
        onOpenTracker={() => {
          if (gpsActive) setPublicTrackerOpen(true);
        }}
      />
      {authModalRole && (
        <AuthModal
          initialRole={authModalRole}
          onClose={() => setAuthModalRole(null)}
          onAuthSuccess={handleAuthSuccess}
        />
      )}
    </>
  );
}
