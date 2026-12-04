import { createIcons, icons } from 'lucide';
import {
  state,
  isMacroDrilldownActive,
  isTheaterOrAuditoriumLayout,
  calculateTotalAmount,
  deleteIntegrantAndSeats,
  logoutUser
} from './firebase.js';
import {
  getBuyerSessionId,
  isSeatHoldActive,
  getZoneAvailabilityStats,
  toggleSeatTemporaryHold,
  setGeneralAdmissionHold,
  getMyActiveCartSummary
} from './holds.js';

export const refreshIcons = () => createIcons({ icons });

export const THEME_PRESETS = {
  'corporate-light': { mode: 'light', accentColor: '#1e3a8a', accentText: '#ffffff', bgPage: '#f1f5f9', bgSurface: '#ffffff', textPrimary: '#0f172a' },
  'slate-sage':      { mode: 'light', accentColor: '#0f766e', accentText: '#ffffff', bgPage: '#f4f7f6', bgSurface: '#ffffff', textPrimary: '#0f172a' },
  'warm-sand':       { mode: 'light', accentColor: '#44403c', accentText: '#ffffff', bgPage: '#faf8f5', bgSurface: '#ffffff', textPrimary: '#1c1917' },
  'midnight-pro':    { mode: 'dark',  accentColor: '#38bdf8', accentText: '#0f172a', bgPage: '#0f172a', bgSurface: '#1e293b', textPrimary: '#f8fafc' }
};

let isPublicPreview = false;
let holdTimerInterval = null;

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

export function openLiveZoneInspector(zoneId) {
  state.selectedZoneIdForLiveEdit = zoneId;
  const inspector = document.getElementById('live-zone-inspector');
  const zone = (state.eventConfig.zones || []).find(z => z.id === zoneId);
  if (!inspector || !zone) return;

  inspector.classList.remove('hidden');
  inspector.classList.add('grid');

  document.getElementById('insp-name').value = zone.name || '';
  document.getElementById('insp-price').value = Number(zone.price || 0);
  document.getElementById('insp-curve').value = Number(zone.curve || 0);
  document.getElementById('insp-color').value = zone.badgeColor || '#1e3a8a';

  renderAllGrids();
}

export function applyStagePosition() {
  const wrapper = document.getElementById('stage-and-zones-wrapper');
  const stageBanner = document.getElementById('stage-banner');
  const venueLayout = state.eventConfig.venueLayout || 'stadium';
  if (!wrapper || !stageBanner) return;

  // En Teatro, Sala Sinfónica, Auditorio y Cuadrícula mostramos el banner rectangular del escenario
  if (venueLayout === 'stadium') {
    stageBanner.classList.add('hidden');
    wrapper.className = 'flex flex-col gap-4';
    return;
  }

  stageBanner.classList.remove('hidden');
  const pos = state.eventConfig.stagePosition || 'top';
  wrapper.className = pos === 'bottom'
    ? 'flex gap-4 items-center flex-col-reverse'
    : 'flex gap-4 items-center flex-col';
  stageBanner.className = `stage-style-${state.eventConfig.theme?.stageStyle || 'modern'} rounded-xl w-full max-w-4xl mx-auto py-3.5 px-6 text-center shadow-xs`;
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
  const publicSteps = document.getElementById('public-purchase-steps');
  if (publicSteps) publicSteps.classList.toggle('hidden', effectiveStaff);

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
  applyStagePosition();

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
    const suffix = z.zoneType === 'general' ? ' · GA' : '';
    opt.innerText = `${z.name}${suffix} (S/ ${z.price})`;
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

// ============================================================================
// BARRA FLOTANTE DE RETENCIÓN TEMPORAL (TEMPORIZADOR 10:00 MIN)
// ============================================================================

export function updateHoldCartBarUI() {
  const bar = document.getElementById('temp-hold-cart-bar');
  if (!bar) return;

  const summary = getMyActiveCartSummary(Date.now());
  if (summary.totalItems <= 0) {
    bar.classList.add('hidden');
    if (holdTimerInterval) {
      clearInterval(holdTimerInterval);
      holdTimerInterval = null;
    }
    return;
  }

  bar.classList.remove('hidden');

  const parts = [];
  if (summary.heldSeats.length > 0) {
    parts.push(`Butacas: ${summary.heldSeats.map(s => `#${s.seatNum}`).join(', ')}`);
  }
  summary.heldGA.forEach(g => {
    parts.push(`${g.qty}× ${g.zoneName}`);
  });

  document.getElementById('hold-summary-title').innerText =
    `${summary.totalItems} ${summary.totalItems === 1 ? 'localidad retenida' : 'localidades retenidas'} temporalmente`;
  document.getElementById('hold-summary-detail').innerText = parts.join('  |  ');
  document.getElementById('hold-total-amount').innerText = `S/ ${summary.totalAmount.toLocaleString('es-PE', { minimumFractionDigits: 2 })}`;

  const renderTick = () => {
    const rem = Math.max(0, summary.expiresAt - Date.now());
    const totalSec = Math.floor(rem / 1000);
    const min = String(Math.floor(totalSec / 60)).padStart(2, '0');
    const sec = String(totalSec % 60).padStart(2, '0');
    const el = document.getElementById('hold-countdown-text');
    if (el) el.innerText = `${min}:${sec}`;

    if (rem <= 0) {
      clearInterval(holdTimerInterval);
      holdTimerInterval = null;
      bar.classList.add('hidden');
      showToast('El tiempo de retención temporal (10 min) expiró y tus localidades fueron liberadas.', 'warning');
      renderAllGrids();
    }
  };

  renderTick();
  if (!holdTimerInterval) {
    holdTimerInterval = setInterval(renderTick, 1000);
  }
}

// ============================================================================
// MOTOR VECTORIAL SVG (ESTADIOS/COLISEOS/CONCIERTOS) + RECTANGULAR (TEATROS/AUDITORIOS)
// ============================================================================

const SVG_NS = 'http://www.w3.org/2000/svg';

function createSvgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  return el;
}

function polarEllipsePoint(cx, cy, rx, ry, angleDeg) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + rx * Math.cos(rad),
    y: cy + ry * Math.sin(rad)
  };
}

function buildEllipticalWedgePath(cx, cy, rxIn, ryIn, rxOut, ryOut, startDeg, endDeg) {
  const largeArc = Math.abs(endDeg - startDeg) > 180 ? 1 : 0;
  const p1 = polarEllipsePoint(cx, cy, rxOut, ryOut, startDeg);
  const p2 = polarEllipsePoint(cx, cy, rxOut, ryOut, endDeg);
  const p3 = polarEllipsePoint(cx, cy, rxIn, ryIn, endDeg);
  const p4 = polarEllipsePoint(cx, cy, rxIn, ryIn, startDeg);

  return [
    `M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`,
    `A ${rxOut.toFixed(1)} ${ryOut.toFixed(1)} 0 ${largeArc} 1 ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`,
    `L ${p3.x.toFixed(1)} ${p3.y.toFixed(1)}`,
    `A ${rxIn.toFixed(1)} ${ryIn.toFixed(1)} 0 ${largeArc} 0 ${p4.x.toFixed(1)} ${p4.y.toFixed(1)}`,
    'Z'
  ].join(' ');
}

async function handleSeatClickInteraction(seatNum, zone, status, rawSeatInfo, isStaff) {
  if (state.isZoneDragMode) return;

  if (isStaff) {
    if (status !== 'disponible' && !state.operatorSelectedSeats.has(seatNum)) {
      const ownerLabel = rawSeatInfo?.clientName ? ` a ${rawSeatInfo.clientName}` : '';
      showToast(`La butaca #${seatNum} ya está ${status}${ownerLabel}.`, 'warning');
      return;
    }
    if (state.operatorSelectedSeats.has(seatNum)) {
      state.operatorSelectedSeats.delete(seatNum);
    } else {
      state.operatorSelectedSeats.add(seatNum);
    }
    updateOperatorSeatsDisplay();
    renderAllGrids();
    return;
  }

  // Vista Pública: Retención Temporal Atómica de 10 minutos
  try {
    const res = await toggleSeatTemporaryHold(seatNum, zone);
    if (res.action === 'held') {
      showToast(`Butaca #${seatNum} (${zone.name}) retenida por 10 minutos.`, 'success');
    } else {
      showToast(`Butaca #${seatNum} liberada.`, 'info');
    }
    updateHoldCartBarUI();
  } catch (err) {
    showToast(err.message || `No se pudo reservar la butaca #${seatNum}.`, 'warning');
  }
}

function getSeatVisualColors(seatNum, rawSeatInfo, { isStaff, isDark }) {
  const sessionId = getBuyerSessionId();
  const now = Date.now();
  let status = 'disponible';
  let seatOwner = '';
  let isMyHold = false;

  if (rawSeatInfo) {
    if (isSeatHoldActive(rawSeatInfo, now)) {
      status = 'held';
      isMyHold = rawSeatInfo.heldBy === sessionId;
    } else if (!isStaff && rawSeatInfo.status === 'asignado') {
      status = 'disponible';
    } else if (rawSeatInfo.status === 'held') {
      status = 'disponible';
    } else {
      status = rawSeatInfo.status || 'disponible';
      seatOwner = isStaff ? (rawSeatInfo.clientName || '').toLowerCase() : '';
    }
  }

  let fill = isDark ? '#1e293b' : '#ffffff';
  let stroke = isDark ? '#64748b' : '#94a3b8';
  let text = isDark ? '#f8fafc' : '#0f172a';

  if (isStaff && state.highlightedIntegrantSeats.has(seatNum)) {
    fill = '#f59e0b';
    stroke = '#b45309';
    text = '#0f172a';
  } else if (isStaff && state.operatorSelectedSeats.has(seatNum)) {
    fill = '#4f46e5';
    stroke = '#312e81';
    text = '#ffffff';
  } else if (status === 'held' && isMyHold) {
    fill = '#fbbf24';
    stroke = '#b45309';
    text = '#0f172a';
  } else if (status === 'held') {
    fill = isDark ? '#334155' : '#fef3c7';
    stroke = '#d97706';
    text = isDark ? '#fbbf24' : '#92400e';
  } else if (status === 'reservado') {
    fill = isDark ? '#0f172a' : '#cbd5e1';
    stroke = isDark ? '#334155' : '#94a3b8';
    text = isDark ? '#475569' : '#64748b';
  } else if (status === 'asignado') {
    fill = '#0284c7';
    stroke = '#0369a1';
    text = '#ffffff';
  }

  return { status, seatOwner, isMyHold, fill, stroke, text };
}

function attachSvgGroupDraggable(groupEl, getOffset, setOffset, onSelect = null) {
  if (!state.isZoneDragMode) return;
  groupEl.classList.add('svg-sector-draggable');

  let dragging = false;
  let startX = 0;
  let startY = 0;
  let baseX = 0;
  let baseY = 0;

  groupEl.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.svg-seat-node')) return;
    e.stopPropagation();
    if (onSelect) onSelect();
    dragging = true;
    startX = e.clientX;
    startY = e.clientY;
    const cur = getOffset();
    baseX = Number(cur.x || 0);
    baseY = Number(cur.y || 0);
    groupEl.setPointerCapture(e.pointerId);
  });

  groupEl.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const svg = groupEl.ownerSVGElement;
    const scale = svg ? (svg.viewBox.baseVal.width / svg.getBoundingClientRect().width) : 1;
    const nx = Math.round(baseX + (e.clientX - startX) * scale);
    const ny = Math.round(baseY + (e.clientY - startY) * scale);
    setOffset(nx, ny);
    groupEl.setAttribute('transform', `translate(${nx}, ${ny})`);
  });

  groupEl.addEventListener('pointerup', (e) => {
    if (!dragging) return;
    dragging = false;
    groupEl.releasePointerCapture(e.pointerId);
  });
}

function openSectorDrilldown(zone) {
  if (zone.zoneType === 'general') {
    const panel = document.getElementById('general-admission-panel');
    if (panel) {
      panel.scrollIntoView({ behavior: 'smooth', block: 'center' });
      showToast(`Selecciona la cantidad de entradas en "${zone.name}" abajo.`, 'info');
    }
    return;
  }
  state.activeDrilldownZoneId = zone.id;
  renderAllGrids();
}

function renderPolarWedgePiece(svg, zone, geom, ctx) {
  const { cx, cy, rxIn, ryIn, rxOut, ryOut, startDeg, endDeg, radialDir = 'outward' } = geom;
  const { searchTerm, statusFilter, isStaff, isDark, macroMode } = ctx;
  const badgeColor = zone.badgeColor || '#1e3a8a';
  const isSelected = state.isZoneDragMode && state.selectedZoneIdForLiveEdit === zone.id;
  const isGeneral = zone.zoneType === 'general';
  const renderAsMacroBlock = macroMode || isGeneral;

  const group = createSvgEl('g', {
    'data-zone-id': zone.id,
    transform: `translate(${Number(zone.offsetX || 0)}, ${Number(zone.offsetY || 0)})`,
    style: renderAsMacroBlock && !state.isZoneDragMode ? 'cursor: pointer;' : ''
  });

  const wedgePath = buildEllipticalWedgePath(cx, cy, rxIn, ryIn, rxOut, ryOut, startDeg, endDeg);
  const pathEl = createSvgEl('path', {
    d: wedgePath,
    fill: isDark ? '#1e293b' : '#ffffff',
    stroke: isSelected ? '#f59e0b' : badgeColor,
    'stroke-width': isSelected ? '4.5' : '2.5',
    class: 'svg-sector-wedge'
  });
  group.appendChild(pathEl);

  const bandRxIn = rxOut - 18;
  const bandRyIn = ryOut - 15;
  const headerBandPath = buildEllipticalWedgePath(cx, cy, bandRxIn, bandRyIn, rxOut, ryOut, startDeg, endDeg);
  group.appendChild(createSvgEl('path', {
    d: headerBandPath,
    fill: badgeColor,
    opacity: '0.95'
  }));

  const midDeg = (startDeg + endDeg) / 2;
  const labelPos = polarEllipsePoint(cx, cy, (bandRxIn + rxOut) / 2, (bandRyIn + ryOut) / 2, midDeg);
  let textRot = midDeg + 90;
  const normDeg = ((midDeg % 360) + 360) % 360;
  if (normDeg > 15 && normDeg < 165) {
    textRot = midDeg - 90;
  }

  const titleEl = createSvgEl('text', {
    x: labelPos.x.toFixed(1),
    y: (labelPos.y + 3).toFixed(1),
    fill: '#ffffff',
    'font-size': '10',
    'font-weight': '800',
    'text-anchor': 'middle',
    transform: `rotate(${textRot.toFixed(1)}, ${labelPos.x.toFixed(1)}, ${labelPos.y.toFixed(1)})`,
    class: 'svg-seat-label'
  });
  titleEl.textContent = `${zone.name} · S/ ${zone.price}`;
  group.appendChild(titleEl);

  if (renderAsMacroBlock) {
    const stats = getZoneAvailabilityStats(zone);
    const centerPos = polarEllipsePoint(cx, cy, (rxIn + bandRxIn) / 2, (ryIn + bandRyIn) / 2, midDeg);
    const pctAvail = stats.capacity > 0 ? Math.round((stats.available / stats.capacity) * 100) : 0;

    const pillW = 142;
    const pillH = 44;
    const pillG = createSvgEl('g', {
      transform: `translate(${(centerPos.x - pillW / 2).toFixed(1)}, ${(centerPos.y - pillH / 2).toFixed(1)})`
    });

    pillG.appendChild(createSvgEl('rect', {
      width: pillW, height: pillH, rx: '9',
      fill: isDark ? 'rgba(15,23,42,0.92)' : 'rgba(248,250,252,0.96)',
      stroke: badgeColor,
      'stroke-width': '1.5'
    }));

    const line1 = createSvgEl('text', {
      x: pillW / 2, y: 16,
      fill: isDark ? '#f8fafc' : '#0f172a',
      'font-size': '9.5',
      'font-weight': '800',
      'text-anchor': 'middle',
      class: 'svg-seat-label'
    });
    line1.textContent = `${stats.available.toLocaleString('es-PE')} disp. (${pctAvail}%)`;
    pillG.appendChild(line1);

    const line2 = createSvgEl('text', {
      x: pillW / 2, y: 31,
      fill: badgeColor,
      'font-size': '8.5',
      'font-weight': '800',
      'text-anchor': 'middle',
      class: 'svg-seat-label'
    });
    line2.textContent = isGeneral ? 'ADMISIÓN GENERAL ▾' : 'VER ASIENTOS →';
    pillG.appendChild(line2);

    group.appendChild(pillG);

    if (!state.isZoneDragMode) {
      group.addEventListener('click', () => openSectorDrilldown(zone));
    }
  } else {
    const totalSeats = Math.max(1, Number(zone.end) - Number(zone.start) + 1);
    const cols = Math.max(2, Number(zone.cols || 12));
    const rows = Math.ceil(totalSeats / cols);

    const usableRxIn = rxIn + 12;
    const usableRxOut = bandRxIn - 10;
    const usableRyIn = ryIn + 10;
    const usableRyOut = bandRyIn - 8;

    const spanDeg = endDeg - startDeg;
    const angularMargin = Math.min(3.2, Math.abs(spanDeg) * 0.06);
    const usableStartDeg = startDeg + angularMargin;
    const usableEndDeg = endDeg - angularMargin;

    const arcLenMid = (((usableRxIn + usableRxOut) / 2) * Math.abs(usableEndDeg - usableStartDeg) * Math.PI) / 180;
    const radialDepth = Math.max(18, usableRxOut - usableRxIn);
    const seatRadius = Math.max(5.2, Math.min(9.5, (arcLenMid / cols) * 0.41, (radialDepth / Math.max(1, rows)) * 0.42));

    let seatIdx = 0;
    for (let r = 0; r < rows; r++) {
      const tRow = rows === 1 ? 0.5 : r / (rows - 1);
      const ratio = radialDir === 'inward' ? (1 - tRow) : tRow;
      const curRx = usableRxIn + ratio * (usableRxOut - usableRxIn);
      const curRy = usableRyIn + ratio * (usableRyOut - usableRyIn);

      const seatsInThisRow = Math.min(cols, totalSeats - seatIdx);
      for (let c = 0; c < seatsInThisRow; c++) {
        const seatNum = Number(zone.start) + seatIdx;
        seatIdx++;

        const tCol = seatsInThisRow === 1 ? 0.5 : c / (seatsInThisRow - 1);
        const curDeg = usableStartDeg + tCol * (usableEndDeg - usableStartDeg);
        const pt = polarEllipsePoint(cx, cy, curRx, curRy, curDeg);

        const rawSeatInfo = state.seatsData[seatNum];
        const vis = getSeatVisualColors(seatNum, rawSeatInfo, { isStaff, isDark });
        if (statusFilter !== 'all' && vis.status !== statusFilter) continue;

        let opacity = '1';
        if (searchTerm) {
          const matchNum = seatNum.toString().includes(searchTerm);
          const matchOwner = isStaff && vis.seatOwner.includes(searchTerm);
          opacity = (matchNum || matchOwner) ? '1' : '0.16';
        }

        const seatG = createSvgEl('g', { class: 'svg-seat-node', opacity });
        const titleTag = createSvgEl('title');
        titleTag.textContent = (isStaff && rawSeatInfo?.clientName)
          ? `Butaca #${seatNum} (${zone.name} - S/ ${zone.price}) | ${vis.status.toUpperCase()}: ${rawSeatInfo.clientName}`
          : `Butaca #${seatNum} | ${zone.name} (S/ ${zone.price})`;
        seatG.appendChild(titleTag);

        if (state.eventConfig.theme?.seatShape === 'circle') {
          seatG.appendChild(createSvgEl('circle', {
            cx: pt.x.toFixed(1), cy: pt.y.toFixed(1), r: seatRadius.toFixed(1),
            fill: vis.fill, stroke: vis.stroke, 'stroke-width': '1.2'
          }));
        } else {
          const rxCorner = state.eventConfig.theme?.seatShape === 'square' ? '1.5' : '3.5';
          const rotSeat = curDeg + 90;
          seatG.appendChild(createSvgEl('rect', {
            x: (pt.x - seatRadius).toFixed(1), y: (pt.y - seatRadius * 0.88).toFixed(1),
            width: (seatRadius * 2).toFixed(1), height: (seatRadius * 1.76).toFixed(1),
            rx: rxCorner, fill: vis.fill, stroke: vis.stroke, 'stroke-width': '1.2',
            transform: `rotate(${rotSeat.toFixed(1)}, ${pt.x.toFixed(1)}, ${pt.y.toFixed(1)})`
          }));
        }

        if (seatRadius >= 6.4) {
          const lbl = createSvgEl('text', {
            x: pt.x.toFixed(1), y: (pt.y + 2.4).toFixed(1),
            fill: vis.text, 'font-size': seatRadius >= 8 ? '7.2' : '6.2',
            'text-anchor': 'middle', class: 'svg-seat-label'
          });
          lbl.textContent = String(seatNum);
          seatG.appendChild(lbl);
        }

        seatG.addEventListener('click', (e) => {
          e.stopPropagation();
          handleSeatClickInteraction(seatNum, zone, vis.status, rawSeatInfo, isStaff);
        });

        group.appendChild(seatG);
      }
    }
  }

  attachSvgGroupDraggable(
    group,
    () => ({ x: zone.offsetX || 0, y: zone.offsetY || 0 }),
    (nx, ny) => {
      zone.offsetX = nx;
      zone.offsetY = ny;
    },
    () => openLiveZoneInspector(zone.id)
  );

  svg.appendChild(group);
}

function renderRectBlockInSvg(svg, zone, box, ctx) {
  const { x, y, w, h, forceDetailed = false } = box;
  const { searchTerm, statusFilter, isStaff, isDark, macroMode } = ctx;
  const badgeColor = zone.badgeColor || '#1e3a8a';
  const isSelected = state.isZoneDragMode && state.selectedZoneIdForLiveEdit === zone.id;
  const isGeneral = zone.zoneType === 'general';
  const renderAsMacroBlock = !forceDetailed && (macroMode || isGeneral);

  const group = createSvgEl('g', {
    'data-zone-id': zone.id,
    transform: `translate(${Number(zone.offsetX || 0)}, ${Number(zone.offsetY || 0)})`,
    style: renderAsMacroBlock && !state.isZoneDragMode ? 'cursor: pointer;' : ''
  });

  group.appendChild(createSvgEl('rect', {
    x, y, width: w, height: h, rx: '12',
    fill: isDark ? '#1e293b' : '#ffffff',
    stroke: isSelected ? '#f59e0b' : badgeColor,
    'stroke-width': isSelected ? '4' : '2',
    class: 'svg-sector-wedge'
  }));

  group.appendChild(createSvgEl('rect', {
    x: x + 3, y: y + 3, width: w - 6, height: 24, rx: '8',
    fill: badgeColor
  }));

  const headerText = createSvgEl('text', {
    x: x + w / 2, y: y + 18,
    fill: '#ffffff', 'font-size': '10', 'font-weight': '800',
    'text-anchor': 'middle', class: 'svg-seat-label'
  });
  headerText.textContent = `${zone.name} · S/ ${zone.price}`;
  group.appendChild(headerText);

  if (renderAsMacroBlock) {
    const stats = getZoneAvailabilityStats(zone);
    const pctAvail = stats.capacity > 0 ? Math.round((stats.available / stats.capacity) * 100) : 0;

    const barW = Math.max(40, w - 36);
    group.appendChild(createSvgEl('rect', {
      x: x + 18, y: y + h / 2 - 4, width: barW, height: 8, rx: '4',
      fill: isDark ? '#334155' : '#e2e8f0'
    }));
    group.appendChild(createSvgEl('rect', {
      x: x + 18, y: y + h / 2 - 4, width: Math.max(4, barW * (pctAvail / 100)), height: 8, rx: '4',
      fill: badgeColor
    }));

    const infoTxt = createSvgEl('text', {
      x: x + w / 2, y: y + h / 2 + 20,
      fill: isDark ? '#f8fafc' : '#0f172a',
      'font-size': '10.5', 'font-weight': '800', 'text-anchor': 'middle',
      class: 'svg-seat-label'
    });
    infoTxt.textContent = `${stats.available.toLocaleString('es-PE')} / ${stats.capacity.toLocaleString('es-PE')} disponibles`;
    group.appendChild(infoTxt);

    const actionTxt = createSvgEl('text', {
      x: x + w / 2, y: y + h - 12,
      fill: badgeColor,
      'font-size': '9.5', 'font-weight': '800', 'text-anchor': 'middle',
      class: 'svg-seat-label'
    });
    actionTxt.textContent = isGeneral ? 'ADMISIÓN GENERAL · ELEGIR CUPOS ▾' : 'CLIC PARA VER ASIENTOS →';
    group.appendChild(actionTxt);

    if (!state.isZoneDragMode) {
      group.addEventListener('click', () => openSectorDrilldown(zone));
    }
  } else {
    const totalSeats = Math.max(1, Number(zone.end) - Number(zone.start) + 1);
    const cols = Math.max(2, Number(zone.cols || 10));
    const rows = Math.ceil(totalSeats / cols);

    const padX = 12;
    const padTop = 34;
    const padBottom = 10;
    const innerW = Math.max(20, w - padX * 2);
    const innerH = Math.max(20, h - padTop - padBottom);

    const cellW = innerW / cols;
    const cellH = innerH / Math.max(1, rows);
    const seatR = Math.max(5.5, Math.min(11, cellW * 0.42, cellH * 0.42));

    let seatIdx = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (seatIdx >= totalSeats) break;
        const seatNum = Number(zone.start) + seatIdx;
        seatIdx++;

        const cx = x + padX + (c + 0.5) * cellW;
        const cy = y + padTop + (r + 0.5) * cellH;

        const rawSeatInfo = state.seatsData[seatNum];
        const vis = getSeatVisualColors(seatNum, rawSeatInfo, { isStaff, isDark });
        if (statusFilter !== 'all' && vis.status !== statusFilter) continue;

        let opacity = '1';
        if (searchTerm) {
          const matchNum = seatNum.toString().includes(searchTerm);
          const matchOwner = isStaff && vis.seatOwner.includes(searchTerm);
          opacity = (matchNum || matchOwner) ? '1' : '0.16';
        }

        const seatG = createSvgEl('g', { class: 'svg-seat-node', opacity });
        const titleTag = createSvgEl('title');
        titleTag.textContent = `Butaca #${seatNum} | ${zone.name} (S/ ${zone.price})`;
        seatG.appendChild(titleTag);

        if (state.eventConfig.theme?.seatShape === 'circle') {
          seatG.appendChild(createSvgEl('circle', {
            cx: cx.toFixed(1), cy: cy.toFixed(1), r: seatR.toFixed(1),
            fill: vis.fill, stroke: vis.stroke, 'stroke-width': '1.2'
          }));
        } else {
          seatG.appendChild(createSvgEl('rect', {
            x: (cx - seatR).toFixed(1), y: (cy - seatR * 0.85).toFixed(1),
            width: (seatR * 2).toFixed(1), height: (seatR * 1.7).toFixed(1),
            rx: state.eventConfig.theme?.seatShape === 'square' ? '1.5' : '3.5',
            fill: vis.fill, stroke: vis.stroke, 'stroke-width': '1.2'
          }));
        }

        if (seatR >= 6.2) {
          const lbl = createSvgEl('text', {
            x: cx.toFixed(1), y: (cy + 2.5).toFixed(1),
            fill: vis.text, 'font-size': seatR >= 8.5 ? '7.5' : '6.6',
            'text-anchor': 'middle', class: 'svg-seat-label'
          });
          lbl.textContent = String(seatNum);
          seatG.appendChild(lbl);
        }

        seatG.addEventListener('click', (e) => {
          e.stopPropagation();
          handleSeatClickInteraction(seatNum, zone, vis.status, rawSeatInfo, isStaff);
        });

        group.appendChild(seatG);
      }
    }
  }

  attachSvgGroupDraggable(
    group,
    () => ({ x: zone.offsetX || 0, y: zone.offsetY || 0 }),
    (nx, ny) => {
      zone.offsetX = nx;
      zone.offsetY = ny;
    },
    () => openLiveZoneInspector(zone.id)
  );

  svg.appendChild(group);
}

function renderStageInSvg(svg, box, isDark) {
  const { x, y, w, h, pill = false } = box;
  const stageStyle = state.eventConfig.theme?.stageStyle || 'modern';
  const accent = state.eventConfig.theme?.accentColor || '#1e3a8a';
  const fill = stageStyle === 'curtain' ? '#0f172a' : (stageStyle === 'minimal' ? (isDark ? '#1e293b' : '#e2e8f0') : accent);
  const textColor = stageStyle === 'minimal' ? (isDark ? '#f8fafc' : '#0f172a') : '#ffffff';

  const group = createSvgEl('g', {
    transform: `translate(${Number(state.eventConfig.stageOffsetX || 0)}, ${Number(state.eventConfig.stageOffsetY || 0)})`
  });

  group.appendChild(createSvgEl('rect', {
    x, y, width: w, height: h,
    rx: pill ? String(h / 2) : '18',
    fill,
    stroke: stageStyle === 'minimal' ? '#94a3b8' : accent,
    'stroke-width': '2.5'
  }));

  const txt = createSvgEl('text', {
    x: x + w / 2, y: y + h / 2 + 5,
    fill: textColor, 'font-size': '14', 'font-weight': '800',
    'letter-spacing': '2', 'text-anchor': 'middle',
    class: 'svg-seat-label'
  });
  txt.textContent = state.eventConfig.stageLabel || 'ESCENARIO PRINCIPAL';
  group.appendChild(txt);

  attachSvgGroupDraggable(
    group,
    () => ({ x: state.eventConfig.stageOffsetX || 0, y: state.eventConfig.stageOffsetY || 0 }),
    (nx, ny) => {
      state.eventConfig.stageOffsetX = nx;
      state.eventConfig.stageOffsetY = ny;
    }
  );

  svg.appendChild(group);
}

/**
 * Renderiza una tarjeta rectangular de zona con sus butacas individuales visibles (para Teatro, Sala Sinfónica y Auditorio)
 */
function renderRectangularZoneCard(zone, ctx) {
  const { searchTerm, statusFilter, isStaff, isDark } = ctx;
  const badgeColor = zone.badgeColor || '#1e3a8a';

  const card = document.createElement('div');
  card.className = `rounded-xl p-3.5 border-2 flex flex-col justify-between gap-2.5 shadow-2xs ${
    isDark ? 'bg-slate-900/90 border-slate-700' : 'bg-white border-slate-200'
  }`;
  card.style.borderTopColor = badgeColor;
  card.style.borderTopWidth = '4px';

  const header = document.createElement('div');
  header.className = 'flex items-center justify-between gap-2 pb-1.5 border-b border-slate-300/40';
  header.innerHTML = `
    <div class="min-w-0">
      <div class="flex items-center gap-1.5 flex-wrap">
        <span class="text-xs font-extrabold tracking-tight">${zone.name}</span>
        ${zone.tag ? `<span class="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded text-white" style="background:${badgeColor}">${zone.tag}</span>` : ''}
      </div>
    </div>
    <span class="text-xs font-extrabold shrink-0 px-2 py-0.5 rounded-md ${isDark ? 'bg-slate-800 text-slate-100' : 'bg-slate-100 text-slate-900'}">
      S/ ${Number(zone.price || 0).toFixed(2)}
    </span>
  `;
  card.appendChild(header);

  if (zone.zoneType === 'general') {
    const stats = getZoneAvailabilityStats(zone);
    const box = document.createElement('div');
    box.className = 'py-5 text-center text-xs font-bold opacity-80';
    box.innerText = `Admisión General · ${stats.available.toLocaleString('es-PE')} cupos disponibles`;
    card.appendChild(box);
    return card;
  }

  const gridWrapper = document.createElement('div');
  gridWrapper.className = 'overflow-x-auto pb-1';

  const grid = document.createElement('div');
  grid.className = 'dynamic-seat-grid mx-auto';
  grid.style.setProperty('--zone-cols', Math.max(2, Number(zone.cols || 12)));

  for (let i = Number(zone.start); i <= Number(zone.end); i++) {
    const rawSeatInfo = state.seatsData[i];
    const vis = getSeatVisualColors(i, rawSeatInfo, { isStaff, isDark });
    if (statusFilter !== 'all' && vis.status !== statusFilter) continue;

    let opacity = '1';
    if (searchTerm) {
      const matchNum = i.toString().includes(searchTerm);
      const matchOwner = isStaff && vis.seatOwner.includes(searchTerm);
      opacity = (matchNum || matchOwner) ? '1' : '0.18';
    }

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.innerText = i;
    btn.style.opacity = opacity;
    btn.title = (isStaff && rawSeatInfo?.clientName)
      ? `Butaca #${i} (${zone.name} - S/ ${zone.price}) | ${vis.status.toUpperCase()}: ${rawSeatInfo.clientName}`
      : `Butaca #${i} | ${zone.name} (S/ ${zone.price})`;

    let statusClass = 'seat-available';
    if (isStaff && state.highlightedIntegrantSeats.has(i)) {
      statusClass = 'seat-highlighted';
    } else if (isStaff && state.operatorSelectedSeats.has(i)) {
      statusClass = 'seat-selected';
    } else if (vis.status === 'held') {
      statusClass = 'seat-highlighted';
    } else if (vis.status === 'reservado') {
      statusClass = 'seat-reserved';
    } else if (vis.status === 'asignado') {
      statusClass = 'seat-assigned';
    }

    btn.className = `seat-btn ${statusClass}`;
    btn.addEventListener('click', () => handleSeatClickInteraction(i, zone, vis.status, rawSeatInfo, isStaff));
    grid.appendChild(btn);
  }

  gridWrapper.appendChild(grid);
  card.appendChild(gridWrapper);
  return card;
}

function renderGeneralAdmissionPanel() {
  const panel = document.getElementById('general-admission-panel');
  if (!panel) return;

  const isDark = state.eventConfig.theme?.mode === 'dark';
  const gaZones = (state.eventConfig.zones || []).filter(z => z.zoneType === 'general');

  if (gaZones.length === 0) {
    panel.classList.add('hidden');
    panel.innerHTML = '';
    return;
  }

  panel.classList.remove('hidden');
  panel.innerHTML = `
    <div class="flex items-center justify-between flex-wrap gap-2">
      <div class="text-xs font-extrabold uppercase tracking-wider opacity-80 flex items-center gap-1.5">
        <i data-lucide="ticket" class="w-4 h-4"></i>
        <span>Zonas de Admisión General / Cupos Sin Numeración</span>
      </div>
      <span class="text-[11px] opacity-65">Las cantidades seleccionadas se retienen por 10 minutos</span>
    </div>
    <div id="ga-cards-grid" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3"></div>
  `;

  const grid = panel.querySelector('#ga-cards-grid');
  gaZones.forEach(zone => {
    const stats = getZoneAvailabilityStats(zone);
    const pctSold = stats.capacity > 0 ? Math.min(100, Math.round(((stats.sold + stats.heldOthers) / stats.capacity) * 100)) : 0;

    const card = document.createElement('div');
    card.className = `rounded-xl p-3.5 border-2 flex flex-col justify-between gap-3 ${
      isDark ? 'bg-slate-900/80 border-slate-700' : 'bg-slate-50 border-slate-200'
    }`;
    card.style.borderLeftColor = zone.badgeColor || '#1e3a8a';
    card.style.borderLeftWidth = '5px';

    card.innerHTML = `
      <div class="space-y-1.5">
        <div class="flex items-start justify-between gap-2">
          <div>
            <span class="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded text-white" style="background:${zone.badgeColor || '#1e3a8a'}">${zone.tag || 'ADMISIÓN GENERAL'}</span>
            <h4 class="text-sm font-extrabold mt-1">${zone.name}</h4>
          </div>
          <div class="text-right">
            <div class="text-base font-extrabold">S/ ${Number(zone.price || 0).toFixed(2)}</div>
            <div class="text-[10px] opacity-65">c/u</div>
          </div>
        </div>

        <div class="space-y-1 pt-1">
          <div class="flex justify-between text-[11px] font-semibold">
            <span class="text-emerald-600">${stats.available.toLocaleString('es-PE')} disponibles</span>
            <span class="opacity-65">Aforo: ${stats.capacity.toLocaleString('es-PE')}</span>
          </div>
          <div class="w-full h-2 rounded-full bg-slate-300/60 overflow-hidden">
            <div class="h-full transition-all" style="width:${pctSold}%; background:${zone.badgeColor || '#1e3a8a'}"></div>
          </div>
        </div>
      </div>

      <div class="flex items-center justify-between gap-2 pt-2 border-t border-slate-300/40">
        <span class="text-xs font-bold opacity-80">Tus cupos:</span>
        <div class="flex items-center gap-2">
          <button type="button" class="btn-ga-minus w-8 h-8 rounded-lg font-extrabold border border-slate-300 bg-white text-slate-900 hover:bg-slate-100 transition">-</button>
          <span class="w-8 text-center text-sm font-extrabold">${stats.myHeld}</span>
          <button type="button" class="btn-ga-plus w-8 h-8 rounded-lg font-extrabold brand-btn-primary transition">+</button>
        </div>
      </div>
    `;

    card.querySelector('.btn-ga-minus').addEventListener('click', async () => {
      if (stats.myHeld <= 0) return;
      try {
        await setGeneralAdmissionHold(zone, stats.myHeld - 1);
        updateHoldCartBarUI();
      } catch (err) {
        showToast(err.message, 'warning');
      }
    });

    card.querySelector('.btn-ga-plus').addEventListener('click', async () => {
      try {
        await setGeneralAdmissionHold(zone, stats.myHeld + 1);
        updateHoldCartBarUI();
        showToast(`Cupo retenido en ${zone.name} por 10 minutos.`, 'success');
      } catch (err) {
        showToast(err.message, 'warning');
      }
    });

    grid.appendChild(card);
  });
}

function renderPriceLevelsSummary() {
  const container = document.getElementById('price-levels-summary');
  if (!container) return;

  const isDark = state.eventConfig.theme?.mode === 'dark';
  const zones = state.eventConfig.zones || [];
  if (zones.length === 0) {
    container.innerHTML = '';
    return;
  }

  const itemsHtml = zones.map(z => {
    const count = z.zoneType === 'general'
      ? Number(z.capacity || 0)
      : Math.max(0, Number(z.end) - Number(z.start) + 1);
    const kindLabel = z.zoneType === 'general' ? 'Cupos GA' : 'Butacas';
    return `
      <div class="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs ${
        isDark ? 'bg-slate-800/60 border-slate-700' : 'bg-slate-50 border-slate-200'
      }">
        <div class="flex items-center gap-2 min-w-0">
          <span class="w-3.5 h-3.5 rounded-xs shrink-0" style="background-color: ${z.badgeColor || '#1e3a8a'}"></span>
          <div class="truncate">
            <div class="font-bold truncate">${z.name}</div>
            <div class="text-[10px] opacity-65 truncate">${z.level || ''} · ${count.toLocaleString('es-PE')} ${kindLabel}</div>
          </div>
        </div>
        <div class="font-extrabold text-sm shrink-0">S/ ${Number(z.price || 0).toFixed(2)}</div>
      </div>
    `;
  }).join('');

  container.innerHTML = `
    <div class="space-y-2">
      <div class="text-[11px] font-extrabold uppercase tracking-wider opacity-70">Tarifario por Zona y Nivel</div>
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        ${itemsHtml}
      </div>
    </div>
  `;
}

export function renderAllGrids() {
  const board = document.getElementById('dynamic-zones-board');
  if (!board) return;

  const searchTerm = document.getElementById('search-input').value.trim().toLowerCase();
  const zoneFilter = document.getElementById('filter-zone').value || 'ALL';
  const statusFilter = document.getElementById('filter-status').value || 'all';
  const isStaff = getEffectiveStaffMode();
  const isDark = state.eventConfig.theme?.mode === 'dark';
  const venueLayout = state.eventConfig.venueLayout || 'stadium';
  const isTheaterOrAud = isTheaterOrAuditoriumLayout(venueLayout);
  const macroMode = isMacroDrilldownActive();

  const drillNavBar = document.getElementById('drilldown-nav-bar');
  const drillBreadcrumb = document.getElementById('drilldown-breadcrumb-text');
  const bestSeatBox = document.getElementById('best-seat-finder-box');

  board.innerHTML = '';

  const ctx = { searchTerm, statusFilter, isStaff, isDark, macroMode };
  const visibleZones = (state.eventConfig.zones || []).filter(z => zoneFilter === 'ALL' || z.id === zoneFilter);

  // =========================================================================
  // 1. TEATROS, SALAS SINFÓNICAS Y AUDITORIOS: DISEÑO RECTANGULAR POR ZONAS
  //    (Conserva todas las butacas individuales visibles por bloques y niveles)
  // =========================================================================
  if (isTheaterOrAud) {
    state.activeDrilldownZoneId = null;
    drillNavBar?.classList.add('hidden');
    drillNavBar?.classList.remove('flex');

    const levelsMap = new Map();
    visibleZones.forEach(z => {
      const lvl = z.level || 'Nivel 1 · Sala Principal';
      if (!levelsMap.has(lvl)) levelsMap.set(lvl, []);
      levelsMap.get(lvl).push(z);
    });

    const stack = document.createElement('div');
    stack.className = 'space-y-4 max-w-6xl mx-auto';

    levelsMap.forEach((zonesInLevel, levelTitle) => {
      const levelBlock = document.createElement('div');
      levelBlock.className = `rounded-2xl p-3.5 border ${
        isDark ? 'bg-slate-950/50 border-slate-800' : 'bg-slate-50/90 border-slate-200/90'
      } space-y-2.5`;

      const lvlHeader = document.createElement('div');
      lvlHeader.className = 'text-[11px] font-extrabold uppercase tracking-wider opacity-70 px-1';
      lvlHeader.innerText = levelTitle;
      levelBlock.appendChild(lvlHeader);

      const gridRow = document.createElement('div');
      const colsClass = zonesInLevel.length === 1
        ? 'grid-cols-1'
        : zonesInLevel.length === 2
          ? 'grid-cols-1 lg:grid-cols-2'
          : 'grid-cols-1 lg:grid-cols-12';
      gridRow.className = `grid ${colsClass} gap-3 items-start`;

      zonesInLevel.forEach(z => {
        const card = renderRectangularZoneCard(z, ctx);
        if (zonesInLevel.length >= 3) {
          const span = Math.min(12, Math.max(3, Number(z.span || 4)));
          card.classList.add(`lg:col-span-${span}`);
        }
        gridRow.appendChild(card);
      });

      levelBlock.appendChild(gridRow);
      stack.appendChild(levelBlock);
    });

    board.appendChild(stack);
    renderGeneralAdmissionPanel();
    renderPriceLevelsSummary();
    updateHoldCartBarUI();
    refreshIcons();
    return;
  }

  // =========================================================================
  // 2. NIVEL 2 DRILL-DOWN (DENTRO DE UN SECTOR DE ESTADIO / COLISEO / CONCIERTO)
  // =========================================================================
  if (state.activeDrilldownZoneId) {
    const targetZone = (state.eventConfig.zones || []).find(z => z.id === state.activeDrilldownZoneId);
    if (targetZone && targetZone.zoneType !== 'general') {
      drillNavBar?.classList.remove('hidden');
      drillNavBar?.classList.add('flex');
      if (drillBreadcrumb) {
        drillBreadcrumb.innerText = `${state.eventConfig.title}  ›  ${targetZone.level || 'Sector'}  ›  ${targetZone.name} (S/ ${targetZone.price})`;
      }
      bestSeatBox?.classList.toggle('hidden', isStaff);

      const totalSeats = Math.max(1, Number(targetZone.end) - Number(targetZone.start) + 1);
      const cols = Math.max(4, Number(targetZone.cols || 25));
      const rows = Math.ceil(totalSeats / cols);
      const svgH = Math.max(380, 140 + rows * 28);

      const svg = createSvgEl('svg', {
        viewBox: `0 0 1160 ${svgH}`,
        class: 'venue-svg-canvas max-w-6xl mx-auto'
      });

      svg.appendChild(createSvgEl('rect', {
        x: 330, y: 14, width: 500, height: 32, rx: '16',
        fill: isDark ? '#1e293b' : '#e2e8f0'
      }));
      const dirTxt = createSvgEl('text', {
        x: 580, y: 34,
        fill: isDark ? '#94a3b8' : '#475569',
        'font-size': '10.5', 'font-weight': '800', 'letter-spacing': '1.5',
        'text-anchor': 'middle', class: 'svg-seat-label'
      });
      dirTxt.textContent = `▲  DIRECCIÓN AL ${state.eventConfig.stageLabel || 'ESCENARIO'}  ▲`;
      svg.appendChild(dirTxt);

      renderRectBlockInSvg(svg, targetZone, {
        x: 30, y: 60, w: 1100, h: svgH - 80,
        forceDetailed: true
      }, { searchTerm, statusFilter, isStaff, isDark, macroMode: false });

      board.appendChild(svg);
      renderGeneralAdmissionPanel();
      renderPriceLevelsSummary();
      updateHoldCartBarUI();
      refreshIcons();
      return;
    } else {
      state.activeDrilldownZoneId = null;
    }
  }

  drillNavBar?.classList.add('hidden');
  drillNavBar?.classList.remove('flex');

  // =========================================================================
  // 3. ESTADIOS, COLISEOS Y CONCIERTOS: ARO POLAR + NAVEGACIÓN JERÁRQUICA
  // =========================================================================
  if (venueLayout === 'stadium') {
    const svg = createSvgEl('svg', {
      viewBox: '0 0 1160 880',
      class: 'venue-svg-canvas max-w-6xl mx-auto'
    });

    const cx = 580;
    const cy = 440;

    svg.appendChild(createSvgEl('ellipse', {
      cx, cy, rx: 562, ry: 422,
      fill: isDark ? '#0f172a' : '#e2e8f0',
      stroke: isDark ? '#334155' : '#94a3b8',
      'stroke-width': '4'
    }));

    svg.appendChild(createSvgEl('ellipse', {
      cx, cy, rx: 325, ry: 225,
      fill: isDark ? 'rgba(6, 78, 59, 0.35)' : '#ecfdf5',
      stroke: isDark ? '#059669' : '#34d399',
      'stroke-width': '3',
      'stroke-dasharray': '8 5'
    }));

    const ringZones = visibleZones.filter(z => ['north', 'east', 'south', 'west'].includes(z.sector));
    const fieldZones = visibleZones.filter(z => !['north', 'east', 'south', 'west'].includes(z.sector));

    const sectorAngles = {
      north: [-144, -36],
      east:  [-33,   33],
      south: [36,   144],
      west:  [147,  213]
    };

    ['north', 'east', 'south', 'west'].forEach(secKey => {
      const zonesInSec = ringZones.filter(z => z.sector === secKey);
      if (zonesInSec.length === 0) return;

      const [baseStart, baseEnd] = sectorAngles[secKey];
      const totalSpan = baseEnd - baseStart;
      const gapDeg = zonesInSec.length > 1 ? 2.2 : 0;
      const stepDeg = (totalSpan - gapDeg * (zonesInSec.length - 1)) / zonesInSec.length;

      zonesInSec.forEach((z, idx) => {
        const sDeg = baseStart + idx * (stepDeg + gapDeg);
        const eDeg = sDeg + stepDeg;
        renderPolarWedgePiece(svg, z, {
          cx, cy,
          rxIn: 342, ryIn: 240,
          rxOut: 546, ryOut: 406,
          startDeg: sDeg,
          endDeg: eDeg
        }, ctx);
      });
    });

    const stadiumMode = state.eventConfig.stadiumStageMode || 'center-360';
    const half = Math.ceil(fieldZones.length / 2);
    const firstHalf = fieldZones.slice(0, half);
    const secondHalf = fieldZones.slice(half);

    const drawFieldMatrix = (list, startX, startY, totalW, totalH) => {
      if (list.length === 0) return;
      const colsCount = list.length === 1 ? 1 : 2;
      const rowsCount = Math.ceil(list.length / colsCount);
      const gap = 10;
      const boxW = (totalW - gap * (colsCount - 1)) / colsCount;
      const boxH = (totalH - gap * (rowsCount - 1)) / rowsCount;

      list.forEach((z, i) => {
        const r = Math.floor(i / colsCount);
        const c = i % colsCount;
        renderRectBlockInSvg(svg, z, {
          x: startX + c * (boxW + gap),
          y: startY + r * (boxH + gap),
          w: boxW,
          h: boxH
        }, ctx);
      });
    };

    if (stadiumMode === 'north-end') {
      renderStageInSvg(svg, { x: cx - 175, y: cy - 175, w: 350, h: 46, pill: false }, isDark);
      drawFieldMatrix(fieldZones, cx - 230, cy - 118, 460, 290);
    } else if (stadiumMode === 'south-end') {
      drawFieldMatrix(fieldZones, cx - 230, cy - 175, 460, 290);
      renderStageInSvg(svg, { x: cx - 175, y: cy + 126, w: 350, h: 46, pill: false }, isDark);
    } else if (stadiumMode === 't-runway') {
      renderStageInSvg(svg, { x: cx - 175, y: cy - 178, w: 350, h: 42, pill: false }, isDark);
      drawFieldMatrix(firstHalf, cx - 235, cy - 125, 195, 295);
      svg.appendChild(createSvgEl('rect', {
        x: cx - 28, y: cy - 136, width: 56, height: 250, rx: '10',
        fill: state.eventConfig.theme?.accentColor || '#1e3a8a'
      }));
      drawFieldMatrix(secondHalf, cx + 40, cy - 125, 195, 295);
    } else {
      drawFieldMatrix(firstHalf, cx - 225, cy - 175, 450, 130);
      renderStageInSvg(svg, { x: cx - 155, y: cy - 32, w: 310, h: 64, pill: true }, isDark);
      drawFieldMatrix(secondHalf, cx - 225, cy + 45, 450, 130);
    }

    board.appendChild(svg);
    renderGeneralAdmissionPanel();
    renderPriceLevelsSummary();
    updateHoldCartBarUI();
    refreshIcons();
    return;
  }

  // =========================================================================
  // 4. MODO CUADRÍCULA LIBRE
  // =========================================================================
  const freeGrid = document.createElement('div');
  freeGrid.className = 'grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch';
  visibleZones.forEach(z => {
    const card = renderRectangularZoneCard(z, ctx);
    card.classList.add('lg:col-span-4');
    freeGrid.appendChild(card);
  });
  board.appendChild(freeGrid);
  renderGeneralAdmissionPanel();
  renderPriceLevelsSummary();
  updateHoldCartBarUI();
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
  let available = 0, assignedOrHeld = 0, reserved = 0, val = 0;
  const now = Date.now();
  const countedSeats = new Set();

  for (const zone of (state.eventConfig.zones || [])) {
    const price = Number(zone.price || 0);

    if (zone.zoneType === 'general') {
      const stats = getZoneAvailabilityStats(zone, now);
      totalSeats += stats.capacity;
      potentialRevenue += stats.capacity * price;
      available += stats.available;
      reserved += stats.sold;
      assignedOrHeld += (stats.heldOthers + stats.myHeld);
      val += stats.sold * price;
      continue;
    }

    for (let i = Number(zone.start); i <= Number(zone.end); i++) {
      if (countedSeats.has(i)) continue;
      countedSeats.add(i);

      totalSeats++;
      potentialRevenue += price;

      const seat = state.seatsData[i] || { status: 'disponible' };
      if (seat.status === 'reservado') {
        reserved++;
        val += price;
      } else if (seat.status === 'asignado' || isSeatHoldActive(seat, now)) {
        assignedOrHeld++;
      } else {
        available++;
      }
    }
  }

  document.getElementById('kpi-total').innerText = totalSeats.toLocaleString('es-PE');
  document.getElementById('kpi-available').innerText = available.toLocaleString('es-PE');
  document.getElementById('kpi-assigned-sub').innerText = `${assignedOrHeld.toLocaleString('es-PE')} asignados / retenidos`;
  document.getElementById('kpi-reserved').innerText = reserved.toLocaleString('es-PE');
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