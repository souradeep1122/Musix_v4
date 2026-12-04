const mongoose = require("mongoose");
const dns = require("dns");

// Ensure reliable DNS resolution for MongoDB Atlas SRV on Windows
try {
  dns.setServers(['8.8.8.8', '8.8.4.4', '1.1.1.1']);
} catch (e) {
  console.warn("DNS custom servers skipped:", e.message);
}

const MONGO_URI = process.env.MONGO_URI || "mongodb+srv://souradeep418saha:HGNIErfgHHnMt4r3@aiavengerdb.je1poyy.mongodb.net/?retryWrites=true&w=majority";

mongoose.connect(MONGO_URI)
  .then(() => console.log("Connected to MongoDB Atlas (musicfiles)"))
  .catch(err => console.error("MongoDB Atlas connection error:", err.message));

mongoose.set("strictQuery", false);

const musicFileSchema = new mongoose.Schema({
  public_id: {
    type: String,
    required: true,
    unique: true,
  },
  OriginalName: {
    type: String,
    required: true,
  },
  category: {
    type: String,
    default: "Bollywood",
    trim: true,
  },
  cover: {
    type: String,
    default: "",
    trim: true,
  },
  ownerClerkId: {
    type: String,
    default: null,
    index: true,
  },
  uploadedByName: {
    type: String,
    default: "",
  },
  uploadedByEmail: {
    type: String,
    default: "",
  },
  format: {
    type: String,
    default: "mp3",
  },
  url: {
    type: String,
    required: true,
  },
  bytes: {
    type: Number,
    min: 0,
  },
  duration: {
    type: Number,
    default: null,
  },
  created_at: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model("MusicFile", musicFileSchema);

