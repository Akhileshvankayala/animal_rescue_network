import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, LocateFixed } from 'lucide-react';
import { MagneticButton } from './MotionPrimitives.jsx';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export default function CitizenReportCard({ token = '', defaultPhone = '', onReported }) {
  const [reporterName, setReporterName] = useState('');
  const [reporterPhone, setReporterPhone] = useState(defaultPhone);
  const [animalType, setAnimalType] = useState('Dog');
  const [severity, setSeverity] = useState('Critical');
  const [description, setDescription] = useState('');
  const [lat, setLat] = useState('17.396971');
  const [lng, setLng] = useState('78.488436');
  const [locationAddress, setLocationAddress] = useState('');
  const [phase, setPhase] = useState('idle'); // idle | sending | sent
  const [error, setError] = useState('');

  function handleUseMyLocation() {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude.toFixed(6));
        setLng(pos.coords.longitude.toFixed(6));
        setLocationAddress('Live GPS Location');
      },
      () => {
        setLocationAddress('Using default Hyderabad coordinates (GPS permission denied)');
      }
    );
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setPhase('sending');
    try {
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch(`${API_URL}/api/incidents`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          reporterName,
          reporterPhone,
          animalType,
          severity,
          description,
          lat: Number(lat),
          lng: Number(lng),
          locationAddress,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to send report');
        setPhase('idle');
        return;
      }
      setDescription('');
      setPhase('sent');
      if (onReported) onReported(data);
      setTimeout(() => setPhase('idle'), 2200);
    } catch (_err) {
      setError('Cannot reach server.');
      setPhase('idle');
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="neo-card"
      style={{ padding: '22px', display: 'grid', gap: '12px', background: 'var(--surface)' }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <AlertTriangle size={20} color="#ff5c35" />
          <h3 className="font-display" style={{ fontSize: '1.25rem' }}>
            Report Injured Animal
          </h3>
        </div>
        {!token && (
          <span className="neo-pill" style={{ background: 'var(--mint-soft)', color: '#065f46' }}>
            No Login Required
          </span>
        )}
      </div>

      <p style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
        Alert goes immediately to every Volunteer and Organization Member with your phone number and location.
      </p>

      {error && (
        <div style={{ fontSize: '0.82rem', color: '#991b1b', fontWeight: 600 }}>{error}</div>
      )}

      {!token && (
        <input
          className="neo-input"
          placeholder="Your Name (Citizen)"
          value={reporterName}
          onChange={(e) => setReporterName(e.target.value)}
        />
      )}

      <input
        className="neo-input"
        type="tel"
        placeholder="Phone Number (for emergency call)"
        value={reporterPhone}
        onChange={(e) => setReporterPhone(e.target.value)}
        required
      />

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
        <select
          className="neo-select"
          value={animalType}
          onChange={(e) => setAnimalType(e.target.value)}
        >
          <option value="Dog">Dog</option>
          <option value="Cat">Cat</option>
          <option value="Cow">Cow</option>
          <option value="Bird">Bird</option>
          <option value="Other">Other</option>
        </select>
        <select
          className="neo-select"
          value={severity}
          onChange={(e) => setSeverity(e.target.value)}
        >
          <option value="Critical">Critical</option>
          <option value="Urgent">Urgent</option>
          <option value="Moderate">Moderate</option>
        </select>
      </div>

      <textarea
        className="neo-textarea"
        rows={3}
        placeholder="Describe injury, landmark, and animal condition..."
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        required
      />

      <button type="button" onClick={handleUseMyLocation} className="neo-btn neo-btn-amber">
        <LocateFixed size={15} /> Use My Current GPS Location
      </button>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
        <input
          className="neo-input"
          type="number"
          step="any"
          value={lat}
          onChange={(e) => setLat(e.target.value)}
          placeholder="Latitude"
          required
        />
        <input
          className="neo-input"
          type="number"
          step="any"
          value={lng}
          onChange={(e) => setLng(e.target.value)}
          placeholder="Longitude"
          required
        />
      </div>

      <input
        className="neo-input"
        placeholder="Area / Landmark (e.g. Narayanguda, Banjara Hills)"
        value={locationAddress}
        onChange={(e) => setLocationAddress(e.target.value)}
      />

      <MagneticButton
        type="submit"
        disabled={phase === 'sending'}
        className="neo-btn neo-btn-coral"
      >
        {phase === 'idle' && 'Send Emergency Alert'}
        {phase === 'sending' && 'Sending Alert...'}
        {phase === 'sent' && (
          <>
            <CheckCircle2 size={16} /> Alert Sent to Volunteers &amp; Org!
          </>
        )}
      </MagneticButton>
    </form>
  );
}
