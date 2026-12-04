const mongoose = require('mongoose');

const userDataSchema = new mongoose.Schema(
  {
    clerkUserId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    email: { type: String, default: '' },
    name: { type: String, default: '' },
    imageUrl: { type: String, default: '' },
    liked: { type: [String], default: [] },
    likedUpdatedAt: { type: Number, default: 0 },
    playlists: { type: Array, default: [] },
    playlistsUpdatedAt: { type: Number, default: 0 },
    recentlyPlayed: { type: Array, default: [] },
    recentlyPlayedUpdatedAt: { type: Number, default: 0 },
    savedIds: { type: [String], default: [] },
    savedIdsUpdatedAt: { type: Number, default: 0 },
    lastPlayback: { type: Object, default: null },
    settings: { type: Object, default: {} },
    stats: { type: Object, default: {} },
  },
  { timestamps: true }
);

module.exports = mongoose.model('UserData', userDataSchema);
