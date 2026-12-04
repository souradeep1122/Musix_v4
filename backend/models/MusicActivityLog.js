const mongoose = require('mongoose');

const musicActivityLogSchema = new mongoose.Schema(
  {
    action: {
      type: String,
      enum: ['upload', 'delete'],
      required: true,
      index: true,
    },
    clerkUserId: {
      type: String,
      required: true,
      index: true,
    },
    userName: {
      type: String,
      default: '',
    },
    userEmail: {
      type: String,
      default: '',
      index: true,
    },
    trackId: {
      type: String,
      default: '',
    },
    publicId: {
      type: String,
      default: '',
    },
    songTitle: {
      type: String,
      default: '',
    },
    originalName: {
      type: String,
      default: '',
    },
    category: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('MusicActivityLog', musicActivityLogSchema);
