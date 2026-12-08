const store = require('./store');

let simInterval = null;
let simDeviceId = 'TAG-001';
let simBearing = 0;

function isSimulatorRunning() {
  return simInterval !== null;
}

function getSimulatorStatus() {
  return {
    running: isSimulatorRunning(),
    deviceId: simDeviceId,
  };
}

async function stepSimulation(io, deviceId = simDeviceId) {
  const animal = await store.getAnimal(deviceId);
  const currentLat = animal?.lat ?? 12.971598;
  const currentLng = animal?.lng ?? 77.594566;

  // Smooth wandering walk (~5-12 meters per step)
  simBearing += (Math.random() - 0.5) * 0.9;
  const stepMeters = 0.00007 + Math.random() * 0.00005;
  const nextLat = Number((currentLat + Math.cos(simBearing) * stepMeters).toFixed(6));
  const nextLng = Number((currentLng + Math.sin(simBearing) * stepMeters).toFixed(6));
  const speed = Number((2.5 + Math.random() * 4.5).toFixed(2));
  const satellites = 7 + Math.floor(Math.random() * 4);

  const updated = await store.recordLocation({
    deviceId,
    lat: nextLat,
    lng: nextLng,
    satellites,
    speed,
    altitude: animal?.altitude ?? 920,
    source: 'simulator',
  });

  if (io) {
    io.emit('location:update', updated);
  }
  return updated;
}

function startSimulator(io, deviceId = 'TAG-001', intervalMs = 2000) {
  stopSimulator();
  simDeviceId = String(deviceId).trim().toUpperCase();
  simInterval = setInterval(() => {
    stepSimulation(io, simDeviceId).catch((err) => {
      console.error('[Simulator] Error:', err.message);
    });
  }, intervalMs);

  // Trigger an immediate first step
  stepSimulation(io, simDeviceId).catch(() => {});
  return getSimulatorStatus();
}

function stopSimulator() {
  if (simInterval) {
    clearInterval(simInterval);
    simInterval = null;
  }
  return getSimulatorStatus();
}

module.exports = {
  isSimulatorRunning,
  getSimulatorStatus,
  startSimulator,
  stopSimulator,
  stepSimulation,
};
