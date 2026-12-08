const express = require('express');
const store = require('../store');
const simulator = require('../simulator');
const { requireAuth } = require('../middleware/auth');

function createLocationRouter(io) {
  const router = express.Router();

  router.get('/health', async (_req, res) => {
    const animals = await store.listAnimals();
    res.json({
      ok: true,
      storage: store.isMongoReady() ? 'mongodb' : 'in-memory',
      database: 'animal_rescue',
      gpsActive: animals.length > 0,
      trackedCount: animals.length,
      simulator: simulator.getSimulatorStatus(),
    });
  });

  router.get('/animals', async (_req, res) => {
    try {
      const animals = await store.listAnimals();
      res.json(animals);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post('/animals', requireAuth, async (req, res) => {
    try {
      if (req.user.role !== 'organization') {
        return res.status(403).json({
          error: 'Only an organization member can add animal tracking information',
        });
      }
      const { deviceId, animalName, species, breedOrNotes, lat, lng } = req.body;
      if (!deviceId || !animalName) {
        return res.status(400).json({ error: 'deviceId and animalName are required' });
      }
      const animal = await store.registerOrUpdateAnimal({
        deviceId,
        animalName,
        species,
        breedOrNotes,
        lat: lat !== undefined ? Number(lat) : undefined,
        lng: lng !== undefined ? Number(lng) : undefined,
      });
      io.emit('animal:registered', animal);
      res.status(201).json(animal);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.get('/animals/:deviceId/history', async (req, res) => {
    try {
      const limit = Math.min(Number(req.query.limit) || 100, 500);
      const history = await store.getLocationHistory(req.params.deviceId, limit);
      res.json(history);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.delete('/animals/:deviceId/history', async (req, res) => {
    try {
      await store.clearLocationHistory(req.params.deviceId);
      io.emit('history:cleared', { deviceId: req.params.deviceId.toUpperCase() });
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  async function ingestCoordinates(raw, res) {
    try {
      const deviceId = raw.deviceId || raw.id || 'TAG-001';
      const rawLat = raw.lat ?? raw.latitude ?? raw.x;
      const rawLng = raw.lng ?? raw.lon ?? raw.longitude ?? raw.y;

      const parsedLat = Number(rawLat);
      const parsedLng = Number(rawLng);

      if (
        !Number.isFinite(parsedLat) ||
        !Number.isFinite(parsedLng) ||
        parsedLat < -90 ||
        parsedLat > 90 ||
        parsedLng < -180 ||
        parsedLng > 180 ||
        (parsedLat === 0 && parsedLng === 0)
      ) {
        return res.status(400).json({
          error:
            'Valid non-zero lat (-90..90) and lng (-180..180) are required',
        });
      }

      const source = raw.source || 'esp32-sim800l';
      const updated = await store.recordLocation({
        deviceId,
        lat: parsedLat,
        lng: parsedLng,
        satellites: Number(raw.satellites ?? raw.sats) || 0,
        speed: Number(raw.speed) || 0,
        altitude: Number(raw.altitude ?? raw.alt) || 0,
        source,
      });

      console.log(
        `[GPS IN] ${updated.deviceId} -> ${updated.lat.toFixed(6)}, ${updated.lng.toFixed(6)} (${source})`
      );
      io.emit('location:update', updated);
      res.status(201).json(updated);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }

  /**
   * Main GPS coordinate ingestion endpoints (POST JSON/form or GET query params).
   * Ready for ESP32 + NEO-6M + SIM800L, Arduino Serial Bridge, or manual tests.
   */
  router.post('/locations', (req, res) => ingestCoordinates(req.body || {}, res));
  router.get('/locations', (req, res) => ingestCoordinates(req.query || {}, res));

  router.post('/simulate/start', (req, res) => {
    const { deviceId = 'TAG-001', intervalMs = 2000 } = req.body || {};
    const status = simulator.startSimulator(io, deviceId, Number(intervalMs) || 2000);
    io.emit('simulator:status', status);
    res.json(status);
  });

  router.post('/simulate/stop', (_req, res) => {
    const status = simulator.stopSimulator();
    io.emit('simulator:status', status);
    res.json(status);
  });

  router.post('/simulate/step', async (req, res) => {
    try {
      const { deviceId = 'TAG-001' } = req.body || {};
      const updated = await simulator.stepSimulation(io, deviceId);
      res.json(updated);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  return router;
}

module.exports = createLocationRouter;
