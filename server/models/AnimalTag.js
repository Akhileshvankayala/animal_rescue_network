const mongoose = require('mongoose');

const animalTagSchema = new mongoose.Schema(
  {
    deviceId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    animalName: {
      type: String,
      required: true,
      trim: true,
      default: 'Rescued Animal',
    },
    species: {
      type: String,
      enum: ['Dog', 'Cat', 'Cow', 'Other'],
      default: 'Dog',
    },
    breedOrNotes: {
      type: String,
      default: '',
    },
    lat: {
      type: Number,
      required: true,
    },
    lng: {
      type: Number,
      required: true,
    },
    satellites: {
      type: Number,
      default: 0,
    },
    speed: {
      type: Number,
      default: 0,
    },
    altitude: {
      type: Number,
      default: 0,
    },
    source: {
      type: String,
      default: 'arduino-neo6m',
    },
    lastUpdated: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('AnimalTag', animalTagSchema);
