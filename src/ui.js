import { createIcons, icons } from 'lucide';
import { state, calculateTotalAmount, deleteIntegrantAndSeats, logoutUser } from './firebase.js';

export const refreshIcons = () => createIcons({ icons });

export const THEME_PRESETS = {
  'corporate-light': { mode: 'light', accentColor: '#1e3a8a', accentText: '#ffffff', bgPage: '#f1f5f9', bgSurface: '#ffffff', textPrimary: '#0f172a' },
  'slate-sage':      { mode: 'light', accentColor: '#0f766e', accentText: '#ffffff', bgPage: '#f4f7f6', bgSurface: '#ffffff', textPrimary: '#0f172a' },
  'warm-sand':       { mode: 'light', accentColor: '#44403c', accentText: '#ffffff', bgPage: '#faf8f5', bgSurface: '#ffffff', textPrimary: '#1c1917' },
  'midnight-pro':    { mode: 'dark',  accentColor: '#38bdf8', accentText: '#0f172a', bgPage: '#0f172a', bgSurface: '#1e293b', textPrimary: '#f8fafc' }
};

let isPublicPreview = false;

export function applyVisualTheme(theme = {}, logoUrl = '') {
  const root = document.documentElement;
  const isDark = theme.mode === 'dark';

  const accent = theme.accentColor || (isDark ? '#38bdf8' : '#1e3a8a');
  const accentText = theme.accentText || (isDark ? '#0f172a' : '#ffffff');
  const bgPage = theme.bgPage || (isDark ? '#0f172a' : '#f1f5f9');
  const bgSurface = theme.bgSurface || (isDark ? '#1e293b' : '#ffffff');
  const textPrimary = theme.textPrimary || (isDark ? '#f8fafc' : '#0f172a');

  root.style.setProperty('--brand-accent', accent);
  root.style.setProperty('--brand-accent-text', accentText);
  root.style.setProperty('--brand-bg-page', bgPage);
  root.style.setProperty('--brand-bg-surface', bgSurface);
  root.style.setProperty('--brand-text-primary', textPrimary);
  root.dataset.themeMode = isDark ? 'dark' : 'light';

  const modeIcon = document.getElementById('theme-mode-icon');
  const modeLabel = document.getElementById('theme-mode-label');
  if (modeIcon && modeLabel) {
    modeIcon.setAttribute('data-lucide', isDark ? 'sun' : 'moon');
    modeLabel.innerText = isDark ? 'Blanco' : 'Oscuro';
  }

  const radiusMap = { square: '2px', rounded: '5px', circle: '9999px' };
  root.style.setProperty('--seat-radius', radiusMap[theme.seatShape] || '5px');

  const stageBanner = document.getElementById('stage-banner');
  if (stageBanner) {
    stageBanner.classList.remove('stage-style-modern', 'stage-style-curtain', 'stage-style-minimal');
    stageBanner.classList.add(`stage-style-${theme.stageStyle || 'modern'}`);
  }

  const logoImg = document.getElementById('header-custom-logo');
  const defaultIcon = document.getElementById('header-default-icon');
  if (logoImg && defaultIcon) {
    if (logoUrl && logoUrl.trim() !== '') {
      logoImg.src = logoUrl.trim();
      logoImg.classList.remove('hidden');
      defaultIcon.classList.add('hidden');
    } else {
      logoImg.classList.add('hidden');
      defaultIcon.classList.remove('hidden');
    }
  }
}

export function applyStagePosition(position = 'top') {
  const wrapper = document.getElementById('stage-and-zones-wrapper');
  const stageBanner = document.getElementById('stage-banner');
  const venueLayout = state.eventConfig.venueLayout || 'theater';
  if (!wrapper || !stageBanner) return;

  if (venueLayout === 'stadium') {
    stageBanner.classList.add('hidden');
    wrapper.className = 'flex flex-col gap-6';
    return;
  }

  stageBanner.classList.remove('hidden');
  wrapper.className = 'flex gap-6 items-center';
  stageBanner.className = `stage-style-${state.eventConfig.theme?.stageStyle || 'modern'} rounded-xl text-center transition-all`;

  if (position === 'bottom') {
    wrapper.classList.add('flex-col-reverse');
    stageBanner.classList.add('w-full', 'max-w-3xl', 'mx-auto', 'py-3.5', 'px-6');
  } else if (position === 'left') {
    wrapper.classList.add('flex-col', 'lg:flex-row', 'items-stretch');
    stageBanner.classList.add('w-full', 'lg:w-36', 'shrink-0', 'flex', 'items-center', 'justify-center', 'p-4');
  } else if (position === 'right') {
    wrapper.classList.add('flex-col', 'lg:flex-row-reverse', 'items-stretch');
    stageBanner.classList.add('w-full', 'lg:w-36', 'shrink-0', 'flex', 'items-center', 'justify-center', 'p-4');
  } else if (position === 'center') {
    wrapper.classList.add('flex-col');
    stageBanner.classList.add('w-72', 'h-20', 'mx-auto', 'rounded-full', 'flex', 'items-center', 'justify-center', 'px-6', 'shadow-md');
  } else {
    wrapper.classList.add('flex-col');
    stageBanner.classList.add('w-full', 'max-w-3xl', 'mx-auto', 'py-3.5', 'px-6', 'rounded-b-[2rem]');
  }
}

export function getEffectiveStaffMode() {
  const isStaff = (state.currentUserRole === 'admin' || state.currentUserRole === 'operator');
  return isStaff && !isPublicPreview;
}

export function setPublicPreview(enabled) {
  isPublicPreview = enabled;
  const badge = document.getElementById('preview-mode-badge');
  if (badge) {
    badge.classList.toggle('hidden', !enabled);
    badge.classList.toggle('flex', enabled);
  }
  syncRoleVisibility();
  renderAllGrids();
}

export function syncRoleVisibility() {
  const effectiveStaff = getEffectiveStaffMode();
  const isAdmin = (state.currentUserRole === 'admin') && !isPublicPreview;

  const operatorSection = document.getElementById('operator-integrants-section');
  const kpiSection = document.getElementById('kpi-section');
  const staffLegends = document.querySelectorAll('.staff-only-legend, .staff-only-option');
  const adminControls = document.querySelectorAll('.admin-only-control');

  if (effectiveStaff) {
    operatorSection?.classList.remove('hidden');
    kpiSection?.classList.remove('hidden');
    staffLegends.forEach(el => el.classList.remove('hidden'));
  } else {
    operatorSection?.classList.add('hidden');
    kpiSection?.classList.add('hidden');
    staffLegends.forEach(el => el.classList.add('hidden'));
  }

  adminControls.forEach(el => {
    el.classList.toggle('hidden', !isAdmin);
    el.classList.toggle('flex', isAdmin);
  });
}

export function navigateTo(route, { onOpenConfig } = {}) {
  const cleanRoute = route.replace(/^#/, '') || '/evento';
  const isStaff = (state.currentUserRole === 'admin' || state.currentUserRole === 'operator');
  const isAdmin = (state.currentUserRole === 'admin');

  if ((cleanRoute === '/taquilla' && !isStaff) ||
      ((cleanRoute === '/configuracion' || cleanRoute === '/sistema') && !isAdmin)) {
    window.location.hash = '#/acceso';
    return;
  }

  if (cleanRoute === '/acceso' && isStaff) {
    window.location.hash = '#/taquilla';
    return;
  }

  ['view-login', 'view-main', 'view-config', 'view-system'].forEach(id => {
    document.getElementById(id)?.classList.add('hidden');
  });

  if (cleanRoute === '/acceso') {
    document.getElementById('view-login')?.classList.remove('hidden');
  } else if (cleanRoute === '/configuracion') {
    if (onOpenConfig) onOpenConfig();
    document.getElementById('view-config')?.classList.remove('hidden');
  } else if (cleanRoute === '/sistema') {
    document.getElementById('view-system')?.classList.remove('hidden');
  } else {
    document.getElementById('view-main')?.classList.remove('hidden');
    setPublicPreview(cleanRoute === '/evento' && isStaff);
  }

  updateNavActiveState(cleanRoute);
  refreshIcons();
}

function updateNavActiveState(currentRoute) {
  document.querySelectorAll('[data-nav-route]').forEach(link => {
    const isActive = link.dataset.navRoute === currentRoute;
    link.classList.toggle('nav-tab-active', isActive);
    link.classList.toggle('opacity-70', !isActive);
  });
}

export function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const styles = {
    success: { border: 'border-emerald-500', icon: 'check-circle-2', iconColor: 'text-emerald-600' },
    warning: { border: 'border-amber-500', icon: 'alert-circle', iconColor: 'text-amber-600' },
    error:   { border: 'border-rose-500', icon: 'x-circle', iconColor: 'text-rose-600' },
    info:    { border: 'border-blue-500', icon: 'info', iconColor: 'text-blue-600' }
  };

  const cfg = styles[type] || styles.info;
  const toast = document.createElement('div');
  toast.className = `pointer-events-auto flex items-center gap-3 corp-surface border-l-4 ${cfg.border} border border-slate-200 px-4 py-3 rounded-xl shadow-xl text-xs font-medium`;
  toast.innerHTML = `
    <i data-lucide="${cfg.icon}" class="w-4 h-4 ${cfg.iconColor} shrink-0"></i>
    <span class="flex-1 leading-snug">${message}</span>
  `;

  container.appendChild(toast);
  refreshIcons();

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(100%)';
    toast.style.transition = 'all 0.25s ease';
    setTimeout(() => toast.remove(), 250);
  }, 3600);
}

export function showConfirmModal(title, message, acceptLabel = 'Confirmar') {
  return new Promise((resolve) => {
    const modal = document.getElementById('confirm-modal');
    document.getElementById('confirm-modal-title').innerText = title;
    document.getElementById('confirm-modal-message').innerText = message;
    const btnAccept = document.getElementById('confirm-modal-accept');
    const btnCancel = document.getElementById('confirm-modal-cancel');
    btnAccept.innerText = acceptLabel;

    modal.classList.remove('hidden');
    refreshIcons();

    const cleanup = (result) => {
      modal.classList.add('hidden');
      btnAccept.removeEventListener('click', onAccept);
      btnCancel.removeEventListener('click', onCancel);
      resolve(result);
    };

    const onAccept = () => cleanup(true);
    const onCancel = () => cleanup(false);

    btnAccept.addEventListener('click', onAccept);
    btnCancel.addEventListener('click', onCancel);
  });
}

export function applyEventConfigToUI() {
  const cfg = state.eventConfig;
  applyVisualTheme(cfg.theme, cfg.logoUrl);
  applyStagePosition(cfg.stagePosition || 'top');

  document.title = `${cfg.mapHeading} - ${cfg.title}`;
  document.getElementById('header-event-title').innerText = cfg.title;
  document.getElementById('map-heading-text').innerText = cfg.mapHeading;
  document.getElementById('map-subtitle-text').innerText = cfg.subtitle;
  document.getElementById('stage-label-text').innerText = cfg.stageLabel;

  const filterZoneSelect = document.getElementById('filter-zone');
  const currentZoneFilter = filterZoneSelect.value || 'ALL';
  filterZoneSelect.innerHTML = '<option value="ALL">Todas las zonas</option>';

  (cfg.zones || []).forEach(z => {
    const opt = document.createElement('option');
    opt.value = z.id;
    opt.innerText = `${z.name} (S/ ${z.price})`;
    filterZoneSelect.appendChild(opt);
  });

  filterZoneSelect.value = Array.from(filterZoneSelect.options).some(o => o.value === currentZoneFilter)
    ? currentZoneFilter : 'ALL';
  refreshIcons();
}

export function updateOperatorSeatsDisplay() {
  const display = document.getElementById('op-selected-seats-display');
  if (!display) return;
  const sorted = Array.from(state.operatorSelectedSeats).sort((a, b) => a - b);
  display.value = sorted.length > 0 ? sorted.map(s => `#${s}`).join(', ') : '';
}

function attachZoneDragHandlers(card, zone) {
  if (!state.isZoneDragMode) return;

  card.classList.add('zone-draggable', 'zone-drag-active');
  let startX = 0;
  let startY = 0;
  let baseOffsetX = Number(zone.offsetX || 0);
  let baseOffsetY = Number(zone.offsetY || 0);
  let dragging = false;

  card.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button.seat-btn')) return;
    dragging = true;
    startX = e.clientX;
    startY = e.clientY;
    baseOffsetX = Number(zone.offsetX || 0);
    baseOffsetY = Number(zone.offsetY || 0);
    card.setPointerCapture(e.pointerId);
    card.style.zIndex = '40';
  });

  card.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = Math.round(e.clientX - startX);
    const dy = Math.round(e.clientY - startY);
    zone.offsetX = baseOffsetX + dx;
    zone.offsetY = baseOffsetY + dy;
    card.style.transform = `translate(${zone.offsetX}px, ${zone.offsetY}px)`;
  });

  card.addEventListener('pointerup', (e) => {
    if (!dragging) return;
    dragging = false;
    card.releasePointerCapture(e.pointerId);
    card.style.zIndex = '10';
  });
}

function createSeatButton(i, zone, { searchTerm, statusFilter, isStaff }) {
  const rawSeatInfo = state.seatsData[i];
  let status = 'disponible';
  let seatOwner = '';

  if (rawSeatInfo) {
    if (!isStaff && rawSeatInfo.status === 'asignado') {
      status = 'disponible';
    } else {
      status = rawSeatInfo.status || 'disponible';
      seatOwner = isStaff ? (rawSeatInfo.clientName || '').toLowerCase() : '';
    }
  }

  if (statusFilter !== 'all' && status !== statusFilter) return null;

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.innerText = i;

  if (searchTerm) {
    const matchesSeatNum = i.toString().includes(searchTerm);
    const matchesOwner = isStaff && seatOwner.includes(searchTerm);
    btn.style.opacity = (matchesSeatNum || matchesOwner) ? '1' : '0.18';
  } else {
    btn.style.opacity = '1';
  }

  let colorClasses = 'seat-available';
  if (isStaff && state.highlightedIntegrantSeats.has(i)) {
    colorClasses = 'seat-highlighted';
  } else if (isStaff && state.operatorSelectedSeats.has(i)) {
    colorClasses = 'seat-selected';
  } else if (status === 'reservado') {
    colorClasses = 'seat-reserved';
    if (!isStaff) btn.classList.add('cursor-not-allowed');
  } else if (status === 'asignado') {
    colorClasses = 'seat-assigned';
  }

  btn.title = (isStaff && rawSeatInfo?.clientName)
    ? `Butaca #${i} (${zone.name} - S/ ${zone.price}) | ${status.toUpperCase()}: ${rawSeatInfo.clientName}`
    : `Butaca #${i} | ${zone.name} (S/ ${zone.price}) - ${status === 'reservado' ? 'Ocupada' : 'Disponible'}`;

  btn.className = `seat-btn ${colorClasses}`;

  btn.addEventListener('click', () => {
    if (state.isZoneDragMode) return;
    if (isStaff) {
      if (status !== 'disponible' && !state.operatorSelectedSeats.has(i)) {
        const ownerLabel = rawSeatInfo?.clientName ? ` a ${rawSeatInfo.clientName}` : '';
        showToast(`La butaca #${i} ya está ${status}${ownerLabel}.`, 'warning');
        return;
      }
      if (state.operatorSelectedSeats.has(i)) {
        state.operatorSelectedSeats.delete(i);
      } else {
        state.operatorSelectedSeats.add(i);
      }
      updateOperatorSeatsDisplay();
      renderAllGrids();
    } else {
      if (status === 'reservado') {
        showToast(`La butaca #${i} (${zone.name}) ya se encuentra ocupada.`, 'warning');
      } else {
        showToast(`Butaca #${i} (${zone.name} - S/ ${zone.price}.00) disponible.`, 'info');
      }
    }
  });

  return btn;
}

function buildZoneCardElement(zone, { searchTerm, statusFilter, isStaff, isDark, forceFullWidth = false, stadiumArc = '' }) {
  const spanMap = {
    3: 'lg:col-span-3',
    4: 'lg:col-span-4',
    6: 'lg:col-span-6',
    8: 'lg:col-span-8',
    12: 'lg:col-span-12'
  };

  const card = document.createElement('div');
  const colSpanClass = forceFullWidth ? 'w-full' : (spanMap[Number(zone.span)] || 'lg:col-span-4');

  let arcClasses = 'rounded-2xl';
  if (stadiumArc === 'north') arcClasses = 'rounded-t-[4rem] rounded-b-2xl';
  if (stadiumArc === 'south') arcClasses = 'rounded-b-[4rem] rounded-t-2xl';
  if (stadiumArc === 'west')  arcClasses = 'rounded-l-[3rem] rounded-r-2xl';
  if (stadiumArc === 'east')  arcClasses = 'rounded-r-[3rem] rounded-l-2xl';

  card.className = `${colSpanClass} ${arcClasses} p-3 border shadow-2xs flex flex-col relative ${isDark ? 'bg-slate-900/80 border-slate-700' : 'bg-slate-50/95 border-slate-200'}`;

  const ox = Number(zone.offsetX || 0);
  const oy = Number(zone.offsetY || 0);
  if (ox !== 0 || oy !== 0) {
    card.style.transform = `translate(${ox}px, ${oy}px)`;
    card.style.zIndex = '10';
  }

  const badgeColor = zone.badgeColor || '#1e3a8a';
  const header = document.createElement('div');
  header.className = 'rounded-xl px-3 py-1.5 mb-2.5 text-center text-white shadow-2xs flex items-center justify-center gap-2';
  header.style.backgroundColor = badgeColor;
  header.innerHTML = `
    ${state.isZoneDragMode ? '<i data-lucide="grip-vertical" class="w-3.5 h-3.5 opacity-90 shrink-0"></i>' : ''}
    <div>
      ${zone.tag ? `<div class="text-[10px] font-bold uppercase tracking-wider opacity-85">${zone.tag}</div>` : ''}
      <div class="text-xs sm:text-sm font-extrabold tracking-wide">${zone.name} · S/ ${zone.price}</div>
    </div>
  `;
  card.appendChild(header);

  const curveStrength = Number(zone.curve || 0);
  const cols = Number(zone.cols) || 12;

  // Renderizado con filas curvas en arco cuando curve > 0
  if (curveStrength > 0) {
    const stack = document.createElement('div');
    stack.className = 'curved-rows-stack overflow-x-auto';

    const allSeats = [];
    for (let i = Number(zone.start); i <= Number(zone.end); i++) {
      const btn = createSeatButton(i, zone, { searchTerm, statusFilter, isStaff });
      if (btn) allSeats.push(btn);
    }

    const totalRows = Math.ceil(allSeats.length / cols);
    for (let r = 0; r < totalRows; r++) {
      const rowBtns = allSeats.slice(r * cols, (r + 1) * cols);
      const rowEl = document.createElement('div');
      rowEl.className = 'curved-seat-row';

      const mid = (rowBtns.length - 1) / 2;
      rowBtns.forEach((btn, cIdx) => {
        const norm = mid > 0 ? (cIdx - mid) / mid : 0; // -1 a +1
        const invert = stadiumArc === 'north' ? -1 : 1;
        const arcOffset = Math.round((norm * norm) * curveStrength * invert);
        const angle = (norm * (curveStrength * 0.65) * invert).toFixed(1);
        btn.style.transform = `translateY(${arcOffset}px) rotate(${angle}deg)`;
        rowEl.appendChild(btn);
      });

      stack.appendChild(rowEl);
    }

    card.appendChild(stack);
  } else {
    const grid = document.createElement('div');
    grid.className = 'dynamic-seat-grid flex-1 content-start';
    grid.style.setProperty('--zone-cols', cols);

    const fragment = document.createDocumentFragment();
    for (let i = Number(zone.start); i <= Number(zone.end); i++) {
      const btn = createSeatButton(i, zone, { searchTerm, statusFilter, isStaff });
      if (btn) fragment.appendChild(btn);
    }
    grid.appendChild(fragment);
    card.appendChild(grid);
  }

  attachZoneDragHandlers(card, zone);
  return card;
}

export function renderAllGrids() {
  const board = document.getElementById('dynamic-zones-board');
  if (!board) return;

  const searchTerm = document.getElementById('search-input').value.trim().toLowerCase();
  const zoneFilter = document.getElementById('filter-zone').value || 'ALL';
  const statusFilter = document.getElementById('filter-status').value || 'all';
  const isStaff = getEffectiveStaffMode();
  const isDark = state.eventConfig.theme?.mode === 'dark';
  const venueLayout = state.eventConfig.venueLayout || 'theater';

  const visibleZones = (state.eventConfig.zones || []).filter(z => zoneFilter === 'ALL' || z.id === zoneFilter);
  board.innerHTML = '';

  // =========================================================================
  // MODO 1: ESTADIO OVALADO 360° CON ESCENARIO EN EL CENTRO Y ZONAS DE CANCHA
  // =========================================================================
  if (venueLayout === 'stadium') {
    const ovalArena = document.createElement('div');
    ovalArena.className = `stadium-oval-shell p-4 sm:p-8 border-4 space-y-5 shadow-inner ${
      isDark ? 'bg-slate-900/70 border-slate-700' : 'bg-slate-100/90 border-slate-300'
    }`;

    const northZones  = visibleZones.filter(z => z.sector === 'north');
    const westZones   = visibleZones.filter(z => z.sector === 'west');
    const eastZones   = visibleZones.filter(z => z.sector === 'east');
    const southZones  = visibleZones.filter(z => z.sector === 'south');
    const fieldTop    = visibleZones.filter(z => z.sector === 'field_top' || z.sector === 'field');
    const fieldBottom = visibleZones.filter(z => z.sector === 'field_bottom');

    // 1. Tribuna Norte (Curva superior del estadio)
    if (northZones.length > 0) {
      const northWrap = document.createElement('div');
      northWrap.className = 'max-w-3xl mx-auto space-y-3';
      northZones.forEach(z => northWrap.appendChild(
        buildZoneCardElement(z, { searchTerm, statusFilter, isStaff, isDark, forceFullWidth: true, stadiumArc: 'north' })
      ));
      ovalArena.appendChild(northWrap);
    }

    // 2. Anillo Medio: Occidente (Izquierda) + Óvalo de Cancha con Escenario en el CENTRO + Oriente (Derecha)
    const middleRing = document.createElement('div');
    middleRing.className = 'grid grid-cols-1 lg:grid-cols-12 gap-4 items-center';

    const westCol = document.createElement('div');
    westCol.className = 'lg:col-span-3 space-y-3';
    westZones.forEach(z => westCol.appendChild(
      buildZoneCardElement(z, { searchTerm, statusFilter, isStaff, isDark, forceFullWidth: true, stadiumArc: 'west' })
    ));

    // Cancha Ovalada Central
    const centerPitch = document.createElement('div');
    centerPitch.className = `lg:col-span-6 stadium-pitch-oval p-4 sm:p-6 border-2 border-dashed space-y-3 flex flex-col justify-center items-center ${
      isDark ? 'bg-emerald-950/25 border-emerald-600/50' : 'bg-emerald-50/80 border-emerald-400'
    }`;

    // Zonas de Cancha arriba del escenario central
    fieldTop.forEach(z => {
      centerPitch.appendChild(buildZoneCardElement(z, { searchTerm, statusFilter, isStaff, isDark, forceFullWidth: true }));
    });

    // ESCENARIO EN EL CENTRO DEL ESTADIO
    const centerStage = document.createElement('div');
    centerStage.className = `stage-style-${state.eventConfig.theme?.stageStyle || 'modern'} w-full max-w-md py-3.5 px-6 rounded-full text-center font-extrabold text-xs sm:text-sm tracking-widest uppercase shadow-lg my-1`;
    centerStage.innerText = state.eventConfig.stageLabel || 'ESCENARIO CENTRAL 360°';
    centerPitch.appendChild(centerStage);

    // Zonas de Cancha debajo del escenario central
    fieldBottom.forEach(z => {
      centerPitch.appendChild(buildZoneCardElement(z, { searchTerm, statusFilter, isStaff, isDark, forceFullWidth: true }));
    });

    const eastCol = document.createElement('div');
    eastCol.className = 'lg:col-span-3 space-y-3';
    eastZones.forEach(z => eastCol.appendChild(
      buildZoneCardElement(z, { searchTerm, statusFilter, isStaff, isDark, forceFullWidth: true, stadiumArc: 'east' })
    ));

    middleRing.appendChild(westCol);
    middleRing.appendChild(centerPitch);
    middleRing.appendChild(eastCol);
    ovalArena.appendChild(middleRing);

    // 3. Tribuna Sur (Curva inferior del estadio)
    if (southZones.length > 0) {
      const southWrap = document.createElement('div');
      southWrap.className = 'max-w-3xl mx-auto space-y-3';
      southZones.forEach(z => southWrap.appendChild(
        buildZoneCardElement(z, { searchTerm, statusFilter, isStaff, isDark, forceFullWidth: true, stadiumArc: 'south' })
      ));
      ovalArena.appendChild(southWrap);
    }

    board.appendChild(ovalArena);
    refreshIcons();
    return;
  }

  // =========================================================================
  // MODO 2: TEATRO POR NIVELES DIFERENCIADOS VISUALMENTE
  // =========================================================================
  if (venueLayout === 'theater') {
    const levelsMap = new Map();
    visibleZones.forEach(z => {
      const lvl = z.level || 'Nivel 1 · Principal';
      if (!levelsMap.has(lvl)) levelsMap.set(lvl, []);
      levelsMap.get(lvl).push(z);
    });

    const levelThemes = {
      platea:    { badge: 'bg-blue-700 text-white', border: isDark ? 'border-blue-800/70 bg-blue-950/15' : 'border-blue-200 bg-blue-50/40', icon: 'armchair' },
      palcos:    { badge: 'bg-amber-600 text-white', border: isDark ? 'border-amber-700/70 bg-amber-950/15' : 'border-amber-200 bg-amber-50/40', icon: 'crown' },
      mezzanine: { badge: 'bg-purple-700 text-white', border: isDark ? 'border-purple-800/70 bg-purple-950/15' : 'border-purple-200 bg-purple-50/40', icon: 'layers' },
      galeria:   { badge: 'bg-slate-700 text-white', border: isDark ? 'border-slate-700 bg-slate-900/40' : 'border-slate-300 bg-slate-100/60', icon: 'arrow-up-circle' }
    };

    const stack = document.createElement('div');
    stack.className = 'space-y-6';

    let levelIndex = 0;
    levelsMap.forEach((zonesInLevel, levelName) => {
      levelIndex++;
      const styleKey = zonesInLevel[0]?.levelStyle || (levelIndex === 1 ? 'platea' : 'mezzanine');
      const lTheme = levelThemes[styleKey] || levelThemes.platea;

      const levelBox = document.createElement('div');
      levelBox.className = `rounded-3xl p-4 sm:p-5 border-2 space-y-3.5 transition ${lTheme.border}`;
      levelBox.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/60 pb-2.5">
          <div class="flex items-center gap-2">
            <span class="${lTheme.badge} text-[11px] font-extrabold uppercase tracking-wider px-3 py-1 rounded-full flex items-center gap-1.5 shadow-2xs">
              <i data-lucide="${lTheme.icon}" class="w-3.5 h-3.5"></i>
              <span>${levelName}</span>
            </span>
          </div>
          <span class="text-[11px] font-semibold opacity-65">${zonesInLevel.length} sector(es) en este nivel</span>
        </div>
      `;

      const gridRow = document.createElement('div');
      gridRow.className = 'grid grid-cols-1 lg:grid-cols-12 gap-4 items-start';
      zonesInLevel.forEach(z => {
        gridRow.appendChild(buildZoneCardElement(z, { searchTerm, statusFilter, isStaff, isDark }));
      });

      levelBox.appendChild(gridRow);
      stack.appendChild(levelBox);
    });

    board.appendChild(stack);
    refreshIcons();
    return;
  }

  // =========================================================================
  // MODO 3: CONGRESO / ANFITEATRO CURVO O CUADRÍCULA LIBRE
  // =========================================================================
  const freeGrid = document.createElement('div');
  freeGrid.className = 'grid grid-cols-1 lg:grid-cols-12 gap-4 items-start';
  visibleZones.forEach(z => {
    const zoneCopy = venueLayout === 'congress' && Number(z.curve || 0) === 0
      ? { ...z, curve: 16 }
      : z;
    freeGrid.appendChild(buildZoneCardElement(zoneCopy, { searchTerm, statusFilter, isStaff, isDark }));
  });
  board.appendChild(freeGrid);
  refreshIcons();
}

export function renderIntegrantsList(onStartEdit) {
  const container = document.getElementById('integrants-list-container');
  if (!container) return;

  const isDark = state.eventConfig.theme?.mode === 'dark';
  const searchTerm = document.getElementById('search-input').value.trim().toLowerCase();
  const filtered = state.integrantsList.filter(item => {
    if (!searchTerm) return true;
    return item.name.toLowerCase().includes(searchTerm) ||
           (item.dni && item.dni.toLowerCase().includes(searchTerm)) ||
           (item.seats || []).some(s => s.toString().includes(searchTerm));
  });

  if (filtered.length === 0) {
    container.innerHTML = `<p class="text-xs opacity-60 italic">No se encontraron asistentes.</p>`;
    return;
  }

  container.innerHTML = '';
  filtered.forEach(item => {
    const seats = item.seats || [];
    const seatsText = seats.length > 0 ? seats.map(s => `#${s}`).join(', ') : 'Ninguno';
    const totalAmount = calculateTotalAmount(seats);
    const isHighlighted = state.currentHighlightedIntegrantId === item.id;
    const seatStatusBadge = item.seatStatus === 'reservado'
      ? '<span class="text-emerald-700 font-bold bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">Pagado</span>'
      : '<span class="text-sky-700 font-bold bg-sky-50 px-1.5 py-0.5 rounded border border-sky-200">Asignado</span>';

    const card = document.createElement('div');
    card.className = `p-2.5 rounded-xl flex flex-wrap items-center justify-between gap-3 text-xs border transition ${
      isHighlighted
        ? 'border-amber-500 ring-1 ring-amber-500 ' + (isDark ? 'bg-amber-950/30' : 'bg-amber-50')
        : (isDark ? 'bg-slate-800/70 border-slate-700' : 'bg-slate-50 border-slate-200')
    }`;
    card.innerHTML = `
      <div class="flex items-center gap-3 flex-1">
        <div class="brand-btn-primary font-bold px-2.5 py-1 rounded-md text-xs">${item.name}</div>
        <div>
          <div>DNI: <span class="font-semibold">${item.dni || 'N/A'}</span> · ${seatStatusBadge}</div>
          <div class="text-[11px] opacity-80 font-medium mt-0.5">Butacas: <strong>${seatsText}</strong> · <span class="text-emerald-600 font-bold">S/ ${totalAmount}.00</span></div>
        </div>
      </div>
      <div class="flex items-center gap-1.5">
        <button class="btn-edit-integrant bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 px-2.5 py-1 rounded-md text-[11px] font-semibold transition flex items-center gap-1"><i data-lucide="edit-3" class="w-3 h-3"></i> Editar</button>
        <button class="btn-highlight px-2.5 py-1 rounded-md text-[11px] font-semibold border transition ${isHighlighted ? 'bg-amber-500 text-slate-950 border-amber-600' : 'bg-white text-slate-700 border-slate-300'}">${isHighlighted ? 'Ocultar' : 'Ubicar'}</button>
        <button class="btn-delete-integrant bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 px-2 py-1 rounded-md text-[11px] transition"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
      </div>
    `;

    card.querySelector('.btn-edit-integrant').addEventListener('click', (e) => {
      e.stopPropagation();
      onStartEdit(item);
    });

    card.querySelector('.btn-highlight').addEventListener('click', (e) => {
      e.stopPropagation();
      if (state.currentHighlightedIntegrantId === item.id) {
        state.currentHighlightedIntegrantId = null;
        state.highlightedIntegrantSeats.clear();
      } else {
        state.currentHighlightedIntegrantId = item.id;
        state.highlightedIntegrantSeats = new Set(seats);
      }
      renderIntegrantsList(onStartEdit);
      renderAllGrids();
    });

    card.querySelector('.btn-delete-integrant').addEventListener('click', async (e) => {
      e.stopPropagation();
      const confirmed = await showConfirmModal(
        'Eliminar Asistente',
        `¿Deseas eliminar a ${item.name} y liberar sus ${seats.length} butaca(s)?`,
        'Sí, Eliminar'
      );
      if (confirmed) {
        try {
          await deleteIntegrantAndSeats(item);
          if (state.currentHighlightedIntegrantId === item.id) {
            state.currentHighlightedIntegrantId = null;
            state.highlightedIntegrantSeats.clear();
          }
          showToast(`Registro de ${item.name} eliminado.`, 'success');
        } catch {
          showToast("Error al eliminar.", 'error');
        }
      }
    });

    container.appendChild(card);
  });
  refreshIcons();
}

export function updateKPIs() {
  let totalSeats = 0, potentialRevenue = 0;
  let available = 0, assigned = 0, reserved = 0, val = 0;
  const countedSeats = new Set();

  for (const zone of (state.eventConfig.zones || [])) {
    for (let i = Number(zone.start); i <= Number(zone.end); i++) {
      if (countedSeats.has(i)) continue;
      countedSeats.add(i);

      totalSeats++;
      const price = Number(zone.price || 0);
      potentialRevenue += price;

      const seat = state.seatsData[i] || { status: 'disponible' };
      if (seat.status === 'reservado') {
        reserved++;
        val += price;
      } else if (seat.status === 'asignado') {
        assigned++;
      } else {
        available++;
      }
    }
  }

  document.getElementById('kpi-total').innerText = totalSeats;
  document.getElementById('kpi-available').innerText = available;
  document.getElementById('kpi-assigned-sub').innerText = `${assigned} asignados pendientes`;
  document.getElementById('kpi-reserved').innerText = reserved;
  document.getElementById('kpi-reserved-val').innerText = `S/ ${val.toLocaleString('es-PE')} recaudados`;
  document.getElementById('kpi-potential').innerText = `S/ ${potentialRevenue.toLocaleString('es-PE')}`;
}

export function renderAuthControls() {
  const desktopNav = document.getElementById('desktop-role-nav');
  const mobileNav = document.getElementById('mobile-role-nav');
  const authButtonsContainer = document.getElementById('auth-buttons-container');

  desktopNav.innerHTML = '';
  mobileNav.innerHTML = '';
  authButtonsContainer.innerHTML = '';

  const isStaff = (state.currentUserRole === 'admin' || state.currentUserRole === 'operator');
  const isAdmin = (state.currentUserRole === 'admin');

  if (isStaff) {
    const navItems = [
      { route: '/taquilla', label: 'Taquilla', icon: 'layout-grid' },
      { route: '/evento', label: 'Vista Pública', icon: 'eye' }
    ];

    if (isAdmin) {
      navItems.push(
        { route: '/configuracion', label: 'Evento', icon: 'sliders' },
        { route: '/sistema', label: 'Sistema', icon: 'database' }
      );
    }

    navItems.forEach(item => {
      const aDesktop = document.createElement('a');
      aDesktop.href = `#${item.route}`;
      aDesktop.dataset.navRoute = item.route;
      aDesktop.className = 'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-transparent transition';
      aDesktop.innerHTML = `<i data-lucide="${item.icon}" class="w-3.5 h-3.5"></i><span>${item.label}</span>`;
      desktopNav.appendChild(aDesktop);

      const aMobile = document.createElement('a');
      aMobile.href = `#${item.route}`;
      aMobile.dataset.navRoute = item.route;
      aMobile.className = 'flex flex-col items-center gap-0.5 px-2 py-1 rounded-lg text-[10px] font-semibold border border-transparent';
      aMobile.innerHTML = `<i data-lucide="${item.icon}" class="w-4 h-4"></i><span>${item.label}</span>`;
      mobileNav.appendChild(aMobile);
    });

    mobileNav.classList.remove('hidden');
    mobileNav.classList.add('flex');

    const btnLogout = document.createElement('button');
    btnLogout.className = 'flex items-center gap-1.5 bg-slate-100 hover:bg-rose-50 text-slate-700 hover:text-rose-700 text-xs font-semibold px-3 py-2 rounded-lg border border-slate-300 transition';
    btnLogout.innerHTML = `<i data-lucide="log-out" class="w-4 h-4"></i><span class="hidden sm:inline">Salir</span>`;
    btnLogout.addEventListener('click', async () => {
      await logoutUser();
      window.location.hash = '#/evento';
      showToast('Sesión cerrada.', 'info');
    });
    authButtonsContainer.appendChild(btnLogout);
  } else {
    mobileNav.classList.add('hidden');
    mobileNav.classList.remove('flex');

    const btnLogin = document.createElement('a');
    btnLogin.href = '#/acceso';
    btnLogin.className = 'flex items-center gap-1.5 brand-btn-primary font-bold text-xs px-3.5 py-2 rounded-lg shadow-2xs transition';
    btnLogin.innerHTML = `<i data-lucide="shield-check" class="w-4 h-4"></i><span>Acceso Staff</span>`;
    authButtonsContainer.appendChild(btnLogin);
  }

  syncRoleVisibility();
  updateNavActiveState(window.location.hash.replace(/^#/, '') || '/evento');
  refreshIcons();
}