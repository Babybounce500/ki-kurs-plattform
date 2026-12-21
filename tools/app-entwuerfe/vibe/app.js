(() => {
  'use strict';

  const STORAGE_KEY = 'ki-kurs-app-v1';
  const main = document.getElementById('app-main');
  const toastElement = document.getElementById('toast');

  const icons = {
    home: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10.5V20h13v-9.5"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
    tools: '<path d="M4 7h10"/><path d="M18 7h2"/><circle cx="16" cy="7" r="2"/><path d="M4 17h2"/><path d="M10 17h10"/><circle cx="8" cy="17" r="2"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M20 15.5A8.5 8.5 0 0 1 8.5 4 8.5 8.5 0 1 0 20 15.5Z"/>',
    arrowLeft: '<path d="m15 18-6-6 6-6"/>',
    play: '<path d="m8 5 11 7-11 7V5Z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    chevronRight: '<path d="m9 18 6-6-6-6"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    book: '<path d="M4 5a2 2 0 0 1 2-2h14v18H6a2 2 0 0 0-2 2V5Z"/><path d="M4 19a2 2 0 0 1 2-2h14"/>',
    cards: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 7h6M9 11h6M9 15h4"/>',
    exercise: '<path d="M9 5h10v16H5V5h4"/><path d="M9 3h6v4H9z"/><path d="m8 14 2 2 5-5"/>',
    map: '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Z"/><path d="M9 3v15M15 6v15"/>',
    external: '<path d="M14 4h6v6"/><path d="m20 4-9 9"/><path d="M18 13v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h6"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14-4L4 10"/><path d="M4 5v5h5"/><path d="M4 13a8 8 0 0 0 14 4l2-3"/><path d="M20 19v-5h-5"/>',
    download: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/>',
    code: '<path d="m8 6-6 6 6 6"/><path d="m16 6 6 6-6 6"/><path d="m14 4-4 16"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>'
  };

  let data = null;
  let currentView = 'home';
  let currentModule = null;
  let currentTab = 'kapitel';
  let cardFlipped = false;
  let pendingSeek = null;
  let toolModule = null;
  let deferredInstallPrompt = null;
  let toastTimer = null;
  let state = loadState();

  function icon(name) {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || icons.play}</svg>`;
  }

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, character => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[character]));
  }

  function formatDuration(seconds) {
    return `${Math.round(Number(seconds || 0) / 60)} Min.`;
  }

  function formatTime(seconds) {
    const total = Math.max(0, Math.floor(Number(seconds || 0)));
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const rest = total % 60;
    if (hours) return `${hours}:${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
    return `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
  }

  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      return {
        theme: saved.theme || null,
        lastModule: saved.lastModule || 1,
        modules: saved.modules && typeof saved.modules === 'object' ? saved.modules : {}
      };
    } catch (error) {
      return { theme: null, lastModule: 1, modules: {} };
    }
  }

  function persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      showToast('Lokale Speicherung ist nicht verfügbar.');
    }
  }

  function getModule(number) {
    return data ? data.modules.find(module => module.nr === Number(number)) : null;
  }

  function getModuleState(number) {
    if (!state.modules[number]) state.modules[number] = {};
    const moduleState = state.modules[number];
    const defaults = {
      position: 0,
      actualDuration: 0,
      completed: false,
      lastTab: 'kapitel',
      selectedChapter: 0,
      cardIndex: 0,
      knownCards: [],
      notes: {},
      doneExercises: {}
    };
    Object.keys(defaults).forEach(key => {
      if (moduleState[key] === undefined) moduleState[key] = defaults[key];
    });
    if (!Array.isArray(moduleState.knownCards)) moduleState.knownCards = [];
    if (!moduleState.notes || typeof moduleState.notes !== 'object') moduleState.notes = {};
    if (!moduleState.doneExercises || typeof moduleState.doneExercises !== 'object') moduleState.doneExercises = {};
    return moduleState;
  }

  function moduleProgress(module) {
    const moduleState = state.modules[module.nr] || {};
    if (moduleState.completed) return 100;
    const duration = moduleState.actualDuration || module.duration;
    if (!duration) return 0;
    return Math.max(0, Math.min(100, ((moduleState.position || 0) / duration) * 100));
  }

  function overallProgress() {
    if (!data || !data.modules.length) return 0;
    const total = data.modules.reduce((sum, module) => sum + moduleProgress(module), 0);
    return total / data.modules.length;
  }

  function progressRing(percent, label = 'gesamt') {
    const rounded = Math.round(percent);
    return `<div class="progress-ring" role="img" aria-label="${rounded} Prozent ${escapeHtml(label)}">
      <svg viewBox="0 0 42 42" aria-hidden="true">
        <circle class="ring-bg" cx="21" cy="21" r="15.9155" pathLength="100"></circle>
        <circle class="ring-value" cx="21" cy="21" r="15.9155" pathLength="100" stroke-dasharray="${rounded} 100"></circle>
      </svg>
      <div><strong>${rounded}%</strong><span>${escapeHtml(label)}</span></div>
    </div>`;
  }

  function progressBar(percent) {
    const rounded = Math.round(percent);
    return `<div class="progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${rounded}"><div class="progress-fill" style="width:${rounded}%"></div></div>`;
  }

  function resolvedTheme() {
    if (state.theme === 'light' || state.theme === 'dark') return state.theme;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  function applyTheme() {
    const theme = resolvedTheme();
    document.documentElement.dataset.theme = theme;
    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) themeColor.content = theme === 'dark' ? '#0f1117' : '#f5f7fb';
    const button = document.getElementById('theme-toggle');
    if (button) {
      button.innerHTML = icon(theme === 'dark' ? 'sun' : 'moon');
      button.setAttribute('aria-label', theme === 'dark' ? 'Helles Design aktivieren' : 'Dunkles Design aktivieren');
    }
  }

  function toggleTheme() {
    state.theme = resolvedTheme() === 'dark' ? 'light' : 'dark';
    applyTheme();
    persist();
    if (currentView === 'profile') renderView('profile');
  }

  function showToast(message) {
    if (!toastElement) return;
    toastElement.textContent = message;
    toastElement.classList.add('show');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toastElement.classList.remove('show'), 2600);
  }

  function setActiveNav() {
    document.querySelectorAll('.nav-button').forEach(button => {
      const active = button.dataset.view === currentView || (currentView === 'module' && button.dataset.view === 'home');
      button.classList.toggle('active', active);
      if (active) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
  }

  function pauseVideo() {
    const video = document.getElementById('module-video');
    if (video) video.pause();
  }

  function setView(view) {
    if (!data) return;
    if (!['home', 'search', 'tools', 'profile'].includes(view)) view = 'home';
    pauseVideo();
    currentView = view;
    currentModule = null;
    pendingSeek = null;
    renderView(view);
    window.scrollTo(0, 0);
  }

  function renderView(view) {
    currentView = view;
    setActiveNav();
    if (view === 'search') renderSearch();
    else if (view === 'tools') renderTools();
    else if (view === 'profile') renderProfile();
    else renderHome();
  }

  function moduleCard(module) {
    const progress = moduleProgress(module);
    const label = progress >= 100 ? 'Wiederholen' : progress > 0 ? 'Fortsetzen' : 'Öffnen';
    return `<article class="module-card card">
      <div class="module-thumbnail">
        <img src="${escapeHtml(module.thumbnail)}" alt="" loading="lazy">
        <span class="module-number">Modul ${module.nr}</span>
      </div>
      <div class="module-card-body">
        <div><p class="eyebrow">${module.chapters.length} Kapitel · ${formatDuration(module.duration)}</p><h3>${escapeHtml(module.name)}</h3></div>
        ${progressBar(progress)}
        <div class="meta-row"><span>${Math.round(progress)}% abgeschlossen</span><button class="text-button" type="button" data-open-module="${module.nr}">${label} ${icon('chevronRight')}</button></div>
      </div>
    </article>`;
  }

  function pathCard(path) {
    const module = getModule(path.module);
    if (!module) return '';
    const progress = moduleProgress(module);
    const pathIcon = path.id === 'buero' ? 'grid' : path.id === 'entwickeln' ? 'code' : 'play';
    return `<article class="path-card card">
      <div class="path-top"><span class="path-icon">${icon(pathIcon)}</span><div><h3>${escapeHtml(path.title)}</h3><p>Modul ${module.nr} · ${escapeHtml(module.name)}</p></div></div>
      <p>${escapeHtml(path.description)}</p>
      ${progressBar(progress)}
      <div class="path-footer"><span>${Math.round(progress)}% abgeschlossen</span><button class="text-button" type="button" data-open-module="${module.nr}">Öffnen ${icon('chevronRight')}</button></div>
    </article>`;
  }

  function renderHome() {
    const continueModule = getModule(state.lastModule) || data.modules[0];
    const continueProgress = moduleProgress(continueModule);
    const continueLabel = continueProgress >= 100 ? 'Wiederholen' : continueProgress > 0 ? 'Fortsetzen' : 'Modul starten';
    main.innerHTML = `<div class="view">
      <section class="hero card">
        <div><p class="eyebrow">DEIN LERNWEG</p><h2>Weitermachen</h2><p>${escapeHtml(continueModule.name)} · ${formatDuration(continueModule.duration)}</p><button class="primary-button" type="button" data-open-module="${continueModule.nr}">${icon('play')} ${continueLabel}</button></div>
        ${progressRing(overallProgress())}
      </section>
      <section>
        <div class="section-heading"><h2>Lernpfade</h2><span>${data.paths.length} Wege</span></div>
        <div class="path-list">${data.paths.map(pathCard).join('')}</div>
      </section>
      <section>
        <div class="section-heading"><h2>Module</h2><span>Phase 1</span></div>
        <div class="module-list">${data.modules.map(moduleCard).join('')}</div>
      </section>
    </div>`;
  }

  function renderSearch() {
    main.innerHTML = `<div class="view">
      <section><p class="eyebrow">FINDEN</p><h2 class="page-title">Suchen</h2><p class="page-intro">Durchsuche Module und Kapitel der Phase 1.</p><label class="search-label" for="search-input">Suchbegriff<input id="search-input" class="search-input" type="search" placeholder="z. B. Prompt oder Excel" autocomplete="off"></label></section>
      <section id="search-results" class="search-results"><p class="muted">Tippe einen Begriff ein.</p></section>
    </div>`;
  }

  function renderSearchResults(query) {
    const container = document.getElementById('search-results');
    if (!container) return;
    const normalized = query.trim().toLocaleLowerCase('de');
    if (!normalized) {
      container.innerHTML = '<p class="muted">Tippe einen Begriff ein.</p>';
      return;
    }
    const moduleHits = data.modules.filter(module => module.name.toLocaleLowerCase('de').includes(normalized));
    const chapterHits = [];
    data.modules.forEach(module => {
      module.chapters.forEach((chapter, index) => {
        if (chapter.title.toLocaleLowerCase('de').includes(normalized)) chapterHits.push({ module, chapter, index });
      });
    });
    let html = '';
    if (moduleHits.length) {
      html += `<h3>Module</h3>${moduleHits.map(module => `<button class="search-result" type="button" data-open-module="${module.nr}"><strong>Modul ${module.nr} · ${escapeHtml(module.name)}</strong><small>${module.chapters.length} Kapitel · ${formatDuration(module.duration)}</small></button>`).join('')}`;
    }
    if (chapterHits.length) {
      html += `<h3>Kapitel</h3>${chapterHits.slice(0, 12).map(({ module, chapter, index }) => `<button class="search-result" type="button" data-open-module="${module.nr}" data-chapter="${index}"><strong>Modul ${module.nr} · Kapitel ${chapter.number}</strong><small>${escapeHtml(chapter.title)} · ${formatTime(chapter.start)}</small></button>`).join('')}`;
    }
    container.innerHTML = html || '<p class="muted">Keine Treffer. Versuche einen anderen Begriff.</p>';
  }

  function renderTools() {
    if (!toolModule || !getModule(toolModule)) toolModule = getModule(state.lastModule) ? state.lastModule : data.modules[0].nr;
    const selectedModule = getModule(toolModule);
    const options = data.modules.map(module => `<option value="${module.nr}" ${module.nr === toolModule ? 'selected' : ''}>Modul ${module.nr} · ${escapeHtml(module.name)}</option>`).join('');
    const tools = [
      { id: 'karten', title: 'Karteikarten', text: 'Fragen umdrehen und Wissen prüfen.', icon: 'cards' },
      { id: 'spickzettel', title: 'Spickzettel', text: 'Die wichtigsten Schritte auf einen Blick.', icon: 'book' },
      { id: 'uebung', title: 'Übungen', text: 'Aufträge, Notizen und Selbstprüfung.', icon: 'exercise' }
    ];
    main.innerHTML = `<div class="view">
      <section><p class="eyebrow">WERKZEUGKASTEN</p><h2 class="page-title">Tools</h2><p class="page-intro">Wähle ein Modul und nutze die Lernwerkzeuge direkt.</p></section>
      <section class="card tool-picker"><label for="tool-module-select">Modul auswählen<select id="tool-module-select">${options}</select></label></section>
      <div class="tool-grid">
        ${tools.map(tool => `<button class="tool-card" type="button" data-tool="${tool.id}"><span class="path-icon">${icon(tool.icon)}</span><strong>${tool.title}</strong><small>${tool.text}</small></button>`).join('')}
        <a class="tool-card" href="${escapeHtml(selectedModule.mindmap)}" target="_blank" rel="noopener"><span class="path-icon">${icon('map')}</span><strong>Mind Map</strong><small>Interaktive Übersicht im Bestand öffnen.</small></a>
      </div>
    </div>`;
  }

  function renderProfile() {
    const completed = data.modules.filter(module => (state.modules[module.nr] || {}).completed).length;
    const rows = data.modules.map(module => {
      const progress = moduleProgress(module);
      return `<div class="profile-row"><div class="profile-row-top"><span>Modul ${module.nr} · ${escapeHtml(module.name)}</span><strong>${Math.round(progress)}%</strong></div>${progressBar(progress)}</div>`;
    }).join('');
    main.innerHTML = `<div class="view">
      <section class="profile-hero card">${progressRing(overallProgress())}<div><p class="eyebrow">DEIN PROFIL</p><h2>Lernfortschritt</h2><p>${completed} von ${data.modules.length} Modulen abgeschlossen</p></div></section>
      <section class="profile-card"><h2>Module</h2>${rows}</section>
      <section class="settings-card"><h2>Einstellungen</h2><div class="settings-actions"><button class="secondary-button" type="button" data-toggle-theme>${icon(resolvedTheme() === 'dark' ? 'sun' : 'moon')} Design wechseln</button><button class="secondary-button" type="button" data-install>${icon('download')} App installieren</button></div><p id="offline-status" class="muted">${navigator.onLine ? 'Online. Videos und PDFs werden extern geladen.' : 'Offline. Die App-Hülle ist verfügbar, externe Medien nicht.'}</p></section>
      <section class="settings-card"><h2>Rechtliches</h2><p class="muted">Rechtstexte werden in Phase 3 ergänzt.</p><div class="legal-links"><a href="#impressum" data-placeholder="Impressum">Impressum</a><a href="#datenschutz" data-placeholder="Datenschutz">Datenschutz</a><a href="#agb" data-placeholder="AGB">AGB</a><a href="#widerruf" data-placeholder="Widerruf">Widerruf</a></div></section>
      <button class="danger-button" type="button" data-reset-progress>${icon('refresh')} Fortschritt und Notizen zurücksetzen</button>
    </div>`;
  }

  function openModule(number, tab = 'kapitel', chapterIndex = null) {
    const module = getModule(number);
    if (!module) return;
    pauseVideo();
    currentView = 'module';
    currentModule = module.nr;
    currentTab = tab;
    cardFlipped = false;
    const moduleState = getModuleState(module.nr);
    moduleState.lastTab = tab;
    if (chapterIndex !== null && module.chapters[chapterIndex]) {
      moduleState.selectedChapter = chapterIndex;
      pendingSeek = module.chapters[chapterIndex].start;
    } else {
      pendingSeek = null;
    }
    state.lastModule = module.nr;
    persist();
    setActiveNav();
    renderModule();
    window.scrollTo(0, 0);
  }

  function renderModule() {
    const module = getModule(currentModule);
    if (!module) return;
    const moduleState = getModuleState(module.nr);
    const tabs = [
      { id: 'kapitel', label: 'Kapitel' },
      { id: 'spickzettel', label: 'Spickzettel' },
      { id: 'uebung', label: 'Übung' },
      { id: 'karten', label: 'Karteikarten' }
    ];
    main.innerHTML = `<div class="view module-view">
      <div class="module-topbar"><button class="icon-button" type="button" data-view="home" aria-label="Zurück zur Übersicht">${icon('arrowLeft')}</button><div><p class="eyebrow">MODUL ${module.nr}</p><h2>${escapeHtml(module.name)}</h2></div></div>
      <section class="video-shell"><video id="module-video" controls playsinline preload="metadata" poster="${escapeHtml(module.thumbnail)}" crossorigin="anonymous"><source src="${escapeHtml(module.video)}" type="video/mp4"><track kind="subtitles" src="${escapeHtml(module.vtt)}" srclang="de" label="Deutsch" default>Dein Browser kann dieses Video nicht wiedergeben.</video></section>
      <p class="video-hint">Untertitel: Deutsch. <a href="${escapeHtml(module.video)}" target="_blank" rel="noopener">Video direkt öffnen</a></p>
      <div class="module-meta"><span>${icon('clock')} ${formatDuration(module.duration)}</span><span>${module.chapters.length} Kapitel</span><span id="module-progress-text">${Math.round(moduleProgress(module))}%</span></div>
      <div class="module-actions"><button class="secondary-button" type="button" data-complete-module="${module.nr}">${icon('check')} ${moduleState.completed ? 'Abschluss rückgängig machen' : 'Als abgeschlossen markieren'}</button><a class="secondary-button" href="${escapeHtml(module.pdf)}" target="_blank" rel="noopener">${icon('book')} PDF öffnen</a></div>
      <div class="tabs" role="tablist" aria-label="Modulinhalte">${tabs.map(tab => `<button class="tab-button ${currentTab === tab.id ? 'active' : ''}" type="button" role="tab" aria-selected="${currentTab === tab.id}" data-tab="${tab.id}">${tab.label}</button>`).join('')}</div>
      <div id="tab-panel" class="tab-panel"></div>
    </div>`;
    setupVideo(module, moduleState);
    renderTab(currentTab);
  }

  function setupVideo(module, moduleState) {
    const video = document.getElementById('module-video');
    if (!video) return;
    const isCurrent = () => currentView === 'module' && currentModule === module.nr;
    video.addEventListener('loadedmetadata', () => {
      if (!isCurrent()) return;
      if (Number.isFinite(video.duration) && video.duration > 0) moduleState.actualDuration = video.duration;
      Array.from(video.textTracks).forEach(track => { track.mode = 'showing'; });
      const target = pendingSeek !== null ? pendingSeek : (moduleState.position > 0 && !moduleState.completed ? moduleState.position : 0);
      if (target > 0 && Number.isFinite(video.duration)) {
        try { video.currentTime = Math.min(target, Math.max(0, video.duration - 0.1)); } catch (error) { pendingSeek = target; }
      }
      pendingSeek = null;
      updateModuleProgress(module);
      persist();
    });
    video.addEventListener('timeupdate', () => {
      if (!isCurrent()) return;
      if (Number.isFinite(video.duration) && video.duration > 0) moduleState.actualDuration = video.duration;
      moduleState.position = video.currentTime;
      updateModuleProgress(module);
      persist();
    });
    video.addEventListener('play', () => {
      if (!isCurrent()) return;
      state.lastModule = module.nr;
      persist();
    });
    video.addEventListener('error', () => {
      if (!isCurrent()) return;
      const hint = document.querySelector('.video-hint');
      if (hint) hint.innerHTML = `Video konnte nicht geladen werden. <a href="${escapeHtml(module.video)}" target="_blank" rel="noopener">Direktlink öffnen</a>`;
    });
  }

  function updateModuleProgress(module) {
    const element = document.getElementById('module-progress-text');
    if (element) element.textContent = `${Math.round(moduleProgress(module))}%`;
  }

  function renderTab(tab) {
    const module = getModule(currentModule);
    if (!module) return;
    const moduleState = getModuleState(module.nr);
    if (tab === 'karten' && currentTab !== 'karten') cardFlipped = false;
    currentTab = tab;
    moduleState.lastTab = tab;
    persist();
    document.querySelectorAll('.tab-button').forEach(button => {
      const active = button.dataset.tab === tab;
      button.classList.toggle('active', active);
      button.setAttribute('aria-selected', String(active));
    });
    const panel = document.getElementById('tab-panel');
    if (!panel) return;
    if (tab === 'spickzettel') panel.innerHTML = cheatSheetTemplate(module);
    else if (tab === 'uebung') panel.innerHTML = exercisesTemplate(module, moduleState);
    else if (tab === 'karten') panel.innerHTML = cardsTemplate(module, moduleState);
    else panel.innerHTML = chaptersTemplate(module, moduleState);
  }

  function chaptersTemplate(module, moduleState) {
    const selected = Math.max(0, Math.min(moduleState.selectedChapter || 0, module.chapters.length - 1));
    moduleState.selectedChapter = selected;
    const chapter = module.chapters[selected];
    const items = module.chapters.map((item, index) => `<button class="chapter-item ${index === selected ? 'active' : ''}" type="button" data-seek-chapter="${index}"><span class="chapter-number">${String(item.number).padStart(2, '0')}</span><span class="chapter-copy"><strong>${escapeHtml(item.title)}</strong><small>${formatTime(item.start)}${item.interactive ? ' · Mitmach-Folie' : ''}</small></span></button>`).join('');
    const note = chapter.note ? `<details class="speaker-note" open><summary>Sprechertext · Kapitel ${chapter.number}</summary><p>${escapeHtml(chapter.note)}</p></details>` : '';
    return `<div class="chapter-list">${items}</div>${note}`;
  }

  function cheatSheetTemplate(module) {
    const sheet = module.cheatSheet;
    const sections = sheet.sections.map(section => `<section class="cheat-section"><h3>${escapeHtml(section.title)}</h3><ul>${section.points.map(point => `<li>${escapeHtml(point)}</li>`).join('')}</ul></section>`).join('');
    return `<section class="cheat-section"><p class="eyebrow">SPICKZETTEL</p><h3>${escapeHtml(sheet.title)}</h3><p class="muted">${escapeHtml(sheet.summary)}</p></section>${sections}<div class="link-row"><a class="secondary-button" href="${escapeHtml(module.pdf)}" target="_blank" rel="noopener">${icon('book')} PDF öffnen</a><a class="secondary-button" href="${escapeHtml(module.mindmap)}" target="_blank" rel="noopener">${icon('map')} Mind Map</a></div>`;
  }

  function exercisesTemplate(module, moduleState) {
    const hasPlaceholders = module.exercises.some(exercise => exercise.prompts.some(prompt => prompt.text.includes('{BETRIEB}') || prompt.text.includes('[DATUM]')));
    const exercises = module.exercises.map(exercise => {
      const prompts = exercise.prompts.map(prompt => `<details class="prompt"><summary><span>${escapeHtml(prompt.label)}</span></summary><pre>${escapeHtml(prompt.text)}</pre><button class="copy-button" type="button" data-copy>Kopieren</button></details>`).join('');
      const note = moduleState.notes[exercise.noteKey] || '';
      const done = Boolean(moduleState.doneExercises[exercise.doneKey]);
      return `<article class="exercise-card"><div class="exercise-header"><span class="chip">Übung ${escapeHtml(exercise.number)}</span><h3>${escapeHtml(exercise.title)}</h3>${exercise.tag ? `<small class="muted">${escapeHtml(exercise.tag)}</small>` : ''}</div>${exercise.goal ? `<p class="goal">${escapeHtml(exercise.goal)}</p>` : ''}${prompts}<label class="note-label">Notiz<textarea data-note-key="${escapeHtml(exercise.noteKey)}" placeholder="Was kam heraus? Was habe ich geändert?">${escapeHtml(note)}</textarea></label><label class="check-label"><input type="checkbox" data-done-key="${escapeHtml(exercise.doneKey)}" ${done ? 'checked' : ''}> Erledigt und geprüft</label></article>`;
    }).join('');
    return `<div class="link-row"><a class="secondary-button" href="${escapeHtml(module.exerciseUrl)}" target="_blank" rel="noopener">${icon('external')} Originalübung öffnen</a></div>${hasPlaceholders ? '<p class="muted">Platzhalter wie {BETRIEB} oder [DATUM] vor dem Kopieren ersetzen.</p>' : ''}${exercises}`;
  }

  function cardsTemplate(module, moduleState) {
    if (!module.cards.length) return '<p class="muted">Keine Karteikarten vorhanden.</p>';
    const index = Math.max(0, Math.min(moduleState.cardIndex || 0, module.cards.length - 1));
    moduleState.cardIndex = index;
    const card = module.cards[index];
    const known = moduleState.knownCards.includes(index);
    return `<div class="card-study"><div class="card-study-top"><span>Karte ${index + 1} von ${module.cards.length}</span><span>${moduleState.knownCards.length} als bekannt markiert</span></div><button class="flashcard ${cardFlipped ? 'flipped' : ''}" type="button" data-flip-card aria-pressed="${cardFlipped}" aria-label="Karte umdrehen"><span class="flashcard-inner"><span class="flashcard-face front"><small>Frage</small><strong>${escapeHtml(card.front)}</strong></span><span class="flashcard-face back"><small>Antwort</small><strong>${escapeHtml(card.back)}</strong></span></span></button><div class="card-controls"><button class="secondary-button" type="button" data-card-prev ${index === 0 ? 'disabled' : ''}>Zurück</button><button class="secondary-button" type="button" data-flip-card>Umdrehen</button><button class="secondary-button" type="button" data-card-next ${index === module.cards.length - 1 ? 'disabled' : ''}>Weiter</button></div><label class="check-label"><input type="checkbox" data-card-known ${known ? 'checked' : ''}> Ich kann diese Karte</label></div>`;
  }

  function seekToChapter(index) {
    const module = getModule(currentModule);
    if (!module || !module.chapters[index]) return;
    const moduleState = getModuleState(module.nr);
    const chapter = module.chapters[index];
    moduleState.selectedChapter = index;
    persist();
    const video = document.getElementById('module-video');
    if (video && video.readyState >= 1) {
      try {
        video.currentTime = chapter.start;
        const playPromise = video.play();
        if (playPromise) playPromise.catch(() => {});
      } catch (error) {
        pendingSeek = chapter.start;
      }
    } else {
      pendingSeek = chapter.start;
    }
    renderTab('kapitel');
  }

  function toggleComplete(number) {
    const module = getModule(number);
    if (!module) return;
    const moduleState = getModuleState(module.nr);
    moduleState.completed = !moduleState.completed;
    moduleState.position = moduleState.completed ? module.duration : 0;
    persist();
    renderModule();
    showToast(moduleState.completed ? 'Modul als abgeschlossen markiert.' : 'Abschluss wurde zurückgesetzt.');
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
    } catch (error) {
      const area = document.createElement('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      area.remove();
    }
  }

  function updateOfflineStatus() {
    const element = document.getElementById('offline-status');
    if (element) element.textContent = navigator.onLine ? 'Online. Videos und PDFs werden extern geladen.' : 'Offline. Die App-Hülle ist verfügbar, externe Medien nicht.';
  }

  document.addEventListener('click', event => {
    const themeButton = event.target.closest('#theme-toggle, [data-toggle-theme]');
    if (themeButton) {
      toggleTheme();
      return;
    }
    if (!data) return;

    const viewButton = event.target.closest('[data-view]');
    if (viewButton) {
      setView(viewButton.dataset.view);
      return;
    }

    const openButton = event.target.closest('[data-open-module]');
    if (openButton) {
      const chapter = openButton.dataset.chapter === undefined ? null : Number(openButton.dataset.chapter);
      openModule(Number(openButton.dataset.openModule), 'kapitel', chapter);
      return;
    }

    const tabButton = event.target.closest('[data-tab]');
    if (tabButton) {
      renderTab(tabButton.dataset.tab);
      return;
    }

    const chapterButton = event.target.closest('[data-seek-chapter]');
    if (chapterButton) {
      seekToChapter(Number(chapterButton.dataset.seekChapter));
      return;
    }

    const completeButton = event.target.closest('[data-complete-module]');
    if (completeButton) {
      toggleComplete(Number(completeButton.dataset.completeModule));
      return;
    }

    const flipButton = event.target.closest('[data-flip-card]');
    if (flipButton) {
      cardFlipped = !cardFlipped;
      renderTab('karten');
      return;
    }

    const previousButton = event.target.closest('[data-card-prev]');
    if (previousButton && currentModule) {
      const moduleState = getModuleState(currentModule);
      moduleState.cardIndex = Math.max(0, (moduleState.cardIndex || 0) - 1);
      cardFlipped = false;
      persist();
      renderTab('karten');
      return;
    }

    const nextButton = event.target.closest('[data-card-next]');
    if (nextButton && currentModule) {
      const module = getModule(currentModule);
      const moduleState = getModuleState(currentModule);
      moduleState.cardIndex = Math.min(module.cards.length - 1, (moduleState.cardIndex || 0) + 1);
      cardFlipped = false;
      persist();
      renderTab('karten');
      return;
    }

    const copyButton = event.target.closest('[data-copy]');
    if (copyButton) {
      const prompt = copyButton.closest('.prompt');
      const text = prompt ? prompt.querySelector('pre').textContent : '';
      copyText(text).then(() => {
        copyButton.textContent = 'Kopiert';
        window.setTimeout(() => { copyButton.textContent = 'Kopieren'; }, 1600);
      });
      return;
    }

    const toolButton = event.target.closest('[data-tool]');
    if (toolButton) {
      const select = document.getElementById('tool-module-select');
      const number = select ? Number(select.value) : toolModule;
      openModule(number, toolButton.dataset.tool);
      return;
    }

    const placeholder = event.target.closest('[data-placeholder]');
    if (placeholder) {
      event.preventDefault();
      showToast(`${placeholder.dataset.placeholder} folgt in Phase 3.`);
      return;
    }

    const installButton = event.target.closest('[data-install]');
    if (installButton) {
      if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        deferredInstallPrompt.userChoice.then(choice => {
          showToast(choice.outcome === 'accepted' ? 'Installation gestartet.' : 'Installation abgebrochen.');
          deferredInstallPrompt = null;
        });
      } else {
        showToast('Installation über den Browser-Menüpunkt „App installieren“ oder „Zum Startbildschirm“.');
      }
      return;
    }

    const resetButton = event.target.closest('[data-reset-progress]');
    if (resetButton && window.confirm('Fortschritt, Notizen und Karteikarten-Status auf diesem Gerät löschen?')) {
      localStorage.removeItem(STORAGE_KEY);
      state = loadState();
      toolModule = null;
      currentModule = null;
      renderView('profile');
      showToast('Lokaler Lernfortschritt zurückgesetzt.');
    }
  });

  document.addEventListener('input', event => {
    if (!data) return;
    if (event.target.id === 'search-input') renderSearchResults(event.target.value);
    if (event.target.matches('[data-note-key]') && currentModule) {
      const moduleState = getModuleState(currentModule);
      moduleState.notes[event.target.dataset.noteKey] = event.target.value;
      persist();
    }
  });

  document.addEventListener('change', event => {
    if (!data) return;
    if (event.target.id === 'tool-module-select') {
      toolModule = Number(event.target.value);
      renderTools();
      return;
    }
    if (event.target.matches('[data-done-key]') && currentModule) {
      const moduleState = getModuleState(currentModule);
      moduleState.doneExercises[event.target.dataset.doneKey] = event.target.checked;
      persist();
      return;
    }
    if (event.target.matches('[data-card-known]') && currentModule) {
      const module = getModule(currentModule);
      const moduleState = getModuleState(currentModule);
      const index = moduleState.cardIndex || 0;
      if (event.target.checked && !moduleState.knownCards.includes(index)) moduleState.knownCards.push(index);
      if (!event.target.checked) moduleState.knownCards = moduleState.knownCards.filter(item => item !== index);
      persist();
      renderTab('karten');
    }
  });

  document.addEventListener('error', event => {
    if (event.target.tagName === 'IMG') event.target.style.display = 'none';
  }, true);

  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    deferredInstallPrompt = event;
  });
  window.addEventListener('online', updateOfflineStatus);
  window.addEventListener('offline', updateOfflineStatus);
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (!state.theme) applyTheme();
  });

  async function init() {
    applyTheme();
    try {
      const response = await fetch('daten.json', { cache: 'no-cache' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      data = await response.json();
    } catch (error) {
      main.innerHTML = `<div class="error-state card"><h2>Inhalte konnten nicht geladen werden</h2><p>Bitte öffne die App über einen lokalen Webserver oder prüfe die Datei <code>daten.json</code>.</p><button class="secondary-button" type="button" onclick="location.reload()">Erneut versuchen</button></div>`;
      return;
    }
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }
    renderView('home');
  }

  init();
})();
