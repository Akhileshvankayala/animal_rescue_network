import React, { useEffect, useState } from 'react';
import {
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  useMap,
} from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Building2, Compass, Layers, Navigation, Trash2 } from 'lucide-react';
import { HYDERABAD_HOSPITALS } from '../data/hyderabadHospitals.js';

const DEFAULT_CENTER = [17.3969711, 78.488436];

const MAP_LAYERS = {
  hybrid: {
    label: 'Hybrid',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    overlayUrl:
      'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri',
  },
  street: {
    label: 'Street',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
  },
  voyager: {
    label: 'Clean',
    url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
    attribution: '&copy; OpenStreetMap &copy; CARTO',
  },
  satellite: {
    label: 'Satellite',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri',
  },
};

function createAnimalIcon(animalName, isSelected) {
  const fill = isSelected ? '#10b981' : '#38bdf8';
  const pulseRing = isSelected
    ? `<circle cx="21" cy="46" r="10" fill="${fill}" fill-opacity="0.28"><animate attributeName="r" from="6" to="16" dur="1.6s" repeatCount="indefinite"/><animate attributeName="opacity" from="0.7" to="0" dur="1.6s" repeatCount="indefinite"/></circle>`
    : '';

  const html = `
    <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);">
      <div style="background:rgba(15,23,42,0.9);color:#f8fafc;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700;border:1px solid ${fill};white-space:nowrap;margin-bottom:3px;box-shadow:0 2px 6px rgba(0,0,0,0.4);">
        ${animalName}
      </div>
      <svg xmlns="http://www.w3.org/2000/svg" width="42" height="54" viewBox="0 0 42 54">
        ${pulseRing}
        <path d="M21 2C11.6 2 4 9.6 4 19c0 12.4 17 29 17 29s17-16.6 17-29C38 9.6 30.4 2 21 2z" fill="${fill}" stroke="#0f172a" stroke-width="2.5"/>
        <circle cx="21" cy="19" r="7.5" fill="#ffffff"/>
        <circle cx="21" cy="19" r="3.5" fill="${fill}"/>
      </svg>
    </div>
  `;

  return L.divIcon({
    className: 'animal-custom-marker',
    html,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
    popupAnchor: [0, -52],
  });
}

function createHospitalIcon() {
  const html = `
    <div style="transform:translate(-50%,-50%);width:28px;height:28px;border-radius:8px;background:#7c3aed;border:2px solid #111315;box-shadow:2px 2px 0 #111315;display:grid;place-items:center;color:#ffffff;font-weight:900;font-size:16px;line-height:1;">
      +
    </div>
  `;
  return L.divIcon({
    className: 'animal-custom-marker',
    html,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
    popupAnchor: [0, -14],
  });
}

function MapController({ selectedAnimal, autoFollow, centerTrigger }) {
  const map = useMap();

  useEffect(() => {
    if (autoFollow && selectedAnimal) {
      map.panTo([selectedAnimal.lat, selectedAnimal.lng], { animate: true });
    }
  }, [autoFollow, selectedAnimal?.lat, selectedAnimal?.lng, selectedAnimal?.deviceId, map]);

  useEffect(() => {
    if (centerTrigger > 0 && selectedAnimal) {
      map.setView([selectedAnimal.lat, selectedAnimal.lng], 18, { animate: true });
    }
  }, [centerTrigger, selectedAnimal, map]);

  return null;
}

export default function AnimalMap({
  animals,
  selectedAnimal,
  history,
  onSelectAnimal,
  onClearHistory,
}) {
  const [layerKey, setLayerKey] = useState('satellite');
  const [autoFollow, setAutoFollow] = useState(true);
  const [showHospitals, setShowHospitals] = useState(true);
  const [centerTrigger, setCenterTrigger] = useState(0);

  const activeLayer = MAP_LAYERS[layerKey];
  const center = selectedAnimal
    ? [selectedAnimal.lat, selectedAnimal.lng]
    : DEFAULT_CENTER;
  const trailPositions = history.map((pt) => [pt.lat, pt.lng]);

  return (
    <div className="map-pane">
      <div className="map-overlay-controls">
        {Object.entries(MAP_LAYERS).map(([key, cfg]) => (
          <button
            key={key}
            type="button"
            className={`map-chip ${layerKey === key ? 'active' : ''}`}
            onClick={() => setLayerKey(key)}
          >
            {key === 'hybrid' && <Layers size={14} />}
            {cfg.label}
          </button>
        ))}

        <button
          type="button"
          className={`map-chip ${autoFollow ? 'active' : ''}`}
          onClick={() => setAutoFollow((v) => !v)}
        >
          <Navigation size={14} /> Auto-Follow: {autoFollow ? 'ON' : 'OFF'}
        </button>

        <button
          type="button"
          className={`map-chip ${showHospitals ? 'active' : ''}`}
          onClick={() => setShowHospitals((v) => !v)}
        >
          <Building2 size={14} /> Vet Hospitals ({HYDERABAD_HOSPITALS.length})
        </button>

        {selectedAnimal && (
          <>
            <button
              type="button"
              className="map-chip"
              onClick={() => setCenterTrigger((n) => n + 1)}
            >
              <Compass size={14} /> Center &amp; Zoom
            </button>
            <button
              type="button"
              className="map-chip"
              onClick={() => onClearHistory(selectedAnimal.deviceId)}
            >
              <Trash2 size={14} /> Clear Trail
            </button>
          </>
        )}
      </div>

      <MapContainer
        center={center}
        zoom={18}
        maxZoom={20}
        zoomControl={false}
        style={{ width: '100%', height: '100%' }}
      >
        <TileLayer
          key={layerKey}
          url={activeLayer.url}
          attribution={activeLayer.attribution}
          maxZoom={20}
        />
        {activeLayer.overlayUrl && (
          <TileLayer
            key={`${layerKey}-overlay`}
            url={activeLayer.overlayUrl}
            maxZoom={20}
          />
        )}

        <MapController
          selectedAnimal={selectedAnimal}
          autoFollow={autoFollow}
          centerTrigger={centerTrigger}
        />

        {trailPositions.length > 1 && (
          <Polyline
            positions={trailPositions}
            pathOptions={{
              color: '#10b981',
              weight: 4,
              opacity: 0.85,
            }}
          />
        )}

        {showHospitals &&
          HYDERABAD_HOSPITALS.map((hosp) => (
            <Marker
              key={hosp.id}
              position={[hosp.lat, hosp.lng]}
              icon={createHospitalIcon()}
            >
              <Popup>
                <div style={{ color: '#0f172a', minWidth: '175px', lineHeight: 1.45 }}>
                  <div style={{ fontWeight: 700, fontSize: '13px', color: '#6d28d9' }}>
                    {hosp.name}
                  </div>
                  <div style={{ fontSize: '12px', color: '#475569', marginBottom: '4px' }}>
                    Area: <strong>{hosp.area}</strong>
                  </div>
                  <div style={{ fontSize: '11px', fontFamily: 'monospace' }}>
                    {hosp.lat.toFixed(6)}, {hosp.lng.toFixed(6)}
                  </div>
                </div>
              </Popup>
            </Marker>
          ))}

        {animals.map((animal) => {
          const isSelected = selectedAnimal?.deviceId === animal.deviceId;
          return (
            <Marker
              key={animal.deviceId}
              position={[animal.lat, animal.lng]}
              icon={createAnimalIcon(animal.animalName, isSelected)}
              eventHandlers={{
                click: () => onSelectAnimal(animal.deviceId),
              }}
            >
              <Popup>
                <div style={{ color: '#0f172a', minWidth: '185px', lineHeight: 1.45 }}>
                  <div style={{ fontWeight: 700, fontSize: '14px' }}>
                    {animal.animalName} ({animal.species})
                  </div>
                  <div style={{ fontSize: '12px', color: '#475569', marginBottom: '6px' }}>
                    Neck Tag: <strong>{animal.deviceId}</strong>
                  </div>
                  <div style={{ fontSize: '12px', fontFamily: 'monospace' }}>
                    Lat: {animal.lat.toFixed(6)}
                    <br />
                    Lng: {animal.lng.toFixed(6)}
                  </div>
                  <div style={{ fontSize: '11px', color: '#475569', marginTop: '6px' }}>
                    Speed: {animal.speed ?? 0} km/h | Sats: {animal.satellites ?? 0}
                    <br />
                    Updated: {new Date(animal.lastUpdated).toLocaleTimeString()}
                  </div>
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>
    </div>
  );
}
