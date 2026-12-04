import React, { useState, useRef, useEffect } from 'react';
import { UPLOAD_CATEGORIES, CATEGORY_COVERS, ALL_STOCK_COVERS } from '../constants';
import { cleanSongName } from '../utils/cleaner';

export default function UploadModal({
  isOpen,
  initialFile,
  isUploading,
  onClose,
  onUpload
}) {
  const [selectedFile, setSelectedFile] = useState(null);
  const [category, setCategory] = useState('Bollywood');
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (initialFile) {
      handleFileSelected(initialFile);
    }
  }, [initialFile]);

  const handleFileSelected = (file) => {
    if (!file) return;
    setSelectedFile(file);

    const clean = cleanSongName(file.name);
    const lower = (clean.title + ' ' + (clean.artist || '') + ' ' + file.name).toLowerCase();

    let autoCat = 'Bollywood';
    if (lower.includes('workout') || lower.includes('gym') || lower.includes('remix')) autoCat = 'Workout';
    else if (lower.includes('slowed') || lower.includes('reverb') || lower.includes('lofi') || lower.includes('chill')) autoCat = 'Chill';
    else if (lower.includes('pyaar') || lower.includes('love') || lower.includes('sanam') || lower.includes('dil') || lower.includes('romantic')) autoCat = 'Romantic';
    else if (lower.includes('pop') || lower.includes('dance')) autoCat = 'Pop';
    else if (lower.includes('focus') || lower.includes('study') || lower.includes('piano')) autoCat = 'Focus';
    else if (lower.includes('rock') || lower.includes('metal')) autoCat = 'Rock';
    else if (lower.includes('edm') || lower.includes('electronic')) autoCat = 'EDM';
    else if (lower.includes('classical') || lower.includes('raga') || lower.includes('sitar')) autoCat = 'Classical';

    setCategory(autoCat);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelected(e.dataTransfer.files[0]);
    }
  };

  const handleUploadClick = () => {
    if (!selectedFile || isUploading) return;
    onUpload(selectedFile, category);
  };

  if (!isOpen) return null;

  const clean = selectedFile ? cleanSongName(selectedFile.name) : null;
  const covers = CATEGORY_COVERS[category.toLowerCase()] || ALL_STOCK_COVERS;
  const coverPreviewUrl = covers[0];

  return (
    <div
      className="sheet open"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="box"
        style={{ padding: '14px 20px calc(24px + var(--safe-bottom))' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-handle" />
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '16px'
          }}
        >
          <h3 style={{ fontSize: '1.25rem', fontWeight: 700 }}>Upload Music</h3>
          <button
            type="button"
            className="ib"
            onClick={onClose}
            aria-label="Close"
            style={{ width: '36px', height: '36px' }}
          >
            ✕
          </button>
        </div>

        {/* Drop zone */}
        <div
          onClick={() => fileInputRef.current && fileInputRef.current.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={handleDrop}
          style={{
            border: '2px dashed var(--color-border-strong)',
            borderRadius: 'var(--radius-lg)',
            padding: '22px 14px',
            textAlign: 'center',
            cursor: 'pointer',
            background: 'var(--bg)',
            marginBottom: '14px',
            transition: 'border-color .2s, background .2s'
          }}
        >
          <div style={{ fontSize: '32px', marginBottom: '6px' }}>🎵</div>
          <b style={{ display: 'block', fontSize: '15px', marginBottom: '4px', color: 'var(--tx)' }}>
            Choose an audio file or drag it here
          </b>
          <span style={{ fontSize: '12.5px', color: 'var(--mu)' }}>
            MP3, WAV, M4A, FLAC (up to 100MB)
          </span>
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*,.mp3,.wav,.ogg,.m4a,.flac,.aac,.opus"
            style={{ display: 'none' }}
            onChange={(e) => {
              if (e.target.files && e.target.files[0]) {
                handleFileSelected(e.target.files[0]);
              }
            }}
          />
        </div>

        {/* Preview card with clean song name and category artwork */}
        {selectedFile && clean && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '14px',
              background: 'var(--bg)',
              border: '1px solid var(--ac)',
              borderRadius: '16px',
              padding: '12px',
              marginBottom: '14px'
            }}
          >
            <img
              src={coverPreviewUrl}
              alt="Cover Preview"
              style={{
                width: '56px',
                height: '56px',
                borderRadius: '12px',
                objectFit: 'cover',
                flexShrink: 0
              }}
            />
            <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
              <b
                style={{
                  display: 'block',
                  fontSize: '14.5px',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  color: 'var(--ac)'
                }}
              >
                {clean.title}
              </b>
              <span
                style={{
                  display: 'block',
                  fontSize: '12px',
                  color: 'var(--mu)',
                  marginTop: '2px'
                }}
              >
                {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
                {clean.artist !== 'Uploaded' ? ` • ${clean.artist}` : ''}
              </span>
              <span
                style={{
                  display: 'inline-block',
                  fontSize: '11px',
                  fontWeight: 700,
                  color: 'var(--ac)',
                  marginTop: '4px',
                  background: 'rgba(200, 224, 75, 0.15)',
                  padding: '2px 7px',
                  borderRadius: '6px'
                }}
              >
                Category: {category}
              </span>
            </div>
          </div>
        )}

        {/* Category Picker */}
        <div style={{ marginBottom: '18px' }}>
          <label
            style={{
              display: 'block',
              fontSize: '13.5px',
              fontWeight: 700,
              marginBottom: '8px',
              color: 'var(--tx)'
            }}
          >
            Select Music Category / Genre
          </label>
          <div
            className="chips"
            style={{
              flexWrap: 'wrap',
              marginBottom: 0,
              gap: '6px',
              padding: 0
            }}
          >
            {UPLOAD_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`chip ${cat === category ? 'on' : ''}`}
                onClick={() => setCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Submit Upload Button */}
        <button
          type="button"
          disabled={!selectedFile || isUploading}
          onClick={handleUploadClick}
          style={{
            width: '100%',
            padding: '15px',
            borderRadius: '99px',
            background: 'var(--ac)',
            color: '#1d2706',
            fontWeight: 700,
            fontSize: '15px',
            cursor: !selectedFile || isUploading ? 'not-allowed' : 'pointer',
            opacity: !selectedFile || isUploading ? 0.6 : 1,
            transition: 'opacity .2s',
            boxShadow: '0 8px 24px rgba(200,224,75,.25)'
          }}
        >
          {isUploading ? 'Uploading to Cloudinary & MongoDB...' : 'Upload to Cloudinary & MongoDB'}
        </button>
      </div>
    </div>
  );
}

