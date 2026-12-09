const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('./models/User');
const Incident = require('./models/Incident');

const memoryUsers = new Map();
const memoryIncidents = new Map();
let memoryIncidentCounter = 1;

function isMongoReady() {
  return mongoose.connection.readyState === 1;
}

function sanitizeUser(u) {
  if (!u) return null;
  const obj = u.toObject ? u.toObject() : { ...u };
  delete obj.passwordHash;
  obj.id = String(obj._id || obj.id);
  return obj;
}

async function seedDemoUsersAndIncidents() {
  const passwordHash = await bcrypt.hash('rescue123', 10);
  const demoUsers = [
    {
      name: 'Command Admin',
      email: 'admin@animalrescue.org',
      passwordHash,
      role: 'admin',
      phone: '+91 98000 00001',
      trainingCompleted: true,
    },
    {
      name: 'Aarav (New Volunteer)',
      email: 'newvol@animalrescue.org',
      passwordHash,
      role: 'volunteer',
      phone: '+91 98000 00002',
      trainingCompleted: false,
    },
    {
      name: 'Rohan (Volunteer)',
      email: 'volunteer@animalrescue.org',
      passwordHash,
      role: 'volunteer',
      phone: '+91 98000 00003',
      trainingCompleted: true,
    },
    {
      name: 'Priya (Volunteer)',
      email: 'priya@animalrescue.org',
      passwordHash,
      role: 'volunteer',
      phone: '+91 98000 00004',
      trainingCompleted: true,
    },
    {
      name: 'Vikram (Org Rescue)',
      email: 'org@animalrescue.org',
      passwordHash,
      role: 'organization',
      phone: '+91 98000 00005',
      trainingCompleted: true,
    },
    {
      name: 'Dr. Meera',
      email: 'vet@animalrescue.org',
      passwordHash,
      role: 'hospital',
      phone: '+91 98000 00006',
      trainingCompleted: true,
      hospitalName: 'Paws & Claws Veterinary Hospital',
      hospitalAddress: 'MG Road, Bengaluru',
    },
    {
      name: 'Dr. Kabir',
      email: 'carevet@animalrescue.org',
      passwordHash,
      role: 'hospital',
      phone: '+91 98000 00007',
      trainingCompleted: true,
      hospitalName: 'City Emergency Animal Clinic',
      hospitalAddress: 'Indiranagar, Bengaluru',
    },
  ];

  if (isMongoReady()) {
    for (const u of demoUsers) {
      await User.updateOne(
        { email: u.email },
        { $setOnInsert: u },
        { upsert: true }
      );
    }
    const incCount = await Incident.countDocuments();
    if (incCount === 0) {
      await Incident.create({
        animalType: 'Dog',
        severity: 'Critical',
        description: 'Stray dog hit near Cubbon Park Gate 2, unable to stand.',
        lat: 12.9763,
        lng: 77.5929,
        locationAddress: 'Cubbon Park Gate 2, Bengaluru',
        reportedBy: { userId: 'seed', name: 'Rohan (Volunteer)' },
        status: 'REPORTED',
        timeline: [
          {
            status: 'REPORTED',
            message: 'Accident reported by Rohan (Volunteer)',
            actorName: 'Rohan (Volunteer)',
            actorRole: 'volunteer',
            timestamp: new Date(),
          },
        ],
      });
    }
    return;
  }

  if (memoryUsers.size === 0) {
    demoUsers.forEach((u, idx) => {
      const id = `usr-${idx + 1}`;
      memoryUsers.set(u.email, { ...u, _id: id, id });
    });
    const incId = `inc-${memoryIncidentCounter++}`;
    memoryIncidents.set(incId, {
      _id: incId,
      id: incId,
      animalType: 'Dog',
      severity: 'Critical',
      description: 'Stray dog hit near Cubbon Park Gate 2, unable to stand.',
      lat: 12.9763,
      lng: 77.5929,
      locationAddress: 'Cubbon Park Gate 2, Bengaluru',
      reportedBy: { userId: 'usr-3', name: 'Rohan (Volunteer)' },
      status: 'REPORTED',
      outcomeNotes: '',
      timeline: [
        {
          status: 'REPORTED',
          message: 'Accident reported by Rohan (Volunteer)',
          actorName: 'Rohan (Volunteer)',
          actorRole: 'volunteer',
          timestamp: new Date(),
        },
      ],
      createdAt: new Date(),
    });
  }
}

async function findUserByEmail(email) {
  const normalized = String(email).trim().toLowerCase();
  if (isMongoReady()) {
    return User.findOne({ email: normalized });
  }
  return memoryUsers.get(normalized) || null;
}

async function findUserById(id) {
  if (isMongoReady()) {
    return User.findById(id);
  }
  for (const u of memoryUsers.values()) {
    if (String(u._id) === String(id)) return u;
  }
  return null;
}

async function createUser({ name, email, password, role, phone, hospitalName, hospitalAddress }) {
  const normalized = String(email).trim().toLowerCase();
  const passwordHash = await bcrypt.hash(password, 10);
  const trainingCompleted = role !== 'volunteer';

  if (isMongoReady()) {
    const user = await User.create({
      name,
      email: normalized,
      passwordHash,
      role,
      phone: phone || '',
      trainingCompleted,
      hospitalName: hospitalName || '',
      hospitalAddress: hospitalAddress || '',
    });
    return sanitizeUser(user);
  }

  const id = `usr-${memoryUsers.size + 1}`;
  const user = {
    _id: id,
    id,
    name,
    email: normalized,
    passwordHash,
    role,
    phone: phone || '',
    trainingCompleted,
    hospitalName: hospitalName || '',
    hospitalAddress: hospitalAddress || '',
    createdAt: new Date(),
  };
  memoryUsers.set(normalized, user);
  return sanitizeUser(user);
}

async function completeTraining(userId) {
  if (isMongoReady()) {
    const user = await User.findByIdAndUpdate(
      userId,
      { $set: { trainingCompleted: true } },
      { new: true }
    );
    return sanitizeUser(user);
  }
  const user = await findUserById(userId);
  if (!user) return null;
  user.trainingCompleted = true;
  return sanitizeUser(user);
}

async function listUsersByRole(role) {
  if (isMongoReady()) {
    const users = await User.find({ role }).select('-passwordHash').lean();
    return users.map((u) => ({ ...u, id: String(u._id) }));
  }
  return Array.from(memoryUsers.values())
    .filter((u) => u.role === role)
    .map(sanitizeUser);
}

async function listIncidents() {
  if (isMongoReady()) {
    const docs = await Incident.find().sort({ createdAt: -1 }).lean();
    return docs.map((d) => ({ ...d, id: String(d._id) }));
  }
  return Array.from(memoryIncidents.values()).sort(
    (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
  );
}

async function createIncident(data) {
  if (isMongoReady()) {
    const doc = await Incident.create(data);
    const obj = doc.toObject();
    return { ...obj, id: String(obj._id) };
  }
  const id = `inc-${memoryIncidentCounter++}`;
  const doc = { ...data, _id: id, id, createdAt: new Date() };
  memoryIncidents.set(id, doc);
  return doc;
}

async function updateIncident(id, updater) {
  if (isMongoReady()) {
    const doc = await Incident.findById(id);
    if (!doc) return null;
    updater(doc);
    await doc.save();
    const obj = doc.toObject();
    return { ...obj, id: String(obj._id) };
  }
  const doc = memoryIncidents.get(String(id));
  if (!doc) return null;
  updater(doc);
  return doc;
}

async function stopAllActiveTracking(actorName) {
  const updatedList = [];
  if (isMongoReady()) {
    const activeDocs = await Incident.find({ trackingActive: true });
    for (const doc of activeDocs) {
      doc.trackingActive = false;
      doc.timeline.push({
        status: doc.status,
        message: `Admin ${actorName} turned off all live GPS tracking.`,
        actorName,
        actorRole: 'admin',
        timestamp: new Date(),
      });
      await doc.save();
      const obj = doc.toObject();
      updatedList.push({ ...obj, id: String(obj._id) });
    }
    return updatedList;
  }

  for (const doc of memoryIncidents.values()) {
    if (doc.trackingActive) {
      doc.trackingActive = false;
      doc.timeline.push({
        status: doc.status,
        message: `Admin ${actorName} turned off all live GPS tracking.`,
        actorName,
        actorRole: 'admin',
        timestamp: new Date(),
      });
      updatedList.push(doc);
    }
  }
  return updatedList;
}

module.exports = {
  sanitizeUser,
  seedDemoUsersAndIncidents,
  findUserByEmail,
  findUserById,
  createUser,
  completeTraining,
  listUsersByRole,
  listIncidents,
  createIncident,
  updateIncident,
  stopAllActiveTracking,
};
