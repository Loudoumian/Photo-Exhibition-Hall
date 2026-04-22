const DEV_MODE = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';

// For Vercel deployment (or other static hosting), we point to the data directory or an external API.
// In DEV mode, we connect to the local Python backend.
window.VISION_CONFIG = {
  API_BASE: DEV_MODE ? 'http://localhost:8080/api' : '/api',
  ASSETS_BASE: DEV_MODE ? 'http://localhost:8080/assets' : '/data/assets',
  DATA_BASE: DEV_MODE ? 'http://localhost:8080/api/photos' : '/data/photos.json'
};
