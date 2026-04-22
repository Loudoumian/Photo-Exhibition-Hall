(function() {
  const commands = [
    { pattern: /^\/bestof$/i, match: ["给我高赞照片", "高赞", "bestof"], handler: () => bestOf() },
    { pattern: /^\/favorites$/i, match: ["favorites", "收藏"], handler: () => favorites() },
    { pattern: /^\/recent$/i, match: ["最近的照片", "最近", "最新"], handler: () => recent() },
    { pattern: /^\/person\s+(.+)$/i, match: ["看看"], handler: (m) => person(m) },
    { pattern: /^\/category\s+(.+)$/i, match: [], handler: (m) => category(m) },
    { pattern: /^\/collection\s+(.+)$/i, match: [], handler: (m) => collection(m) },
    { pattern: /^\/vibe\s+(.+)$/i, match: ["搞怪的朋友照", "搞怪"], handler: (m) => vibe(m) },
    { pattern: /^\/story\s+(.+)$/i, match: [], handler: (m) => story(m) },
    { pattern: /^\/help$/i, match: ["help", "帮助"], handler: () => help() }
  ];

  let curatorBanner = null;

  function createBanner() {
    if (curatorBanner) return;
    curatorBanner = document.createElement('div');
    curatorBanner.className = 'curator-banner';
    curatorBanner.innerHTML = `
      <div class="curator-info">
        <span class="curator-title"></span>
        <span class="curator-subtitle"></span>
      </div>
      <button class="curator-exit">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        Exit Curator
      </button>
    `;
    document.body.prepend(curatorBanner);
    
    const exitBtn = curatorBanner.querySelector('.curator-exit');
    exitBtn.addEventListener('click', () => {
      exitCurator();
    });
    let exitRaf;
    exitBtn.addEventListener('mousemove', e => {
      if (exitRaf) cancelAnimationFrame(exitRaf);
      exitRaf = requestAnimationFrame(() => {
        const rect = exitBtn.getBoundingClientRect();
        const x = e.clientX - rect.left - rect.width / 2;
        const y = e.clientY - rect.top - rect.height / 2;
        exitBtn.style.transition = 'transform 0.1s ease-out';
        exitBtn.style.transform = `translate3d(${x * 0.35}px, ${y * 0.35}px, 0) scale(1.05)`;
      });
    }, { passive: true });
    exitBtn.addEventListener('mouseleave', () => {
      if (exitRaf) cancelAnimationFrame(exitRaf);
      exitBtn.style.transition = 'transform 0.6s cubic-bezier(0.2, 0.8, 0.2, 1)';
      exitBtn.style.transform = '';
    });
  }

  function showBanner(title, subtitle) {
    createBanner();
    curatorBanner.querySelector('.curator-title').textContent = title;
    curatorBanner.querySelector('.curator-subtitle').textContent = subtitle;
    curatorBanner.classList.add('active');
  }

  function hideBanner() {
    if (curatorBanner) {
      curatorBanner.classList.remove('active');
    }
  }

  function exitCurator() {
    hideBanner();
    const input = document.getElementById('palette-input');
    if (input) {
      input.value = '';
    }
    if (window.GalleryAPI) {
      window.GalleryAPI.setSearch('');
      window.GalleryAPI.applyFilters();
      window.GalleryAPI.closeSearch();
    }
  }

  function parseCommand(text) {
    text = text.trim();
    if (!text) return null;

    // Direct command match (regex)
    for (let cmd of commands) {
      const match = text.match(cmd.pattern);
      if (match) {
        return { handler: cmd.handler, args: match[1] };
      }
    }

    // Natural language match (lightweight rule mapping)
    if (text.includes("高赞") || text.includes("best")) {
      return { handler: () => bestOf() };
    }
    if (text.includes("最近") || text.includes("最新")) {
      return { handler: () => recent() };
    }
    if (text.includes("看看")) {
      const p = text.replace("看看", "").trim();
      return { handler: () => person(p) };
    }
    if (text.includes("搞怪")) {
      return { handler: () => vibe("搞怪") };
    }

    return null;
  }

  // --- Core Handlers ---
  
  function bestOf() {
    const photos = window.GalleryAPI.getPhotos();
    const sorted = [...photos].sort((a, b) => {
      const scoreA = (a.likes || 0) + (a.featured ? 100 : 0) + (a.favorite ? 50 : 0);
      const scoreB = (b.likes || 0) + (b.featured ? 100 : 0) + (b.favorite ? 50 : 0);
      return scoreB - scoreA;
    });
    window.GalleryAPI.setFilteredPhotos(sorted);
    window.GalleryAPI.render();
    showBanner("Best Of Collection", "Highest rated & featured photos");
  }

  function favorites() {
    const photos = window.GalleryAPI.getPhotos();
    const filtered = photos.filter(p => p.favorite);
    window.GalleryAPI.setFilteredPhotos(filtered);
    window.GalleryAPI.render();
    showBanner("Favorites", "Your saved selections");
  }

  function recent() {
    const photos = window.GalleryAPI.getPhotos();
    const sorted = [...photos].sort((a, b) => {
      const tA = a.timestamp ? new Date(a.timestamp).getTime() : 0;
      const tB = b.timestamp ? new Date(b.timestamp).getTime() : 0;
      return tB - tA; // desc
    });
    window.GalleryAPI.setFilteredPhotos(sorted);
    window.GalleryAPI.render();
    showBanner("Recent Additions", "Chronological order");
  }

  function person(name) {
    if (!name) return;
    const photos = window.GalleryAPI.getPhotos();
    const filtered = photos.filter(p => p.person && p.person.toLowerCase().includes(name.toLowerCase()));
    window.GalleryAPI.setFilteredPhotos(filtered);
    window.GalleryAPI.render();
    showBanner("Person Focus", `Highlighting ${name}`);
  }

  function category(cat) {
    if (!cat) return;
    const photos = window.GalleryAPI.getPhotos();
    const filtered = photos.filter(p => p.category && p.category.toLowerCase() === cat.toLowerCase());
    window.GalleryAPI.setFilteredPhotos(filtered);
    window.GalleryAPI.render();
    showBanner("Category", `Showing ${cat}`);
  }

  function collection(col) {
    if (!col) return;
    const photos = window.GalleryAPI.getPhotos();
    const filtered = photos.filter(p => p.collection && p.collection.toLowerCase().includes(col.toLowerCase()));
    window.GalleryAPI.setFilteredPhotos(filtered);
    window.GalleryAPI.render();
    showBanner("Collection", `Exploring ${col}`);
  }

  function vibe(keyword) {
    if (!keyword) return;
    const photos = window.GalleryAPI.getPhotos();
    const q = keyword.toLowerCase();
    const filtered = photos.filter(p => {
      return (p.emotion && p.emotion.toLowerCase().includes(q)) ||
             (p.caption && p.caption.toLowerCase().includes(q)) ||
             (p.collection && p.collection.toLowerCase().includes(q));
    });
    window.GalleryAPI.setFilteredPhotos(filtered);
    window.GalleryAPI.render();
    showBanner("Vibe Match", `Feeling: ${keyword}`);
  }

  function story(name) {
    if (!name) return;
    const photos = window.GalleryAPI.getPhotos();
    const filtered = photos.filter(p => p.person && p.person.toLowerCase().includes(name.toLowerCase()));
    const sorted = filtered.sort((a, b) => {
      const tA = a.timestamp ? new Date(a.timestamp).getTime() : 0;
      const tB = b.timestamp ? new Date(b.timestamp).getTime() : 0;
      return tA - tB; // asc
    });
    window.GalleryAPI.setFilteredPhotos(sorted);
    window.GalleryAPI.render();
    showBanner("Storyline", `Journey of ${name}`);
  }

  function help() {
    const photos = window.GalleryAPI.getPhotos();
    window.GalleryAPI.setFilteredPhotos([]); // clear grid to show help or just show banner
    window.GalleryAPI.render();
    showBanner("Curator Help", "Try: /bestof, /recent, /story Zhengbin, /vibe 搞怪, or '看看 Zhengbin'");
  }

  // --- Inject CSS ---
  const style = document.createElement('style');
  style.textContent = \`
    .curator-banner {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      background: rgba(20, 20, 20, 0.85);
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      color: #fff;
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 12px 24px;
      z-index: 9999;
      transform: translateY(-100%);
      transition: transform 0.4s cubic-bezier(0.16, 1, 0.3, 1);
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
      font-family: 'Inter', sans-serif;
    }
    .curator-banner.active {
      transform: translateY(0);
    }
    .curator-info {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .curator-title {
      font-weight: 600;
      font-size: 14px;
      letter-spacing: 0.5px;
      text-transform: uppercase;
      background: linear-gradient(90deg, #fff, #aaa);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }
    .curator-subtitle {
      font-size: 13px;
      color: rgba(255, 255, 255, 0.6);
      font-weight: 400;
    }
    .curator-exit {
      background: rgba(255, 255, 255, 0.1);
      border: 1px solid rgba(255,255,255,0.1);
      color: #fff;
      padding: 6px 14px;
      border-radius: 20px;
      font-size: 13px;
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 6px;
      transition: all 0.2s ease;
    }
    .curator-exit:hover {
      background: rgba(255, 255, 255, 0.2);
    }
  \`;
  document.head.appendChild(style);

  // --- Hook Definition ---
  window.Curator = {
    handleSearch: function(text) {
      if (!text) {
        hideBanner();
        return false; // Let normal search handle empty strings
      }
      
      const cmd = parseCommand(text);
      if (cmd) {
        cmd.handler(cmd.args);
        return true; // Curator handled it
      }
      
      hideBanner();
      return false; // Fall back to normal search
    }
  };

})();
