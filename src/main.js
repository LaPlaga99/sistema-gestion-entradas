import './style.css';
import {
  state,
  DEFAULT_EVENT_CONFIG,
  VENUE_TEMPLATES,
  loginUser,
  saveEventConfig,
  saveIntegrantAssignment,
  resetAllData,
  subscribeRealtimeData
} from './firebase.js';
import {
  THEME_PRESETS,
  applyVisualTheme,
  applyStagePosition,
  refreshIcons,
  showToast,
  showConfirmModal,
  applyEventConfigToUI,
  updateOperatorSeatsDisplay,
  renderAllGrids,
  renderIntegrantsList,
  updateKPIs,
  renderAuthControls,
  navigateTo
} from './ui.js';
import {
  exportIntegrantsCSV,
  downloadPDFReport,
  downloadMapPNG,
  downloadJSONBackup,
  triggerJSONRestore
} from './reports.js';

let activePreset = 'corporate-light';
let draftZones = [];

function startEditingIntegrant(item) {
  state.editingIntegrantId = item.id;
  document.getElementById('op-integrant-name').value = item.name;
  document.getElementById('op-integrant-dni').value = item.dni || '';
  document.getElementById('op-seat-status').value = item.seatStatus || 'asignado';

  state.operatorSelectedSeats = new Set(item.seats || []);
  updateOperatorSeatsDisplay();

  document.getElementById('btn-save-text').innerText = "Guardar";
  document.getElementById('btn-cancel-edit').classList.remove('hidden');

  renderAllGrids();
  window.scrollTo({ top: 0, behavior: 'smooth' });
  showToast(`Editando butacas de ${item.name}`, 'info');
}

function cancelEditingIntegrant() {
  state.editingIntegrantId = null;
  state.operatorSelectedSeats.clear();

  document.getElementById('op-integrant-name').value = '';
  document.getElementById('op-integrant-dni').value = '';
  document.getElementById('op-seat-status').value = 'asignado';
  document.getElementById('btn-save-text').innerText = "Asignar";
  document.getElementById('btn-cancel-edit').classList.add('hidden');

  updateOperatorSeatsDisplay();
  renderAllGrids();
}

function splitFieldIntoSubzones(count) {
  const nonFieldZones = draftZones.filter(z => !['field', 'field_top', 'field_bottom'].includes(z.sector));
  const existingFieldZones = draftZones.filter(z => ['field', 'field_top', 'field_bottom'].includes(z.sector));

  let startSeat = 421;
  let totalFieldSeats = 360;
  let basePrice = 160;

  if (existingFieldZones.length > 0) {
    startSeat = Math.min(...existingFieldZones.map(z => Number(z.start)));
    const endSeat = Math.max(...existingFieldZones.map(z => Number(z.end)));
    totalFieldSeats = Math.max(count * 30, endSeat - startSeat + 1);
    basePrice = Number(existingFieldZones[0].price || 160);
  } else if (nonFieldZones.length > 0) {
    startSeat = Math.max(...nonFieldZones.map(z => Number(z.end))) + 1;
  }

  const seatsPerZone = Math.ceil(totalFieldSeats / count);
  const colors = ['#6366f1', '#ec4899', '#0f766e', '#0284c7', '#1e3a8a', '#059669', '#d946ef', '#0369a1'];
  const newFieldZones = [];

  for (let i = 0; i < count; i++) {
    const zStart = startSeat + i * seatsPerZone;
    const zEnd = zStart + seatsPerZone - 1;
    newFieldZones.push({
      id: `field-sub-${i + 1}-${Date.now()}`,
      name: `SECTOR INTERIOR ${String.fromCharCode(65 + i)}`,
      tag: `SUBZONA ${i + 1} DE ${count}`,
      level: 'Cancha Interior',
      levelStyle: 'platea',
      sector: 'field',
      curve: 0,
      rotate: 0,
      offsetX: 0,
      offsetY: 0,
      price: Math.max(20, basePrice - Math.floor(i / 2) * 20),
      start: zStart,
      end: zEnd,
      cols: 10,
      span: 6,
      badgeColor: colors[i % colors.length]
    });
  }

  draftZones = [...nonFieldZones, ...newFieldZones];
  renderZoneBuilderRows();
  showToast(`Cancha dividida en ${count} subzonas (${seatsPerZone} asientos c/u).`, 'info');
}

function renderZoneBuilderRows() {
  const zonesContainer = document.getElementById('cfg-zones-container');
  if (!zonesContainer) return;
  zonesContainer.innerHTML = '';

  draftZones.forEach((z, idx) => {
    const row = document.createElement('div');
    row.className = 'grid grid-cols-12 gap-2 items-end bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs text-slate-800';
    row.innerHTML = `
      <div class="col-span-6 sm:col-span-2">
        <label class="text-[10px] font-semibold text-slate-500 block mb-0.5">Nombre Zona</label>
        <input type="text" data-field="name" class="w-full bg-white border border-slate-300 rounded-lg px-2 py-1.5 font-bold text-slate-900" value="${z.name}">
      </div>
      <div class="col-span-6 sm:col-span-2">
        <label class="text-[10px] font-semibold text-slate-500 block mb-0.5">Nivel y Estilo</label>
        <div class="flex gap-1">
          <input type="text" data-field="level" placeholder="Nivel 1 · Platea" class="w-3/5 bg-white border border-slate-300 rounded-lg px-2 py-1.5 text-slate-800" value="${z.level || 'Nivel 1 · Principal'}">
          <select data-field="levelStyle" class="w-2/5 bg-white border border-slate-300 rounded-lg px-1 py-1.5 text-slate-900" title="Color de Nivel">
            <option value="platea" ${(z.levelStyle || 'platea') === 'platea' ? 'selected' : ''}>Platea</option>
            <option value="palcos" ${z.levelStyle === 'palcos' ? 'selected' : ''}>Palcos</option>
            <option value="mezzanine" ${z.levelStyle === 'mezzanine' ? 'selected' : ''}>Mezz.</option>
            <option value="galeria" ${z.levelStyle === 'galeria' ? 'selected' : ''}>Galería</option>
          </select>
        </div>
      </div>
      <div class="col-span-6 sm:col-span-2">
        <label class="text-[10px] font-semibold text-slate-500 block mb-0.5">Sector / Ancho</label>
        <div class="flex gap-1">
          <select data-field="sector" class="w-1/2 bg-white border border-slate-300 rounded-lg px-1 py-1.5 text-slate-900" title="Ubicación">
            <option value="north" ${z.sector === 'north' ? 'selected' : ''}>Norte</option>
            <option value="south" ${z.sector === 'south' ? 'selected' : ''}>Sur</option>
            <option value="west" ${z.sector === 'west' ? 'selected' : ''}>Occid.</option>
            <option value="east" ${z.sector === 'east' ? 'selected' : ''}>Oriente</option>
            <option value="field" ${(z.sector || 'field') === 'field' ? 'selected' : ''}>Centro</option>
          </select>
          <select data-field="span" class="w-1/2 bg-white border border-slate-300 rounded-lg px-1 py-1.5 text-slate-900" title="Ancho">
            <option value="2" ${Number(z.span) === 2 ? 'selected' : ''}>16%</option>
            <option value="3" ${Number(z.span) === 3 ? 'selected' : ''}>25%</option>
            <option value="4" ${Number(z.span) === 4 ? 'selected' : ''}>33%</option>
            <option value="6" ${Number(z.span) === 6 ? 'selected' : ''}>50%</option>
            <option value="12" ${Number(z.span) === 12 ? 'selected' : ''}>100%</option>
          </select>
        </div>
      </div>
      <div class="col-span-3 sm:col-span-1">
        <label class="text-[10px] font-semibold text-slate-500 block mb-0.5">Curva / Rot.</label>
        <div class="flex gap-1">
          <select data-field="curve" class="w-1/2 bg-white border border-slate-300 rounded-lg px-1 py-1.5 text-slate-900" title="Curvatura">
            <option value="0" ${Number(z.curve || 0) === 0 ? 'selected' : ''}>0</option>
            <option value="10" ${Number(z.curve) === 10 ? 'selected' : ''}>10</option>
            <option value="18" ${Number(z.curve) === 18 ? 'selected' : ''}>18</option>
            <option value="26" ${Number(z.curve) === 26 ? 'selected' : ''}>26</option>
          </select>
          <input type="number" min="-45" max="45" data-field="rotate" title="Inclinación en grados" class="w-1/2 bg-white border border-slate-300 rounded-lg px-1 py-1.5 text-slate-900" value="${Number(z.rotate || 0)}">
        </div>
      </div>
      <div class="col-span-3 sm:col-span-1">
        <label class="text-[10px] font-semibold text-slate-500 block mb-0.5">Color / S/</label>
        <div class="flex gap-1">
          <input type="color" data-field="badgeColor" class="w-7 h-8 rounded bg-white border border-slate-300 cursor-pointer shrink-0" value="${z.badgeColor || '#1e3a8a'}">
          <input type="number" min="0" data-field="price" class="w-full bg-white border border-slate-300 rounded-lg px-1.5 py-1.5 font-bold text-slate-900" value="${z.price}">
        </div>
      </div>
      <div class="col-span-4 sm:col-span-1">
        <label class="text-[10px] font-semibold text-slate-500 block mb-0.5">Desde #</label>
        <input type="number" min="1" data-field="start" class="w-full bg-white border border-slate-300 rounded-lg px-1.5 py-1.5 text-slate-900" value="${z.start}">
      </div>
      <div class="col-span-4 sm:col-span-1">
        <label class="text-[10px] font-semibold text-slate-500 block mb-0.5">Hasta #</label>
        <input type="number" min="1" data-field="end" class="w-full bg-white border border-slate-300 rounded-lg px-1.5 py-1.5 text-slate-900" value="${z.end}">
      </div>
      <div class="col-span-4 sm:col-span-1">
        <label class="text-[10px] font-semibold text-slate-500 block mb-0.5">Cols/Fila</label>
        <input type="number" min="2" max="40" data-field="cols" class="w-full bg-white border border-slate-300 rounded-lg px-1.5 py-1.5 text-slate-900" value="${z.cols || 12}">
      </div>
      <div class="col-span-12 sm:col-span-1 flex justify-end gap-1">
        <button type="button" class="btn-move-up bg-white hover:bg-slate-200 text-slate-700 border border-slate-300 p-1.5 rounded-lg" title="Subir"><i data-lucide="arrow-up" class="w-3.5 h-3.5"></i></button>
        <button type="button" class="btn-move-down bg-white hover:bg-slate-200 text-slate-700 border border-slate-300 p-1.5 rounded-lg" title="Bajar"><i data-lucide="arrow-down" class="w-3.5 h-3.5"></i></button>
        <button type="button" class="btn-remove-zone bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 p-1.5 rounded-lg" title="Eliminar"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
      </div>
    `;

    row.querySelectorAll('input, select').forEach(input => {
      input.addEventListener('input', () => {
        const field = input.dataset.field;
        if (['price', 'start', 'end', 'cols', 'span', 'curve', 'rotate'].includes(field)) {
          draftZones[idx][field] = Number(input.value);
        } else {
          draftZones[idx][field] = input.value;
        }
      });
    });

    row.querySelector('.btn-move-up').addEventListener('click', () => {
      if (idx === 0) return;
      [draftZones[idx - 1], draftZones[idx]] = [draftZones[idx], draftZones[idx - 1]];
      renderZoneBuilderRows();
    });

    row.querySelector('.btn-move-down').addEventListener('click', () => {
      if (idx === draftZones.length - 1) return;
      [draftZones[idx + 1], draftZones[idx]] = [draftZones[idx], draftZones[idx + 1]];
      renderZoneBuilderRows();
    });

    row.querySelector('.btn-remove-zone').addEventListener('click', () => {
      if (draftZones.length <= 1) {
        return showToast("El plano debe tener al menos una zona.", 'warning');
      }
      draftZones.splice(idx, 1);
      renderZoneBuilderRows();
    });

    zonesContainer.appendChild(row);
  });
  refreshIcons();
}

function populateEventConfigForm() {
  const cfg = state.eventConfig;
  const t = cfg.theme || {};
  activePreset = t.preset || 'corporate-light';
  draftZones = JSON.parse(JSON.stringify(cfg.zones || DEFAULT_EVENT_CONFIG.zones));

  document.getElementById('cfg-title').value = cfg.title || '';
  document.getElementById('cfg-subtitle').value = cfg.subtitle || '';
  document.getElementById('cfg-map-heading').value = cfg.mapHeading || '';
  document.getElementById('cfg-venue-layout').value = cfg.venueLayout || 'theater';
  document.getElementById('cfg-stage-label').value = cfg.stageLabel || '';
  document.getElementById('cfg-stage-shape').value = cfg.stageShape || 'arch';
  document.getElementById('cfg-stage-position').value = cfg.stagePosition || 'top';
  document.getElementById('cfg-stadium-stage-mode').value = cfg.stadiumStageMode || 'center-360';
  document.getElementById('cfg-logo-url').value = cfg.logoUrl || '';

  document.getElementById('cfg-accent-color').value = t.accentColor || '#1e3a8a';
  document.getElementById('cfg-bg-page').value = t.bgPage || '#f1f5f9';
  document.getElementById('cfg-bg-surface').value = t.bgSurface || '#ffffff';
  document.getElementById('cfg-seat-shape').value = t.seatShape || 'rounded';
  document.getElementById('cfg-stage-style').value = t.stageStyle || 'modern';

  renderZoneBuilderRows();
}

async function handleResetMap() {
  const confirmed = await showConfirmModal(
    'Reiniciar Sala Completa',
    'Esta acción liberará todas las butacas y eliminará todos los registros de asistentes.',
    'Sí, Reiniciar Todo'
  );
  if (!confirmed) return;

  try {
    await resetAllData();
    state.operatorSelectedSeats.clear();
    state.highlightedIntegrantSeats.clear();
    state.currentHighlightedIntegrantId = null;
    state.editingIntegrantId = null;
    updateOperatorSeatsDisplay();
    showToast("Sala reiniciada con éxito.", 'success');
  } catch (err) {
    showToast(`Error al reiniciar: ${err.message}`, 'error');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  applyEventConfigToUI();
  renderAllGrids();
  renderAuthControls();

  const handleRouteChange = () => {
    navigateTo(window.location.hash, { onOpenConfig: populateEventConfigForm });
  };
  window.addEventListener('hashchange', handleRouteChange);

  document.getElementById('btn-toggle-theme-mode')?.addEventListener('click', () => {
    const currentMode = state.eventConfig.theme?.mode || 'light';
    const nextPresetKey = currentMode === 'light' ? 'midnight-pro' : 'corporate-light';
    const nextTheme = {
      ...state.eventConfig.theme,
      ...THEME_PRESETS[nextPresetKey],
      preset: nextPresetKey
    };
    state.eventConfig.theme = nextTheme;
    try {
      localStorage.setItem('cached_event_theme', JSON.stringify(nextTheme));
    } catch {}
    applyEventConfigToUI();
    renderAllGrids();
    renderIntegrantsList(startEditingIntegrant);
  });

  // Controles de Edición en Vivo sobre el mismo plano
  const btnToggleDrag = document.getElementById('btn-toggle-drag-zones');
  const btnSaveDrag = document.getElementById('btn-save-drag-positions');
  const btnResetDrag = document.getElementById('btn-reset-drag-positions');
  const dragBanner = document.getElementById('drag-mode-banner');
  const inspector = document.getElementById('live-zone-inspector');

  const syncDragButtonsUI = () => {
    const active = state.isZoneDragMode;
    document.getElementById('drag-zones-label').innerText = active ? 'Salir de Edición' : 'Editar Plano en Vivo';
    btnSaveDrag?.classList.toggle('hidden', !active);
    btnSaveDrag?.classList.toggle('flex', active);
    btnResetDrag?.classList.toggle('hidden', !active);
    btnResetDrag?.classList.toggle('flex', active);
    dragBanner?.classList.toggle('hidden', !active);
    if (!active) {
      state.selectedZoneIdForLiveEdit = null;
      inspector?.classList.add('hidden');
      inspector?.classList.remove('grid');
    }
    renderAllGrids();
  };

  btnToggleDrag?.addEventListener('click', () => {
    state.isZoneDragMode = !state.isZoneDragMode;
    syncDragButtonsUI();
  });

  // Eventos del Inspector Flotante de Zona en Vivo
  const updateSelectedLiveZone = (updater) => {
    const z = (state.eventConfig.zones || []).find(item => item.id === state.selectedZoneIdForLiveEdit);
    if (!z) return;
    updater(z);
    renderAllGrids();
  };

  document.getElementById('insp-name')?.addEventListener('input', (e) => {
    updateSelectedLiveZone(z => { z.name = e.target.value.toUpperCase(); });
  });
  document.getElementById('insp-price')?.addEventListener('input', (e) => {
    updateSelectedLiveZone(z => { z.price = Number(e.target.value || 0); });
  });
  document.getElementById('insp-curve')?.addEventListener('input', (e) => {
    updateSelectedLiveZone(z => { z.curve = Number(e.target.value || 0); });
  });
  document.getElementById('insp-rotate')?.addEventListener('input', (e) => {
    updateSelectedLiveZone(z => { z.rotate = Number(e.target.value || 0); });
  });
  document.getElementById('insp-color')?.addEventListener('input', (e) => {
    updateSelectedLiveZone(z => { z.badgeColor = e.target.value; });
  });
  document.getElementById('btn-insp-center-zone')?.addEventListener('click', () => {
    updateSelectedLiveZone(z => {
      z.offsetX = 0;
      z.offsetY = 0;
      z.rotate = 0;
    });
    document.getElementById('insp-rotate').value = 0;
  });

  btnResetDrag?.addEventListener('click', () => {
    (state.eventConfig.zones || []).forEach(z => {
      z.offsetX = 0;
      z.offsetY = 0;
    });
    state.eventConfig.stageOffsetX = 0;
    state.eventConfig.stageOffsetY = 0;
    applyStagePosition(state.eventConfig.stagePosition || 'top');
    renderAllGrids();
    showToast('Posiciones centradas. Presiona "Guardar Cambios" para confirmar.', 'info');
  });

  btnSaveDrag?.addEventListener('click', async () => {
    try {
      await saveEventConfig({
        ...state.eventConfig,
        updatedAt: new Date().toISOString()
      });
      state.isZoneDragMode = false;
      syncDragButtonsUI();
      showToast('Cambios del plano guardados en la nube.', 'success');
    } catch (err) {
      showToast(`Error al guardar cambios: ${err.message}`, 'error');
    }
  });

  document.querySelectorAll('.btn-split-field').forEach(btn => {
    btn.addEventListener('click', () => {
      const count = Number(btn.dataset.splitField);
      splitFieldIntoSubzones(count);
    });
  });

  document.querySelectorAll('.venue-tpl-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const tplKey = btn.dataset.venueTpl;
      const tpl = VENUE_TEMPLATES[tplKey];
      if (!tpl) return;
      document.getElementById('cfg-venue-layout').value = tpl.venueLayout;
      document.getElementById('cfg-stage-label').value = tpl.stageLabel;
      document.getElementById('cfg-stage-shape').value = tpl.stageShape || 'arch';
      document.getElementById('cfg-stage-position').value = tpl.stagePosition;
      document.getElementById('cfg-stadium-stage-mode').value = tpl.stadiumStageMode || 'center-360';
      draftZones = JSON.parse(JSON.stringify(tpl.zones));
      renderZoneBuilderRows();
      showToast(`Plantilla cargada. Presiona "Guardar Estructura y Diseño" para aplicarla.`, 'info');
    });
  });

  document.getElementById('btn-exit-preview').addEventListener('click', () => {
    window.location.hash = '#/taquilla';
  });

  document.getElementById('btn-cancel-edit').addEventListener('click', cancelEditingIntegrant);
  document.getElementById('btn-system-backup').addEventListener('click', downloadJSONBackup);
  document.getElementById('btn-system-restore').addEventListener('click', triggerJSONRestore);
  document.getElementById('btn-system-reset').addEventListener('click', handleResetMap);

  document.getElementById('btn-add-zone')?.addEventListener('click', () => {
    const maxSeat = draftZones.reduce((max, z) => Math.max(max, Number(z.end || 0)), 0);
    draftZones.push({
      id: `zone-${Date.now()}`,
      name: `SECTOR ${draftZones.length + 1}`,
      tag: '',
      level: 'Nivel 1 · Principal',
      levelStyle: 'platea',
      sector: 'field',
      curve: 10,
      rotate: 0,
      offsetX: 0,
      offsetY: 0,
      price: 25,
      start: maxSeat + 1,
      end: maxSeat + 60,
      cols: 12,
      span: 4,
      badgeColor: '#1e3a8a'
    });
    renderZoneBuilderRows();
  });

  const previewThemeFromForm = () => {
    const bgPage = document.getElementById('cfg-bg-page').value;
    const isDark = document.documentElement.dataset.themeMode === 'dark' && bgPage === '#0f172a';
    state.eventConfig.stageShape = document.getElementById('cfg-stage-shape').value;
    applyVisualTheme({
      mode: isDark ? 'dark' : 'light',
      preset: activePreset,
      accentColor: document.getElementById('cfg-accent-color').value,
      accentText: '#ffffff',
      bgPage,
      bgSurface: document.getElementById('cfg-bg-surface').value,
      textPrimary: isDark ? '#f8fafc' : '#0f172a',
      seatShape: document.getElementById('cfg-seat-shape').value,
      stageStyle: document.getElementById('cfg-stage-style').value
    }, document.getElementById('cfg-logo-url').value);
    applyStagePosition(document.getElementById('cfg-stage-position').value);
    refreshIcons();
  };

  document.querySelectorAll('.theme-preset-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      activePreset = btn.dataset.preset;
      const preset = THEME_PRESETS[activePreset];
      if (preset) {
        document.getElementById('cfg-accent-color').value = preset.accentColor;
        document.getElementById('cfg-bg-page').value = preset.bgPage;
        document.getElementById('cfg-bg-surface').value = preset.bgSurface;
        document.documentElement.dataset.themeMode = preset.mode;
        applyVisualTheme(preset, document.getElementById('cfg-logo-url').value);
        refreshIcons();
      }
    });
  });

  ['cfg-accent-color', 'cfg-bg-page', 'cfg-bg-surface', 'cfg-seat-shape', 'cfg-stage-style', 'cfg-logo-url', 'cfg-stage-position', 'cfg-stage-shape'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', previewThemeFromForm);
  });

  document.getElementById('btn-restore-default-config').addEventListener('click', () => {
    state.eventConfig = JSON.parse(JSON.stringify(DEFAULT_EVENT_CONFIG));
    populateEventConfigForm();
    applyEventConfigToUI();
    showToast("Plantilla base cargada. Guarda para aplicar en la nube.", 'info');
  });

  document.getElementById('event-config-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btnSave = document.getElementById('btn-save-config');
    const bgPage = document.getElementById('cfg-bg-page').value;
    const isDark = activePreset === 'midnight-pro' || bgPage === '#0f172a';

    const cleanZones = draftZones.map(z => ({
      ...z,
      name: (z.name || 'ZONA').trim().toUpperCase(),
      level: (z.level || 'Nivel 1 · Principal').trim(),
      tag: (z.tag || '').trim().toUpperCase(),
      rotate: Number(z.rotate || 0),
      offsetX: Number(z.offsetX || 0),
      offsetY: Number(z.offsetY || 0)
    }));

    const payload = {
      title: document.getElementById('cfg-title').value.trim(),
      subtitle: document.getElementById('cfg-subtitle').value.trim().toUpperCase(),
      mapHeading: document.getElementById('cfg-map-heading').value.trim().toUpperCase(),
      venueLayout: document.getElementById('cfg-venue-layout').value,
      stageLabel: document.getElementById('cfg-stage-label').value.trim().toUpperCase(),
      stageShape: document.getElementById('cfg-stage-shape').value,
      stagePosition: document.getElementById('cfg-stage-position').value,
      stadiumStageMode: document.getElementById('cfg-stadium-stage-mode').value,
      stageOffsetX: Number(state.eventConfig.stageOffsetX || 0),
      stageOffsetY: Number(state.eventConfig.stageOffsetY || 0),
      logoUrl: document.getElementById('cfg-logo-url').value.trim(),
      theme: {
        mode: isDark ? 'dark' : 'light',
        preset: activePreset,
        accentColor: document.getElementById('cfg-accent-color').value,
        accentText: isDark ? '#0f172a' : '#ffffff',
        bgPage,
        bgSurface: document.getElementById('cfg-bg-surface').value,
        textPrimary: isDark ? '#f8fafc' : '#0f172a',
        seatShape: document.getElementById('cfg-seat-shape').value,
        stageStyle: document.getElementById('cfg-stage-style').value
      },
      zones: cleanZones,
      updatedAt: new Date().toISOString()
    };

    try {
      btnSave.innerText = "Guardando...";
      btnSave.disabled = true;
      await saveEventConfig(payload);
      showToast("Estructura y diseño guardados correctamente.", 'success');
      window.location.hash = '#/taquilla';
    } catch (err) {
      console.error('Error al guardar configuración:', err);
      showToast(`No se pudo guardar: ${err.message || 'Verifica las reglas de Firestore'}`, 'error');
    } finally {
      btnSave.innerText = "Guardar Estructura y Diseño";
      btnSave.disabled = false;
    }
  });

  document.getElementById('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('admin-email').value.trim();
    const password = document.getElementById('admin-password').value;
    const errorEl = document.getElementById('login-error');
    const btn = document.getElementById('btn-submit-login');

    try {
      errorEl.classList.add('hidden');
      btn.innerText = "Verificando...";
      btn.disabled = true;
      await loginUser(email, password);
      showToast('Sesión iniciada correctamente.', 'success');
    } catch {
      errorEl.innerText = "Credenciales incorrectas o usuario no autorizado.";
      errorEl.classList.remove('hidden');
    } finally {
      btn.innerText = "Ingresar al Sistema";
      btn.disabled = false;
    }
  });

  document.getElementById('btn-save-integrant-assignment').addEventListener('click', async () => {
    const name = document.getElementById('op-integrant-name').value.trim();
    const dni = document.getElementById('op-integrant-dni').value.trim();
    const seatStatus = document.getElementById('op-seat-status').value;
    const seatsArray = Array.from(state.operatorSelectedSeats).sort((a, b) => a - b);

    if (!name) return showToast("Ingresa el nombre del asistente.", 'warning');
    if (seatsArray.length === 0) return showToast("Selecciona al menos una butaca en el mapa.", 'warning');

    try {
      const wasEditing = Boolean(state.editingIntegrantId);
      await saveIntegrantAssignment({ name, dni, seatStatus, seatsArray });
      showToast(
        wasEditing
          ? `Butacas actualizadas para ${name}.`
          : `Asignación registrada para ${name} (${seatsArray.length} butacas).`,
        'success'
      );
      cancelEditingIntegrant();
    } catch (err) {
      showToast(`Error al guardar: ${err.message}`, 'error');
    }
  });

  document.getElementById('search-input').addEventListener('input', () => {
    renderIntegrantsList(startEditingIntegrant);
    renderAllGrids();
  });
  document.getElementById('filter-zone').addEventListener('change', renderAllGrids);
  document.getElementById('filter-status').addEventListener('change', renderAllGrids);

  document.getElementById('btn-export-integrants').addEventListener('click', exportIntegrantsCSV);
  document.getElementById('btn-download-pdf-report').addEventListener('click', downloadPDFReport);
  document.getElementById('btn-download-map').addEventListener('click', downloadMapPNG);

  subscribeRealtimeData({
    onConfigChange: () => {
      applyEventConfigToUI();
      renderAllGrids();
      updateKPIs();
    },
    onMapChange: () => {
      renderAllGrids();
      updateKPIs();
    },
    onIntegrantsChange: () => {
      renderIntegrantsList(startEditingIntegrant);
      renderAllGrids();
    },
    onAuthChange: (user) => {
      const syncText = document.getElementById('sync-status-text');
      const syncIndicator = document.getElementById('sync-status-indicator');

      if (user && (state.currentUserRole === 'admin' || state.currentUserRole === 'operator')) {
        syncText.innerText = `${state.currentUserRole.toUpperCase()}: ${user.email}`;
        syncIndicator.className = "w-2 h-2 rounded-full bg-emerald-500 animate-pulse";
        if (!window.location.hash || window.location.hash === '#/acceso' || window.location.hash === '#/evento') {
          window.location.hash = '#/taquilla';
        }
      } else if (user) {
        syncText.innerText = "Usuario sin rol autorizado";
        syncIndicator.className = "w-2 h-2 rounded-full bg-red-500";
      } else {
        syncText.innerText = "Vista Pública (Invitado)";
        syncIndicator.className = "w-2 h-2 rounded-full bg-amber-500";
      }

      renderAuthControls();
      handleRouteChange();
      renderAllGrids();
    }
  });
});