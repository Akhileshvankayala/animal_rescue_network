import React, { useEffect, useState } from 'react';
import { MapContainer, Marker, Polyline, Popup, TileLayer } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Building2, MapPin, X } from 'lucide-react';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

function createPin(color, label) {
  const html = `
    <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);">
      <div style="background:rgba(15,23,42,0.9);color:#fff;padding:2px 7px;border-radius:999px;font-size:11px;font-weight:700;border:1.5px solid ${color};white-space:nowrap;margin-bottom:2px;">
        ${label}
      </div>
      <svg xmlns="http://www.w3.org/2000/svg" width="32" height="40" viewBox="0 0 42 54">
        <path d="M21 2C11.6 2 4 9.6 4 19c0 12.4 17 29 17 29s17-16.6 17-29C38 9.6 30.4 2 21 2z" fill="${color}" stroke="#0f172a" stroke-width="2.5"/>
        <circle cx="21" cy="19" r="6" fill="#ffffff"/>
      </svg>
    </div>
  `;
  return L.divIcon({
    className: 'animal-custom-marker',
    html,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
    popupAnchor: [0, -38],
  });
}

export default function PastRescueMapModal({ incident, onClose }) {
  const [trail, setTrail] = useState([]);
  const [loading, setLoading] = useState(Boolean(incident?.trackingDeviceId));

  useEffect(() => {
    if (!incident?.trackingDeviceId) {
      setTrail([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    fetch(`${API_URL}/api/animals/${incident.trackingDeviceId}/history?limit=500`)
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => setTrail(Array.isArray(data) ? data : []))
      .catch(() => setTrail([]))
      .finally(() => setLoading(false));
  }, [incident?.trackingDeviceId]);

  if (!incident) return null;

  const trailPositions = trail.map((pt) => [pt.lat, pt.lng]);
  const center =
    trailPositions.length > 0
      ? trailPositions[trailPositions.length - 1]
      : [Number(incident.lat), Number(incident.lng)];

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 2500,
        background: 'rgba(17, 19, 21, 0.6)',
        backdropFilter: 'blur(6px)',
        display: 'grid',
        placeItems: 'center',
        padding: '20px',
      }}
    >
      <div
        className="neo-card"
        style={{
          width: '100%',
          maxWidth: '920px',
          padding: '20px',
          display: 'grid',
          gap: '14px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <div>
            <h3 className="font-display" style={{ fontSize: '1.25rem' }}>
              Past Rescue Route · {incident.animalType} ({incident.severity})
            </h3>
            <div style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
              Accident GPS: {Number(incident.lat).toFixed(6)}, {Number(incident.lng).toFixed(6)}
              {incident.locationAddress ? ` · ${incident.locationAddress}` : ''}
              {incident.trackingDeviceId ? ` · Route Points: ${trailPositions.length}` : ''}
            </div>
          </div>
          <button type="button" onClick={onClose} className="neo-btn" style={{ padding: '6px 10px' }}>
            <X size={16} /> Close
          </button>
        </div>

        {incident.targetHospital?.hospitalName && (
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <span className="neo-pill" style={{ background: '#ede9fe' }}>
              <Building2 size={13} /> Destination: {incident.targetHospital.hospitalName}
              {incident.targetHospital.area ? ` (${incident.targetHospital.area})` : ''}
            </span>
          </div>
        )}

        <div style={{ height: '460px', width: '100%', borderRadius: '14px', overflow: 'hidden', border: '2px solid var(--ink)' }}>
          {loading ? (
            <div style={{ height: '100%', display: 'grid', placeItems: 'center' }}>
              Loading saved rescue route...
            </div>
          ) : (
            <MapContainer
              center={center}
              zoom={15}
              maxZoom={20}
              style={{ width: '100%', height: '100%' }}
            >
              <TileLayer
                url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
                attribution="Tiles &copy; Esri"
                maxZoom={20}
              />

              {/* Reported Accident Location */}
              <Marker
                position={[Number(incident.lat), Number(incident.lng)]}
                icon={createPin('#ff5c35', 'Reported Spot')}
              >
                <Popup>
                  <strong>Reported Accident Location</strong>
                  <br />
                  {Number(incident.lat).toFixed(6)}, {Number(incident.lng).toFixed(6)}
                </Popup>
              </Marker>

              {/* Saved Organizer Movement Trail */}
              {trailPositions.length > 1 && (
                <Polyline
                  positions={trailPositions}
                  pathOptions={{ color: '#10b981', weight: 4, opacity: 0.9 }}
                />
              )}

              {trailPositions.length > 0 && (
                <Marker
                  position={trailPositions[trailPositions.length - 1]}
                  icon={createPin('#10b981', 'Last Tracked Point')}
                >
                  <Popup>
                    <strong>Last Recorded GPS Point</strong>
                    <br />
                    {trailPositions[trailPositions.length - 1][0].toFixed(6)},{' '}
                    {trailPositions[trailPositions.length - 1][1].toFixed(6)}
                  </Popup>
                </Marker>
              )}

              {/* Destination Hospital Location (if selected) */}
              {incident.targetHospital?.lat && incident.targetHospital?.lng && (
                <Marker
                  position={[
                    Number(incident.targetHospital.lat),
                    Number(incident.targetHospital.lng),
                  ]}
                  icon={createPin('#7c3aed', incident.targetHospital.hospitalName)}
                >
                  <Popup>
                    <strong>{incident.targetHospital.hospitalName}</strong>
                    <br />
                    {incident.targetHospital.area}
                  </Popup>
                </Marker>
              )}
            </MapContainer>
          )}
        </div>

        <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', display: 'flex', alignItems: 'center', gap: '6px' }}>
          <MapPin size={13} /> This route is loaded from archived rescue history (not active on the Live GPS Map).
        </div>
      </div>
    </div>
  );
}
