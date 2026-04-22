/**
 * Vision | The Collection — Spatial Interactions
 * Pure static version for Vercel deployment
 */

const STORAGE_KEY = 'vision_gallery_data';

let photos = [];
let filteredPhotos = [];
let currentLb = -1;
let pickedFiles = [];
let currentFilter = 'All';
let currentSearch = '';
let currentView = 'gallery';
let currentPerson = null;

// ── DOM Nodes ────────────────────────────────────────────
const $ = id => document.getElementById(id);
const viewGallery = $('view-gallery');
const viewPeople = $('view-people');
const grid = $('gallery-grid');
const peopleGrid = $('people-grid');
const personDetailView = $('person-detail-view');
const personGalleryGrid = $('person-gallery-grid');
const emptyState = $('empty-state');
const catFilters = $('category-filters');

// Command Palette
const paletteOverlay = $('palette-overlay');
const paletteInput = $('palette-input');
const btnSearch = $('btn-search');

// Cursor
const cursorDot = $('cursor-dot');
const cursorRing = $('cursor-ring');

// Upload Modal
const uploadOverlay = $('upload-overlay');
const uploadModal = $('upload-modal');
const dropzone = $('dropzone');
const dropContent = $('drop-content');
const uploadPreview = $('upload-preview');
const fileInput = $('file-input');
const uploadMeta = $('upload-meta');
const uploadActions = $('upload-actions');
const uploadProgress = $('upload-progress');
const progressBar = $('progress-bar');
const progressText = $('progress-text');
const inpCaption = $('inp-caption');
const inpCategory = $('inp-category');
const inpPerson = $('inp-person');

// Lightbox
const lightbox = $('lightbox');
const lbImg = $('lb-img');
const lbVideo = $('lb-video');
const lbUniversal = $('lb-universal');
const lbCaption = $('lb-caption');

// ── Custom Cursor ────────────────────────────────────────
let mouseX = window.innerWidth / 2;
let mouseY = window.innerHeight / 2;
let ringX = mouseX;
let ringY = mouseY;

document.addEventListener('mousemove', e => {
  mouseX = e.clientX;
  mouseY = e.clientY;
  cursorDot.style.transform = `translate3d(${mouseX}px, ${mouseY}px, 0) translate(-50%, -50%)`;
}, { passive: true });

// Smooth follow for the ring
function renderCursor() {
  ringX += (mouseX - ringX) * 0.15;
  ringY += (mouseY - ringY) * 0.15;
  cursorRing.style.transform = `translate3d(${ringX}px, ${ringY}px, 0) translate(-50%, -50%)`;
  requestAnimationFrame(renderCursor);
}
renderCursor();

// Hover states & Magnetic Effects
const addHover = () => cursorRing.classList.add('hovering');
const removeHover = () => cursorRing.classList.remove('hovering');

function initMagnetic() {
  document.querySelectorAll('button, input, .editorial-card').forEach(el => {
    el.addEventListener('mouseenter', addHover);
    el.addEventListener('mouseleave', removeHover);
  });

  document.querySelectorAll('.view-btn, .cat-pill, .icon-btn, .magnetic-btn, .glass-btn, .lb-action').forEach(btn => {
    let magneticRaf;
    btn.addEventListener('mousemove', e => {
      if (magneticRaf) cancelAnimationFrame(magneticRaf);
      magneticRaf = requestAnimationFrame(() => {
        const rect = btn.getBoundingClientRect();
        const x = e.clientX - rect.left - rect.width / 2;
        const y = e.clientY - rect.top - rect.height / 2;
        btn.style.transition = 'transform 0.1s ease-out';
        btn.style.transform = `translate3d(${x * 0.35}px, ${y * 0.35}px, 0) scale(1.05)`;
      });
    }, { passive: true });
    btn.addEventListener('mouseleave', () => {
      if (magneticRaf) cancelAnimationFrame(magneticRaf);
      btn.style.transition = 'transform 0.6s cubic-bezier(0.2, 0.8, 0.2, 1)';
      btn.style.transform = '';
    });
  });
}
initMagnetic();


// ── LocalStorage helpers ─────────────────────────────────
function loadLocalOverrides() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch { return {}; }
}

function saveLocalOverrides(overrides) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(overrides));
  } catch(e) { console.warn('localStorage full', e); }
}

// ── Load & Render Masonry ────────────────────────────────
async function load() {
  try {
    const res = await fetch(window.VISION_CONFIG.DATA_BASE);
    const data = await res.json();
    photos = Array.isArray(data) ? data : (data.photos || []);

    // Merge localStorage overrides (likes, edits, etc.)
    const overrides = loadLocalOverrides();
    photos.forEach(p => {
      if (overrides[p.id]) {
        Object.assign(p, overrides[p.id]);
      }
    });

    // Filter out locally deleted photos
    const deleted = overrides._deleted || [];
    photos = photos.filter(p => !deleted.includes(p.id));

    applyFilters();
  } catch (err) {
    console.error('Failed to load photos.json', err);
  }
}

function applyFilters() {
  if (window.Curator && window.Curator.handleSearch(currentSearch)) {
    return;
  }

  filteredPhotos = photos.filter(p => {
    if (currentPerson && p.person !== currentPerson) return false;
    const matchCat = currentFilter === 'All' || p.category === currentFilter;
    const q = currentSearch.toLowerCase();
    const matchSearch = p.caption.toLowerCase().includes(q) ||
                        (p.person || '').toLowerCase().includes(q) ||
                        (p.category || '').toLowerCase().includes(q) ||
                        (p.sticker || '').toLowerCase().includes(q) ||
                        (p.emotion || '').toLowerCase().includes(q);
    return matchCat && matchSearch;
  });
  render();
  if (typeof renderFilmstrip === 'function') renderFilmstrip();
  if (currentView === 'starmap') initStarMap();
}

function render() {
  // Clear old cards
  grid.innerHTML = '';
  personGalleryGrid.innerHTML = '';
  peopleGrid.innerHTML = '';

  if (filteredPhotos.length === 0 && currentView === 'gallery') {
    grid.appendChild(emptyState);
    emptyState.style.display = 'block';
  } else {
    emptyState.style.display = 'none';
  }

  // Always Render People Grid
  const peopleMap = {};
  filteredPhotos.forEach(p => {
    const personName = p.person || 'Unknown';
    if (!peopleMap[personName]) {
      peopleMap[personName] = { count: 0, preview: p.filename };
    }
    peopleMap[personName].count++;
  });

  for (const [name, data] of Object.entries(peopleMap)) {
    const el = document.createElement('div');
    el.className = 'person-circle';
    el.innerHTML = `
      <div class="person-avatar">
        <img src="${window.VISION_CONFIG.ASSETS_BASE}/${data.preview}" alt="${esc(name)}" loading="lazy">
      </div>
      <div class="person-info">
        <div class="person-name">${esc(name)}</div>
        <div class="person-count">${data.count} Portrait${data.count > 1 ? 's' : ''}</div>
      </div>
    `;
    el.addEventListener('click', () => openPerson(name));
    el.addEventListener('mouseenter', addHover);
    el.addEventListener('mouseleave', removeHover);
    peopleGrid.appendChild(el);
  }

  // Render Photo Cards (Gallery or Person Detail)
  const targetGrid = currentPerson ? personGalleryGrid : grid;
  filteredPhotos.forEach((p, i) => {
    const card = document.createElement('div');
    card.className = 'editorial-card';
    card.dataset.index = i;

    const ext = p.filename.split('.').pop().toLowerCase();
    const isVideo = ['mp4', 'webm', 'mov'].includes(ext);
    const isAudio = ['mp3', 'wav'].includes(ext);
    const isText = ['txt', 'md', 'pdf'].includes(ext);
    const is3D = ext === 'glb';
    
    let mediaHtml = '';
    if (isVideo) {

      mediaHtml = `<video src="${window.VISION_CONFIG.ASSETS_BASE}/${p.filename}#t=0.001" loop muted playsinline preload="metadata" class="gallery-video"></video>`;
    } else if (isAudio) {
      mediaHtml = `<div class="universal-card audio-bg"><svg viewBox="0 0 24 24" width="48" height="48" stroke="white" stroke-width="1.5" fill="none"><path d="M9 18V5l12-2v13"></path><circle cx="6" cy="18" r="3"></circle><circle cx="18" cy="16" r="3"></circle></svg></div>`;
    } else if (isText) {
      mediaHtml = `<div class="universal-card doc-bg"><svg viewBox="0 0 24 24" width="48" height="48" stroke="white" stroke-width="1.5" fill="none"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg></div>`;
    } else if (is3D) {
      mediaHtml = `<div class="universal-card threed-bg"><svg viewBox="0 0 24 24" width="48" height="48" stroke="white" stroke-width="1.5" fill="none"><polygon points="12 2 2 7 12 12 22 7 12 2"></polygon><polyline points="2 17 12 22 22 17"></polyline><polyline points="2 12 12 17 22 12"></polyline></svg></div>`;
    } else {
      mediaHtml = `<img src="${window.VISION_CONFIG.ASSETS_BASE}/${p.filename}" alt="${esc(p.caption)}" loading="lazy">`;
    }

    

    card.innerHTML = `
      <div class="card-img-wrap">
        ${mediaHtml}
        
        <div class="card-glare"></div>
      </div>
      <div class="card-info">
        <span class="card-title">${esc(p.caption)}</span>
        <div class="card-meta">
          <span class="card-sticker">${p.sticker || ''}</span>
          <span class="card-likes"><svg viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>${p.likes || 0}</span>
        </div>
      </div>
    `;

    // Re-bind cursor hover since elements are new
    if (isVideo) {

      const vid = card.querySelector('video');
      card.addEventListener('mouseenter', () => {
        addHover();
        if (vid) vid.play().catch(e => {});
      });
      card.addEventListener('mouseleave', () => {
        removeHover();
        if (vid) {
          vid.pause();
          vid.currentTime = 0; // Optional: reset to beginning or keep paused state
        }
      });
    } else {
      card.addEventListener('mouseenter', addHover);
      card.addEventListener('mouseleave', removeHover);
    }

    // Lightbox open
    card.addEventListener('click', () => openLb(i));

    // 3D Tilt Effect
    let tiltRaf;
    card.addEventListener('mousemove', e => {
      if (tiltRaf) cancelAnimationFrame(tiltRaf);
      tiltRaf = requestAnimationFrame(() => {
        const rect = card.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const centerX = rect.width / 2;
        const centerY = rect.height / 2;
        
        const rotateX = ((y - centerY) / centerY) * -8;
        const rotateY = ((x - centerX) / centerX) * 8;
        
        card.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale3d(1.02, 1.02, 1.02)`;
        
        // Glare follows mouse
        const glare = card.querySelector('.card-glare');
        if (glare) {
          glare.style.transform = `translate3d(${x}px, ${y}px, 0)`;
        }
      });
    }, { passive: true });

    card.addEventListener('mouseleave', () => {
      if (tiltRaf) cancelAnimationFrame(tiltRaf);
      card.style.transform = `perspective(1000px) rotateX(0) rotateY(0) scale3d(1, 1, 1)`;
      const glare = card.querySelector('.card-glare');
      if (glare) {
        glare.style.transform = `translate3d(-1000px, -1000px, 0)`; // Hide offscreen smoothly
      }
    });

    targetGrid.appendChild(card);

    
  });

  observeScroll(targetGrid);
}

// ── Scroll Reveal ────────────────────────────────────────
function observeScroll(target) {
  const obs = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) {
        e.target.classList.add('revealed');
        obs.unobserve(e.target);
      }
    });
  }, { threshold: 0.1 });
  
  target.querySelectorAll('.editorial-card:not(.revealed)').forEach(c => obs.observe(c));
}

// ── Search, Filter & View Logic ─────────────────────────
document.querySelectorAll('.view-btn').forEach(btn => {
  btn.addEventListener('click', e => {
    document.querySelectorAll('.view-btn').forEach(b => b.classList.remove('active'));
    e.target.classList.add('active');
    currentView = e.target.dataset.view;
    currentPerson = null;
    
    let activeViewEl = null;
    
    if (currentView === 'gallery') {
      viewGallery.style.display = 'block';
      viewPeople.style.display = 'none';
      $('view-starmap').style.display = 'none';
      $('view-flow').style.display = 'none';
      if($('view-scrapbook')) $('view-scrapbook').style.display = 'none';
      catFilters.style.display = 'flex';
      document.body.style.overflow = '';
      activeViewEl = viewGallery;
    } else if (currentView === 'people') {
      viewGallery.style.display = 'none';
      viewPeople.style.display = 'block';
      $('view-starmap').style.display = 'none';
      $('view-flow').style.display = 'none';
      if($('view-scrapbook')) $('view-scrapbook').style.display = 'none';
      catFilters.style.display = 'none';
      peopleGrid.style.display = 'grid';
      personDetailView.style.display = 'none';
      document.body.style.overflow = '';
      activeViewEl = viewPeople;
    } else if (currentView === 'starmap') {
      viewGallery.style.display = 'none';
      viewPeople.style.display = 'none';
      $('view-starmap').style.display = 'flex';
      $('view-flow').style.display = 'none';
      if($('view-scrapbook')) $('view-scrapbook').style.display = 'none';
      catFilters.style.display = 'none';
      document.body.style.overflow = 'hidden';
      activeViewEl = $('view-starmap');
    } else if (currentView === 'flow') {
      viewGallery.style.display = 'none';
      viewPeople.style.display = 'none';
      $('view-starmap').style.display = 'none';
      $('view-flow').style.display = 'flex';
      if($('view-scrapbook')) $('view-scrapbook').style.display = 'none';
      catFilters.style.display = 'none';
      document.body.style.overflow = 'hidden';
      setTimeout(() => initFlowView(), 100);
      activeViewEl = $('view-flow');
    } else if (currentView === 'scrapbook') {
      viewGallery.style.display = 'none';
      viewPeople.style.display = 'none';
      $('view-starmap').style.display = 'none';
      $('view-flow').style.display = 'none';
      if($('view-scrapbook')) $('view-scrapbook').style.display = 'block';
      catFilters.style.display = 'none';
      document.body.style.overflow = 'hidden';
      setTimeout(() => { if(typeof initScrapbook === 'function') initScrapbook(); }, 100);
      activeViewEl = $('view-scrapbook');
    }

    if (activeViewEl) {
      activeViewEl.classList.remove('glass-slide-in');
      void activeViewEl.offsetWidth; // Force reflow
      activeViewEl.classList.add('glass-slide-in');
      
      // Remove class after animation to prevent layout issues
      setTimeout(() => {
        if (activeViewEl) activeViewEl.classList.remove('glass-slide-in');
      }, 550);
    }
    
    if (currentView === 'starmap' && typeof initStarMap === 'function') {
      setTimeout(() => initStarMap(), 100);
    }
  });
});


function openPerson(name) {
  currentPerson = name;
  $('person-title').textContent = name;
  peopleGrid.style.display = 'none';
  personDetailView.style.display = 'block';
  applyFilters();
}

$('btn-back-people').addEventListener('click', () => {
  currentPerson = null;
  personDetailView.style.display = 'none';
  peopleGrid.style.display = 'grid';
  applyFilters();
});

document.querySelectorAll('.cat-pill').forEach(btn => {
  btn.addEventListener('click', e => {
    document.querySelectorAll('.cat-pill').forEach(b => b.classList.remove('active'));
    e.target.classList.add('active');
    currentFilter = e.target.dataset.cat;
    applyFilters();
  });
});

function openSearch() {
  paletteOverlay.classList.add('active');
  paletteInput.value = currentSearch;
  paletteInput.focus();
}

function closeSearch() {
  paletteOverlay.classList.remove('active');
  paletteInput.blur();
}

btnSearch.addEventListener('click', openSearch);
paletteOverlay.addEventListener('click', e => {
  if (e.target === paletteOverlay) closeSearch();
});

paletteInput.addEventListener('input', e => {
  currentSearch = e.target.value;
  applyFilters();
});

document.addEventListener('keydown', e => {
  if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
    e.preventDefault();
    paletteOverlay.classList.contains('active') ? closeSearch() : openSearch();
  }
  if (e.key === 'Escape' && paletteOverlay.classList.contains('active')) {
    closeSearch();
  }
});

function esc(str) { 
  const d = document.createElement('div'); 
  d.textContent = str; 
  return d.innerHTML; 
}


// ── Spatial Upload Modal ─────────────────────────────────
$('btn-upload').addEventListener('click', () => {
  resetUpload();
  uploadOverlay.classList.add('active');
  document.body.style.overflow = 'hidden';
});

$('upload-close').addEventListener('click', () => {
  uploadOverlay.classList.remove('active');
  document.body.style.overflow = '';
});

const batchList = $('upload-batch-list');

function resetUpload() {
  pickedFiles = [];
  uploadPreview.innerHTML = '';
  dropContent.style.display = 'block';
  if(batchList) batchList.innerHTML = '';
  uploadMeta.style.display = 'none';
  uploadActions.style.display = 'none';
  uploadProgress.style.display = 'none';
  progressBar.style.width = '0%';
}

// Drag & Drop
dropzone.addEventListener('dragover', e => { e.preventDefault(); dropzone.classList.add('drag-over'); });
dropzone.addEventListener('dragleave', () => dropzone.classList.remove('drag-over'));
dropzone.addEventListener('drop', e => {
  e.preventDefault(); dropzone.classList.remove('drag-over');
  handleFiles(e.dataTransfer.files);
});
dropzone.addEventListener('click', () => { if (!pickedFiles.length) fileInput.click(); });
fileInput.addEventListener('change', e => handleFiles(e.target.files));

window.addEventListener('paste', e => {
  const items = (e.clipboardData || window.clipboardData).items;
  if (!items) return;
  const files = [];
  for (let i = 0; i < items.length; i++) {
    if (items[i].kind === 'file') {
      const file = items[i].getAsFile();
      if (file) files.push(file);
    }
  }
  if (files.length > 0) {
    if (!uploadOverlay.classList.contains('active')) {
      resetUpload();
      uploadOverlay.classList.add('active');
      document.body.style.overflow = 'hidden';
    }
    handleFiles(files);
  }
});

function handleFiles(files) {
  if (!files || !files.length) return;
  pickedFiles = Array.from(files).filter(f => !f.type || f.type === '' || f.type === 'application/octet-stream' || f.type.startsWith('image/') || f.type.startsWith('video/') || f.type.startsWith('audio/') || f.name.match(/\.(pdf|txt|md|glb|dat)$/i));
  if (!pickedFiles.length) return;

  dropContent.style.display = 'none';
  uploadPreview.innerHTML = '';
  if(batchList) batchList.innerHTML = '';

  pickedFiles.forEach(f => {
    const isImage = !f.type || f.type === '' || f.type === 'application/octet-stream' || f.type.startsWith('image/') || f.name.match(/\.(dat)$/i);
    if (isImage) {
      const reader = new FileReader();
      reader.onload = e => {
        const img = document.createElement('img');
        img.src = e.target.result;
        uploadPreview.appendChild(img);
        
        if(batchList) addBatchItem(f, e.target.result);
      };
      reader.readAsDataURL(f);
    } else {
      const div = document.createElement('div');
      div.className = 'universal-thumb';
      div.style.width = '100px'; div.style.height = '100px'; div.style.borderRadius = '16px';
      div.innerHTML = '<span>📄</span>';
      uploadPreview.appendChild(div);
      
      if(batchList) addBatchItem(f, '');
    }
  });

  function addBatchItem(f, src) {
    const item = document.createElement('div');
    item.className = 'batch-item';
    const preview = src ? `<img src="${src}" class="batch-item-img">` : `<div class="batch-item-img universal-thumb">📄</div>`;
    item.innerHTML = `
      ${preview}
      <div class="batch-item-inputs">
        <input type="text" class="full-width b-caption" placeholder="Title" value="${f.name.split('.')[0]}">
        <select class="b-cat">
          <option value="Portrait">Portrait</option>
          <option value="Lifestyle">Lifestyle</option>
          <option value="Creative">Creative</option>
        </select>
        <input type="text" class="b-person" placeholder="Person Name">
        <input type="text" class="b-emotion" placeholder="Tags / Emotion">
        <input type="text" class="b-sticker" placeholder="Emoji Sticker">
      </div>
    `;
    batchList.appendChild(item);
  }

  uploadMeta.style.display = 'block';
  uploadActions.style.display = 'block';
}

$('btn-submit').addEventListener('click', async () => {
  if (!pickedFiles.length) return;
  
  if (window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
    alert('Upload is not available in the hosted version. Please add photos via GitHub.');
    return;
  }
  
  uploadActions.style.display = 'none';
  uploadProgress.style.display = 'flex';
  
  const items = batchList ? batchList.querySelectorAll('.batch-item') : [];
  
  for (let i = 0; i < pickedFiles.length; i++) {
    const file = pickedFiles[i];
    const formData = new FormData();
    formData.append('photo', file);
    
    if (items[i]) {
      const inputs = items[i].querySelectorAll('input, select');
      formData.append('caption', inputs[0].value || file.name);
      formData.append('category', inputs[1].value || 'Creative');
      formData.append('person', inputs[2].value || 'Unknown');
      formData.append('emotion', inputs[3].value || '');
      formData.append('sticker', inputs[4].value || '');
    } else {
      formData.append('caption', file.name);
      formData.append('category', 'Creative');
      formData.append('person', 'Unknown');
    }
    
    try {
      const res = await fetch(window.VISION_CONFIG.API_BASE + '/upload', { method: 'POST', body: formData });
      if (!res.ok) throw new Error('Upload failed');
      const data = await res.json();
      if (data.ok && data.photo) {
        photos.push(data.photo);
      }
    } catch (e) {
      console.error(e);
      alert('Failed to upload ' + file.name);
    }
    
    progressBar.style.width = `${((i + 1) / pickedFiles.length) * 100}%`;
  }
  
  setTimeout(() => {
    uploadOverlay.classList.remove('active');
    document.body.style.overflow = '';
    applyFilters();
  }, 500);
});


// ── Cinematic Lightbox ───────────────────────────────────
const filmstripTrack = $('filmstrip-track');
const lbFilmstrip = $('lb-filmstrip');
const btnPlay = $('lb-play');
let slideshowInterval = null;
let isZoomed = false;

// Drawer
const detailDrawer = $('lb-detail-drawer');
const editCaption = $('edit-caption');
const editCategory = $('edit-category');
const editPerson = $('edit-person');
const editEmotion = $('edit-emotion');
const editState = $('edit-state');
const editFavorite = $('edit-favorite');

if ($('lb-info')) $('lb-info').addEventListener('click', () => detailDrawer.classList.toggle('active'));
if ($('drawer-close')) $('drawer-close').addEventListener('click', () => detailDrawer.classList.remove('active'));

function populateDrawer(p) {
  if (!p) return;
  if(editCaption) editCaption.value = p.caption || '';
  if(editCategory) editCategory.value = p.category || 'Portrait';
  if(editPerson) editPerson.value = p.person || '';
  if(editEmotion) editEmotion.value = p.emotion || '';
  if(editState) editState.value = p.state || 'published';
  if(editFavorite) editFavorite.checked = !!p.favorite;
}

[editCaption, editCategory, editPerson, editEmotion, editState, editFavorite].forEach(el => {
  if (el) el.addEventListener('change', () => {
    const p = filteredPhotos[currentLb];
    if (p) {
      const updates = {
        caption: editCaption.value, category: editCategory.value,
        person: editPerson.value, emotion: editEmotion.value,
        state: editState.value, favorite: editFavorite.checked
      };
      updatePhoto(p.id, updates);
      lbCaption.textContent = updates.caption;
    }
  });
});

function renderFilmstrip() {
  if (!filmstripTrack) return;
  filmstripTrack.innerHTML = '';
  filteredPhotos.forEach((p, idx) => {
    const ext = p.filename.split('.').pop().toLowerCase();
    const isVideo = ['mp4', 'webm', 'mov'].includes(ext);
    const isUniversal = ['mp3', 'wav', 'txt', 'md', 'pdf', 'glb'].includes(ext);
    const el = document.createElement(isVideo ? 'video' : (isUniversal ? 'div' : 'img'));
    
    if (isUniversal) {
       el.className = 'filmstrip-thumb universal-thumb';
       el.innerHTML = '<span>📄</span>';
    } else {
       if (isVideo) {

         el.src = `${window.VISION_CONFIG.ASSETS_BASE}/${p.filename}#t=0.001`;
         el.muted = true; el.loop = true; el.playsInline = true; el.preload = "metadata";
       } else {
         el.src = `${window.VISION_CONFIG.ASSETS_BASE}/${p.filename}`;
       }
       el.className = 'filmstrip-thumb';
    }
    el.addEventListener('click', () => {
      if (idx !== currentLb) switchTo(idx, idx > currentLb ? 1 : -1);
    });
    el.addEventListener('mouseenter', () => {
      addHover();
      if (isVideo) el.play().catch(e=>{});
    });
    el.addEventListener('mouseleave', () => {
      removeHover();
      if (isVideo) {
 el.pause(); el.currentTime = 0; }
    });
    filmstripTrack.appendChild(el);
  });
}

function openLb(i) {
  currentLb = i;
  const p = filteredPhotos[i];
  
  const ext = p.filename.split('.').pop().toLowerCase();
  const isVideo = ['mp4', 'webm', 'mov'].includes(ext);
  const isAudio = ['mp3', 'wav'].includes(ext);
  const isText = ['txt', 'md', 'pdf'].includes(ext);
  const is3D = ext === 'glb';
  const isUniversal = isAudio || isText || is3D;
  
  if (isVideo) {
    document.querySelector('.lb-glass-bg').style.backgroundImage = 'none';

    lbImg.style.display = 'none';
    if(lbUniversal) lbUniversal.style.display = 'none';
    lbVideo.src = `${window.VISION_CONFIG.ASSETS_BASE}/${p.filename}`;
    lbVideo.style.display = 'block';
  } else if (isUniversal) {
    lbImg.style.display = 'none';
    if(lbVideo) lbVideo.style.display = 'none';
    if(lbUniversal) {
      lbUniversal.style.display = 'flex';
      if (isAudio) {
         lbUniversal.innerHTML = getAudioHTML(p.filename);
         setTimeout(initAudioVisualizer, 50);
      } else if (isText) {
         lbUniversal.innerHTML = `<iframe src="${window.VISION_CONFIG.ASSETS_BASE}/${p.filename}" style="width:90vw; height:85vh; max-width:800px; border-radius:12px; background:rgba(245,245,247,0.95); border:none; box-shadow:0 20px 40px rgba(0,0,0,0.5);"></iframe>`;
      } else if (is3D) {
         lbUniversal.innerHTML = `<model-viewer src="${window.VISION_CONFIG.ASSETS_BASE}/${p.filename}" auto-rotate camera-controls shadow-intensity="1" style="width:90vw; height:85vh; outline:none;"></model-viewer>`;
      }
    }
  } else {
    if(lbVideo) lbVideo.style.display = 'none';
    if(lbUniversal) lbUniversal.style.display = 'none';
    lbImg.src = `${window.VISION_CONFIG.ASSETS_BASE}/${p.filename}`;
    lbImg.style.display = 'block';
    // Ambilight effect
    document.querySelector('.lb-glass-bg').style.backgroundImage = `url(${window.VISION_CONFIG.ASSETS_BASE}/${p.filename})`;
    document.querySelector('.lb-glass-bg').style.backgroundSize = 'cover';
    document.querySelector('.lb-glass-bg').style.backgroundPosition = 'center';
    document.querySelector('.lb-glass-bg').style.filter = 'blur(60px) saturate(200%) brightness(0.6)';
    document.querySelector('.lb-glass-bg').style.transform = 'scale(1.2)';

  }
  
  lbCaption.textContent = p.caption;
  $('lb-delete').dataset.id = p.id;
  
  populateDrawer(p);
  
  // Reset zoom and transition
  isZoomed = false;
  lbImg.classList.remove('zoomed');
  lbImg.style.transformOrigin = 'center center';
  lbImg.style.transition = '';
  lbImg.style.transform = '';
  lbImg.style.opacity = '';
  isAnimatingSwitch = false;
  
  // Sync filmstrip
  if (filmstripTrack) {
    const thumbs = filmstripTrack.querySelectorAll('.filmstrip-thumb');
    thumbs.forEach(t => t.classList.remove('active'));
    if (thumbs[i]) {
      thumbs[i].classList.add('active');
      const thumbRect = thumbs[i].getBoundingClientRect();
      const stripRect = lbFilmstrip.getBoundingClientRect();
      if (thumbRect.left < stripRect.left || thumbRect.right > stripRect.right) {
        thumbs[i].scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      }
    }
  }
  
  lightbox.classList.add('active');
  document.body.style.overflow = 'hidden';
}

function closeLb() {
  lightbox.classList.remove('active');
  document.body.style.overflow = currentView === 'starmap' ? 'hidden' : '';
  if (slideshowInterval) toggleSlideshow();
  isDirectorMode = false;
  setTimeout(() => { 
    if(!lightbox.classList.contains('active')) {
      lbImg.src = ''; 
      if(lbVideo) lbVideo.src = '';
      if(lbUniversal) lbUniversal.innerHTML = '';
    }
  }, 400);
}

function toggleSlideshow() {
  if (slideshowInterval) {
    clearInterval(slideshowInterval);
    slideshowInterval = null;
    btnPlay.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>`;
    btnPlay.classList.remove('active');
  } else {
    navLb(1);
    slideshowInterval = setInterval(() => navLb(1), 3500);
    btnPlay.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect></svg>`;
    btnPlay.classList.add('active');
  }
}
if (btnPlay) btnPlay.addEventListener('click', toggleSlideshow);

const lbImageContainer = $('lb-image-container');
let dragStartX = 0;
let dragCurrentX = 0;
let isDraggingLb = false;
let dragStartTime = 0;

lbImageContainer.addEventListener('mousedown', startLbDrag);
lbImageContainer.addEventListener('touchstart', startLbDrag, {passive: true});

window.addEventListener('mousemove', moveLbDrag);
window.addEventListener('touchmove', moveLbDrag, {passive: false});

window.addEventListener('mouseup', endLbDrag);
window.addEventListener('touchend', endLbDrag);

function startLbDrag(e) {
  if (isZoomed || isAnimatingSwitch || !lightbox.classList.contains('active')) return;
  if (e.target.closest('button') || e.target.closest('.lb-toolbar') || e.target.closest('.lb-filmstrip')) return;
  
  isDraggingLb = true;
  dragStartX = e.type.includes('mouse') ? e.clientX : e.touches[0].clientX;
  dragCurrentX = dragStartX;
  dragStartTime = Date.now();
  
  lbImg.style.transition = 'none';
}

function moveLbDrag(e) {
  if (!isDraggingLb) return;
  dragCurrentX = e.type.includes('mouse') ? e.clientX : e.touches[0].clientX;
  const diffX = dragCurrentX - dragStartX;
  
  const rotateY = diffX * 0.05; 
  lbImg.style.transform = `scale(0.95) translate3d(${diffX}px, 0, 0) rotateY(${rotateY}deg)`;
  
  if (e.cancelable) e.preventDefault();
}

function endLbDrag(e) {
  if (!isDraggingLb) return;
  isDraggingLb = false;
  
  const diffX = dragCurrentX - dragStartX;
  const timeDiff = Date.now() - dragStartTime;
  const velocity = Math.abs(diffX) / timeDiff;
  const threshold = window.innerWidth * 0.15;
  
  if (Math.abs(diffX) < 5 && timeDiff < 300) {
    lbImg.style.transform = '';
    lbImg.style.transition = '';
    return; // Was a click, handled by lbImg click listener
  }

  if (Math.abs(diffX) > threshold || velocity > 0.5) {
    const dir = diffX > 0 ? -1 : 1;
    lbImg.style.transition = 'transform 0.4s var(--ease-out), opacity 0.4s';
    const outX = diffX > 0 ? window.innerWidth : -window.innerWidth;
    lbImg.style.transform = `scale(0.9) translate3d(${outX}px, 0, 0) rotateY(${diffX > 0 ? 30 : -30}deg)`;
    lbImg.style.opacity = '0';
    
    isAnimatingSwitch = true;
    setTimeout(() => {
      isAnimatingSwitch = false;
      const nextIdx = (currentLb + dir + filteredPhotos.length) % filteredPhotos.length;
      switchTo(nextIdx, dir, true);
    }, 300);
  } else {
    lbImg.style.transition = 'transform 0.5s cubic-bezier(0.175, 0.885, 0.32, 1.275)';
    lbImg.style.transform = 'scale(1) translate3d(0, 0, 0) rotateY(0)';
    setTimeout(() => {
      if (!isDraggingLb) {
        lbImg.style.transition = '';
        lbImg.style.transform = '';
      }
    }, 500);
  }
}

lbImg.addEventListener('click', e => {
  if (Math.abs(dragCurrentX - dragStartX) > 5) return;
  isZoomed = !isZoomed;
  if (isZoomed) {
    lbImg.classList.add('zoomed');
    panImage(e);
  } else {
    lbImg.classList.remove('zoomed');
    lbImg.style.transformOrigin = 'center center';
  }
});

window.addEventListener('mousemove', e => {
  if (isZoomed) panImage(e);
});

function panImage(e) {
  const x = (e.clientX / window.innerWidth) * 100;
  const y = (e.clientY / window.innerHeight) * 100;
  lbImg.style.transformOrigin = `${x}% ${y}%`;
}

$('lb-close').addEventListener('click', closeLb);
$('lb-prev').addEventListener('click', () => navLb(-1));
$('lb-next').addEventListener('click', () => navLb(1));

let isAnimatingSwitch = false;

async function switchTo(index, dir, skipOut = false) {
  if (isAnimatingSwitch || index === currentLb) return;
  isAnimatingSwitch = true;
  
  isZoomed = false;
  lbImg.classList.remove('zoomed');
  lbImg.style.transformOrigin = 'center center';
  
  const outX = dir === 1 ? -50 : 50; 
  
  if (!skipOut) {
    lbImg.style.transition = 'transform 0.3s cubic-bezier(0.3, 0, 0.8, 0.15), opacity 0.3s';
    lbImg.style.transform = `scale(0.85) translate3d(${outX}vw, 0, -100px) rotateY(${dir === 1 ? -15 : 15}deg)`;
    lbImg.style.opacity = '0';
    await new Promise(r => setTimeout(r, 300));
  }
  
  currentLb = index;
  const p = filteredPhotos[currentLb];
  
  const ext = p.filename.split('.').pop().toLowerCase();
  const isVideo = ['mp4', 'webm', 'mov'].includes(ext);
  const isAudio = ['mp3', 'wav'].includes(ext);
  const isText = ['txt', 'md', 'pdf'].includes(ext);
  const is3D = ext === 'glb';
  const isUniversal = isAudio || isText || is3D;
  
  if (isVideo) {
    document.querySelector('.lb-glass-bg').style.backgroundImage = 'none';

    lbImg.style.display = 'none';
    if(lbUniversal) lbUniversal.style.display = 'none';
    if(lbVideo) {
      lbVideo.src = `${window.VISION_CONFIG.ASSETS_BASE}/${p.filename}`;
      lbVideo.style.display = 'block';
      lbVideo.style.transition = lbImg.style.transition;
      lbVideo.style.transform = lbImg.style.transform;
      lbVideo.style.opacity = lbImg.style.opacity;
    }
  } else if (isUniversal) {
    lbImg.style.display = 'none';
    if(lbVideo) lbVideo.style.display = 'none';
    if(lbUniversal) {
      lbUniversal.style.display = 'flex';
      if (isAudio) {
         lbUniversal.innerHTML = getAudioHTML(p.filename);
         setTimeout(initAudioVisualizer, 50);
      } else if (isText) {
         lbUniversal.innerHTML = `<iframe src="${window.VISION_CONFIG.ASSETS_BASE}/${p.filename}" style="width:90vw; height:85vh; max-width:800px; border-radius:12px; background:rgba(245,245,247,0.95); border:none; box-shadow:0 20px 40px rgba(0,0,0,0.5);"></iframe>`;
      } else if (is3D) {
         lbUniversal.innerHTML = `<model-viewer src="${window.VISION_CONFIG.ASSETS_BASE}/${p.filename}" auto-rotate camera-controls shadow-intensity="1" style="width:90vw; height:85vh; outline:none;"></model-viewer>`;
      }
      lbUniversal.style.transition = lbImg.style.transition;
      lbUniversal.style.transform = lbImg.style.transform;
      lbUniversal.style.opacity = lbImg.style.opacity;
    }
  } else {
    if(lbVideo) lbVideo.style.display = 'none';
    if(lbUniversal) lbUniversal.style.display = 'none';
    lbImg.src = `${window.VISION_CONFIG.ASSETS_BASE}/${p.filename}`;
    lbImg.style.display = 'block';
    // Ambilight effect
    document.querySelector('.lb-glass-bg').style.backgroundImage = `url(${window.VISION_CONFIG.ASSETS_BASE}/${p.filename})`;
    document.querySelector('.lb-glass-bg').style.backgroundSize = 'cover';
    document.querySelector('.lb-glass-bg').style.backgroundPosition = 'center';
    document.querySelector('.lb-glass-bg').style.filter = 'blur(60px) saturate(200%) brightness(0.6)';
    document.querySelector('.lb-glass-bg').style.transform = 'scale(1.2)';

  }
  
  lbCaption.textContent = p.caption;
  $('lb-delete').dataset.id = p.id;
  populateDrawer(p);
  
  if (filmstripTrack) {
    const thumbs = filmstripTrack.querySelectorAll('.filmstrip-thumb');
    thumbs.forEach(t => t.classList.remove('active'));
    if (thumbs[index]) {
      thumbs[index].classList.add('active');
      const thumbRect = thumbs[index].getBoundingClientRect();
      const stripRect = lbFilmstrip.getBoundingClientRect();
      if (thumbRect.left < stripRect.left || thumbRect.right > stripRect.right) {
        thumbs[index].scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      }
    }
  }
  
  lbImg.style.transition = 'none';
  lbImg.style.transform = `scale(0.85) translate3d(${-outX}vw, 0, -100px) rotateY(${dir === 1 ? 15 : -15}deg)`;
  
  void lbImg.offsetWidth;
  
  lbImg.style.transition = 'transform 0.6s cubic-bezier(0.175, 0.885, 0.32, 1.275), opacity 0.6s';
  lbImg.style.transform = 'scale(1) translate3d(0, 0, 0) rotateY(0)';
  lbImg.style.opacity = '1';
  
  setTimeout(() => {
    lbImg.style.transition = '';
    lbImg.style.transform = '';
    lbImg.style.opacity = '';
    isAnimatingSwitch = false;
  }, 600);
}

function navLb(dir) {
  if(!filteredPhotos.length) return;
  const nextIdx = (currentLb + dir + filteredPhotos.length) % filteredPhotos.length;
  switchTo(nextIdx, dir);
}

document.addEventListener('keydown', e => {
  if (!lightbox.classList.contains('active')) return;
  if (e.key === 'Escape') closeLb();
  if (e.key === 'ArrowLeft') navLb(-1);
  if (e.key === 'ArrowRight') navLb(1);
  if (e.key === ' ') {
    e.preventDefault();
    toggleSlideshow();
  }
  if (['1','2','3','4'].includes(e.key)) {
    const idx = parseInt(e.key) - 1;
    const btns = document.querySelectorAll('.reaction-btn');
    if (btns[idx]) {
       const emojiStr = btns[idx].dataset.emoji;
       spawnEmoji(emojiStr);
       btns[idx].style.transform = 'scale(1.5)';
       setTimeout(() => btns[idx].style.transform = '', 200);
       
       const p = filteredPhotos[currentLb];
       if (p) {
         p.likes = (p.likes || 0) + 1;
         p.sticker = emojiStr;
         updatePhoto(p.id, { likes: p.likes, sticker: p.sticker });
       }
    }
  }
});

// ── Client-Side Updates (localStorage) ──────────────────
function updatePhoto(id, updates) {
  const p = photos.find(x => x.id === id);
  if (p) Object.assign(p, updates);

  if (window.VISION_CONFIG.API_BASE.startsWith('http')) {
    fetch(`${window.VISION_CONFIG.API_BASE}/photos/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates)
    }).catch(e => console.error('API update failed', e));
  } else {
    const overrides = loadLocalOverrides();
    overrides[id] = overrides[id] || {};
    Object.assign(overrides[id], updates);
    saveLocalOverrides(overrides);
  }

  // Update DOM
  const card = document.querySelector(`.editorial-card[data-index="${currentLb}"]`);
  if (card) {
    const title = card.querySelector('.card-title');
    if (title) title.textContent = p.caption || '';
    const lk = card.querySelector('.card-likes');
    if (lk) lk.innerHTML = `<svg viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>${p.likes || 0}`;
    const st = card.querySelector('.card-sticker');
    if (st) st.textContent = p.sticker || '';
  }
}

document.querySelectorAll('.reaction-btn').forEach((btn) => {
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const emojiStr = btn.dataset.emoji;
    spawnEmoji(emojiStr, e.clientX, e.clientY);
    const p = filteredPhotos[currentLb];
    if (p) {
      p.likes = (p.likes || 0) + 1;
      p.sticker = emojiStr;
      updatePhoto(p.id, { likes: p.likes, sticker: p.sticker });
    }
  });
});

if ($('lb-like')) {
  $('lb-like').addEventListener('click', (e) => {
    const p = filteredPhotos[currentLb];
    if (p) {
      p.likes = (p.likes || 0) + 1;
      updatePhoto(p.id, { likes: p.likes });
      $('lb-like').classList.add('liked');
      spawnEmoji('❤️', e.clientX, e.clientY);
      setTimeout(() => $('lb-like').classList.remove('liked'), 300);
    }
  });
}

function spawnEmoji(emojiStr, startX, startY) {
  if (!startX || !startY) {
    startX = window.innerWidth / 2;
    startY = window.innerHeight / 2;
  }
  
  const count = Math.floor(Math.random() * 4) + 4; // 4 to 7 emojis per burst
  for (let i = 0; i < count; i++) {
    const el = document.createElement('div');
    el.className = 'floating-emoji';
    el.textContent = emojiStr;
    el.style.left = `${startX}px`;
    el.style.top = `${startY}px`;
    
    const angle = Math.random() * Math.PI * 2;
    const velocity = 150 + Math.random() * 350; 
    const dx = Math.cos(angle) * velocity;
    const dy = Math.sin(angle) * velocity - 100;
    
    el.style.setProperty('--dx', `${dx}px`);
    el.style.setProperty('--dy', `${dy}px`);
    el.style.setProperty('--rot-start', `${(Math.random() - 0.5) * 60}deg`);
    el.style.setProperty('--rot-end', `${(Math.random() - 0.5) * 360}deg`);
    
    lightbox.appendChild(el);
    setTimeout(() => el.remove(), 1500);
  }
}

$('lb-delete').addEventListener('click', async () => {
  const id = $('lb-delete').dataset.id;
  if (!confirm('Are you sure you want to hide this portrait?')) return;
  
  // Mark as deleted in localStorage
  const overrides = loadLocalOverrides();
  overrides._deleted = overrides._deleted || [];
  overrides._deleted.push(id);
  saveLocalOverrides(overrides);
  
  photos = photos.filter(p => p.id !== id);
  closeLb();
  applyFilters();
});


// ── Director Mode ──────────────────────────────────────────
let isDirectorMode = false;

$('btn-director').addEventListener('click', () => {
  if (filteredPhotos.length === 0) return;
  isDirectorMode = true;
  
  // Start lightbox with cinematic feels
  lightbox.classList.add('cinematic');
  openLb(0);
  
  if (slideshowInterval) clearInterval(slideshowInterval);
  const btnPlay = $('lb-play');
  if (btnPlay) {
    btnPlay.classList.add('active');
    btnPlay.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect></svg>`;
  }
  
  // Cinematic auto-play
  lbImg.style.transition = 'transform 4s linear, opacity 1s';
  lbImg.style.transform = 'scale(1.1)';
  
  slideshowInterval = setInterval(() => {
    if (!isDirectorMode) {
       clearInterval(slideshowInterval);
       slideshowInterval = null;
       if (btnPlay) {
         btnPlay.classList.remove('active');
         btnPlay.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>`;
       }
       return;
    }
    navLb(1);
    setTimeout(() => {
      lbImg.style.transition = 'none';
      lbImg.style.transform = 'scale(1)';
      void lbImg.offsetWidth;
      lbImg.style.transition = 'transform 4s linear, opacity 1s';
      lbImg.style.transform = 'scale(1.1)';
    }, 600);
  }, 4000);
});

// ── Star Map View ──────────────────────────────────────────
let starmapAnim;
const canvas = $('starmap-canvas');
const ctx = canvas ? canvas.getContext('2d') : null;

function initStarMap() {
  if (!canvas || currentView !== 'starmap') return;
  
  cancelAnimationFrame(starmapAnim);
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  
  const nodes = filteredPhotos.map(p => ({
    x: Math.random() * canvas.width,
    y: Math.random() * canvas.height,
    vx: 0, vy: 0,
    photo: p,
    radius: 40 + (p.likes || 0) * 4,
    img: new Image()
  }));
  nodes.forEach(n => n.img.src = `${window.VISION_CONFIG.ASSETS_BASE}/${n.photo.filename}`);
  
  const links = [];
  for(let i=0; i<nodes.length; i++) {
    for(let j=i+1; j<nodes.length; j++) {
      let weight = 0;
      if (nodes[i].photo.person === nodes[j].photo.person && nodes[i].photo.person !== 'Unknown') weight += 3;
      if (nodes[i].photo.category === nodes[j].photo.category) weight += 1;
      if (weight > 0) links.push({ s: nodes[i], t: nodes[j], w: weight });
    }
  }
  
  // Mouse interaction
  let mx = -1000, my = -1000, isMouseDown = false, draggedNode = null, clickTime = 0;
  canvas.onmousemove = e => { 
    mx = e.clientX; my = e.clientY; 
    if (draggedNode) {
      draggedNode.x = mx; draggedNode.y = my; draggedNode.vx = 0; draggedNode.vy = 0;
    }
  };
  canvas.onmousedown = e => { 
    isMouseDown = true;
    clickTime = Date.now();
    for(let i=nodes.length-1; i>=0; i--) {
      const dx = e.clientX - nodes[i].x;
      const dy = e.clientY - nodes[i].y;
      if (dx*dx + dy*dy <= nodes[i].radius*nodes[i].radius) {
        draggedNode = nodes[i];
        break;
      }
    }
  };
  canvas.onmouseup = e => { 
    isMouseDown = false; 
    if (draggedNode && (Date.now() - clickTime < 250)) {
       // Click detected
       const idx = filteredPhotos.findIndex(p => p.id === draggedNode.photo.id);
       if (idx > -1) { openLb(idx); }
    }
    draggedNode = null;
  };
  canvas.onmouseleave = () => { isMouseDown = false; mx = -1000; my = -1000; draggedNode = null; };
  
  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    const cx = canvas.width/2;
    const cy = canvas.height/2;
    
    for(let i=0; i<nodes.length; i++) {
       const n1 = nodes[i];
       if (n1 !== draggedNode) {
         // Gravity to center
         n1.vx += (cx - n1.x) * 0.0001;
         n1.vy += (cy - n1.y) * 0.0001;
         
         // Mouse repulsion (only if not dragging)
         if (mx > -1000 && !draggedNode) {
           const dx = mx - n1.x;
           const dy = my - n1.y;
           const dist = Math.sqrt(dx*dx + dy*dy) || 1;
           if (dist < 200) {
              const f = (200 - dist) * 0.002 * (isMouseDown ? 1 : -1);
              n1.vx += (dx/dist) * f;
              n1.vy += (dy/dist) * f;
           }
         }
       }
       
       for(let j=i+1; j<nodes.length; j++) {
          const n2 = nodes[j];
          const dx = n2.x - n1.x;
          const dy = n2.y - n1.y;
          const dist = Math.sqrt(dx*dx + dy*dy) || 1;
          const minDist = n1.radius + n2.radius + 40;
          if (dist < minDist) {
            const f = (minDist - dist) * 0.015;
            if (n1 !== draggedNode) { n1.vx -= (dx/dist) * f; n1.vy -= (dy/dist) * f; }
            if (n2 !== draggedNode) { n2.vx += (dx/dist) * f; n2.vy += (dy/dist) * f; }
          }
       }
    }
    
    // Attraction
    links.forEach(l => {
       const dx = l.t.x - l.s.x;
       const dy = l.t.y - l.s.y;
       const dist = Math.sqrt(dx*dx + dy*dy) || 1;
       const targetDist = l.s.radius + l.t.radius + 100;
       const f = (dist - targetDist) * 0.0005 * l.w;
       if (l.s !== draggedNode) { l.s.vx += (dx/dist) * f; l.s.vy += (dy/dist) * f; }
       if (l.t !== draggedNode) { l.t.vx -= (dx/dist) * f; l.t.vy -= (dy/dist) * f; }
       
       ctx.save();
       ctx.beginPath();
       ctx.moveTo(l.s.x, l.s.y);
       ctx.lineTo(l.t.x, l.t.y);
       
       // Optimization: Use solid color with opacity instead of expensive gradients/shadows per frame
       ctx.strokeStyle = l.w > 2 ? 'rgba(10, 132, 255, 0.5)' : 'rgba(255, 255, 255, 0.15)';
       ctx.lineWidth = l.w > 2 ? 2 : 1;
       ctx.stroke();
       ctx.restore();
    });
    
    nodes.forEach(n => {
       if (n !== draggedNode) {
         n.vx *= 0.85;
         n.vy *= 0.85;
         n.x += n.vx;
         n.y += n.vy;
         
         // Constrain to bounds
         if(n.x < n.radius) { n.x = n.radius; n.vx *= -1; }
         if(n.x > canvas.width - n.radius) { n.x = canvas.width - n.radius; n.vx *= -1; }
         if(n.y < n.radius) { n.y = n.radius; n.vy *= -1; }
         if(n.y > canvas.height - n.radius) { n.y = canvas.height - n.radius; n.vy *= -1; }
       }
       
       const currentRadius = n === draggedNode ? n.radius * 1.1 : n.radius;
       
       // 1. Drop shadow (Optimized: Fake shadow without blur)
       ctx.save();
       ctx.beginPath();
       const offset = n === draggedNode ? 12 : 6;
       ctx.arc(n.x, n.y + offset, currentRadius, 0, Math.PI*2);
       ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
       ctx.fill();
       ctx.restore();
       
       // 2. Image
       ctx.save();
       ctx.beginPath();
       ctx.arc(n.x, n.y, currentRadius, 0, Math.PI*2);
       ctx.clip();
       if (n.img.complete && n.img.naturalWidth > 0) {
         ctx.drawImage(n.img, n.x - currentRadius, n.y - currentRadius, currentRadius*2, currentRadius*2);
       } else {
         ctx.fillStyle = '#222';
         ctx.fill();
       }
       ctx.restore();
       
       // 3. Liquid Glass highlight (Optimized: No radial gradient per frame)
       ctx.save();
       ctx.beginPath();
       ctx.arc(n.x, n.y, currentRadius, 0, Math.PI*2);
       ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
       ctx.fill();
       
       // Add a simple top-left white crescent to fake 3D glass
       ctx.beginPath();
       ctx.arc(n.x, n.y, currentRadius, Math.PI, Math.PI * 1.5);
       ctx.lineWidth = 4;
       ctx.strokeStyle = 'rgba(255,255,255,0.3)';
       ctx.stroke();

       ctx.beginPath();
       ctx.arc(n.x, n.y, currentRadius, 0, Math.PI*2);
       ctx.lineWidth = n === draggedNode ? 3 : 1.5;
       ctx.strokeStyle = n === draggedNode ? 'rgba(255,255,255,1)' : 'rgba(255,255,255,0.2)';
       ctx.stroke();
       ctx.restore();
       
       if (n.photo.person && n.photo.person !== 'Unknown') {
          ctx.font = "14px 'SF Pro Display', sans-serif";
          ctx.fillStyle = "rgba(255,255,255,0.9)";
          ctx.textAlign = "center";
          ctx.fillText(n.photo.person, n.x, n.y + currentRadius + 20);
       }
       
       if (n.photo.sticker) {
          ctx.font = "24px sans-serif";
          ctx.fillText(n.photo.sticker, n.x + currentRadius - 12, n.y - currentRadius + 12);
       }
    });
    
    starmapAnim = requestAnimationFrame(draw);
  }
  draw();
}

window.addEventListener('resize', () => {
   if (currentView === 'starmap') initStarMap();
});

// ── Multimodal Interactions (Camera, Voice, TTS) ─────────

// --- Camera Capture ---
const btnCamera = $('btn-camera');
const cameraStream = $('camera-stream');
const btnCapture = $('btn-capture');
let localStream = null;

if (btnCamera) {
  btnCamera.addEventListener('click', async (e) => {
    e.stopPropagation();
    try {
      localStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
      cameraStream.srcObject = localStream;
      cameraStream.style.display = 'block';
      btnCapture.style.display = 'block';
      $('drop-content').style.display = 'none';
    } catch (err) {
      console.error('Camera access denied:', err);
      alert('Camera access denied or not available.');
    }
  });
}

if (btnCapture) {
  btnCapture.addEventListener('click', (e) => {
    e.stopPropagation();
    const canvas = document.createElement('canvas');
    canvas.width = cameraStream.videoWidth;
    canvas.height = cameraStream.videoHeight;
    canvas.getContext('2d').drawImage(cameraStream, 0, 0);
    
    // Convert to file
    canvas.toBlob(blob => {
      const file = new File([blob], `capture-${Date.now()}.jpg`, { type: 'image/jpeg' });
      // Stop camera
      if (localStream) {
        localStream.getTracks().forEach(track => track.stop());
        localStream = null;
      }
      cameraStream.style.display = 'none';
      btnCapture.style.display = 'none';
      
      handleFiles([file]);
    }, 'image/jpeg', 0.9);
  });
}

// --- Voice Search ---
const btnVoiceSearch = $('btn-voice-search');
if (btnVoiceSearch) {
  btnVoiceSearch.addEventListener('click', () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert('Voice search is not supported in your browser.');
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = 'zh-CN'; // Support Chinese and English mixed
    btnVoiceSearch.style.color = '#ff3b30'; // Red indicating listening
    btnVoiceSearch.style.transform = 'scale(1.1)';
    
    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      paletteInput.value = transcript.replace(/[.,。，]/g, '');
      currentSearch = paletteInput.value;
      applyFilters();
    };
    
    const resetVoiceBtn = () => {
      btnVoiceSearch.style.color = '';
      btnVoiceSearch.style.transform = '';
    };
    
    recognition.onerror = resetVoiceBtn;
    recognition.onend = resetVoiceBtn;
    recognition.start();
  });
}

// --- Photo Narration (Text-to-Speech) ---
const btnNarrate = $('lb-narrate');
let isNarrating = false;

if (btnNarrate) {
  btnNarrate.addEventListener('click', () => {
    if (isNarrating) {
      window.speechSynthesis.cancel();
      isNarrating = false;
      btnNarrate.style.color = '';
      return;
    }
    
    const p = filteredPhotos[currentLb];
    if (!p) return;
    
    // Create an immersive caption description
    const text = `This is ${p.caption}. ${p.person !== 'Unknown' ? 'Featuring ' + p.person + '.' : ''} It is categorized under ${p.category}. ${p.emotion ? 'Vibe is ' + p.emotion + '.' : ''} ${p.sticker ? 'It has a ' + p.sticker + ' reaction.' : ''}`;
    
    const utterance = new SpeechSynthesisUtterance(text);
    // Find an English/Chinese voice if possible
    const voices = window.speechSynthesis.getVoices();
    const preferredVoice = voices.find(v => v.lang.includes('zh-') || v.lang.includes('en-'));
    if (preferredVoice) utterance.voice = preferredVoice;
    
    utterance.rate = 0.95;
    utterance.pitch = 1.05;
    
    utterance.onend = () => {
      isNarrating = false;
      btnNarrate.style.color = '';
    };
    
    isNarrating = true;
    btnNarrate.style.color = '#0a84ff';
    window.speechSynthesis.speak(utterance);
  });
}

// Intercept closeLb and navLb to stop narration
const origCloseLb = closeLb;
window.closeLb = function() {
  if (isNarrating) { window.speechSynthesis.cancel(); isNarrating = false; if(btnNarrate) btnNarrate.style.color = ''; }
  origCloseLb();
};

const origNavLb = navLb;
window.navLb = function(dir) {
  if (isNarrating) { window.speechSynthesis.cancel(); isNarrating = false; if(btnNarrate) btnNarrate.style.color = ''; }
  origNavLb(dir);
};

// Also intercept keydown N to narrate
document.addEventListener('keydown', e => {
  if (lightbox.classList.contains('active') && (e.key === 'n' || e.key === 'N')) {
    if (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'SELECT') return;
    e.preventDefault();
    if(btnNarrate) btnNarrate.click();
  }
});

// --- Generative Ambient Music (Web Audio API) ---
const btnMusic = $('btn-music');
let audioCtx = null;
let musicInterval = null;

function toggleMusic() {
  if (audioCtx) {
    clearInterval(musicInterval);
    audioCtx.close();
    audioCtx = null;
    if(btnMusic) btnMusic.style.color = '';
    return;
  }
  
  audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  const masterGain = audioCtx.createGain();
  masterGain.gain.value = 0.15; // Extremely soft master volume
  
  const filter = audioCtx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 600; // Warm, muffled sound
  filter.Q.value = 0.5;
  
  masterGain.connect(filter);
  filter.connect(audioCtx.destination);
  
  // Pentatonic scale (C major pentatonic lower octaves)
  const scale = [130.81, 146.83, 164.81, 196.00, 220.00, 261.63, 293.66, 329.63]; 
  
  const playNote = () => {
    if (!audioCtx) return;
    const freq = scale[Math.floor(Math.random() * scale.length)];
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    
    osc.type = 'sine'; // Purest tone, no noise
    osc.frequency.value = freq;
    
    // Very slow attack and release
    gain.gain.setValueAtTime(0, audioCtx.currentTime);
    gain.gain.linearRampToValueAtTime(0.3, audioCtx.currentTime + 4);
    gain.gain.linearRampToValueAtTime(0, audioCtx.currentTime + 10);
    
    osc.connect(gain);
    gain.connect(masterGain);
    
    osc.start(audioCtx.currentTime);
    osc.stop(audioCtx.currentTime + 10);
  };

  // Play initial notes
  playNote();
  setTimeout(playNote, 2000);
  setTimeout(playNote, 4000);
  
  // Loop continuous soft notes
  musicInterval = setInterval(playNote, 3500);
  
  if(btnMusic) btnMusic.style.color = '#0a84ff';
}

if (btnMusic) {
  btnMusic.addEventListener('click', toggleMusic);
  document.addEventListener('keydown', e => {
    if (e.key === 'm' || e.key === 'M') {
      if (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'SELECT') return;
      toggleMusic();
    }
  });
}

// --- Dynamic Vibe Color Extraction ---
function extractColorAndApply(imgEl) {
  if (!imgEl || !imgEl.complete) return;
  try {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const ctx = c.getContext('2d');
    ctx.drawImage(imgEl, 0, 0, 64, 64);
    const data = ctx.getImageData(0,0,64,64).data;
    let r=0, g=0, b=0, count=0;
    for(let i=0; i<data.length; i+=16) { 
      r+=data[i]; g+=data[i+1]; b+=data[i+2]; count++; 
    }
    r = Math.floor(r/count);
    g = Math.floor(g/count);
    b = Math.floor(b/count);
    
    const orbs = document.querySelectorAll('.glow-orb');
    if(orbs[0]) orbs[0].style.background = `rgba(${r}, ${g}, ${b}, 0.5)`;
    if(orbs[1]) orbs[1].style.background = `rgba(${255-r}, ${Math.max(0, g-50)}, ${Math.min(255, b+50)}, 0.4)`;
  } catch(e) {
    // Cross-origin or tainted canvas ignore
  }
}

if (lbImg) {
  lbImg.addEventListener('load', () => extractColorAndApply(lbImg));
}

// --- Audio Visualizer ---
function getAudioHTML(filename) {
  return `<div class="lb-audio-wrapper" style="display:flex; flex-direction:column; align-items:center; width:100%;">
    <canvas id="audio-visualizer" width="400" height="120"></canvas>
    <audio id="lb-audio-element" src="${window.VISION_CONFIG.ASSETS_BASE}/${filename}" controls autoplay style="width:100%; min-width:300px;"></audio>
  </div>`;
}

let visualizerAnim;
function initAudioVisualizer() {
  const audio = $('lb-audio-element');
  const canvas = $('audio-visualizer');
  if (!audio || !canvas) return;
  const ctx = canvas.getContext('2d');
  
  let actx;
  audio.addEventListener('play', () => {
    if (!actx) {
      try {
        actx = new (window.AudioContext || window.webkitAudioContext)();
        const src = actx.createMediaElementSource(audio);
        const analyser = actx.createAnalyser();
        src.connect(analyser);
        analyser.connect(actx.destination);
        analyser.fftSize = 256;
        const bufferLength = analyser.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);
        
        function draw() {
          if (!document.body.contains(canvas)) return; 
          visualizerAnim = requestAnimationFrame(draw);
          analyser.getByteFrequencyData(dataArray);
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          const barWidth = (canvas.width / bufferLength) * 2.5;
          let barHeight;
          let x = 0;
          for(let i = 0; i < bufferLength; i++) {
            barHeight = dataArray[i] / 2;
            ctx.fillStyle = 'rgb(' + (barHeight+100) + ',150,255)';
            ctx.fillRect(x, canvas.height - barHeight, barWidth, barHeight);
            x += barWidth + 1;
          }
        }
        draw();
      } catch(e) { console.warn("Audio Context init failed", e); }
    }
  });
}

// --- Magic Enhance AI ---
const btnEnhance = $('lb-enhance');
if (btnEnhance) {
  btnEnhance.addEventListener('click', (e) => {
    if (!lbImg || lbImg.style.display === 'none') return; // only for images
    
    // Add scan line
    const scanLine = document.createElement('div');
    scanLine.className = 'lb-enhance-scan';
    lbImageContainer.appendChild(scanLine);
    
    // Play a shiny sound effect (reuse synth)
    try {
      const actx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = actx.createOscillator();
      const gain = actx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(800, actx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(1600, actx.currentTime + 0.5);
      gain.gain.setValueAtTime(0, actx.currentTime);
      gain.gain.linearRampToValueAtTime(0.1, actx.currentTime + 0.1);
      gain.gain.exponentialRampToValueAtTime(0.01, actx.currentTime + 1);
      osc.connect(gain); gain.connect(actx.destination);
      osc.start(); osc.stop(actx.currentTime + 1);
    } catch(err) {}

    // Show particles
    spawnEmoji('✨', e.clientX, e.clientY);
    btnEnhance.style.color = '#0a84ff';
    btnEnhance.style.transform = 'scale(1.2)';
    
    setTimeout(() => {
      if (scanLine.parentNode) scanLine.remove();
      lbImg.classList.add('magic-enhanced');
      btnEnhance.style.transform = '';
      setTimeout(() => btnEnhance.style.color = '', 500);
    }, 1500);
  });
}

// Also remove enhanced state when switching photos
const originalSwitchTo = switchTo;
window.switchTo = async function(index, dir, skipOut) {
  if (lbImg) lbImg.classList.remove('magic-enhanced');
  const scans = document.querySelectorAll('.lb-enhance-scan');
  scans.forEach(s => s.remove());
  return originalSwitchTo(index, dir, skipOut);
}

// --- Spatial Flow View ---
let flowIndex = 0;
function initFlowView() {
  const container = $('flow-container');
  if (!container || currentView !== 'flow') return;
  container.innerHTML = '';
  
  if (filteredPhotos.length === 0) {
    container.innerHTML = '<p>No photos to show in Flow.</p>';
    return;
  }
  
  filteredPhotos.forEach((p, idx) => {
    const card = document.createElement('div');
    card.className = 'flow-card';
    card.dataset.index = idx;
    
    const ext = p.filename.split('.').pop().toLowerCase();
    if (['mp4', 'webm', 'mov'].includes(ext)) {
      card.innerHTML = `<video src="${window.VISION_CONFIG.ASSETS_BASE}/${p.filename}#t=0.001" loop muted playsinline></video>`;
    } else {
      card.innerHTML = `<img src="${window.VISION_CONFIG.ASSETS_BASE}/${p.filename}" alt="">`;
    }
    
    card.addEventListener('click', () => {
      if (flowIndex === idx) openLb(idx);
      else { flowIndex = idx; updateFlow(); }
    });
    container.appendChild(card);
  });
  
  flowIndex = 0;
  updateFlow();
  
  // Mousewheel navigation in flow view
  window.addEventListener('wheel', flowScrollHandler, {passive: false});
}

let flowScrollTimeout;
function flowScrollHandler(e) {
  if (currentView !== 'flow' || lightbox.classList.contains('active')) return;
  e.preventDefault();
  if (flowScrollTimeout) return;
  flowScrollTimeout = setTimeout(() => flowScrollTimeout = null, 100); // debounce
  
  if (e.deltaY > 0) flowIndex = Math.min(flowIndex + 1, filteredPhotos.length - 1);
  else flowIndex = Math.max(flowIndex - 1, 0);
  updateFlow();
}

// Remove scroll handler when leaving flow
document.querySelectorAll('.view-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    if (btn.dataset.view !== 'flow') {
      window.removeEventListener('wheel', flowScrollHandler);
    }
  });
});

function updateFlow() {
  const cards = document.querySelectorAll('.flow-card');
  if (!cards.length) return;
  
  cards.forEach((card, i) => {
    card.className = 'flow-card';
    if (i === flowIndex) {
      card.classList.add('active');
      const v = card.querySelector('video');
      if (v) v.play().catch(()=>{});
    } else if (i === flowIndex - 1) {
      card.classList.add('prev-1');
      const v = card.querySelector('video');
      if (v) { v.pause(); v.currentTime = 0; }
    } else if (i === flowIndex + 1) {
      card.classList.add('next-1');
      const v = card.querySelector('video');
      if (v) { v.pause(); v.currentTime = 0; }
    } else if (i === flowIndex - 2) {
      card.classList.add('prev-2');
    } else if (i === flowIndex + 2) {
      card.classList.add('next-2');
    } else {
      card.classList.add('hidden');
    }
  });
}

// ── 1. Scrapbook Desktop Mode ────────────────────────────
let scrapbookZ = 100;
function initScrapbook() {
  const container = $('scrapbook-container');
  if (!container || currentView !== 'scrapbook') return;
  container.innerHTML = '';
  
  if (filteredPhotos.length === 0) {
    container.innerHTML = '<p style="color:white;text-align:center;margin-top:20vh;">No photos to scrapbook.</p>';
    return;
  }

  // Take up to 30 photos for scrapbook to avoid clutter
  const sbPhotos = filteredPhotos.slice(0, 30);
  
  sbPhotos.forEach((p, idx) => {
    const card = document.createElement('div');
    card.className = 'scrapbook-card';
    
    // Random position and rotation
    const maxW = window.innerWidth - 300;
    const maxH = window.innerHeight - 300;
    const x = Math.max(20, Math.random() * maxW);
    const y = Math.max(80, Math.random() * maxH);
    const rot = (Math.random() - 0.5) * 40; // -20 to 20 deg
    
    card.style.left = `${x}px`;
    card.style.top = `${y}px`;
    card.style.transform = `rotate(${rot}deg)`;
    
    const ext = p.filename.split('.').pop().toLowerCase();
    let media = '';
    if (['mp4', 'webm', 'mov'].includes(ext)) {
      media = `<video src="${window.VISION_CONFIG.ASSETS_BASE}/${p.filename}#t=0.001" loop muted playsinline></video>`;
    } else {
      media = `<img src="${window.VISION_CONFIG.ASSETS_BASE}/${p.filename}" draggable="false" alt="">`;
    }
    
    card.innerHTML = `
      ${media}
      <div class="scrapbook-caption">${esc(p.caption)}</div>
    `;
    
    // Premium Draggable & Rotation logic
    let isDragging = false;
    let currentX = 0, currentY = 0;
    let dragStartX = 0, dragStartY = 0;
    let lastX = 0, lastY = 0;
    let velX = 0, velY = 0;
    let isJustPickedUp = false;
    
    // Multi-touch tracking
    let pointers = new Map();
    let initialTouchAngle = 0;
    let initialRotAtTouch = rot;
    
    card.addEventListener('pointerdown', (e) => {
      pointers.set(e.pointerId, e);
      
      scrapbookZ++;
      card.style.zIndex = scrapbookZ;
      card.setPointerCapture(e.pointerId);
      
      if (pointers.size === 1) {
        isDragging = true;
        isJustPickedUp = true;
        
        dragStartX = e.clientX - currentX;
        dragStartY = e.clientY - currentY;
        lastX = e.clientX;
        lastY = e.clientY;
        velX = 0; velY = 0;
        
        // Smoothly scale up and elevate without resetting rotation
        card.style.transition = 'transform 0.3s cubic-bezier(0.2, 0.8, 0.2, 1), box-shadow 0.3s cubic-bezier(0.2, 0.8, 0.2, 1)';
        card.style.transform = `translate3d(${currentX}px, ${currentY}px, 0) rotate(${rot}deg) scale(1.08)`;
        card.classList.add('scrapbook-dragging');
      } else if (pointers.size === 2) {
        // Start two-finger rotation
        const pts = Array.from(pointers.values());
        initialTouchAngle = Math.atan2(pts[1].clientY - pts[0].clientY, pts[1].clientX - pts[0].clientX) * (180 / Math.PI);
        initialRotAtTouch = rot;
        isJustPickedUp = false; // Disable pick-up micro-delay for smooth rotation
      }
    });
    
    card.addEventListener('pointermove', (e) => {
      if (pointers.has(e.pointerId)) pointers.set(e.pointerId, e);
      
      if (pointers.size === 2) {
        // Multi-touch rotation logic
        const pts = Array.from(pointers.values());
        const currentTouchAngle = Math.atan2(pts[1].clientY - pts[0].clientY, pts[1].clientX - pts[0].clientX) * (180 / Math.PI);
        let angleDelta = currentTouchAngle - initialTouchAngle;
        
        // Handle angle wrap-around
        if (angleDelta > 180) angleDelta -= 360;
        else if (angleDelta < -180) angleDelta += 360;
        
        rot = initialRotAtTouch + angleDelta;
        
        card.style.transition = 'none';
        card.style.transform = `translate3d(${currentX}px, ${currentY}px, 0) rotate(${rot}deg) scale(1.08)`;
        return;
      }
      
      if (!isDragging || pointers.size !== 1) return;
      
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      
      if (isJustPickedUp && Math.abs(dx) < 2 && Math.abs(dy) < 2) return;
      isJustPickedUp = false;
      
      currentX = e.clientX - dragStartX;
      currentY = e.clientY - dragStartY;
      
      // Moving average for smooth velocity
      velX = (velX * 0.7) + (dx * 0.3);
      velY = (velY * 0.7) + (dy * 0.3);
      lastX = e.clientX;
      lastY = e.clientY;
      
      // Dynamic tilt added to baseline rotation
      const dynamicTilt = Math.max(-15, Math.min(15, velX * 0.5));
      const activeRot = rot + dynamicTilt;
      
      card.style.transition = 'transform 0.08s ease-out';
      card.style.transform = `translate3d(${currentX}px, ${currentY}px, 0) rotate(${activeRot}deg) scale(1.08)`;
    });
    
    const releasePointer = (e) => {
      pointers.delete(e.pointerId);
      card.releasePointerCapture(e.pointerId);
      
      if (pointers.size === 1) {
        // Downshifted from 2 to 1 finger. Reset drag origin to prevent snapping
        const remainingPointer = Array.from(pointers.values())[0];
        dragStartX = remainingPointer.clientX - currentX;
        dragStartY = remainingPointer.clientY - currentY;
        lastX = remainingPointer.clientX;
        lastY = remainingPointer.clientY;
        velX = 0; velY = 0;
        return;
      }
      
      if (pointers.size === 0 && isDragging) {
        isDragging = false;
        card.classList.remove('scrapbook-dragging');
        
        // Add slight twist on drop
        let targetRot = rot + velX * 0.3; 
        rot = targetRot; 
        
        currentX += velX * 4;
        currentY += velY * 4;
        
        card.style.transition = 'transform 0.6s cubic-bezier(0.2, 0.8, 0.2, 1), box-shadow 0.6s cubic-bezier(0.2, 0.8, 0.2, 1)';
        card.style.transform = `translate3d(${currentX}px, ${currentY}px, 0) rotate(${targetRot}deg) scale(1)`;
      }
    };
    
    card.addEventListener('pointerup', releasePointer);
    card.addEventListener('pointercancel', releasePointer);
    
    // Mouse Wheel Rotation
    card.addEventListener('wheel', (e) => {
      e.preventDefault();
      
      // Fine-tuned scroll rotation (trackpads send small deltaY, mice send larger)
      const rotDelta = e.deltaY * 0.08; 
      rot += rotDelta;
      
      if (!isDragging) {
        // Quick transition for smooth wheel rotation
        card.style.transition = 'transform 0.1s ease-out';
        card.style.transform = `translate3d(${currentX}px, ${currentY}px, 0) rotate(${rot}deg) scale(1)`;
      } else {
        const activeRot = rot + Math.max(-15, Math.min(15, velX * 0.5));
        card.style.transform = `translate3d(${currentX}px, ${currentY}px, 0) rotate(${activeRot}deg) scale(1.08)`;
      }
    }, { passive: false });
    
    // Double click to view
    card.addEventListener('dblclick', () => {
      const realIdx = filteredPhotos.findIndex(orig => orig.id === p.id);
      if(realIdx > -1) openLb(realIdx);
    });

    container.appendChild(card);
  });
}

// ── 2. Cinematic Ken Burns Effect ────────────────────────
const btnCinematic = $('lb-cinematic');
let cinematicInterval = null;
if (btnCinematic) {
  btnCinematic.addEventListener('click', () => {
    if (cinematicInterval) {
      clearInterval(cinematicInterval);
      cinematicInterval = null;
      btnCinematic.style.color = '';
      if(lbImg) lbImg.classList.remove('ken-burns');
    } else {
      btnCinematic.style.color = '#ff9f0a';
      if(lbImg) lbImg.classList.add('ken-burns');
      cinematicInterval = setInterval(() => {
        if(lightbox.classList.contains('active')) {
          switchTo(currentLb + 1, 1);
        } else {
          clearInterval(cinematicInterval);
          cinematicInterval = null;
          btnCinematic.style.color = '';
        }
      }, 5000);
    }
  });
}

// Ensure Ken Burns class re-applies if active
const _origSwitchTo = window.switchTo || switchTo;
window.switchTo = async function(index, dir, skipOut) {
  await _origSwitchTo(index, dir, skipOut);
  if (cinematicInterval && lbImg) {
    // Retrigger animation
    lbImg.classList.remove('ken-burns');
    void lbImg.offsetWidth;
    lbImg.classList.add('ken-burns');
  }
};

const _origCloseLb = window.closeLb || closeLb;
window.closeLb = function() {
  if (cinematicInterval) {
    clearInterval(cinematicInterval);
    cinematicInterval = null;
    if(btnCinematic) btnCinematic.style.color = '';
  }
  if (lbImg) {
    lbImg.classList.remove('filter-retro');
    lbImg.classList.remove('filter-glitch');
    lbImg.classList.remove('ken-burns');
  }
  _origCloseLb();
};


// ── 4. Retro & Glitch Filters ────────────────────────────
const btnRetro = $('lb-retro');
const btnGlitch = $('lb-glitch');

if(btnRetro) {
  btnRetro.addEventListener('click', () => {
    if(!lbImg) return;
    lbImg.classList.toggle('filter-retro');
    lbImg.classList.remove('filter-glitch');
    btnRetro.style.color = lbImg.classList.contains('filter-retro') ? '#0a84ff' : '';
    if(btnGlitch) btnGlitch.style.color = '';
  });
}

if(btnGlitch) {
  btnGlitch.addEventListener('click', () => {
    if(!lbImg) return;
    lbImg.classList.toggle('filter-glitch');
    lbImg.classList.remove('filter-retro');
    btnGlitch.style.color = lbImg.classList.contains('filter-glitch') ? '#ff375f' : '';
    if(btnRetro) btnRetro.style.color = '';
  });
}

// ── Curator API Sync ─────────────────────────────────────
window.GalleryAPI = {
  getPhotos: () => photos,
  setFilteredPhotos: (fp) => { filteredPhotos = fp; },
  render: () => {
    render();
    if (typeof renderFilmstrip === 'function') renderFilmstrip();
    if (currentView === 'starmap' && typeof initStarMap === 'function') initStarMap();
  },
  setSearch: (s) => { currentSearch = s; },
  applyFilters: () => applyFilters(),
  closeSearch: () => { if (typeof closeSearch === 'function') closeSearch(); }
};

// ── Start ────────────────────────────────────────────────
load();
