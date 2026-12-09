import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  Ambulance,
  BellRing,
  Building2,
  CheckCircle2,
  History,
  LocateFixed,
  LogOut,
  MapPin,
  Navigation,
  PawPrint,
  Phone,
  PlayCircle,
  PowerOff,
  Radio,
  ShieldCheck,
  Siren,
  Skull,
  Stethoscope,
} from 'lucide-react';
import { MagneticButton } from './MotionPrimitives.jsx';
import GpsTrackerSection from './GpsTrackerSection.jsx';
import VolunteerTrainingGate from './VolunteerTrainingGate.jsx';
import CitizenReportCard from './CitizenReportCard.jsx';
import PastRescueMapModal from './PastRescueMapModal.jsx';
import { HYDERABAD_HOSPITALS, distanceKm } from '../data/hyderabadHospitals.js';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const ROLE_LABELS = {
  volunteer: 'Volunteer Portal',
  admin: 'Admin Command Portal',
  organization: 'Organization Rescue Portal',
  hospital: 'Veterinary Hospital Portal',
};

const RESCUE_STEPS = [
  { key: 'REPORTED', label: '1. Reported' },
  { key: 'VOLUNTEER_ACCEPTED', label: '2. Volunteer First Aid' },
  { key: 'ORG_ON_WAY', label: '3. Org En Route' },
  { key: 'ANIMAL_SECURED_TRACKING', label: '4. Secured & GPS' },
  { key: 'HOSPITAL', label: '5. Vet Hospital' },
];

function getStepIndex(status) {
  if (status === 'REPORTED') return 0;
  if (['VOLUNTEER_ACCEPTED', 'VOLUNTEER_REACHED', 'FIRST_AID_DONE'].includes(status)) return 1;
  if (['ORG_ACCEPTED', 'ORG_HEADING', 'ORG_REACHED', 'ORG_DISPATCHED'].includes(status)) return 2;
  if (status === 'ANIMAL_SECURED_TRACKING') return 3;
  return 4;
}

const CLOSED_STATUSES = ['CLOSED_ADOPTION', 'CLOSED_RELEASED', 'TREATED', 'DECEASED'];

function getOutcomeLabel(status) {
  if (status === 'CLOSED_ADOPTION') return 'Sent to Adoption Center';
  if (status === 'CLOSED_RELEASED') return 'Released into Wild';
  if (status === 'TREATED') return 'Saved & Treated';
  return 'Deceased';
}

export default function RescueDashboard({ token, user, socket, gpsActive = false, onLogout }) {
  const [activeTab, setActiveTab] = useState('ongoing'); // ongoing | history | gps

  useEffect(() => {
    if (!gpsActive && activeTab === 'gps') {
      setActiveTab('ongoing');
    }
  }, [gpsActive, activeTab]);
  const [showTrainingRewatch, setShowTrainingRewatch] = useState(false);
  const [historyMapIncident, setHistoryMapIncident] = useState(null);
  const [incidents, setIncidents] = useState([]);
  const [directory, setDirectory] = useState({ organizationMembers: [], hospitals: [] });
  const [liveBanner, setLiveBanner] = useState(null);

  // Volunteer report form
  const [animalType, setAnimalType] = useState('Dog');
  const [severity, setSeverity] = useState('Critical');
  const [description, setDescription] = useState('');
  const [reporterPhone, setReporterPhone] = useState(user.phone || '');
  const [lat, setLat] = useState('17.396971');
  const [lng, setLng] = useState('78.488436');
  const [locationAddress, setLocationAddress] = useState('');
  const [reportPhase, setReportPhase] = useState('idle'); // idle | sending | sent

  // Selections & mobile GPS tracking per incident
  const [selectedOrgByIncident, setSelectedOrgByIncident] = useState({});
  const [selectedHospitalByIncident, setSelectedHospitalByIncident] = useState({});
  const [deceasedNotesByIncident, setDeceasedNotesByIncident] = useState({});
  const [handoffNotesByIncident, setHandoffNotesByIncident] = useState({});
  const [watchingIncidentId, setWatchingIncidentId] = useState(null);
  const [gpsError, setGpsError] = useState('');
  const watchIdRef = useRef(null);

  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };

  const fetchDashboardData = useCallback(async () => {
    try {
      const [incRes, dirRes] = await Promise.all([
        fetch(`${API_URL}/api/incidents`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`${API_URL}/api/auth/directory`, { headers: { Authorization: `Bearer ${token}` } }),
      ]);
      if (incRes.ok) setIncidents(await incRes.json());
      if (dirRes.ok) setDirectory(await dirRes.json());
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
    }
  }, [token]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  useEffect(() => {
    if (!socket) return;

    const onCreated = (inc) => {
      setIncidents((prev) => [inc, ...prev.filter((i) => i.id !== inc.id)]);
    };
    const onUpdated = (inc) => {
      setIncidents((prev) => prev.map((i) => (i.id === inc.id ? inc : i)));
    };
    const onAlert = (alert) => {
      setLiveBanner(alert);
    };
    const onClearedAll = () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      setWatchingIncidentId(null);
    };

    socket.on('incident:created', onCreated);
    socket.on('incident:updated', onUpdated);
    socket.on('network:alert', onAlert);
    socket.on('gps:cleared-all', onClearedAll);

    return () => {
      socket.off('incident:created', onCreated);
      socket.off('incident:updated', onUpdated);
      socket.off('network:alert', onAlert);
      socket.off('gps:cleared-all', onClearedAll);
    };
  }, [socket]);

  function handleUseMyLocation() {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude.toFixed(6));
        setLng(pos.coords.longitude.toFixed(6));
        setLocationAddress('Volunteer Live GPS Location');
      },
      () => {
        setLocationAddress('Using default city coordinates (GPS permission denied)');
      }
    );
  }

  async function handleReportAccident(e) {
    e.preventDefault();
    setReportPhase('sending');
    try {
      const res = await fetch(`${API_URL}/api/incidents`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          animalType,
          severity,
          description,
          reporterPhone,
          lat: Number(lat),
          lng: Number(lng),
          locationAddress,
        }),
      });
      if (res.ok) {
        setDescription('');
        setReportPhase('sent');
        setTimeout(() => setReportPhase('idle'), 1800);
      } else {
        setReportPhase('idle');
      }
    } catch (_err) {
      setReportPhase('idle');
    }
  }

  async function handleAcceptAlert(incidentId) {
    await fetch(`${API_URL}/api/incidents/${incidentId}/accept`, {
      method: 'POST',
      headers: authHeaders,
    });
  }

  async function handleVolunteerProgress(incidentId, stage) {
    await fetch(`${API_URL}/api/incidents/${incidentId}/volunteer-progress`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ stage }),
    });
  }

  async function handleOrgAccept(incidentId) {
    await fetch(`${API_URL}/api/incidents/${incidentId}/org-accept`, {
      method: 'POST',
      headers: authHeaders,
    });
  }

  async function handleOrgProgress(incidentId, stage) {
    await fetch(`${API_URL}/api/incidents/${incidentId}/org-progress`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ stage }),
    });
  }

  function handleStartMobileTracking(incidentId) {
    setGpsError('');
    if (!navigator.geolocation) {
      setGpsError('Geolocation is not supported by this browser.');
      return;
    }

    // Request mobile/browser location permission first
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const currentLat = Number(pos.coords.latitude.toFixed(6));
        const currentLng = Number(pos.coords.longitude.toFixed(6));
        const handoffNote = handoffNotesByIncident[incidentId] || '';

        const res = await fetch(`${API_URL}/api/incidents/${incidentId}/start-tracking`, {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({
            lat: currentLat,
            lng: currentLng,
            handoffNote,
          }),
        });

        if (!res.ok) return;
        const data = await res.json();
        const deviceId = data.incident?.trackingDeviceId;
        setWatchingIncidentId(incidentId);

        if (watchIdRef.current !== null) {
          navigator.geolocation.clearWatch(watchIdRef.current);
        }

        // Continuously stream organization member's mobile GPS while carrying the animal
        watchIdRef.current = navigator.geolocation.watchPosition(
          (watchPos) => {
            const speedKmph = watchPos.coords.speed
              ? Number((watchPos.coords.speed * 3.6).toFixed(2))
              : 0;
            fetch(`${API_URL}/api/locations`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                deviceId,
                lat: Number(watchPos.coords.latitude.toFixed(6)),
                lng: Number(watchPos.coords.longitude.toFixed(6)),
                speed: speedKmph,
                satellites: 10,
                source: 'org-mobile-gps',
              }),
            }).catch(() => {});
          },
          () => {},
          { enableHighAccuracy: true, maximumAge: 3000, timeout: 10000 }
        );
      },
      () => {
        setGpsError('Location permission denied. Please allow GPS access on your device to start tracking.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  async function handleStopMobileTracking(incidentId) {
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setWatchingIncidentId(null);
    await fetch(`${API_URL}/api/incidents/${incidentId}/stop-tracking`, {
      method: 'POST',
      headers: authHeaders,
    });
  }

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  async function handleAdminStopAllGps() {
    await fetch(`${API_URL}/api/incidents/admin/stop-all-gps`, {
      method: 'POST',
      headers: authHeaders,
    });
  }

  async function handleDispatchOrg(incidentId) {
    const fallbackOrg = directory.organizationMembers[0];
    const orgId = selectedOrgByIncident[incidentId] || fallbackOrg?.id;
    const orgObj = directory.organizationMembers.find((m) => m.id === orgId) || fallbackOrg;
    if (!orgObj) return;

    await fetch(`${API_URL}/api/incidents/${incidentId}/dispatch`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ orgMemberId: orgObj.id, orgMemberName: orgObj.name }),
    });
  }

  function getSortedHospitals(incLat, incLng) {
    const combined = [
      ...HYDERABAD_HOSPITALS,
      ...directory.hospitals
        .filter((h) => !HYDERABAD_HOSPITALS.some((hh) => hh.name === (h.hospitalName || h.name)))
        .map((h) => ({
          id: h.id,
          name: h.hospitalName || h.name,
          area: h.hospitalAddress || 'Registered Clinic',
          lat: incLat,
          lng: incLng,
        })),
    ];
    return combined
      .map((h) => ({
        ...h,
        dist: distanceKm(Number(incLat) || 17.396971, Number(incLng) || 78.488436, h.lat, h.lng),
      }))
      .sort((a, b) => a.dist - b.dist);
  }

  async function handleSelectHospital(incidentId, sortedHospitals) {
    const hospId = selectedHospitalByIncident[incidentId] || sortedHospitals[0]?.id;
    const hospObj = sortedHospitals.find((h) => h.id === hospId) || sortedHospitals[0];
    if (!hospObj) return;

    await fetch(`${API_URL}/api/incidents/${incidentId}/select-hospital`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        hospitalId: hospObj.id,
        hospitalName: hospObj.name,
        hospitalArea: hospObj.area,
        hospitalLat: hospObj.lat,
        hospitalLng: hospObj.lng,
      }),
    });
  }

  async function handleStatusUpdate(incidentId, status, outcomeNotes = '') {
    if (CLOSED_STATUSES.includes(status) && watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
      setWatchingIncidentId(null);
    }
    await fetch(`${API_URL}/api/incidents/${incidentId}/status`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ status, outcomeNotes }),
    });
  }

  const visibleIncidents =
    user.role === 'hospital'
      ? incidents.filter(
          (i) =>
            !i.targetHospital?.userId ||
            i.targetHospital.userId === user.id ||
            i.targetHospital.hospitalName === user.hospitalName
        )
      : incidents;

  const ongoingIncidents = visibleIncidents.filter(
    (i) => !CLOSED_STATUSES.includes(i.status)
  );
  const completedIncidents = visibleIncidents.filter((i) =>
    CLOSED_STATUSES.includes(i.status)
  );

  const stats = {
    total: incidents.length,
    saved: incidents.filter((i) =>
      ['CLOSED_ADOPTION', 'CLOSED_RELEASED', 'TREATED'].includes(i.status)
    ).length,
    ongoing: incidents.filter((i) => !CLOSED_STATUSES.includes(i.status)).length,
    deceased: incidents.filter((i) => i.status === 'DECEASED').length,
  };

  if (user.role === 'volunteer' && showTrainingRewatch) {
    return (
      <VolunteerTrainingGate
        user={user}
        isRewatch
        onCloseRewatch={() => setShowTrainingRewatch(false)}
        onLogout={onLogout}
      />
    );
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--cream)' }}>
      {/* Top Bar */}
      <nav className="site-nav">
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div
            style={{
              width: 38,
              height: 38,
              borderRadius: 10,
              background: 'var(--mint)',
              border: '2px solid var(--ink)',
              display: 'grid',
              placeItems: 'center',
            }}
          >
            <PawPrint size={20} />
          </div>
          <div>
            <div className="font-display" style={{ fontWeight: 700, fontSize: '1.05rem' }}>
              Animal Rescue · {ROLE_LABELS[user.role]}
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
              Signed in as <strong>{user.name}</strong>
              {user.hospitalName ? ` (${user.hospitalName})` : ''}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`neo-btn ${activeTab === 'ongoing' ? 'neo-btn-primary' : ''}`}
            onClick={() => setActiveTab('ongoing')}
          >
            <Siren size={15} /> Ongoing Rescues ({ongoingIncidents.length})
          </button>
          <button
            type="button"
            className={`neo-btn ${activeTab === 'history' ? 'neo-btn-primary' : ''}`}
            onClick={() => setActiveTab('history')}
          >
            <History size={15} /> History ({completedIncidents.length})
          </button>
          {user.role === 'volunteer' && (
            <button
              type="button"
              className="neo-btn neo-btn-amber"
              onClick={() => setShowTrainingRewatch(true)}
            >
              <PlayCircle size={15} /> First-Aid Training
            </button>
          )}
          {gpsActive ? (
            <>
              <button
                type="button"
                className={`neo-btn ${activeTab === 'gps' ? 'neo-btn-amber' : ''}`}
                onClick={() => setActiveTab('gps')}
              >
                <Radio size={15} /> Live GPS Collar Map
              </button>
              {user.role === 'admin' && (
                <button
                  type="button"
                  className="neo-btn neo-btn-coral"
                  onClick={handleAdminStopAllGps}
                >
                  <PowerOff size={15} /> Turn Off All Live GPS
                </button>
              )}
            </>
          ) : (
            <span className="neo-pill" style={{ background: '#e5e7eb', color: '#374151', padding: '8px 12px' }}>
              <Radio size={14} /> GPS Collar: Offline
            </span>
          )}
          <button type="button" onClick={onLogout} className="neo-btn">
            <LogOut size={15} /> Sign Out
          </button>
        </div>
      </nav>

      {/* Live Real-Time Network Alert Banner */}
      {liveBanner && (
        <motion.div
          initial={{ opacity: 0, y: -14 }}
          animate={{ opacity: 1, y: 0 }}
          style={{
            maxWidth: '1240px',
            margin: '16px auto 0',
            padding: '0 24px',
          }}
        >
          <div
            className="neo-card"
            style={{
              background: 'var(--amber)',
              padding: '12px 18px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '12px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontWeight: 700 }}>
              <BellRing size={18} />
              <span>{liveBanner.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setLiveBanner(null)}
              className="neo-btn"
              style={{ padding: '4px 10px', fontSize: '0.78rem' }}
            >
              Dismiss
            </button>
          </div>
        </motion.div>
      )}

      <main style={{ maxWidth: '1240px', margin: '0 auto', padding: '24px' }}>
        {activeTab === 'gps' ? (
          <GpsTrackerSection socket={socket} />
        ) : activeTab === 'history' ? (
          <div style={{ display: 'grid', gap: '20px' }}>
            {/* Network Rescue Statistics */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
                gap: '14px',
              }}
            >
              <div className="neo-card" style={{ padding: '18px', background: 'var(--surface)' }}>
                <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--ink-muted)' }}>
                  TOTAL CASES REPORTED
                </div>
                <div className="font-display" style={{ fontSize: '2rem', fontWeight: 700 }}>
                  {stats.total}
                </div>
              </div>
              <div className="neo-card" style={{ padding: '18px', background: 'var(--mint-soft)' }}>
                <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#065f46' }}>
                  ANIMALS SAVED &amp; TREATED
                </div>
                <div className="font-display" style={{ fontSize: '2rem', fontWeight: 700, color: '#065f46' }}>
                  {stats.saved}
                </div>
              </div>
              <div className="neo-card" style={{ padding: '18px', background: '#fef3c7' }}>
                <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#92400e' }}>
                  ONGOING RESCUES
                </div>
                <div className="font-display" style={{ fontSize: '2rem', fontWeight: 700, color: '#92400e' }}>
                  {stats.ongoing}
                </div>
              </div>
              <div className="neo-card" style={{ padding: '18px', background: '#e5e7eb' }}>
                <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#374151' }}>
                  DECEASED
                </div>
                <div className="font-display" style={{ fontSize: '2rem', fontWeight: 700, color: '#374151' }}>
                  {stats.deceased}
                </div>
              </div>
            </div>

            <h2 className="font-display" style={{ fontSize: '1.45rem' }}>
              Past Rescue History &amp; Organization Actions ({completedIncidents.length})
            </h2>

            {completedIncidents.length === 0 ? (
              <div className="neo-card" style={{ padding: '24px', color: 'var(--ink-muted)' }}>
                No completed rescues yet. Completed &amp; treated animals (or deceased reports) will appear here with full organization action history.
              </div>
            ) : (
              <div style={{ display: 'grid', gap: '16px' }}>
                {completedIncidents.map((inc) => (
                  <div key={inc.id} className="neo-card" style={{ padding: '20px', display: 'grid', gap: '10px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span className={`status-badge status-${inc.status}`}>
                          {getOutcomeLabel(inc.status)}
                        </span>
                        <strong className="font-display" style={{ fontSize: '1.15rem' }}>
                          {inc.animalType} ({inc.severity})
                        </strong>
                      </div>
                      <span style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                        Reported: {new Date(inc.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <p>{inc.description}</p>
                    <div style={{ fontSize: '0.82rem', color: 'var(--ink-muted)', display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
                      <span>
                        <MapPin size={13} style={{ verticalAlign: 'middle' }} /> Accident GPS:{' '}
                        <strong>
                          {Number(inc.lat).toFixed(5)}, {Number(inc.lng).toFixed(5)}
                        </strong>
                        {inc.locationAddress ? ` (${inc.locationAddress})` : ''}
                      </span>
                      {inc.targetHospital?.lat && inc.targetHospital?.lng && (
                        <span>
                          <Building2 size={13} style={{ verticalAlign: 'middle' }} /> Hospital GPS:{' '}
                          <strong>
                            {Number(inc.targetHospital.lat).toFixed(5)},{' '}
                            {Number(inc.targetHospital.lng).toFixed(5)}
                          </strong>
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => setHistoryMapIncident(inc)}
                        className="neo-btn neo-btn-amber"
                        style={{ padding: '5px 11px', fontSize: '0.78rem' }}
                      >
                        <MapPin size={13} /> View Past Rescue Map
                      </button>
                    </div>
                    {inc.outcomeNotes && (
                      <div style={{ fontSize: '0.85rem', fontWeight: 600 }}>
                        Outcome Notes: {inc.outcomeNotes}
                      </div>
                    )}
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      {inc.acceptedBy?.name && (
                        <span className="neo-pill">First Aid: {inc.acceptedBy.name}</span>
                      )}
                      {inc.assignedOrgMember?.name && (
                        <span className="neo-pill">Organization: {inc.assignedOrgMember.name}</span>
                      )}
                      {inc.targetHospital?.hospitalName && (
                        <span className="neo-pill">Hospital: {inc.targetHospital.hospitalName}</span>
                      )}
                    </div>
                    {inc.timeline?.length > 0 && (
                      <div style={{ borderTop: '1.5px dashed #cbd5e1', paddingTop: '8px', fontSize: '0.8rem', color: 'var(--ink-muted)', display: 'grid', gap: '3px' }}>
                        {inc.timeline.map((ev, idx) => (
                          <div key={idx}>
                            <strong>{new Date(ev.timestamp).toLocaleTimeString()}</strong> — {ev.message}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div style={{ display: 'grid', gap: '28px' }}>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'minmax(310px, 380px) 1fr',
                gap: '24px',
                alignItems: 'start',
              }}
            >
              {/* REPORT INJURED ANIMAL FORM (Visible in Dashboard) */}
              <CitizenReportCard token={token} defaultPhone={user.phone || ''} />

            {/* LIVE ONGOING INCIDENTS FEED */}
            <div style={{ display: 'grid', gap: '16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                <h2 className="font-display" style={{ fontSize: '1.5rem' }}>
                  Ongoing / Pending Rescues ({ongoingIncidents.length})
                </h2>
                <span className="neo-pill" style={{ background: 'var(--mint-soft)' }}>
                  Real-Time Status Board
                </span>
              </div>

              {ongoingIncidents.length === 0 && (
                <div className="neo-card" style={{ padding: '24px', color: 'var(--ink-muted)' }}>
                  No ongoing rescues right now. When a volunteer reports an injured animal, its live
                  rescue progress and next steps will appear here.
                </div>
              )}

              <div style={{ display: 'grid', gap: '16px' }}>
                {ongoingIncidents.map((inc, idx) => {
                  const currentStepIdx = getStepIndex(inc.status);
                  return (
                  <motion.div
                    key={inc.id}
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, delay: Math.min(idx * 0.05, 0.25) }}
                  >
                    <div className="neo-card" style={{ padding: '20px', display: 'grid', gap: '14px' }}>
                      {/* 5-Stage Live Status Stepper */}
                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))',
                          gap: '6px',
                        }}
                      >
                        {RESCUE_STEPS.map((step, idx) => {
                          const done = idx < currentStepIdx;
                          const active = idx === currentStepIdx;
                          return (
                            <div
                              key={step.key}
                              style={{
                                padding: '6px 8px',
                                borderRadius: '8px',
                                border: '1.5px solid var(--ink)',
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                textAlign: 'center',
                                background: active
                                  ? 'var(--amber)'
                                  : done
                                  ? 'var(--mint-soft)'
                                  : 'var(--cream)',
                                opacity: idx > currentStepIdx ? 0.55 : 1,
                              }}
                            >
                              {step.label}
                            </div>
                          );
                        })}
                      </div>
                      {/* Header Row */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '10px' }}>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <span className={`status-badge status-${inc.status}`}>
                              {inc.status.replaceAll('_', ' ')}
                            </span>
                            <span className="neo-pill">{inc.severity}</span>
                            <strong className="font-display" style={{ fontSize: '1.15rem' }}>
                              {inc.animalType}
                            </strong>
                          </div>
                          <p style={{ marginTop: '8px', fontSize: '0.96rem' }}>{inc.description}</p>
                        </div>

                        <div style={{ textAlign: 'right', fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                          <div>
                            <MapPin size={13} style={{ verticalAlign: 'middle' }} />{' '}
                            {Number(inc.lat).toFixed(5)}, {Number(inc.lng).toFixed(5)}
                          </div>
                          {inc.locationAddress && <div>{inc.locationAddress}</div>}
                          <div>Reported by: {inc.reportedBy?.name || 'Volunteer'}</div>
                          {inc.reporterPhone && (
                            <div style={{ marginTop: '4px' }}>
                              <a
                                href={`tel:${inc.reporterPhone}`}
                                className="neo-pill"
                                style={{
                                  textDecoration: 'none',
                                  color: 'var(--ink)',
                                  background: '#fef3c7',
                                }}
                              >
                                <Phone size={12} /> {inc.reporterPhone}
                              </a>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Key Handoff Badges */}
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        {inc.acceptedBy?.name && (
                          <span className="neo-pill" style={{ background: '#fef3c7' }}>
                            <CheckCircle2 size={13} /> {inc.acceptedBy.name} accepted &amp; is on the way
                          </span>
                        )}
                        {inc.assignedOrgMember?.name && (
                          <span className="neo-pill" style={{ background: '#e0f2fe' }}>
                            <Ambulance size={13} /> Org Dispatch: {inc.assignedOrgMember.name}
                          </span>
                        )}
                        {inc.targetHospital?.hospitalName && (
                          <span className="neo-pill" style={{ background: '#ede9fe' }}>
                            <Building2 size={13} /> Hospital: {inc.targetHospital.hospitalName}
                          </span>
                        )}
                      </div>

                      {/* ROLE-SPECIFIC ACTIONS */}
                      {/* 1. VOLUNTEER: Accept Alert -> Reached Location -> First Aid Done (Waiting for Org) */}
                      {user.role === 'volunteer' && (
                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                          {inc.status === 'REPORTED' && (
                            <MagneticButton
                              onClick={() => handleAcceptAlert(inc.id)}
                              className="neo-btn neo-btn-primary"
                            >
                              <CheckCircle2 size={16} /> Accept Request &amp; Head to Location
                            </MagneticButton>
                          )}
                          {inc.status === 'VOLUNTEER_ACCEPTED' && (
                            <MagneticButton
                              onClick={() => handleVolunteerProgress(inc.id, 'VOLUNTEER_REACHED')}
                              className="neo-btn neo-btn-amber"
                            >
                              <MapPin size={16} /> Reached Location
                            </MagneticButton>
                          )}
                          {['VOLUNTEER_ACCEPTED', 'VOLUNTEER_REACHED'].includes(inc.status) && (
                            <MagneticButton
                              onClick={() => handleVolunteerProgress(inc.id, 'FIRST_AID_DONE')}
                              className="neo-btn neo-btn-primary"
                            >
                              <CheckCircle2 size={16} /> First Aid Done — Waiting for Organization
                            </MagneticButton>
                          )}
                        </div>
                      )}

                      {/* 2. ADMIN: Dispatch Organization Member */}
                      {user.role === 'admin' &&
                        ['REPORTED', 'VOLUNTEER_ACCEPTED'].includes(inc.status) && (
                          <div
                            style={{
                              display: 'flex',
                              gap: '10px',
                              flexWrap: 'wrap',
                              alignItems: 'center',
                              padding: '12px',
                              background: 'var(--cream-2)',
                              borderRadius: '12px',
                              border: '1.5px solid var(--ink)',
                            }}
                          >
                            <ShieldCheck size={18} />
                            <select
                              className="neo-select"
                              style={{ maxWidth: '280px' }}
                              value={
                                selectedOrgByIncident[inc.id] ||
                                directory.organizationMembers[0]?.id ||
                                ''
                              }
                              onChange={(e) =>
                                setSelectedOrgByIncident((prev) => ({
                                  ...prev,
                                  [inc.id]: e.target.value,
                                }))
                              }
                            >
                              {directory.organizationMembers.map((m) => (
                                <option key={m.id} value={m.id}>
                                  {m.name}
                                </option>
                              ))}
                            </select>
                            <MagneticButton
                              onClick={() => handleDispatchOrg(inc.id)}
                              className="neo-btn neo-btn-primary"
                            >
                              <Ambulance size={15} /> Send Organization Member
                            </MagneticButton>
                          </div>
                        )}

                      {/* 3. ORGANIZATION MEMBER: Accept, Start Mobile GPS Tracking, Select Hospital, End Operation, or Report Deceased */}
                      {user.role === 'organization' &&
                        !CLOSED_STATUSES.includes(inc.status) && (
                          <div
                            style={{
                              display: 'grid',
                              gap: '12px',
                              padding: '12px',
                              background: 'var(--cream-2)',
                              borderRadius: '12px',
                              border: '1.5px solid var(--ink)',
                            }}
                          >
                            {/* Step A: Accept Request -> Heading in That Direction -> Reached Location */}
                            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                              {!inc.assignedOrgMember?.name && (
                                <MagneticButton
                                  onClick={() => handleOrgAccept(inc.id)}
                                  className="neo-btn neo-btn-amber"
                                >
                                  <Ambulance size={15} /> Accept Request
                                </MagneticButton>
                              )}
                              {inc.assignedOrgMember?.name &&
                                !['ORG_HEADING', 'ORG_REACHED', 'ANIMAL_SECURED_TRACKING', 'EN_ROUTE_HOSPITAL', 'HOSPITAL_READY', 'ADMITTED'].includes(inc.status) && (
                                  <MagneticButton
                                    onClick={() => handleOrgProgress(inc.id, 'ORG_HEADING')}
                                    className="neo-btn neo-btn-amber"
                                  >
                                    <Navigation size={15} /> Heading in That Direction
                                  </MagneticButton>
                                )}
                              {inc.assignedOrgMember?.name &&
                                !['ORG_REACHED', 'ANIMAL_SECURED_TRACKING', 'EN_ROUTE_HOSPITAL', 'HOSPITAL_READY', 'ADMITTED'].includes(inc.status) && (
                                  <MagneticButton
                                    onClick={() => handleOrgProgress(inc.id, 'ORG_REACHED')}
                                    className="neo-btn neo-btn-primary"
                                  >
                                    <MapPin size={15} /> Reached Location
                                  </MagneticButton>
                                )}
                            </div>

                            {/* Step B: Arrive, Secure Animal & Start Mobile GPS Tracking */}
                            <div style={{ display: 'grid', gap: '8px' }}>
                              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                                <input
                                  className="neo-input"
                                  style={{ maxWidth: '320px' }}
                                  placeholder="Handoff note (e.g. Secured from volunteer, bleeding controlled)"
                                  value={handoffNotesByIncident[inc.id] || ''}
                                  onChange={(e) =>
                                    setHandoffNotesByIncident((prev) => ({
                                      ...prev,
                                      [inc.id]: e.target.value,
                                    }))
                                  }
                                />
                                {!inc.trackingActive ? (
                                  <MagneticButton
                                    onClick={() => handleStartMobileTracking(inc.id)}
                                    className="neo-btn neo-btn-primary"
                                  >
                                    <Navigation size={15} /> Secured Animal &amp; Start Mobile GPS
                                  </MagneticButton>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => handleStopMobileTracking(inc.id)}
                                    className="neo-btn neo-btn-coral"
                                  >
                                    <Radio size={15} />{' '}
                                    {watchingIncidentId === inc.id
                                      ? 'Live GPS Active (Stop)'
                                      : 'Stop Mobile GPS'}
                                  </button>
                                )}
                              </div>
                              {gpsError && (
                                <span style={{ fontSize: '0.8rem', color: '#991b1b', fontWeight: 600 }}>
                                  {gpsError}
                                </span>
                              )}
                            </div>

                            {/* Step C: Minor Injury (Treat & Release) OR Serious Injury (Select Nearby Vet Hospital) */}
                            {(() => {
                              const sortedHospitals = getSortedHospitals(inc.lat, inc.lng);
                              return (
                                <div style={{ display: 'grid', gap: '10px' }}>
                                  <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
                                    <Building2 size={18} />
                                    <select
                                      className="neo-select"
                                      style={{ maxWidth: '340px' }}
                                      value={
                                        selectedHospitalByIncident[inc.id] ||
                                        sortedHospitals[0]?.id ||
                                        ''
                                      }
                                      onChange={(e) =>
                                        setSelectedHospitalByIncident((prev) => ({
                                          ...prev,
                                          [inc.id]: e.target.value,
                                        }))
                                      }
                                    >
                                      {sortedHospitals.map((h) => (
                                        <option key={h.id} value={h.id}>
                                          {h.name} — {h.area} ({h.dist.toFixed(1)} km)
                                        </option>
                                      ))}
                                    </select>
                                    <MagneticButton
                                      onClick={() => handleSelectHospital(inc.id, sortedHospitals)}
                                      className="neo-btn neo-btn-primary"
                                    >
                                      Serious Injury: Alert Hospital &amp; Go
                                    </MagneticButton>
                                  </div>

                                  <div>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleStatusUpdate(
                                          inc.id,
                                          'TREATED',
                                          'Minor injury — treated on spot and released into the wild.'
                                        )
                                      }
                                      className="neo-btn neo-btn-amber"
                                    >
                                      <CheckCircle2 size={15} /> Minor Injury: Treated &amp; Released
                                    </button>
                                  </div>
                                </div>
                              );
                            })()}

                            {/* Step D: End Operation (After Hospital Treatment / Final Disposition) */}
                            <div
                              style={{
                                display: 'flex',
                                gap: '8px',
                                flexWrap: 'wrap',
                                alignItems: 'center',
                                paddingTop: '6px',
                                borderTop: '1px dashed #94a3b8',
                              }}
                            >
                              <MagneticButton
                                onClick={() =>
                                  handleStatusUpdate(
                                    inc.id,
                                    'CLOSED_ADOPTION',
                                    'Successfully treated and sent to an adoption center.'
                                  )
                                }
                                className="neo-btn neo-btn-primary"
                              >
                                <CheckCircle2 size={15} /> End Operation: Sent to Adoption Center
                              </MagneticButton>
                              <MagneticButton
                                onClick={() =>
                                  handleStatusUpdate(
                                    inc.id,
                                    'CLOSED_RELEASED',
                                    'Successfully treated and released into the wild.'
                                  )
                                }
                                className="neo-btn neo-btn-amber"
                              >
                                <CheckCircle2 size={15} /> End Operation: Released into Wild
                              </MagneticButton>
                            </div>

                            {/* Step E: Report Deceased */}
                            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                              <input
                                className="neo-input"
                                style={{ maxWidth: '320px' }}
                                placeholder="Notes if animal passed away in transit..."
                                value={deceasedNotesByIncident[inc.id] || ''}
                                onChange={(e) =>
                                  setDeceasedNotesByIncident((prev) => ({
                                    ...prev,
                                    [inc.id]: e.target.value,
                                  }))
                                }
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  handleStatusUpdate(
                                    inc.id,
                                    'DECEASED',
                                    deceasedNotesByIncident[inc.id] || 'Died during transport'
                                  )
                                }
                                className="neo-btn neo-btn-coral"
                              >
                                <Skull size={15} /> Report Animal Died
                              </button>
                            </div>
                          </div>
                        )}

                      {/* 4. VETERINARY HOSPITAL: Prepare Bed / Admit / Mark Treated (Ready for Organizer) */}
                      {user.role === 'hospital' &&
                        ![...CLOSED_STATUSES, 'HOSPITAL_TREATED'].includes(inc.status) && (
                          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                            <MagneticButton
                              onClick={() => handleStatusUpdate(inc.id, 'HOSPITAL_READY')}
                              className="neo-btn neo-btn-amber"
                            >
                              <Stethoscope size={15} /> Mark Bed Ready
                            </MagneticButton>
                            <MagneticButton
                              onClick={() => handleStatusUpdate(inc.id, 'ADMITTED')}
                              className="neo-btn neo-btn-primary"
                            >
                              Admit Animal
                            </MagneticButton>
                            <MagneticButton
                              onClick={() => handleStatusUpdate(inc.id, 'HOSPITAL_TREATED')}
                              className="neo-btn neo-btn-dark"
                            >
                              Mark Treated — Ready for Organizer
                            </MagneticButton>
                          </div>
                        )}

                      {/* Timeline Log */}
                      {inc.timeline?.length > 0 && (
                        <div
                          style={{
                            borderTop: '1.5px dashed #cbd5e1',
                            paddingTop: '10px',
                            display: 'grid',
                            gap: '4px',
                            fontSize: '0.8rem',
                            color: 'var(--ink-muted)',
                          }}
                        >
                          {inc.timeline.map((ev, idx) => (
                            <div key={idx}>
                              <strong>{new Date(ev.timestamp).toLocaleTimeString()}</strong> —{' '}
                              {ev.message}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </motion.div>
                  );
                })}
              </div>
            </div>
            </div>

            {/* HISTORY & NETWORK IMPACT SECTION (Directly Visible in Dashboard) */}
            <section className="neo-card" style={{ padding: '22px', display: 'grid', gap: '16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                <h2 className="font-display" style={{ fontSize: '1.4rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <History size={20} /> Rescue History &amp; Network Summary
                </h2>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <span className="neo-pill">Reported: {stats.total}</span>
                  <span className="neo-pill" style={{ background: 'var(--mint-soft)' }}>
                    Saved &amp; Treated: {stats.saved}
                  </span>
                  <span className="neo-pill" style={{ background: '#fef3c7' }}>
                    Ongoing: {stats.ongoing}
                  </span>
                  <span className="neo-pill" style={{ background: '#e5e7eb' }}>
                    Deceased: {stats.deceased}
                  </span>
                </div>
              </div>

              {completedIncidents.length === 0 ? (
                <div style={{ color: 'var(--ink-muted)', fontSize: '0.92rem' }}>
                  No completed rescues yet. Once an animal is treated or a case closes, its full
                  organization &amp; hospital action history will appear here.
                </div>
              ) : (
                <div style={{ display: 'grid', gap: '12px' }}>
                  {completedIncidents.map((inc) => (
                    <div
                      key={inc.id}
                      style={{
                        padding: '14px',
                        borderRadius: '12px',
                        border: '1.5px solid var(--ink)',
                        background: 'var(--cream)',
                        display: 'grid',
                        gap: '6px',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span className={`status-badge status-${inc.status}`}>
                            {getOutcomeLabel(inc.status)}
                          </span>
                          <strong>{inc.animalType} ({inc.severity})</strong>
                        </div>
                        <span style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                          {new Date(inc.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <div style={{ fontSize: '0.9rem' }}>{inc.description}</div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
                        <span>
                          <MapPin size={12} style={{ verticalAlign: 'middle' }} /> GPS:{' '}
                          {Number(inc.lat).toFixed(5)}, {Number(inc.lng).toFixed(5)}
                          {inc.locationAddress ? ` (${inc.locationAddress})` : ''}
                        </span>
                        {inc.targetHospital?.hospitalName && (
                          <span>
                            · Hospital: {inc.targetHospital.hospitalName}
                            {inc.targetHospital.area ? ` (${inc.targetHospital.area})` : ''}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => setHistoryMapIncident(inc)}
                          className="neo-btn neo-btn-amber"
                          style={{ padding: '4px 10px', fontSize: '0.75rem' }}
                        >
                          <MapPin size={12} /> View Past Route Map
                        </button>
                      </div>
                      {inc.outcomeNotes && (
                        <div style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                          Outcome: {inc.outcomeNotes}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </main>
      {historyMapIncident && (
        <PastRescueMapModal
          incident={historyMapIncident}
          onClose={() => setHistoryMapIncident(null)}
        />
      )}
    </div>
  );
}
