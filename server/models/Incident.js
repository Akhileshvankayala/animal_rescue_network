const mongoose = require('mongoose');

const timelineEntrySchema = new mongoose.Schema(
  {
    status: { type: String, required: true },
    message: { type: String, required: true },
    actorName: { type: String, default: '' },
    actorRole: { type: String, default: '' },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const incidentSchema = new mongoose.Schema(
  {
    animalType: {
      type: String,
      default: 'Dog',
    },
    severity: {
      type: String,
      enum: ['Critical', 'Urgent', 'Moderate'],
      default: 'Urgent',
    },
    description: {
      type: String,
      required: true,
    },
    lat: {
      type: Number,
      required: true,
    },
    lng: {
      type: Number,
      required: true,
    },
    locationAddress: {
      type: String,
      default: '',
    },
    reporterPhone: {
      type: String,
      default: '',
    },
    reportedBy: {
      userId: String,
      name: String,
    },
    acceptedBy: {
      userId: String,
      name: String,
      acceptedAt: Date,
    },
    assignedOrgMember: {
      userId: String,
      name: String,
      assignedAt: Date,
    },
    trackingActive: {
      type: Boolean,
      default: false,
    },
    trackingDeviceId: {
      type: String,
      default: '',
    },
    securedAt: Date,
    handoffNote: {
      type: String,
      default: '',
    },
    targetHospital: {
      userId: String,
      name: String,
      hospitalName: String,
      area: String,
      lat: Number,
      lng: Number,
      selectedAt: Date,
    },
    status: {
      type: String,
      enum: [
        'REPORTED',
        'VOLUNTEER_ACCEPTED',
        'VOLUNTEER_REACHED',
        'FIRST_AID_DONE',
        'ORG_ACCEPTED',
        'ORG_HEADING',
        'ORG_REACHED',
        'ORG_DISPATCHED',
        'ANIMAL_SECURED_TRACKING',
        'EN_ROUTE_HOSPITAL',
        'HOSPITAL_READY',
        'ADMITTED',
        'HOSPITAL_TREATED',
        'CLOSED_ADOPTION',
        'CLOSED_RELEASED',
        'TREATED',
        'DECEASED',
      ],
      default: 'REPORTED',
    },
    outcomeNotes: {
      type: String,
      default: '',
    },
    timeline: [timelineEntrySchema],
  },
  { timestamps: true }
);

module.exports = mongoose.model('Incident', incidentSchema);
