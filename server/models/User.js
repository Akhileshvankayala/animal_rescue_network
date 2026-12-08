const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
    },
    role: {
      type: String,
      enum: ['admin', 'volunteer', 'hospital', 'organization'],
      required: true,
    },
    phone: {
      type: String,
      default: '',
    },
    trainingCompleted: {
      type: Boolean,
      default: false,
    },
    hospitalName: {
      type: String,
      default: '',
    },
    hospitalAddress: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('User', userSchema);
