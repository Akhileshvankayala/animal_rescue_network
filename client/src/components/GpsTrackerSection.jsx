import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { MapPin } from 'lucide-react';
import AnimalMap from './AnimalMap.jsx';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export default function GpsTrackerSection({ socket }) {
  const [animals, setAnimals] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [history, setHistory] = useState([]);

  const selectedAnimal = useMemo(
    () => animals.find((a) => a.deviceId === selectedId) || animals[0] || null,
    [animals, selectedId]
  );

  const fetchAnimals = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/api/animals`);
      if (res.ok) {
        const data = await res.json();
        setAnimals(data);
        if (data.length > 0 && !data.some((a) => a.deviceId === selectedId)) {
          setSelectedId(data[0].deviceId);
        }
      }
    } catch (err) {
      console.error('Failed to fetch live GPS locations:', err);
    }
  }, [selectedId]);

  const fetchHistory = useCallback(async (deviceId) => {
    if (!deviceId) return;
    try {
      const res = await fetch(`${API_URL}/api/animals/${deviceId}/history?limit=150`);
      if (res.ok) setHistory(await res.json());
    } catch (err) {
      console.error('Failed to fetch GPS trail:', err);
    }
  }, []);

  useEffect(() => {
    fetchAnimals();
  }, [fetchAnimals]);

  useEffect(() => {
    if (selectedAnimal?.deviceId) fetchHistory(selectedAnimal.deviceId);
  }, [selectedAnimal?.deviceId, fetchHistory]);

  useEffect(() => {
    if (!socket) return;

    const onLocationUpdate = (updated) => {
      setAnimals((prev) => {
        const idx = prev.findIndex((a) => a.deviceId === updated.deviceId);
        if (idx === -1) return [updated, ...prev];
        const copy = [...prev];
        copy[idx] = updated;
        return copy;
      });
      setHistory((prev) => {
        if (selectedAnimal && updated.deviceId !== selectedAnimal.deviceId) return prev;
        return [
          ...prev,
          {
            deviceId: updated.deviceId,
            lat: updated.lat,
            lng: updated.lng,
            speed: updated.speed,
            satellites: updated.satellites,
            recordedAt: updated.lastUpdated,
          },
        ].slice(-150);
      });
    };

    const onAnimalRegistered = (animal) => {
      setAnimals((prev) => {
        const idx = prev.findIndex((a) => a.deviceId === animal.deviceId);
        if (idx === -1) return [animal, ...prev];
        const copy = [...prev];
        copy[idx] = animal;
        return copy;
      });
    };

    const onHistoryCleared = ({ deviceId }) => {
      if (selectedAnimal && deviceId === selectedAnimal.deviceId) setHistory([]);
    };

    const onLocationRemoved = ({ deviceId }) => {
      setAnimals((prev) => prev.filter((a) => a.deviceId !== deviceId));
    };

    const onClearedAll = () => {
      setAnimals([]);
      setHistory([]);
    };

    socket.on('location:update', onLocationUpdate);
    socket.on('animal:registered', onAnimalRegistered);
    socket.on('history:cleared', onHistoryCleared);
    socket.on('location:removed', onLocationRemoved);
    socket.on('gps:cleared-all', onClearedAll);

    return () => {
      socket.off('location:update', onLocationUpdate);
      socket.off('animal:registered', onAnimalRegistered);
      socket.off('history:cleared', onHistoryCleared);
      socket.off('location:removed', onLocationRemoved);
      socket.off('gps:cleared-all', onClearedAll);
    };
  }, [socket, selectedAnimal]);

  async function handleClearHistory(deviceId) {
    await fetch(`${API_URL}/api/animals/${deviceId}/history`, { method: 'DELETE' });
  }

  return (
    <div style={{ display: 'grid', gap: '14px', width: '100%' }}>
      {/* Active Tracked Incidents / Animals Location Switcher */}
      {animals.length > 0 && (
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
          {animals.map((animal, idx) => {
            const isSelected = selectedAnimal?.deviceId === animal.deviceId;
            return (
              <button
                key={animal.deviceId}
                type="button"
                onClick={() => setSelectedId(animal.deviceId)}
                className={`neo-btn ${isSelected ? 'neo-btn-primary' : ''}`}
                style={{ padding: '8px 14px', fontSize: '0.85rem' }}
              >
                <MapPin size={15} />
                Incident {idx + 1}: {animal.animalName} ({animal.species})
              </button>
            );
          })}
        </div>
      )}

      {/* Map-Only Live View */}
      <div style={{ height: '72vh', minHeight: '500px', width: '100%' }}>
        <AnimalMap
          animals={animals}
          selectedAnimal={selectedAnimal}
          history={history}
          onSelectAnimal={setSelectedId}
          onClearHistory={handleClearHistory}
        />
      </div>
    </div>
  );
}
