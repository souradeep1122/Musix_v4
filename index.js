require('dotenv').config();
const path = require('path');
const express = require('express');
const app = express();
const multer = require('multer');
const { v2: cloudinary } = require('cloudinary');
const { CloudinaryStorage } = require('multer-storage-cloudinary');
const Mongo = require('./user');

const PORT = process.env.PORT || 3000;

// Configure Cloudinary
cloudinary.config({
  cloud_name: 'dzcf32qac',
  api_key: '983461817852631',
  api_secret: 'lKzveCmrBIOTEENfohkMwMVRrd4'
});

// Configure Multer storage to Cloudinary using resource_type: 'auto'
// 'auto' allows audio files of any size (up to 100MB), overcoming the 10MB limit of 'raw'
const storage = new CloudinaryStorage({
  cloudinary,
  params: async (req, file) => {
    return {
      folder: 'music_uploads',
      resource_type: 'auto',
      use_filename: true,
      unique_filename: true,
    };
  },
});

// Set 100MB upload limit to handle high quality 320kbps audio files
const upload = multer({
  storage,
  limits: { fileSize: 100 * 1024 * 1024 }
});

app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'ejs');
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: false }));
app.use(express.json());

// Helper function to extract ONLY the clean music name and artist (stripping bitrates, IDs, and clutter)
function cleanSongName(rawName) {
  if (!rawName) return { title: 'Untitled Track', artist: 'Uploaded' };

  let s = rawName;

  // 1. Decode URI and common HTML entities
  try { s = decodeURIComponent(s); } catch (e) {}
  s = s.replace(/&quot;/gi, '"')
       .replace(/&#39;/gi, "'")
       .replace(/&amp;/gi, '&')
       .replace(/&lt;/gi, '<')
       .replace(/&gt;/gi, '>');

  // 2. Remove file extensions (including double extensions like .mp3.mp3)
  s = s.replace(/(\.(mp3|wav|ogg|m4a|flac|aac|opus|webm))+$/gi, '');

  // 3. Remove weird unicode artifacts/corrupted emoji
  s = s.replace(/[^\x20-\x7E]+/g, ' ');

  // 4. Underscores to spaces
  s = s.replace(/_+/g, ' ');

  // 5. Remove quality / bitrate numbers like (320 kbps), (128 kbps), (256k), 320 Kbps, 128k, [256k]
  s = s.replace(/\s*[\(\[]?\s*\d+\s*(?:kbps|kbs|kb|k)\s*[\)\]]?/gi, '');

  // 6. Remove trailing song ID numbers (e.g. - 26224, _26224) and track counters like (1)
  s = s.replace(/\s*-\s*\d{3,}\s*$/g, '');
  s = s.replace(/\s*[\(\[]\s*\d+\s*[\)\]]\s*$/g, '');

  // 7. Remove typical YouTube/download clutter tags
  s = s.replace(/\s*[\(\[]?\s*(?:official\s*(?:music\s*)?video|music\s*video|official\s*audio|lyric(?:s|al)?\s*(?:video)?|lyrics|full\s*song|video\s*song|8d\s*audio|audio\s*song|total\s*lofi|soundtrack|single)\s*[\)\]]?/gi, '');
  s = s.replace(/\s*[\(\[]?\s*(?:slowed\s*(?:and|&|\+)?\s*reverb(?:ed)?|reverb(?:ed)?)\s*[\)\]]?/gi, '');

  s = s.replace(/\s{2,}/g, ' ').trim();

  // 8. Split artist and title if delimiter exists (' - ' or ' – ')
  let artist = 'Uploaded';
  let title = s;

  if (s.includes(' - ')) {
    const parts = s.split(' - ');
    artist = parts[0].trim();
    title = parts.slice(1).join(' - ').trim();
  } else if (s.includes(' – ')) {
    const parts = s.split(' – ');
    artist = parts[0].trim();
    title = parts.slice(1).join(' – ').trim();
  }

  // 9. If artist and title are essentially the same (e.g. 'Ve Junoon' - 'Ve Junoon')
  const normA = artist.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
  const normT = title.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
  if (normA && normT && (normA === normT || normT.startsWith(normA) || normA.startsWith(normT))) {
    title = artist;
    artist = 'Uploaded';
  }

  // 10. Extract '(From "Movie")' into artist/album if artist is 'Uploaded'
  const fromMatch = title.match(/\s*[\(\[]\s*From\s+["']?([^"'\]\)]+)["']?\s*[\)\]]/i);
  if (fromMatch) {
    if (artist === 'Uploaded') artist = fromMatch[1].trim();
    title = title.replace(fromMatch[0], '').trim();
  }

  const fromMatchA = artist.match(/\s*[\(\[]\s*From\s+["']?([^"'\]\)]+)["']?\s*[\)\]]/i);
  if (fromMatchA) {
    artist = fromMatchA[1].trim();
  }

  // 11. Remove duplicated repeated title phrases (e.g. "Asal Mein Asal Mein" -> "Asal Mein")
  const words = title.split(' ');
  if (words.length >= 4 && words.length % 2 === 0) {
    const half = words.length / 2;
    const firstHalf = words.slice(0, half).join(' ');
    const secondHalf = words.slice(half).join(' ');
    if (firstHalf.toLowerCase() === secondHalf.toLowerCase()) {
      title = firstHalf;
    }
  }

  // 12. Strip any remaining brackets or punctuation
  title = title.replace(/\s*[\(\[]\s*[\)\]]/g, '');
  title = title.replace(/^[\s\-–—:]+|[\s\-–—:]+$/g, '').trim();
  artist = artist.replace(/^[\s\-–—:]+|[\s\-–—:]+$/g, '').trim();

  return { title: title || rawName, artist: artist || 'Uploaded' };
}

// Helper function to fetch all tracks from MongoDB
async function getAllTracks() {
  try {
    const mongoDocs = await Mongo.find({}).sort({ created_at: -1 });

    const tracks = mongoDocs.map((doc, index) => {
      const cleanId = doc.public_id ? doc.public_id.split('/').pop() : `track_${index}`;
      const { title, artist } = cleanSongName(doc.OriginalName);

      // Infer category if not set on older documents
      let category = doc.category;
      if (!category || category === 'General' || category === 'Uploads') {
        const lower = (doc.OriginalName || '').toLowerCase();
        if (lower.includes('workout') || lower.includes('gym') || lower.includes('bass') || lower.includes('remix')) {
          category = 'Workout';
        } else if (lower.includes('slowed') || lower.includes('reverb') || lower.includes('lofi') || lower.includes('chill') || lower.includes('night') || lower.includes('acoustic')) {
          category = 'Chill';
        } else if (lower.includes('pyaar') || lower.includes('love') || lower.includes('dil') || lower.includes('sanam') || lower.includes('tum') || lower.includes('tera') || lower.includes('reprise')) {
          category = 'Romantic';
        } else if (lower.includes('arijit') || lower.includes('lata') || lower.includes('kishore') || lower.includes('awarapan') || lower.includes('hindi') || lower.includes('bollywood') || lower.includes('kumar')) {
          category = 'Bollywood';
        } else if (lower.includes('focus') || lower.includes('study') || lower.includes('instrumental') || lower.includes('raga') || lower.includes('piano')) {
          category = 'Focus';
        } else if (lower.includes('rock') || lower.includes('metal') || lower.includes('band')) {
          category = 'Rock';
        } else {
          category = 'Bollywood';
        }
      }

      return {
        id: 'c_' + cleanId,
        public_id: doc.public_id,
        clean_id: cleanId,
        title: title || rawTitle,
        originalname: doc.OriginalName,
        artist: artist || 'Uploaded',
        category: category,
        tag: category,
        url: doc.url,
        cover: doc.cover || '',
        format: doc.format || 'mp3',
        bytes: doc.bytes || 0,
        duration: doc.duration || null,
        created_at: doc.created_at,
        kind: 'cloud'
      };
    });

    return tracks;
  } catch (err) {
    console.error('Error fetching tracks from MongoDB:', err);
    return [];
  }
}

// Home route: renders player with all songs fetched from MongoDB Atlas
app.get('/', async (req, res) => {
  try {
    const files = await getAllTracks();
    res.render('data', { files });
  } catch (err) {
    console.error('Error rendering home route:', err);
    res.render('data', { files: [] });
  }
});

// JSON API endpoint to get all tracks
app.get('/api/tracks', async (req, res) => {
  try {
    const tracks = await getAllTracks();
    res.json({ success: true, tracks });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Handle Music Upload: uploads to Cloudinary AND saves to MongoDB
app.post('/upload', upload.single('music_file'), async (req, res) => {
  try {
    if (!req.file) {
      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.status(400).json({ success: false, message: 'No file was uploaded' });
      }
      return res.redirect('/');
    }

    console.log('Successfully uploaded to Cloudinary:', req.file.filename);

    const category = (req.body.category || 'Bollywood').trim();
    const cover = (req.body.cover || '').trim();

    // Save song metadata to MongoDB Atlas (musicfiles collection)
    const musicFile = new Mongo({
      public_id: req.file.filename,
      OriginalName: req.file.originalname,
      category: category,
      cover: cover,
      format: req.file.format || path.extname(req.file.originalname).slice(1) || 'mp3',
      url: req.file.path,
      bytes: req.file.size,
      duration: req.file.duration || null,
      created_at: new Date()
    });

    await musicFile.save();
    console.log('Successfully saved to MongoDB:', req.file.originalname, 'with category:', category);

    // Format clean response using cleanSongName (no bitrate numbers, no IDs, no duplicate repetition)
    const cleanId = req.file.filename.split('/').pop();
    const { title, artist } = cleanSongName(req.file.originalname);

    const trackData = {
      id: 'c_' + cleanId,
      public_id: req.file.filename,
      clean_id: cleanId,
      title: title || rawTitle,
      originalname: req.file.originalname,
      artist: artist,
      category: category,
      tag: category,
      url: req.file.path,
      cover: cover,
      format: musicFile.format,
      bytes: req.file.size,
      duration: req.file.duration,
      created_at: musicFile.created_at,
      kind: 'cloud'
    };

    if (req.xhr || req.headers.accept?.includes('application/json')) {
      return res.json({ success: true, track: trackData });
    }

    return res.redirect('/');
  } catch (err) {
    console.error('Upload error in Cloudinary / MongoDB:', err);
    if (req.xhr || req.headers.accept?.includes('application/json')) {
      return res.status(500).json({ success: false, message: err.message || 'Upload failed' });
    }
    return res.redirect('/');
  }
});

// Delete route: deletes from Cloudinary AND MongoDB
async function deleteTrack(req, res) {
  const publicId = req.params.id;
  const idd = publicId.startsWith('music_uploads/') ? publicId : `music_uploads/${publicId}`;
  const cleanId = publicId.split('/').pop();

  console.log('Deleting track from Cloudinary & MongoDB:', idd);

  // 1. Delete from Cloudinary - try video (for auto/video audio), then raw
  try {
    let result = await cloudinary.uploader.destroy(idd, { resource_type: 'video' });
    if (result.result !== 'ok') {
      result = await cloudinary.uploader.destroy(idd, { resource_type: 'raw' });
    }
    console.log('Cloudinary destroy result:', result);
  } catch (cErr) {
    console.warn('Cloudinary destroy warning:', cErr.message);
  }

  // 2. Delete from MongoDB
  try {
    const mongoResult = await Mongo.deleteOne({
      $or: [
        { public_id: idd },
        { public_id: publicId },
        { public_id: cleanId }
      ]
    });
    console.log('MongoDB delete result:', mongoResult);
  } catch (mErr) {
    console.error('MongoDB delete error:', mErr.message);
  }

  if (req.xhr || req.headers.accept?.includes('application/json') || req.method === 'DELETE') {
    return res.json({ success: true, message: 'Track deleted from Cloudinary and MongoDB' });
  }

  return res.redirect('/');
}

app.get('/AllBus/:id', deleteTrack);
app.delete('/api/tracks/:id', deleteTrack);
app.post('/api/delete/:id', deleteTrack);

// Upload form view
app.get(['/post', '/postmp3'], (req, res) => {
  res.render('post');
});

app.get('/files', async (req, res) => {
  const files = await getAllTracks();
  res.render('data', { files });
});

app.listen(PORT, () => console.log(`Music Player server running at http://localhost:${PORT}`));
