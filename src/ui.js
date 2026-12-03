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
  document.getElementById('insp-rotate').value = Number(zone.rotate || 0);
  document.getElementById('insp-color').value = zone.badgeColor || '#1e3a8a';

  renderAllGrids();
}

export function applyStagePosition(position = 'top') {
  const wrapper = document.getElementById('stage-and-zones-wrapper');
  const stageBanner = document.getElementById('stage-banner');
  const venueLayout = state.eventConfig.venueLayout || 'stadium';
  if (!wrapper || !stageBanner) return;

  // En los modos arquitectónicos SVG, el escenario ya forma parte integral del rompecabezas vectorial
  if (venueLayout !== 'grid') {
    stageBanner.classList.add('hidden');
    wrapper.className = 'flex flex-col gap-4';
    return;
  }

  stageBanner.classList.remove('hidden');
  wrapper.className = 'flex gap-4 items-center flex-col';
  stageBanner.className = `stage-style-${state.eventConfig.theme?.stageStyle || 'modern'} rounded-xl w-full max-w-3xl mx-auto py-3.5 px-6 text-center`;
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

// ============================================================================
// MOTOR MATEMÁTICO DE ROMPECABEZAS VECTORIAL SVG (ARCOS POLARES Y CUÑAS)
// ============================================================================

const SVG_NS = 'http://www.w3.org/2000/svg';

function createSvgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  return el;
}

/**
 * Convierte coordenadas polares elípticas (cx, cy, rx, ry, ángulo en grados) a punto cartesiano (x, y)
 * 0° = Derecha (Este), 90° = Abajo (Sur), 180° = Izquierda (Oeste), -90° = Arriba (Norte)
 */
function polarEllipsePoint(cx, cy, rx, ry, angleDeg) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + rx * Math.cos(rad),
    y: cy + ry * Math.sin(rad)
  };
}

/**
 * Genera el trazado SVG `<path d="...">` de una cuña de corona elíptica (pieza curva de estadio o teatro)
 */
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

function handleSeatClickInteraction(seatNum, zone, status, rawSeatInfo, isStaff) {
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
  } else {
    if (status === 'reservado') {
      showToast(`La butaca #${seatNum} (${zone.name}) ya se encuentra ocupada.`, 'warning');
    } else {
      showToast(`Butaca #${seatNum} (${zone.name} - S/ ${zone.price}.00) disponible.`, 'info');
    }
  }
}

function getSeatVisualColors(seatNum, rawSeatInfo, { isStaff, isDark }) {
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
  } else if (status === 'reservado') {
    fill = isDark ? '#0f172a' : '#cbd5e1';
    stroke = isDark ? '#334155' : '#94a3b8';
    text = isDark ? '#475569' : '#64748b';
  } else if (status === 'asignado') {
    fill = '#0284c7';
    stroke = '#0369a1';
    text = '#ffffff';
  }

  return { status, seatOwner, fill, stroke, text };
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

/**
 * Renderiza una pieza curva polar (cuña de estadio/anfiteatro/ópera) dentro del SVG
 */
function renderPolarWedgePiece(svg, zone, geom, ctx) {
  const { cx, cy, rxIn, ryIn, rxOut, ryOut, startDeg, endDeg, radialDir = 'outward' } = geom;
  const { searchTerm, statusFilter, isStaff, isDark } = ctx;
  const badgeColor = zone.badgeColor || '#1e3a8a';
  const isSelected = state.isZoneDragMode && state.selectedZoneIdForLiveEdit === zone.id;

  const group = createSvgEl('g', {
    'data-zone-id': zone.id,
    transform: `translate(${Number(zone.offsetX || 0)}, ${Number(zone.offsetY || 0)})`
  });

  // 1. Pieza curva encajada (background wedge)
  const wedgePath = buildEllipticalWedgePath(cx, cy, rxIn, ryIn, rxOut, ryOut, startDeg, endDeg);
  const pathEl = createSvgEl('path', {
    d: wedgePath,
    fill: isDark ? '#1e293b' : '#ffffff',
    stroke: isSelected ? '#f59e0b' : badgeColor,
    'stroke-width': isSelected ? '4.5' : '2.5',
    class: 'svg-sector-wedge'
  });
  group.appendChild(pathEl);

  // 2. Franja de color identificador en el borde exterior de la cuña
  const bandRxIn = rxOut - 18;
  const bandRyIn = ryOut - 15;
  const headerBandPath = buildEllipticalWedgePath(cx, cy, bandRxIn, bandRyIn, rxOut, ryOut, startDeg, endDeg);
  const headerBandEl = createSvgEl('path', {
    d: headerBandPath,
    fill: badgeColor,
    opacity: '0.95'
  });
  group.appendChild(headerBandEl);

  // 3. Etiqueta curvada / centrada en la franja de color de la cuña
  const midDeg = (startDeg + endDeg) / 2;
  const labelPos = polarEllipsePoint(cx, cy, (bandRxIn + rxOut) / 2, (bandRyIn + ryOut) / 2, midDeg);
  let textRot = midDeg + 90;
  // Evitar texto boca abajo en el arco inferior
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

  // 4. Distribución polar de butacas dentro de la cuña (sin salirse jamás de sus bordes)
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

  // Calcular radio óptimo de asiento para que encajen con holgura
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

      const seatG = createSvgEl('g', {
        class: 'svg-seat-node',
        opacity
      });

      const titleTag = createSvgEl('title');
      titleTag.textContent = (isStaff && rawSeatInfo?.clientName)
        ? `Butaca #${seatNum} (${zone.name} - S/ ${zone.price}) | ${vis.status.toUpperCase()}: ${rawSeatInfo.clientName}`
        : `Butaca #${seatNum} | ${zone.name} (S/ ${zone.price}) - ${vis.status === 'reservado' ? 'Ocupada' : 'Disponible'}`;
      seatG.appendChild(titleTag);

      if (state.eventConfig.theme?.seatShape === 'circle') {
        seatG.appendChild(createSvgEl('circle', {
          cx: pt.x.toFixed(1),
          cy: pt.y.toFixed(1),
          r: seatRadius.toFixed(1),
          fill: vis.fill,
          stroke: vis.stroke,
          'stroke-width': '1.2'
        }));
      } else {
        const rxCorner = state.eventConfig.theme?.seatShape === 'square' ? '1.5' : '3.5';
        const rotSeat = curDeg + 90;
        seatG.appendChild(createSvgEl('rect', {
          x: (pt.x - seatRadius).toFixed(1),
          y: (pt.y - seatRadius * 0.88).toFixed(1),
          width: (seatRadius * 2).toFixed(1),
          height: (seatRadius * 1.76).toFixed(1),
          rx: rxCorner,
          fill: vis.fill,
          stroke: vis.stroke,
          'stroke-width': '1.2',
          transform: `rotate(${rotSeat.toFixed(1)}, ${pt.x.toFixed(1)}, ${pt.y.toFixed(1)})`
        }));
      }

      if (seatRadius >= 6.4) {
        const lbl = createSvgEl('text', {
          x: pt.x.toFixed(1),
          y: (pt.y + 2.4).toFixed(1),
          fill: vis.text,
          'font-size': seatRadius >= 8 ? '7.2' : '6.2',
          'text-anchor': 'middle',
          class: 'svg-seat-label'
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

/**
 * Renderiza un bloque interior rectangular redondeado dentro del SVG (Cancha / Platea / Escenario)
 */
function renderRectBlockInSvg(svg, zone, box, ctx) {
  const { x, y, w, h } = box;
  const { searchTerm, statusFilter, isStaff, isDark } = ctx;
  const badgeColor = zone.badgeColor || '#1e3a8a';
  const isSelected = state.isZoneDragMode && state.selectedZoneIdForLiveEdit === zone.id;

  const group = createSvgEl('g', {
    'data-zone-id': zone.id,
    transform: `translate(${Number(zone.offsetX || 0)}, ${Number(zone.offsetY || 0)})`
  });

  group.appendChild(createSvgEl('rect', {
    x, y, width: w, height: h, rx: '12',
    fill: isDark ? '#1e293b' : '#ffffff',
    stroke: isSelected ? '#f59e0b' : badgeColor,
    'stroke-width': isSelected ? '4' : '2',
    class: 'svg-sector-wedge'
  }));

  group.appendChild(createSvgEl('rect', {
    x: x + 3, y: y + 3, width: w - 6, height: 22, rx: '8',
    fill: badgeColor
  }));

  const headerText = createSvgEl('text', {
    x: x + w / 2,
    y: y + 17,
    fill: '#ffffff',
    'font-size': '9.5',
    'font-weight': '800',
    'text-anchor': 'middle',
    class: 'svg-seat-label'
  });
  headerText.textContent = `${zone.name} · S/ ${zone.price}`;
  group.appendChild(headerText);

  const totalSeats = Math.max(1, Number(zone.end) - Number(zone.start) + 1);
  const cols = Math.max(2, Number(zone.cols || 10));
  const rows = Math.ceil(totalSeats / cols);

  const padX = 10;
  const padTop = 31;
  const padBottom = 8;
  const innerW = Math.max(20, w - padX * 2);
  const innerH = Math.max(20, h - padTop - padBottom);

  const cellW = innerW / cols;
  const cellH = innerH / Math.max(1, rows);
  const seatR = Math.max(5, Math.min(9.5, cellW * 0.42, cellH * 0.42));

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
          x: cx.toFixed(1), y: (cy + 2.4).toFixed(1),
          fill: vis.text, 'font-size': '6.8', 'text-anchor': 'middle',
          class: 'svg-seat-label'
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
    x: x + w / 2,
    y: y + h / 2 + 5,
    fill: textColor,
    'font-size': '14',
    'font-weight': '800',
    'letter-spacing': '2',
    'text-anchor': 'middle',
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
    const count = Math.max(0, Number(z.end) - Number(z.start) + 1);
    return `
      <div class="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs ${
        isDark ? 'bg-slate-800/60 border-slate-700' : 'bg-slate-50 border-slate-200'
      }">
        <div class="flex items-center gap-2 min-w-0">
          <span class="w-3.5 h-3.5 rounded-xs shrink-0" style="background-color: ${z.badgeColor || '#1e3a8a'}"></span>
          <div class="truncate">
            <div class="font-bold truncate">${z.name}</div>
            <div class="text-[10px] opacity-65 truncate">${z.level || ''} · ${count} localidades</div>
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
  const ctx = { searchTerm, statusFilter, isStaff, isDark };

  const visibleZones = (state.eventConfig.zones || []).filter(z => zoneFilter === 'ALL' || z.id === zoneFilter);
  board.innerHTML = '';

  // =========================================================================
  // 1. ESTADIO / COLISEO 360°: ARO POLAR DE CUÑAS CURVAS ENCAJADAS
  // =========================================================================
  if (venueLayout === 'stadium') {
    const svg = createSvgEl('svg', {
      viewBox: '0 0 1160 880',
      class: 'venue-svg-canvas max-w-6xl mx-auto'
    });

    const cx = 580;
    const cy = 440;

    // Silueta estructural exterior del estadio
    svg.appendChild(createSvgEl('ellipse', {
      cx, cy, rx: 562, ry: 422,
      fill: isDark ? '#0f172a' : '#e2e8f0',
      stroke: isDark ? '#334155' : '#94a3b8',
      'stroke-width': '4'
    }));

    // Cancha interior ovalada
    svg.appendChild(createSvgEl('ellipse', {
      cx, cy, rx: 325, ry: 225,
      fill: isDark ? 'rgba(6, 78, 59, 0.35)' : '#ecfdf5',
      stroke: isDark ? '#059669' : '#34d399',
      'stroke-width': '3',
      'stroke-dasharray': '8 5'
    }));

    // Separar tribunas del anillo polar vs zonas interiores de cancha
    const ringZones = visibleZones.filter(z => ['north', 'east', 'south', 'west'].includes(z.sector));
    const fieldZones = visibleZones.filter(z => !['north', 'east', 'south', 'west'].includes(z.sector));

    // Definir sectores angulares encajados como rompecabezas alrededor de los 360°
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

    // Renderizar Cancha Interior + Escenario (360° Central, Norte, Sur o Pasarela T)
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
      // Pasarela central
      svg.appendChild(createSvgEl('rect', {
        x: cx - 28, y: cy - 136, width: 56, height: 250, rx: '10',
        fill: state.eventConfig.theme?.accentColor || '#1e3a8a'
      }));
      drawFieldMatrix(secondHalf, cx + 40, cy - 125, 195, 295);
    } else {
      // Escenario Central 360° (Hueso / Óvalo) rodeado por zonas Norte y Sur de cancha
      drawFieldMatrix(firstHalf, cx - 225, cy - 175, 450, 130);
      renderStageInSvg(svg, { x: cx - 155, y: cy - 32, w: 310, h: 64, pill: true }, isDark);
      drawFieldMatrix(secondHalf, cx - 225, cy + 45, 450, 130);
    }

    board.appendChild(svg);
    renderPriceLevelsSummary();
    refreshIcons();
    return;
  }

  // =========================================================================
  // 2. GRAN TEATRO / ÓPERA / ORCHESTRA HALL / CONGRESO: HERRADURA POLAR ENCAJADA
  // =========================================================================
  if (['theater', 'orchestra_hall', 'congress'].includes(venueLayout)) {
    const levelsMap = new Map();
    visibleZones.forEach(z => {
      const lvl = z.level || 'Nivel 1 · Principal';
      if (!levelsMap.has(lvl)) levelsMap.set(lvl, []);
      levelsMap.get(lvl).push(z);
    });

    const levelEntries = Array.from(levelsMap.entries());
    const totalLevels = Math.max(1, levelEntries.length);
    const svgHeight = Math.max(660, 340 + totalLevels * 145);

    const svg = createSvgEl('svg', {
      viewBox: `0 0 1160 ${svgHeight}`,
      class: 'venue-svg-canvas max-w-6xl mx-auto'
    });

    const cx = 580;
    const cy = 125;

    // Escenario en cabecera formando el foco de los arcos concéntricos
    renderStageInSvg(svg, { x: cx - 220, y: 26, w: 440, h: 72, pill: true }, isDark);

    // Cada nivel es un anillo polar concéntrico (18° a 162°) subdividido en sus sectores como rompecabezas
    const startArcDeg = 18;
    const endArcDeg = 162;
    const baseRxIn = 185;
    const baseRyIn = 105;
    const ringStepRx = 105;
    const ringStepRy = 115;

    levelEntries.forEach(([levelName, zonesInLevel], lvlIdx) => {
      const rxIn = baseRxIn + lvlIdx * ringStepRx;
      const ryIn = baseRyIn + lvlIdx * ringStepRy;
      const rxOut = rxIn + ringStepRx - 8;
      const ryOut = ryIn + ringStepRy - 8;

      const totalSpan = endArcDeg - startArcDeg;
      const gapDeg = zonesInLevel.length > 1 ? 2.4 : 0;

      // Ponderar ángulo según cantidad de localidades de cada zona en el nivel
      const totalSeatsInLevel = zonesInLevel.reduce((acc, z) => acc + Math.max(1, Number(z.end) - Number(z.start) + 1), 0);
      let cursorDeg = startArcDeg;

      zonesInLevel.forEach((z, zIdx) => {
        const zSeats = Math.max(1, Number(z.end) - Number(z.start) + 1);
        const weight = zSeats / totalSeatsInLevel;
        const zSpan = (totalSpan - gapDeg * (zonesInLevel.length - 1)) * weight;
        const sDeg = cursorDeg;
        const eDeg = sDeg + zSpan;
        cursorDeg = eDeg + gapDeg;

        renderPolarWedgePiece(svg, z, {
          cx, cy,
          rxIn, ryIn,
          rxOut, ryOut,
          startDeg: sDeg,
          endDeg: eDeg,
          radialDir: 'outward'
        }, ctx);
      });
    });

    board.appendChild(svg);
    renderPriceLevelsSummary();
    refreshIcons();
    return;
  }

  // =========================================================================
  // 3. MODO CUADRÍCULA LIBRE
  // =========================================================================
  const freeGrid = document.createElement('div');
  freeGrid.className = 'grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch';
  visibleZones.forEach(z => {
    const card = document.createElement('div');
    card.className = `lg:col-span-4 rounded-xl p-3 border ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-300'}`;
    card.innerHTML = `<div class="rounded-lg px-2 py-1 mb-2 text-center text-white text-xs font-bold" style="background:${z.badgeColor || '#1e3a8a'}">${z.name} · S/ ${z.price}</div>`;
    const grid = document.createElement('div');
    grid.className = 'dynamic-seat-grid';
    grid.style.setProperty('--zone-cols', Number(z.cols || 12));

    for (let i = Number(z.start); i <= Number(z.end); i++) {
      const rawSeatInfo = state.seatsData[i];
      const vis = getSeatVisualColors(i, rawSeatInfo, { isStaff, isDark });
      if (statusFilter !== 'all' && vis.status !== statusFilter) continue;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.innerText = i;
      btn.className = `seat-btn ${vis.status === 'reservado' ? 'seat-reserved' : vis.status === 'asignado' ? 'seat-assigned' : 'seat-available'}`;
      btn.addEventListener('click', () => handleSeatClickInteraction(i, z, vis.status, rawSeatInfo, isStaff));
      grid.appendChild(btn);
    }
    card.appendChild(grid);
    freeGrid.appendChild(card);
  });
  board.appendChild(freeGrid);
  renderPriceLevelsSummary();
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