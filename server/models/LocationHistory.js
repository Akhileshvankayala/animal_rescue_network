const mongoose = require('mongoose');

const locationHistorySchema = new mongoose.Schema(
  {
    deviceId: {
      type: String,
      required: true,
      index: true,
      uppercase: true,
    },
    lat: {
      type: Number,
      required: true,
    },
    lng: {
      type: Number,
      required: true,
    },
    speed: {
      type: Number,
      default: 0,
    },
    satellites: {
      type: Number,
      default: 0,
    },
    recordedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  { timestamps: false }
);

module.exports = mongoose.model('LocationHistory', locationHistorySchema);
