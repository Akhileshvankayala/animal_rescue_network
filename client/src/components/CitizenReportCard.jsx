import React, { useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, LocateFixed, Mic, Square } from 'lucide-react';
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
  const [voiceState, setVoiceState] = useState('idle'); // idle | recording | transcribing
  const [voiceNote, setVoiceNote] = useState('');
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const recognitionRef = useRef(null);
  const browserTranscriptRef = useRef('');
  const baseDescriptionRef = useRef('');

  async function handleToggleVoice() {
    setVoiceNote('');
    if (voiceState === 'recording') {
      try {
        recognitionRef.current?.stop();
      } catch (_e) {}
      mediaRecorderRef.current?.stop();
      return;
    }

    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    baseDescriptionRef.current = description.trim();
    browserTranscriptRef.current = '';

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      if (!SpeechRec) {
        setVoiceNote('Microphone recording is not supported in this browser.');
        return;
      }
      const rec = new SpeechRec();
      rec.lang = 'en-US';
      rec.continuous = true;
      rec.interimResults = true;
      rec.onresult = (ev) => {
        let full = '';
        for (let i = 0; i < ev.results.length; i++) {
          full += `${ev.results[i][0].transcript} `;
        }
        browserTranscriptRef.current = full.trim();
        const prefix = baseDescriptionRef.current;
        setDescription(prefix ? `${prefix} ${browserTranscriptRef.current}` : browserTranscriptRef.current);
      };
      rec.onerror = (ev) => {
        if (ev.error !== 'aborted') setVoiceNote(`Voice error: ${ev.error}`);
      };
      rec.onend = () => setVoiceState('idle');
      recognitionRef.current = rec;
      rec.start();
      setVoiceState('recording');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);

      // Run browser SpeechRecognition in parallel for instant live preview & zero-cost fallback
      if (SpeechRec) {
        try {
          const rec = new SpeechRec();
          rec.lang = 'en-US';
          rec.continuous = true;
          rec.interimResults = true;
          rec.onresult = (ev) => {
            let full = '';
            for (let i = 0; i < ev.results.length; i++) {
              full += `${ev.results[i][0].transcript} `;
            }
            browserTranscriptRef.current = full.trim();
            const prefix = baseDescriptionRef.current;
            setDescription(prefix ? `${prefix} ${browserTranscriptRef.current}` : browserTranscriptRef.current);
          };
          rec.onerror = () => {};
          recognitionRef.current = rec;
          rec.start();
        } catch (_e) {}
      }

      audioChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size === 0) {
          setVoiceState('idle');
          return;
        }

        setVoiceState('transcribing');
        // Allow trailing SpeechRecognition result to settle
        await new Promise((r) => setTimeout(r, 250));

        try {
          const res = await fetch(`${API_URL}/api/transcribe`, {
            method: 'POST',
            headers: { 'Content-Type': blob.type || 'audio/webm' },
            body: blob,
          });
          const data = await res.json().catch(() => ({}));
          if (res.ok && data.text) {
            const prefix = baseDescriptionRef.current;
            setDescription(prefix ? `${prefix} ${data.text}` : data.text);
          } else if (browserTranscriptRef.current.trim()) {
            const prefix = baseDescriptionRef.current;
            setDescription(prefix ? `${prefix} ${browserTranscriptRef.current.trim()}` : browserTranscriptRef.current.trim());
          } else {
            setVoiceNote(data.error || 'No speech detected. Please speak clearly and try again.');
          }
        } catch (_err) {
          if (browserTranscriptRef.current.trim()) {
            const prefix = baseDescriptionRef.current;
            setDescription(prefix ? `${prefix} ${browserTranscriptRef.current.trim()}` : browserTranscriptRef.current.trim());
          } else {
            setVoiceNote('Failed to reach transcription server.');
          }
        } finally {
          setVoiceState('idle');
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setVoiceState('recording');
    } catch (_err) {
      setVoiceNote('Microphone permission denied.');
      setVoiceState('idle');
    }
  }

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

      <div style={{ display: 'grid', gap: '6px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--ink-muted)' }}>
            Injury &amp; Landmark Description
          </span>
          <button
            type="button"
            onClick={handleToggleVoice}
            disabled={voiceState === 'transcribing'}
            className={`neo-btn ${voiceState === 'recording' ? 'neo-btn-coral' : 'neo-btn-amber'}`}
            style={{ padding: '5px 10px', fontSize: '0.76rem' }}
          >
            {voiceState === 'idle' && (
              <>
                <Mic size={13} /> Speak (Whisper AI)
              </>
            )}
            {voiceState === 'recording' && (
              <>
                <Square size={13} /> Stop &amp; Transcribe
              </>
            )}
            {voiceState === 'transcribing' && (
              <>
                <Loader2 size={13} /> Transcribing...
              </>
            )}
          </button>
        </div>
        <textarea
          className="neo-textarea"
          rows={3}
          placeholder="Describe injury, landmark, and animal condition..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          required
        />
        {voiceNote && (
          <span style={{ fontSize: '0.76rem', color: '#991b1b', fontWeight: 600 }}>{voiceNote}</span>
        )}
      </div>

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
