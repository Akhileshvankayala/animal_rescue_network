const mongoose = require('mongoose');
const AnimalTag = require('./models/AnimalTag');
const LocationHistory = require('./models/LocationHistory');

const memoryTags = new Map();
const memoryHistory = new Map();

function isMongoReady() {
  return mongoose.connection.readyState === 1;
}

async function seedDefaultIfEmpty() {
  const defaultTag = {
    deviceId: 'TAG-001',
    animalName: 'Bruno',
    species: 'Dog',
    breedOrNotes: 'Golden Retriever Mix - Collar #1',
    lat: 12.971598,
    lng: 77.594566,
    satellites: 8,
    speed: 0,
    altitude: 920,
    source: 'seed',
    lastUpdated: new Date(),
  };

  if (isMongoReady()) {
    const count = await AnimalTag.countDocuments();
    if (count === 0) {
      await AnimalTag.create(defaultTag);
      await LocationHistory.create({
        deviceId: defaultTag.deviceId,
        lat: defaultTag.lat,
        lng: defaultTag.lng,
        speed: 0,
        satellites: defaultTag.satellites,
        recordedAt: new Date(),
      });
    }
    return;
  }

  if (memoryTags.size === 0) {
    memoryTags.set(defaultTag.deviceId, { ...defaultTag });
    memoryHistory.set(defaultTag.deviceId, [
      {
        deviceId: defaultTag.deviceId,
        lat: defaultTag.lat,
        lng: defaultTag.lng,
        speed: 0,
        satellites: defaultTag.satellites,
        recordedAt: new Date(),
      },
    ]);
  }
}

async function listAnimals() {
  if (isMongoReady()) {
    return AnimalTag.find().sort({ lastUpdated: -1 }).lean();
  }
  return Array.from(memoryTags.values()).sort(
    (a, b) => new Date(b.lastUpdated) - new Date(a.lastUpdated)
  );
}

async function getAnimal(deviceId) {
  const id = String(deviceId).trim().toUpperCase();
  if (isMongoReady()) {
    return AnimalTag.findOne({ deviceId: id }).lean();
  }
  return memoryTags.get(id) || null;
}

async function registerOrUpdateAnimal({ deviceId, animalName, species, breedOrNotes, lat, lng }) {
  const id = String(deviceId).trim().toUpperCase();
  const existing = await getAnimal(id);
  const nextLat = typeof lat === 'number' ? lat : existing?.lat ?? 12.971598;
  const nextLng = typeof lng === 'number' ? lng : existing?.lng ?? 77.594566;

  if (isMongoReady()) {
    return AnimalTag.findOneAndUpdate(
      { deviceId: id },
      {
        $set: {
          animalName: animalName || existing?.animalName || `Animal ${id}`,
          species: species || existing?.species || 'Dog',
          breedOrNotes: breedOrNotes ?? existing?.breedOrNotes ?? '',
          lat: nextLat,
          lng: nextLng,
          lastUpdated: new Date(),
        },
      },
      { new: true, upsert: true }
    ).lean();
  }

  const record = {
    ...(existing || {}),
    deviceId: id,
    animalName: animalName || existing?.animalName || `Animal ${id}`,
    species: species || existing?.species || 'Dog',
    breedOrNotes: breedOrNotes ?? existing?.breedOrNotes ?? '',
    lat: nextLat,
    lng: nextLng,
    satellites: existing?.satellites ?? 0,
    speed: existing?.speed ?? 0,
    altitude: existing?.altitude ?? 0,
    source: existing?.source || 'manual',
    lastUpdated: new Date(),
  };
  memoryTags.set(id, record);
  return record;
}

async function recordLocation({ deviceId, lat, lng, satellites = 0, speed = 0, altitude = 0, source = 'arduino-neo6m' }) {
  const id = String(deviceId || 'TAG-001').trim().toUpperCase();
  const now = new Date();

  if (isMongoReady()) {
    const updatedTag = await AnimalTag.findOneAndUpdate(
      { deviceId: id },
      {
        $set: {
          lat,
          lng,
          satellites,
          speed,
          altitude,
          source,
          lastUpdated: now,
        },
        $setOnInsert: {
          animalName: `Animal ${id}`,
          species: 'Dog',
        },
      },
      { new: true, upsert: true }
    ).lean();

    await LocationHistory.create({
      deviceId: id,
      lat,
      lng,
      speed,
      satellites,
      recordedAt: now,
    });

    return updatedTag;
  }

  const existing = memoryTags.get(id);
  const updatedTag = {
    deviceId: id,
    animalName: existing?.animalName || `Animal ${id}`,
    species: existing?.species || 'Dog',
    breedOrNotes: existing?.breedOrNotes || '',
    lat,
    lng,
    satellites,
    speed,
    altitude,
    source,
    lastUpdated: now,
  };
  memoryTags.set(id, updatedTag);

  const hist = memoryHistory.get(id) || [];
  hist.push({ deviceId: id, lat, lng, speed, satellites, recordedAt: now });
  if (hist.length > 500) hist.shift();
  memoryHistory.set(id, hist);

  return updatedTag;
}

async function getLocationHistory(deviceId, limit = 100) {
  const id = String(deviceId).trim().toUpperCase();
  if (isMongoReady()) {
    const docs = await LocationHistory.find({ deviceId: id })
      .sort({ recordedAt: -1 })
      .limit(limit)
      .lean();
    return docs.reverse();
  }
  const hist = memoryHistory.get(id) || [];
  return hist.slice(-limit);
}

async function clearLocationHistory(deviceId) {
  const id = String(deviceId).trim().toUpperCase();
  if (isMongoReady()) {
    await LocationHistory.deleteMany({ deviceId: id });
    return;
  }
  memoryHistory.set(id, []);
}

async function removeAnimalTag(deviceId) {
  if (!deviceId) return;
  const id = String(deviceId).trim().toUpperCase();
  if (isMongoReady()) {
    await AnimalTag.deleteOne({ deviceId: id });
    await LocationHistory.deleteMany({ deviceId: id });
    return;
  }
  memoryTags.delete(id);
  memoryHistory.delete(id);
}

async function clearAllAnimalTags() {
  if (isMongoReady()) {
    await AnimalTag.deleteMany({});
    await LocationHistory.deleteMany({});
    return;
  }
  memoryTags.clear();
  memoryHistory.clear();
}

module.exports = {
  isMongoReady,
  seedDefaultIfEmpty,
  listAnimals,
  getAnimal,
  registerOrUpdateAnimal,
  recordLocation,
  getLocationHistory,
  clearLocationHistory,
  removeAnimalTag,
  clearAllAnimalTags,
};
