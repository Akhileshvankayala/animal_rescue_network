const express = require('express');
const jwt = require('jsonwebtoken');
const rescueStore = require('../rescueStore');
const store = require('../store');
const simulator = require('../simulator');
const { requireAuth } = require('../middleware/auth');

const JWT_SECRET = process.env.JWT_SECRET || 'animal-rescue-network-dev-secret';

function tryGetUser(req) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return null;
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (_err) {
    return null;
  }
}

function createRescueRouter(io) {
  const router = express.Router();

  router.get('/', async (_req, res) => {
    try {
      const incidents = await rescueStore.listIncidents();
      res.json(incidents);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Citizen (no login required) or logged-in member reports an animal accident -> broadcasts to all volunteers & organization members
  router.post('/', async (req, res) => {
    try {
      const authUser = tryGetUser(req);
      const {
        animalType = 'Dog',
        severity = 'Urgent',
        description,
        lat,
        lng,
        locationAddress = '',
        reporterPhone = '',
        reporterName = '',
      } = req.body;

      const actorName = authUser?.name || reporterName.trim() || 'Citizen Reporter';
      const actorId = authUser?.id || 'citizen';
      const actorRole = authUser?.role || 'citizen';

      const parsedLat = Number(lat);
      const parsedLng = Number(lng);
      if (
        !description ||
        !reporterPhone.trim() ||
        !Number.isFinite(parsedLat) ||
        !Number.isFinite(parsedLng)
      ) {
        return res.status(400).json({
          error: 'description, reporterPhone, lat, and lng are required',
        });
      }

      const incident = await rescueStore.createIncident({
        animalType,
        severity,
        description,
        lat: parsedLat,
        lng: parsedLng,
        locationAddress,
        reporterPhone: reporterPhone.trim(),
        reportedBy: { userId: actorId, name: actorName },
        status: 'REPORTED',
        outcomeNotes: '',
        timeline: [
          {
            status: 'REPORTED',
            message: `Accident reported by ${actorName} (Phone: ${reporterPhone.trim()})`,
            actorName,
            actorRole,
            timestamp: new Date(),
          },
        ],
      });

      io.emit('incident:created', incident);
      io.emit('network:alert', {
        type: 'NEW_ACCIDENT',
        incidentId: incident.id,
        message: `URGENT: ${actorName} reported an injured ${animalType} (${severity}). Call ${reporterPhone.trim()} for exact details.`,
        timestamp: new Date(),
      });

      res.status(201).json(incident);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Volunteer accepts an emergency alert -> notifies all volunteers
  router.post('/:id/accept', requireAuth, async (req, res) => {
    try {
      const updated = await rescueStore.updateIncident(req.params.id, (doc) => {
        doc.acceptedBy = {
          userId: req.user.id,
          name: req.user.name,
          acceptedAt: new Date(),
        };
        if (doc.status === 'REPORTED') {
          doc.status = 'VOLUNTEER_ACCEPTED';
        }
        doc.timeline.push({
          status: 'VOLUNTEER_ACCEPTED',
          message: `${req.user.name} has accepted this request and is on the way to the location.`,
          actorName: req.user.name,
          actorRole: req.user.role,
          timestamp: new Date(),
        });
      });

      if (!updated) {
        return res.status(404).json({ error: 'Incident not found' });
      }

      io.emit('incident:updated', updated);
      io.emit('network:alert', {
        type: 'VOLUNTEER_ON_THE_WAY',
        incidentId: updated.id,
        message: `${req.user.name} has accepted the request and is on the way to the location.`,
        timestamp: new Date(),
      });

      res.json(updated);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Volunteer checkpoint updates: Reached Location / First Aid Done (Waiting for Organization)
  router.post('/:id/volunteer-progress', requireAuth, async (req, res) => {
    try {
      const { stage } = req.body;
      const messages = {
        VOLUNTEER_REACHED: `${req.user.name} has reached the animal's location.`,
        FIRST_AID_DONE: `${req.user.name} completed first aid and is waiting for the organization member.`,
      };
      if (!messages[stage]) {
        return res.status(400).json({ error: 'Invalid volunteer stage' });
      }

      const updated = await rescueStore.updateIncident(req.params.id, (doc) => {
        doc.status = stage;
        doc.timeline.push({
          status: stage,
          message: messages[stage],
          actorName: req.user.name,
          actorRole: req.user.role,
          timestamp: new Date(),
        });
      });
      if (!updated) return res.status(404).json({ error: 'Incident not found' });

      io.emit('incident:updated', updated);
      io.emit('network:alert', {
        type: stage,
        incidentId: updated.id,
        message: messages[stage],
        timestamp: new Date(),
      });

      res.json(updated);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Organization Member checkpoint updates: Heading to Location / Reached Location
  router.post('/:id/org-progress', requireAuth, async (req, res) => {
    try {
      const { stage } = req.body;
      const messages = {
        ORG_HEADING: `Organization member ${req.user.name} is heading in that direction.`,
        ORG_REACHED: `Organization member ${req.user.name} has reached the location.`,
      };
      if (!messages[stage]) {
        return res.status(400).json({ error: 'Invalid organization stage' });
      }

      const updated = await rescueStore.updateIncident(req.params.id, (doc) => {
        doc.status = stage;
        doc.timeline.push({
          status: stage,
          message: messages[stage],
          actorName: req.user.name,
          actorRole: req.user.role,
          timestamp: new Date(),
        });
      });
      if (!updated) return res.status(404).json({ error: 'Incident not found' });

      io.emit('incident:updated', updated);
      io.emit('network:alert', {
        type: stage,
        incidentId: updated.id,
        message: messages[stage],
        timestamp: new Date(),
      });

      res.json(updated);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Organization Member accepts the alert -> notifies everyone they are coming to the location
  router.post('/:id/org-accept', requireAuth, async (req, res) => {
    try {
      const updated = await rescueStore.updateIncident(req.params.id, (doc) => {
        doc.assignedOrgMember = {
          userId: req.user.id,
          name: req.user.name,
          assignedAt: new Date(),
        };
        if (['REPORTED', 'VOLUNTEER_ACCEPTED'].includes(doc.status)) {
          doc.status = 'ORG_ACCEPTED';
        }
        doc.timeline.push({
          status: 'ORG_ACCEPTED',
          message: `Organization member ${req.user.name} accepted and is coming to the location.`,
          actorName: req.user.name,
          actorRole: req.user.role,
          timestamp: new Date(),
        });
      });

      if (!updated) {
        return res.status(404).json({ error: 'Incident not found' });
      }

      io.emit('incident:updated', updated);
      io.emit('network:alert', {
        type: 'ORG_COMING',
        incidentId: updated.id,
        message: `Organization member ${req.user.name} accepted and is coming to the location.`,
        timestamp: new Date(),
      });

      res.json(updated);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Organization Member arrives, secures the animal from volunteer, and starts mobile GPS tracking
  router.post('/:id/start-tracking', requireAuth, async (req, res) => {
    try {
      const { lat, lng, handoffNote = '' } = req.body;
      const parsedLat = Number(lat);
      const parsedLng = Number(lng);

      if (
        !Number.isFinite(parsedLat) ||
        !Number.isFinite(parsedLng) ||
        (parsedLat === 0 && parsedLng === 0)
      ) {
        return res.status(400).json({
          error: 'Valid mobile GPS lat and lng are required to start tracking',
        });
      }

      const deviceId = `RESCUE-${String(req.params.id).slice(-5).toUpperCase()}`;

      const updated = await rescueStore.updateIncident(req.params.id, (doc) => {
        doc.assignedOrgMember = {
          userId: req.user.id,
          name: req.user.name,
          assignedAt: doc.assignedOrgMember?.assignedAt || new Date(),
        };
        doc.trackingActive = true;
        doc.trackingDeviceId = deviceId;
        doc.securedAt = new Date();
        doc.handoffNote = handoffNote;
        doc.status = 'ANIMAL_SECURED_TRACKING';
        doc.timeline.push({
          status: 'ANIMAL_SECURED_TRACKING',
          message: `${req.user.name} reached the location, secured the ${doc.animalType} (taking over from volunteer), and started live mobile GPS tracking.${handoffNote ? ` Note: ${handoffNote}` : ''}`,
          actorName: req.user.name,
          actorRole: req.user.role,
          timestamp: new Date(),
        });
      });

      if (!updated) {
        return res.status(404).json({ error: 'Incident not found' });
      }

      await store.registerOrUpdateAnimal({
        deviceId,
        animalName: `${updated.animalType} (${req.user.name})`,
        species: ['Dog', 'Cat', 'Cow'].includes(updated.animalType) ? updated.animalType : 'Other',
        breedOrNotes: updated.description,
        lat: parsedLat,
        lng: parsedLng,
      });

      const liveTag = await store.recordLocation({
        deviceId,
        lat: parsedLat,
        lng: parsedLng,
        satellites: 10,
        speed: 0,
        source: 'org-mobile-gps',
      });

      io.emit('location:update', liveTag);
      io.emit('incident:updated', updated);
      io.emit('network:alert', {
        type: 'TRACKING_STARTED',
        incidentId: updated.id,
        message: `${req.user.name} arrived, secured the ${updated.animalType}, and started live GPS tracking!`,
        timestamp: new Date(),
      });

      res.json({ incident: updated, trackingTag: liveTag });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Stop live mobile GPS tracking for an incident
  router.post('/:id/stop-tracking', requireAuth, async (req, res) => {
    try {
      let stoppedDeviceId = '';
      const updated = await rescueStore.updateIncident(req.params.id, (doc) => {
        stoppedDeviceId = doc.trackingDeviceId || '';
        doc.trackingActive = false;
        doc.timeline.push({
          status: doc.status,
          message: `${req.user.name} stopped mobile GPS tracking.`,
          actorName: req.user.name,
          actorRole: req.user.role,
          timestamp: new Date(),
        });
      });
      if (!updated) return res.status(404).json({ error: 'Incident not found' });

      if (stoppedDeviceId) {
        await store.removeAnimalTag(stoppedDeviceId);
        io.emit('location:removed', { deviceId: stoppedDeviceId });
      }
      const remaining = await store.listAnimals();
      io.emit('gps:status', { gpsActive: remaining.length > 0 });
      io.emit('incident:updated', updated);
      res.json(updated);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Admin power: Turn off all live GPS tracking across the entire network
  router.post('/admin/stop-all-gps', requireAuth, async (req, res) => {
    try {
      if (req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Only Admin can turn off all live GPS tracking' });
      }

      simulator.stopSimulator();
      await store.clearAllAnimalTags();
      const updatedIncidents = await rescueStore.stopAllActiveTracking(req.user.name);

      for (const inc of updatedIncidents) {
        io.emit('incident:updated', inc);
      }

      io.emit('gps:cleared-all');
      io.emit('gps:status', { gpsActive: false });
      io.emit('network:alert', {
        type: 'ADMIN_STOPPED_ALL_GPS',
        message: `Admin ${req.user.name} turned off all live GPS tracking.`,
        timestamp: new Date(),
      });

      res.json({ ok: true, gpsActive: false, stoppedCount: updatedIncidents.length });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Admin dispatches an Organization Member to carry the animal
  router.post('/:id/dispatch', requireAuth, async (req, res) => {
    try {
      if (req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Only Admin can dispatch organization members' });
      }
      const { orgMemberId, orgMemberName } = req.body;
      if (!orgMemberId || !orgMemberName) {
        return res.status(400).json({ error: 'orgMemberId and orgMemberName are required' });
      }

      const updated = await rescueStore.updateIncident(req.params.id, (doc) => {
        doc.assignedOrgMember = {
          userId: orgMemberId,
          name: orgMemberName,
          assignedAt: new Date(),
        };
        doc.status = 'ORG_DISPATCHED';
        doc.timeline.push({
          status: 'ORG_DISPATCHED',
          message: `Admin dispatched ${orgMemberName} to transport the animal.`,
          actorName: req.user.name,
          actorRole: req.user.role,
          timestamp: new Date(),
        });
      });

      if (!updated) {
        return res.status(404).json({ error: 'Incident not found' });
      }

      io.emit('incident:updated', updated);
      io.emit('network:alert', {
        type: 'ORG_DISPATCHED',
        incidentId: updated.id,
        message: `Admin dispatched ${orgMemberName} to rescue the ${updated.animalType}.`,
        timestamp: new Date(),
      });

      res.json(updated);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Organization Member selects which Veterinary Hospital they are heading to
  router.post('/:id/select-hospital', requireAuth, async (req, res) => {
    try {
      const { hospitalId, hospitalName, hospitalArea = '', hospitalLat, hospitalLng } = req.body;
      if (!hospitalId || !hospitalName) {
        return res.status(400).json({ error: 'hospitalId and hospitalName are required' });
      }

      const updated = await rescueStore.updateIncident(req.params.id, (doc) => {
        doc.targetHospital = {
          userId: hospitalId,
          name: hospitalName,
          hospitalName,
          area: hospitalArea,
          lat: hospitalLat !== undefined ? Number(hospitalLat) : undefined,
          lng: hospitalLng !== undefined ? Number(hospitalLng) : undefined,
          selectedAt: new Date(),
        };
        doc.status = 'EN_ROUTE_HOSPITAL';
        doc.timeline.push({
          status: 'EN_ROUTE_HOSPITAL',
          message: `${req.user.name} is taking the ${doc.animalType} to ${hospitalName}${hospitalArea ? ` (${hospitalArea})` : ''}. Hospital alerted to prepare the bed.`,
          actorName: req.user.name,
          actorRole: req.user.role,
          timestamp: new Date(),
        });
      });

      if (!updated) {
        return res.status(404).json({ error: 'Incident not found' });
      }

      io.emit('incident:updated', updated);
      io.emit('network:alert', {
        type: 'HOSPITAL_INCOMING',
        incidentId: updated.id,
        hospitalId,
        hospitalName,
        message: `${hospitalName}${hospitalArea ? ` (${hospitalArea})` : ''}: Prepare bed — Incoming ${updated.animalType} (${updated.severity}) via ${req.user.name}.`,
        timestamp: new Date(),
      });

      res.json(updated);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Organization Member or Veterinary Hospital updates rescue outcome / treatment status
  router.post('/:id/status', requireAuth, async (req, res) => {
    try {
      const { status, outcomeNotes = '' } = req.body;
      const allowed = [
        'HOSPITAL_READY',
        'ADMITTED',
        'HOSPITAL_TREATED',
        'CLOSED_ADOPTION',
        'CLOSED_RELEASED',
        'TREATED',
        'DECEASED',
      ];
      if (!allowed.includes(status)) {
        return res.status(400).json({ error: 'Invalid status update' });
      }

      const statusMessages = {
        HOSPITAL_READY: `${req.user.name} confirmed the veterinary bed is ready for arrival.`,
        ADMITTED: `${req.user.name} admitted the animal for emergency treatment.`,
        HOSPITAL_TREATED: `${req.user.name} finished treating the animal. Ready for the organization member to close the operation.`,
        CLOSED_ADOPTION: `${req.user.name} ended the operation: animal successfully sent to an adoption center.`,
        CLOSED_RELEASED: `${req.user.name} ended the operation: animal successfully released into the wild.`,
        TREATED: `${req.user.name} marked the animal as treated${outcomeNotes ? `: ${outcomeNotes}` : ' and stabilized.'}`,
        DECEASED: `${req.user.name} reported that the animal died${outcomeNotes ? `: ${outcomeNotes}` : '.'}`,
      };

      const closingStatuses = ['CLOSED_ADOPTION', 'CLOSED_RELEASED', 'TREATED', 'DECEASED'];
      let deviceToClear = '';

      const updated = await rescueStore.updateIncident(req.params.id, (doc) => {
        doc.status = status;
        if (closingStatuses.includes(status)) {
          deviceToClear = doc.trackingDeviceId || '';
          doc.trackingActive = false;
        }
        if (outcomeNotes) doc.outcomeNotes = outcomeNotes;
        doc.timeline.push({
          status,
          message: statusMessages[status],
          actorName: req.user.name,
          actorRole: req.user.role,
          timestamp: new Date(),
        });
      });

      if (!updated) {
        return res.status(404).json({ error: 'Incident not found' });
      }

      if (deviceToClear) {
        await store.removeAnimalTag(deviceToClear);
        io.emit('location:removed', { deviceId: deviceToClear });
      }
      const remaining = await store.listAnimals();
      io.emit('gps:status', { gpsActive: remaining.length > 0 });

      io.emit('incident:updated', updated);
      io.emit('network:alert', {
        type: status,
        incidentId: updated.id,
        message: statusMessages[status],
        timestamp: new Date(),
      });

      res.json(updated);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  return router;
}

module.exports = createRescueRouter;
