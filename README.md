# Music Player 🎵

Full-stack Music Player application with a modern **React (Vite)** frontend and an **Express / MongoDB Atlas / Cloudinary** backend.

---

## 📁 Project Architecture

```
MusicPlayer V.4/
├── backend/                  # Node.js + Express REST API
│   ├── server.js             # API routes (/api/tracks, /api/upload, /api/tracks/:id)
│   ├── user.js               # Mongoose model for MongoDB Atlas
│   ├── package.json          # Backend dependencies
│   ├── .env                  # MongoDB Atlas URI & Cloudinary credentials
│   └── .env.example
├── frontend/                 # Modern React 19 + Vite SPA
│   ├── src/
│   │   ├── components/       # Header, TrackRow, TrackList, MiniPlayer, NowPlaying, etc.
│   │   ├── constants/        # Stock covers, playlists, lyrics, SVG icons
│   │   ├── utils/            # cleaner.js, storage.js (IndexedDB), api.js
│   │   ├── styles/           # Modern glassmorphism dark/light CSS
│   │   ├── App.jsx           # Main audio player orchestration
│   │   └── main.jsx          # React DOM entry point
│   ├── index.html            # HTML entry point with Google Fonts
│   ├── vite.config.js        # Vite dev server + proxy to backend
│   ├── netlify.toml          # Netlify SPA redirect & build config
│   ├── package.json          # React dependencies
│   └── .env.example
├── netlify.toml              # Root Netlify configuration (monorepo support)
├── package.json              # Root helper scripts
└── README.md
```

---

## 🚀 Running Locally

### 1. Run the Backend (Port 5000)
```bash
npm run backend
# or:
cd backend && npm start
```
The backend will connect to MongoDB Atlas and listen at `http://localhost:5000`.

### 2. Run the Frontend (Port 3000)
In a separate terminal:
```bash
npm run frontend
# or:
cd frontend && npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser. Vite automatically proxies `/api` calls to the backend on port 5000!

---

## 🌐 Deploying Frontend to Netlify

1. Push your repository to **GitHub** or **GitLab**.
2. Log into **[Netlify](https://app.netlify.com/)** and select **"Add new site" > "Import an existing project"**.
3. Choose your repository. Netlify will auto-detect the configuration from `netlify.toml`:
   - **Base directory:** `frontend`
   - **Build command:** `npm run build`
   - **Publish directory:** `frontend/dist` (or `dist` if setting base to `frontend`)
4. In **Site Configuration > Environment Variables**, add:
   - `VITE_API_URL`: Your deployed backend API URL (e.g. deployed on Render, Railway, or Heroku).
5. Click **Deploy Site**. Netlify will build the Vite React application and handle client-side routing automatically!

---

## ✨ Key Features
- **Clean Song Names**: Automatically sanitizes filenames so only the clean music title and artist are shown (removes `(128 kbps)`, `(320 kbps)`, trailing IDs `- 26224`, and duplicate titles).
- **Curated Stock Artwork**: High-resolution Unsplash album artwork automatically assigned based on music genre.
- **Audio Visualizer**: Real-time canvas waveform scrubber with interactive seek.
- **Category Filter**: Filter by Bollywood, Romantic, Chill, Pop, Workout, Focus, Rock, EDM, and Downloads.
- **Offline Storage**: Save tracks directly to your browser's IndexedDB for offline playback without internet.
- **Dark & Light Themes**: Instant theme toggle with full glassmorphism design.

