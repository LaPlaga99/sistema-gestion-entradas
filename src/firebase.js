import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, doc, getDoc, onSnapshot, setDoc, collection, writeBatch } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyBuPc_eomrdE5FCWFQJikaSgWKI2FFceoY",
  authDomain: "gestion-eventos-f750e.firebaseapp.com",
  projectId: "gestion-eventos-f750e",
  storageBucket: "gestion-eventos-f750e.firebasestorage.app",
  messagingSenderId: "404066870963",
  appId: "1:404066870963:web:66de28774e0715664b32c6",
  measurementId: "G-3NWW8QFCY9"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const appId = 'event-tickets-admin-v1';

export const VENUE_TEMPLATES = {
  // 1. Teatro Clásico a la Italiana (3 Niveles diferenciados: Platea, Palcos, Mezzanine)
  theater: {
    venueLayout: 'theater',
    stageLabel: 'ESCENARIO PRINCIPAL',
    stagePosition: 'top',
    zones: [
      { id: 'z-vip-a', name: 'PALCO IZQUIERDO', tag: 'NIVEL 1 · LATERAL', level: 'Nivel 1 · Platea y Palcos', levelStyle: 'platea', sector: 'west', curve: 4, offsetX: 0, offsetY: 0, price: 30, start: 169, end: 300, cols: 11, span: 3, badgeColor: '#0284c7' },
      { id: 'z-plat',  name: 'PLATEA CENTRAL', tag: 'ZONA PREFERENCIAL', level: 'Nivel 1 · Platea y Palcos', levelStyle: 'platea', sector: 'field', curve: 8, offsetX: 0, offsetY: 0, price: 40, start: 1, end: 168, cols: 14, span: 6, badgeColor: '#1e3a8a' },
      { id: 'z-vip-b', name: 'PALCO DERECHO', tag: 'NIVEL 1 · LATERAL', level: 'Nivel 1 · Platea y Palcos', levelStyle: 'platea', sector: 'east', curve: 4, offsetX: 0, offsetY: 0, price: 30, start: 301, end: 432, cols: 11, span: 3, badgeColor: '#0284c7' },
      { id: 'z-gen-a', name: 'MEZZANINE OESTE', tag: 'SEGUNDO PISO', level: 'Nivel 2 · Mezzanine Alto', levelStyle: 'mezzanine', sector: 'west', curve: 6, offsetX: 0, offsetY: 0, price: 20, start: 433, end: 542, cols: 11, span: 3, badgeColor: '#6d28d9' },
      { id: 'z-gen-b', name: 'MEZZANINE CENTRAL', tag: 'SEGUNDO PISO', level: 'Nivel 2 · Mezzanine Alto', levelStyle: 'mezzanine', sector: 'south', curve: 10, offsetX: 0, offsetY: 0, price: 25, start: 543, end: 682, cols: 14, span: 6, badgeColor: '#4c1d95' },
      { id: 'z-gen-c', name: 'MEZZANINE ESTE', tag: 'SEGUNDO PISO', level: 'Nivel 2 · Mezzanine Alto', levelStyle: 'mezzanine', sector: 'east', curve: 6, offsetX: 0, offsetY: 0, price: 20, start: 683, end: 792, cols: 11, span: 3, badgeColor: '#6d28d9' }
    ]
  },
  // 2. Teatro Anfiteatro / Semicircular (3 niveles en abanico)
  theater_amphitheater: {
    venueLayout: 'theater',
    stageLabel: 'ESCENARIO DE PROSCENIO',
    stagePosition: 'top',
    zones: [
      { id: 'am-1', name: 'ORQUESTA BAJA', tag: 'FILAS CURVAS 1-6', level: 'Nivel 1 · Orquesta', levelStyle: 'platea', sector: 'field', curve: 16, offsetX: 0, offsetY: 0, price: 65, start: 1, end: 84, cols: 14, span: 12, badgeColor: '#1e3a8a' },
      { id: 'am-2', name: 'ANFITEATRO MEDIO', tag: 'VISIÓN PANORÁMICA', level: 'Nivel 2 · Anfiteatro', levelStyle: 'palcos', sector: 'field', curve: 18, offsetX: 0, offsetY: 0, price: 45, start: 85, end: 192, cols: 18, span: 12, badgeColor: '#0f766e' },
      { id: 'am-3', name: 'GALERÍA SUPERIOR', tag: 'TERCER NIVEL', level: 'Nivel 3 · Galería', levelStyle: 'galeria', sector: 'field', curve: 20, offsetX: 0, offsetY: 0, price: 25, start: 193, end: 312, cols: 20, span: 12, badgeColor: '#475569' }
    ]
  },
  // 3. Estadio Ovalado 360° + Escenario Central y Zonas de Cancha
  stadium: {
    venueLayout: 'stadium',
    stageLabel: 'ESCENARIO CENTRAL 360°',
    stagePosition: 'center',
    zones: [
      { id: 'st-norte',   name: 'TRIBUNA NORTE', tag: 'ANILLO SUPERIOR', level: 'Anillo Exterior', levelStyle: 'platea', sector: 'north', curve: 14, offsetX: 0, offsetY: 0, price: 35, start: 1, end: 100, cols: 20, span: 12, badgeColor: '#0284c7' },
      { id: 'st-occ',     name: 'OCCIDENTE VIP', tag: 'TRIBUNA OESTE', level: 'Anillo Exterior', levelStyle: 'palcos', sector: 'west', curve: 0, offsetX: 0, offsetY: 0, price: 90, start: 101, end: 164, cols: 8, span: 3, badgeColor: '#1e3a8a' },
      { id: 'st-cancha1', name: 'CANCHA GOLDEN NORTE', tag: 'ZONA CAMPO', level: 'Cancha Interior', levelStyle: 'platea', sector: 'field_top', curve: 8, offsetX: 0, offsetY: 0, price: 150, start: 165, end: 212, cols: 12, span: 6, badgeColor: '#0f766e' },
      { id: 'st-cancha2', name: 'CANCHA PLATINUM SUR', tag: 'ZONA CAMPO', level: 'Cancha Interior', levelStyle: 'platea', sector: 'field_bottom', curve: 8, offsetX: 0, offsetY: 0, price: 140, start: 213, end: 260, cols: 12, span: 6, badgeColor: '#0369a1' },
      { id: 'st-ori',     name: 'ORIENTE PREFERENCIAL', tag: 'TRIBUNA ESTE', level: 'Anillo Exterior', levelStyle: 'palcos', sector: 'east', curve: 0, offsetX: 0, offsetY: 0, price: 80, start: 261, end: 324, cols: 8, span: 3, badgeColor: '#1e3a8a' },
      { id: 'st-sur',     name: 'TRIBUNA SUR', tag: 'ANILLO INFERIOR', level: 'Anillo Exterior', levelStyle: 'platea', sector: 'south', curve: 14, offsetX: 0, offsetY: 0, price: 35, start: 325, end: 424, cols: 20, span: 12, badgeColor: '#0284c7' }
    ]
  },
  // 4. Congreso / Auditorio en Abanico Curvo
  auditorium: {
    venueLayout: 'congress',
    stageLabel: 'PODIO Y PANTALLA PANORÁMICA',
    stagePosition: 'top',
    zones: [
      { id: 'au-dir', name: 'DIRECTIVOS Y PONENTES', tag: 'ARCO FRONTAL · FILAS 1-3', level: 'Nivel 1 · Zona Frontal', levelStyle: 'platea', sector: 'field', curve: 16, offsetX: 0, offsetY: 0, price: 0, start: 1, end: 42, cols: 14, span: 12, badgeColor: '#1e3a8a' },
      { id: 'au-inv', name: 'DELEGADOS E INVITADOS', tag: 'ARCO GENERAL · FILAS 4-10', level: 'Nivel 2 · Anfiteatro', levelStyle: 'mezzanine', sector: 'field', curve: 22, offsetX: 0, offsetY: 0, price: 50, start: 43, end: 168, cols: 18, span: 12, badgeColor: '#0f766e' }
    ]
  }
};

export const DEFAULT_EVENT_CONFIG = {
  title: 'Sinfónica de Chiclayo',
  subtitle: 'SISTEMA DE GESTIÓN Y RESERVA DE BUTACAS',
  mapHeading: 'DISTRIBUCIÓN DE BUTACAS',
  venueLayout: 'theater', // 'theater' | 'stadium' | 'congress' | 'grid'
  stageLabel: 'ESCENARIO PRINCIPAL',
  stagePosition: 'top',
  logoUrl: '',
  theme: {
    mode: 'light',
    preset: 'corporate-light',
    accentColor: '#1e3a8a',
    accentText: '#ffffff',
    bgPage: '#f1f5f9',
    bgSurface: '#ffffff',
    textPrimary: '#0f172a',
    seatShape: 'rounded',
    stageStyle: 'modern'
  },
  zones: JSON.parse(JSON.stringify(VENUE_TEMPLATES.theater.zones))
};

function normalizeZones(rawZones) {
  if (Array.isArray(rawZones) && rawZones.length > 0) {
    return rawZones.map((z, idx) => ({
      id: z.id || `zone-${idx + 1}`,
      name: z.name || `ZONA ${idx + 1}`,
      tag: z.tag || '',
      level: z.level || 'Nivel 1 · Principal',
      levelStyle: z.levelStyle || 'platea',
      sector: z.sector || 'field',
      curve: Number(z.curve ?? 0),
      offsetX: Number(z.offsetX ?? 0),
      offsetY: Number(z.offsetY ?? 0),
      price: Number(z.price || 0),
      start: Number(z.start || 1),
      end: Number(z.end || 1),
      cols: Number(z.cols || 12),
      span: Number(z.span || 4),
      badgeColor: z.badgeColor || '#1e3a8a'
    }));
  }
  if (rawZones && typeof rawZones === 'object') {
    const order = ['grid-vip-a', 'grid-platinum', 'grid-vip-b', 'grid-gen-a', 'grid-gen-b', 'grid-gen-c'];
    const spans = { 'grid-platinum': 6, 'grid-gen-b': 6 };
    const cols = { 'grid-platinum': 14, 'grid-gen-b': 14 };
    const levels = { 'grid-vip-a': 'Nivel 1 · Platea', 'grid-platinum': 'Nivel 1 · Platea', 'grid-vip-b': 'Nivel 1 · Platea' };
    const mapped = order.filter(k => rawZones[k]).map(k => ({
      id: k,
      name: rawZones[k].name,
      tag: rawZones[k].tag || '',
      level: levels[k] || 'Nivel 2 · Mezzanine',
      levelStyle: levels[k] ? 'platea' : 'mezzanine',
      sector: 'field',
      curve: 6,
      offsetX: 0,
      offsetY: 0,
      price: Number(rawZones[k].price || 0),
      start: Number(rawZones[k].start || 1),
      end: Number(rawZones[k].end || 1),
      cols: cols[k] || 11,
      span: spans[k] || 3,
      badgeColor: '#1e3a8a'
    }));
    if (mapped.length > 0) return mapped;
  }
  return JSON.parse(JSON.stringify(DEFAULT_EVENT_CONFIG.zones));
}

function normalizeTheme(rawTheme = {}) {
  const isDarkBg = rawTheme.mode === 'dark' || ['#020617', '#090d16', '#061311', '#12070b'].includes(rawTheme.bgPage);
  if (isDarkBg) {
    return {
      ...DEFAULT_EVENT_CONFIG.theme,
      ...rawTheme,
      mode: 'dark',
      bgPage: rawTheme.bgPage || '#0f172a',
      bgSurface: rawTheme.bgSurface || '#1e293b',
      textPrimary: '#f8fafc'
    };
  }
  return {
    ...DEFAULT_EVENT_CONFIG.theme,
    ...rawTheme,
    mode: rawTheme.mode || 'light',
    textPrimary: rawTheme.textPrimary || '#0f172a'
  };
}

export const state = {
  eventConfig: JSON.parse(JSON.stringify(DEFAULT_EVENT_CONFIG)),
  seatsData: {},
  integrantsList: [],
  operatorSelectedSeats: new Set(),
  highlightedIntegrantSeats: new Set(),
  currentHighlightedIntegrantId: null,
  editingIntegrantId: null,
  currentUserRole: 'guest',
  isZoneDragMode: false
};

export function getSeatPrice(seatNum) {
  const num = Number(seatNum);
  for (const zone of (state.eventConfig.zones || [])) {
    if (num >= zone.start && num <= zone.end) return Number(zone.price || 0);
  }
  return 0;
}

export function calculateTotalAmount(seats) {
  if (!seats || !Array.isArray(seats)) return 0;
  return seats.reduce((sum, s) => sum + getSeatPrice(s), 0);
}

export const loginUser = (email, password) => signInWithEmailAndPassword(auth, email, password);
export const logoutUser = () => signOut(auth);

export async function saveEventConfig(payload) {
  const configDocRef = doc(db, 'artifacts', appId, 'public', 'data', 'config', 'event_config');
  await setDoc(configDocRef, payload);
}

export async function saveIntegrantAssignment({ name, dni, seatStatus, seatsArray }) {
  const seatsDocRef = doc(db, 'artifacts', appId, 'public', 'data', 'tickets', 'seating_map');
  const integrantsColRef = collection(db, 'artifacts', appId, 'public', 'data', 'integrants');
  const batch = writeBatch(db);
  const now = new Date().toISOString();

  if (state.editingIntegrantId) {
    const oldItem = state.integrantsList.find(i => i.id === state.editingIntegrantId);
    if (oldItem && Array.isArray(oldItem.seats)) {
      oldItem.seats.forEach(s => {
        if (!seatsArray.includes(s)) {
          batch.set(seatsDocRef, {
            seats: { [s]: { status: 'disponible', clientName: '', clientPhone: '', notes: '', updatedAt: now } }
          }, { merge: true });
        }
      });
    }
    const docRef = doc(db, 'artifacts', appId, 'public', 'data', 'integrants', state.editingIntegrantId);
    batch.update(docRef, { name, dni, seatStatus, seats: seatsArray, updatedAt: now });
  } else {
    const newDocRef = doc(integrantsColRef);
    batch.set(newDocRef, { name, dni, seatStatus, seats: seatsArray, createdAt: now });
  }

  const seatsUpdate = {};
  seatsArray.forEach(seatNum => {
    seatsUpdate[seatNum] = { status: seatStatus, clientName: name, clientPhone: dni, notes: '', updatedAt: now };
  });
  batch.set(seatsDocRef, { seats: seatsUpdate }, { merge: true });
  await batch.commit();
}

export async function deleteIntegrantAndSeats(item) {
  const seatsDocRef = doc(db, 'artifacts', appId, 'public', 'data', 'tickets', 'seating_map');
  const integrantDocRef = doc(db, 'artifacts', appId, 'public', 'data', 'integrants', item.id);
  const batch = writeBatch(db);
  const now = new Date().toISOString();

  if (Array.isArray(item.seats) && item.seats.length > 0) {
    const seatsUpdate = {};
    item.seats.forEach(s => {
      seatsUpdate[s] = { status: 'disponible', clientName: '', clientPhone: '', notes: '', updatedAt: now };
    });
    batch.set(seatsDocRef, { seats: seatsUpdate }, { merge: true });
  }
  batch.delete(integrantDocRef);
  await batch.commit();
}

export async function resetAllData() {
  const seatsDocRef = doc(db, 'artifacts', appId, 'public', 'data', 'tickets', 'seating_map');
  const batch = writeBatch(db);
  batch.set(seatsDocRef, { seats: {} });
  state.integrantsList.forEach(item => {
    batch.delete(doc(db, 'artifacts', appId, 'public', 'data', 'integrants', item.id));
  });
  await batch.commit();
}

export async function restoreDatabaseBackup(backupData) {
  if (!backupData || typeof backupData !== 'object' || !backupData.seats || !Array.isArray(backupData.integrants)) {
    throw new Error('El archivo JSON no tiene una estructura de respaldo válida.');
  }
  const seatsDocRef = doc(db, 'artifacts', appId, 'public', 'data', 'tickets', 'seating_map');
  const configDocRef = doc(db, 'artifacts', appId, 'public', 'data', 'config', 'event_config');
  const batch = writeBatch(db);

  state.integrantsList.forEach(item => {
    batch.delete(doc(db, 'artifacts', appId, 'public', 'data', 'integrants', item.id));
  });
  backupData.integrants.forEach(item => {
    const { id, ...cleanData } = item;
    const newRef = doc(collection(db, 'artifacts', appId, 'public', 'data', 'integrants'));
    batch.set(newRef, cleanData);
  });
  batch.set(seatsDocRef, { seats: backupData.seats });
  if (backupData.eventConfig) batch.set(configDocRef, backupData.eventConfig);
  await batch.commit();
}

export function subscribeRealtimeData({ onConfigChange, onMapChange, onIntegrantsChange, onAuthChange }) {
  const configDocRef = doc(db, 'artifacts', appId, 'public', 'data', 'config', 'event_config');
  onSnapshot(configDocRef, (docSnap) => {
    if (docSnap.exists()) {
      const remote = docSnap.data();
      state.eventConfig = {
        ...DEFAULT_EVENT_CONFIG,
        ...remote,
        theme: normalizeTheme(remote.theme),
        zones: normalizeZones(remote.zones)
      };
    } else {
      state.eventConfig = JSON.parse(JSON.stringify(DEFAULT_EVENT_CONFIG));
    }
    try {
      localStorage.setItem('cached_event_theme', JSON.stringify(state.eventConfig.theme));
    } catch {}
    onConfigChange();
  });

  const seatsDocRef = doc(db, 'artifacts', appId, 'public', 'data', 'tickets', 'seating_map');
  onSnapshot(seatsDocRef, (docSnap) => {
    state.seatsData = docSnap.exists() ? (docSnap.data().seats || {}) : {};
    onMapChange();
  });

  const integrantsColRef = collection(db, 'artifacts', appId, 'public', 'data', 'integrants');
  onSnapshot(integrantsColRef, (snapshot) => {
    state.integrantsList = [];
    snapshot.forEach(d => state.integrantsList.push({ id: d.id, ...d.data() }));
    onIntegrantsChange();
  });

  onAuthStateChanged(auth, async (user) => {
    if (user) {
      if (user.email === 'ronaldoeliasv@gmail.com') {
        state.currentUserRole = 'admin';
      } else {
        try {
          const userSnap = await getDoc(doc(db, 'users', user.uid));
          state.currentUserRole = userSnap.exists() ? (userSnap.data().role || 'guest') : 'guest';
        } catch {
          state.currentUserRole = 'guest';
        }
      }
    } else {
      state.currentUserRole = 'guest';
    }
    onAuthChange(user);
  });
}