import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Lock, PawPrint, UserPlus, X } from 'lucide-react';
import { MagneticButton } from './MotionPrimitives.jsx';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export default function AuthModal({ initialRole = 'volunteer', onClose, onAuthSuccess }) {
  const [mode, setMode] = useState('login'); // login | register
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState(initialRole || 'volunteer');
  const [hospitalName, setHospitalName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submitAuth(targetMode, payload) {
    setError('');
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/auth/${targetMode}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Authentication failed');
        setLoading(false);
        return;
      }
      onAuthSuccess(data.token, data.user);
    } catch (err) {
      setError('Cannot reach server. Make sure backend is running on port 5000.');
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (mode === 'login') {
      submitAuth('login', { email, password });
    } else {
      submitAuth('register', { name, email, password, role, hospitalName });
    }
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 2000,
        background: 'rgba(17, 19, 21, 0.55)',
        backdropFilter: 'blur(6px)',
        display: 'grid',
        placeItems: 'center',
        padding: '20px',
      }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 320, damping: 24 }}
        className="neo-card"
        style={{
          width: '100%',
          maxWidth: '480px',
          padding: '26px',
          position: 'relative',
          maxHeight: '92vh',
          overflowY: 'auto',
        }}
      >
        <button
          type="button"
          onClick={onClose}
          className="neo-btn"
          style={{ position: 'absolute', top: 16, right: 16, padding: '6px 8px' }}
        >
          <X size={16} />
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: 10,
              background: 'var(--mint)',
              border: '2px solid var(--ink)',
              display: 'grid',
              placeItems: 'center',
            }}
          >
            <PawPrint size={18} />
          </div>
          <div>
            <h2 className="font-display" style={{ fontSize: '1.3rem' }}>
              {mode === 'login' ? 'Sign in to Animal Rescue' : 'Join Animal Rescue Network'}
            </h2>
            <p style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
              Admin · Volunteer · Organization Member · Veterinary Hospital
            </p>
          </div>
        </div>

        {/* Mode Switcher */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '16px' }}>
          <button
            type="button"
            className={`neo-btn ${mode === 'login' ? 'neo-btn-dark' : ''}`}
            onClick={() => setMode('login')}
          >
            <Lock size={14} /> Login
          </button>
          <button
            type="button"
            className={`neo-btn ${mode === 'register' ? 'neo-btn-dark' : ''}`}
            onClick={() => setMode('register')}
          >
            <UserPlus size={14} /> New Account
          </button>
        </div>

        {error && (
          <div
            style={{
              background: '#fee2e2',
              border: '2px solid var(--ink)',
              borderRadius: '10px',
              padding: '10px 12px',
              color: '#991b1b',
              fontSize: '0.85rem',
              fontWeight: 600,
              marginBottom: '14px',
            }}
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '12px' }}>
          {mode === 'register' && (
            <>
              <input
                className="neo-input"
                placeholder="Full Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
              <select
                className="neo-select"
                value={role}
                onChange={(e) => setRole(e.target.value)}
              >
                <option value="volunteer">Volunteer (includes First-Aid Video)</option>
                <option value="admin">Admin</option>
                <option value="organization">Organization Member (Rescue Transport)</option>
                <option value="hospital">Veterinary Hospital</option>
              </select>
              {role === 'hospital' && (
                <input
                  className="neo-input"
                  placeholder="Veterinary Hospital Name"
                  value={hospitalName}
                  onChange={(e) => setHospitalName(e.target.value)}
                  required
                />
              )}
            </>
          )}

          <input
            className="neo-input"
            type="email"
            placeholder="Email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <input
            className="neo-input"
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          <MagneticButton type="submit" disabled={loading} className="neo-btn neo-btn-primary">
            {loading ? 'Please wait...' : mode === 'login' ? 'Enter Portal' : 'Create Account'}
          </MagneticButton>
        </form>
      </motion.div>
    </div>
  );
}
