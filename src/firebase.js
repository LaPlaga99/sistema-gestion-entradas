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
  // 1. Sala Sinfónica / Orchestra Hall (Inspirado en Imagen 1: Escenario curvo + sectores radiales inclinados)
  orchestra_hall: {
    venueLayout: 'orchestra_hall',
    stageLabel: 'ESCENARIO SINFÓNICO',
    stagePosition: 'top',
    stageShape: 'arch',
    stadiumStageMode: 'center-360',
    zones: [
      { id: 'oh-lat-izq', name: 'TERRAZAS IZQUIERDA', tag: 'ALTURA LATERAL', level: 'Nivel 1 · Sala Principal', levelStyle: 'palcos', sector: 'west', curve: 10, rotate: -18, offsetX: 0, offsetY: 0, price: 65, start: 241, end: 300, cols: 6, span: 2, badgeColor: '#475569' },
      { id: 'oh-sec-izq', name: 'PLATEA IZQUIERDA', tag: 'ARCO SINFÓNICO', level: 'Nivel 1 · Sala Principal', levelStyle: 'platea', sector: 'field', curve: 18, rotate: -10, offsetX: 0, offsetY: 0, price: 95, start: 1, end: 80, cols: 10, span: 3, badgeColor: '#1e3a8a' },
      { id: 'oh-cen',     name: 'ORQUESTA CENTRAL', tag: 'ZONA ACÚSTICA VIP', level: 'Nivel 1 · Sala Principal', levelStyle: 'platea', sector: 'field', curve: 22, rotate: 0, offsetX: 0, offsetY: 0, price: 130, start: 81, end: 160, cols: 10, span: 2, badgeColor: '#0f766e' },
      { id: 'oh-sec-der', name: 'PLATEA DERECHA', tag: 'ARCO SINFÓNICO', level: 'Nivel 1 · Sala Principal', levelStyle: 'platea', sector: 'field', curve: 18, rotate: 10, offsetX: 0, offsetY: 0, price: 95, start: 161, end: 240, cols: 10, span: 3, badgeColor: '#1e3a8a' },
      { id: 'oh-lat-der', name: 'TERRAZAS DERECHA', tag: 'ALTURA LATERAL', level: 'Nivel 1 · Sala Principal', levelStyle: 'palcos', sector: 'east', curve: 10, rotate: 18, offsetX: 0, offsetY: 0, price: 65, start: 301, end: 360, cols: 6, span: 2, badgeColor: '#475569' },
      { id: 'oh-coro',    name: 'ANFITEATRO CORAL POSTERIOR', tag: 'ARCO ELEVADO', level: 'Nivel 2 · Balcón Posterior', levelStyle: 'mezzanine', sector: 'south', curve: 26, rotate: 0, offsetX: 0, offsetY: 0, price: 50, start: 361, end: 480, cols: 20, span: 12, badgeColor: '#334155' }
    ]
  },

  // 2. Gran Teatro / Ópera 5 Niveles en Herradura (Inspirado en Imagen 2: Platinum, Palcos, Galería, Cazuela Piso 4 y Alta)
  grand_opera: {
    venueLayout: 'theater',
    stageLabel: 'ESCENARIO GRAN TEATRO',
    stagePosition: 'top',
    stageShape: 'arch',
    stadiumStageMode: 'center-360',
    zones: [
      { id: 'go-plat-izq', name: 'PLATEA LATERAL OESTE', tag: 'PISO 1', level: 'Nivel 1 · Platinum + Platea', levelStyle: 'platea', sector: 'west', curve: 10, rotate: -6, offsetX: 0, offsetY: 0, price: 380, start: 1, end: 60, cols: 6, span: 3, badgeColor: '#10b981' },
      { id: 'go-platinum', name: 'PLATINUM CENTRAL', tag: 'FRENTE A ESCENA', level: 'Nivel 1 · Platinum + Platea', levelStyle: 'platea', sector: 'field', curve: 16, rotate: 0, offsetX: 0, offsetY: 0, price: 437, start: 61, end: 200, cols: 14, span: 6, badgeColor: '#059669' },
      { id: 'go-plat-der', name: 'PLATEA LATERAL ESTE', tag: 'PISO 1', level: 'Nivel 1 · Platinum + Platea', levelStyle: 'platea', sector: 'east', curve: 10, rotate: 6, offsetX: 0, offsetY: 0, price: 380, start: 201, end: 260, cols: 6, span: 3, badgeColor: '#10b981' },
      { id: 'go-palcos',   name: 'PALCOS ALTOS Y BAJOS', tag: 'HERRADURA PISO 2', level: 'Nivel 2 · Palcos Altos y Bajos', levelStyle: 'palcos', sector: 'field', curve: 22, rotate: 0, offsetX: 0, offsetY: 0, price: 322, start: 261, end: 360, cols: 20, span: 12, badgeColor: '#d946ef' },
      { id: 'go-galeria',  name: 'GALERÍA PANORÁMICA', tag: 'PISO 3', level: 'Nivel 3 · Galería', levelStyle: 'mezzanine', sector: 'field', curve: 24, rotate: 0, offsetX: 0, offsetY: 0, price: 207, start: 361, end: 480, cols: 24, span: 12, badgeColor: '#06b6d4' },
      { id: 'go-cazuela4', name: 'CAZUELA PISO 4', tag: 'PISO 4', level: 'Nivel 4 · Cazuela Piso 4', levelStyle: 'palcos', sector: 'field', curve: 26, rotate: 0, offsetX: 0, offsetY: 0, price: 149, start: 481, end: 580, cols: 20, span: 12, badgeColor: '#ea580c' },
      { id: 'go-cazuela5', name: 'CAZUELA ALTA CULTURAL', tag: 'PISO 5 SUPERIOR', level: 'Nivel 5 · Cazuela Alta Cultural', levelStyle: 'galeria', sector: 'field', curve: 20, rotate: 0, offsetX: 0, offsetY: 0, price: 48, start: 581, end: 660, cols: 20, span: 12, badgeColor: '#0284c7' }
    ]
  },

  // 3. Estadio Doble Anillo + 6 Subzonas de Cancha A-F (Inspirado en Imágenes 3 y 9)
  stadium_double_ring: {
    venueLayout: 'stadium',
    stageLabel: 'ESCENARIO ESTADIO',
    stagePosition: 'north-end',
    stageShape: 'rect',
    stadiumStageMode: 'north-end',
    zones: [
      { id: 'st-norte', name: 'TRIBUNA NORTE (EXT. / INT.)', tag: 'ANILLO NORTE · 240 BUTACAS', level: 'Anillo Tribunas', levelStyle: 'platea', sector: 'north', curve: 18, rotate: 0, offsetX: 0, offsetY: 0, price: 40, start: 1, end: 240, cols: 30, span: 12, badgeColor: '#1e293b' },
      { id: 'st-occ',   name: 'OCCIDENTE L / M / N / O', tag: 'DOBLE ANILLO OESTE', level: 'Anillo Tribunas', levelStyle: 'palcos', sector: 'west', curve: 12, rotate: 0, offsetX: 0, offsetY: 0, price: 95, start: 241, end: 420, cols: 10, span: 3, badgeColor: '#334155' },
      { id: 'st-int-a', name: 'SECTOR INTERIOR A', tag: 'CANCHA FRONTAL IZQ.', level: 'Cancha Interior', levelStyle: 'platea', sector: 'field', curve: 0, rotate: 0, offsetX: 0, offsetY: 0, price: 180, start: 421, end: 480, cols: 10, span: 6, badgeColor: '#6366f1' },
      { id: 'st-int-b', name: 'SECTOR INTERIOR B', tag: 'CANCHA FRONTAL DER.', level: 'Cancha Interior', levelStyle: 'platea', sector: 'field', curve: 0, rotate: 0, offsetX: 0, offsetY: 0, price: 180, start: 481, end: 540, cols: 10, span: 6, badgeColor: '#ec4899' },
      { id: 'st-int-c', name: 'SECTOR INTERIOR C', tag: 'CANCHA MEDIA IZQ.', level: 'Cancha Interior', levelStyle: 'platea', sector: 'field', curve: 0, rotate: 0, offsetX: 0, offsetY: 0, price: 140, start: 541, end: 600, cols: 10, span: 6, badgeColor: '#6366f1' },
      { id: 'st-int-d', name: 'SECTOR INTERIOR D', tag: 'CANCHA MEDIA DER.', level: 'Cancha Interior', levelStyle: 'platea', sector: 'field', curve: 0, rotate: 0, offsetX: 0, offsetY: 0, price: 140, start: 601, end: 660, cols: 10, span: 6, badgeColor: '#ec4899' },
      { id: 'st-int-e', name: 'SECTOR INTERIOR E', tag: 'CANCHA POSTERIOR IZQ.', level: 'Cancha Interior', levelStyle: 'platea', sector: 'field', curve: 0, rotate: 0, offsetX: 0, offsetY: 0, price: 110, start: 661, end: 720, cols: 10, span: 6, badgeColor: '#818cf8' },
      { id: 'st-int-f', name: 'SECTOR INTERIOR F', tag: 'CANCHA POSTERIOR DER.', level: 'Cancha Interior', levelStyle: 'platea', sector: 'field', curve: 0, rotate: 0, offsetX: 0, offsetY: 0, price: 110, start: 721, end: 780, cols: 10, span: 6, badgeColor: '#f472b6' },
      { id: 'st-ori',   name: 'ORIENTE H / I / J / K', tag: 'DOBLE ANILLO ESTE', level: 'Anillo Tribunas', levelStyle: 'palcos', sector: 'east', curve: 12, rotate: 0, offsetX: 0, offsetY: 0, price: 95, start: 781, end: 960, cols: 10, span: 3, badgeColor: '#334155' },
      { id: 'st-sur',   name: 'TRIBUNA SUR P / Q', tag: 'ANILLO SUR · 240 BUTACAS', level: 'Anillo Tribunas', levelStyle: 'platea', sector: 'south', curve: 18, rotate: 0, offsetX: 0, offsetY: 0, price: 40, start: 961, end: 1200, cols: 30, span: 12, badgeColor: '#1e293b' }
    ]
  },

  // 4. Coliseo / Arena 360° con Escenario Hueso Central (Inspirado en Imágenes 6 y 7)
  coliseum_360: {
    venueLayout: 'stadium',
    stageLabel: 'STAGE 360° CENTRAL',
    stagePosition: 'center',
    stageShape: 'bone-360',
    stadiumStageMode: 'center-360',
    zones: [
      { id: 'col-sup-n', name: 'NIVEL SUPERIOR NORTE (U213-U218)', tag: 'ANILLO EXTERIOR ALTO', level: 'Nivel Superior', levelStyle: 'galeria', sector: 'north', curve: 20, rotate: 0, offsetX: 0, offsetY: 0, price: 35, start: 1, end: 180, cols: 30, span: 12, badgeColor: '#f97316' },
      { id: 'col-prin-o', name: 'NIVEL PRINCIPAL OESTE (L118-L123)', tag: 'ANILLO INTERMEDIO', level: 'Nivel Principal', levelStyle: 'mezzanine', sector: 'west', curve: 14, rotate: 0, offsetX: 0, offsetY: 0, price: 95, start: 181, end: 320, cols: 10, span: 3, badgeColor: '#8b5cf6' },
      { id: 'col-arena-n', name: 'ARENA RINGSIDE NORTE (4-7)', tag: 'ZONA VIP CENTRAL', level: 'Arena', levelStyle: 'platea', sector: 'field', curve: 6, rotate: 0, offsetX: 0, offsetY: 0, price: 250, start: 321, end: 380, cols: 15, span: 6, badgeColor: '#e11d48' },
      { id: 'col-club-n',  name: 'CLUB SEATS NORTE (113-116)', tag: 'PREFERENCIAL', level: 'Club Seat', levelStyle: 'palcos', sector: 'field', curve: 8, rotate: 0, offsetX: 0, offsetY: 0, price: 125, start: 381, end: 440, cols: 15, span: 6, badgeColor: '#0284c7' },
      { id: 'col-arena-s', name: 'ARENA RINGSIDE SUR (1-2 / 9-10)', tag: 'ZONA VIP CENTRAL', level: 'Arena', levelStyle: 'platea', sector: 'field', curve: 6, rotate: 0, offsetX: 0, offsetY: 0, price: 250, start: 441, end: 500, cols: 15, span: 6, badgeColor: '#e11d48' },
      { id: 'col-club-s',  name: 'CLUB SEATS SUR (101-128)', tag: 'PREFERENCIAL', level: 'Club Seat', levelStyle: 'palcos', sector: 'field', curve: 8, rotate: 0, offsetX: 0, offsetY: 0, price: 125, start: 501, end: 560, cols: 15, span: 6, badgeColor: '#0284c7' },
      { id: 'col-prin-e', name: 'NIVEL PRINCIPAL ESTE (L105-L110)', tag: 'ANILLO INTERMEDIO', level: 'Nivel Principal', levelStyle: 'mezzanine', sector: 'east', curve: 14, rotate: 0, offsetX: 0, offsetY: 0, price: 95, start: 561, end: 700, cols: 10, span: 3, badgeColor: '#8b5cf6' },
      { id: 'col-sup-s', name: 'NIVEL SUPERIOR SUR (U204-U228)', tag: 'ANILLO EXTERIOR ALTO', level: 'Nivel Superior', levelStyle: 'galeria', sector: 'south', curve: 20, rotate: 0, offsetX: 0, offsetY: 0, price: 35, start: 701, end: 880, cols: 30, span: 12, badgeColor: '#f97316' }
    ]
  },

  // 5. Concierto / Teatro Fan Zone + Parter + Alas Laterales (Inspirado en Imágenes 5 y 10)
  concert_fanzone: {
    venueLayout: 'theater',
    stageLabel: 'SCENE / ESCENARIO',
    stagePosition: 'top',
    stageShape: 't-runway',
    stadiumStageMode: 't-runway',
    zones: [
      { id: 'fz-1', name: 'FAN ZONE 1', tag: 'FRENTE AL ESCENARIO', level: 'Nivel 1 · Fan Zone & Parter', levelStyle: 'platea', sector: 'field', curve: 0, rotate: 0, offsetX: 0, offsetY: 0, price: 180, start: 1, end: 60, cols: 15, span: 6, badgeColor: '#3b82f6' },
      { id: 'fz-2', name: 'FAN ZONE 2', tag: 'SEGUNDA LÍNEA VIP', level: 'Nivel 1 · Fan Zone & Parter', levelStyle: 'platea', sector: 'field', curve: 0, rotate: 0, offsetX: 0, offsetY: 0, price: 150, start: 61, end: 120, cols: 15, span: 6, badgeColor: '#ec4899' },
      { id: 'fz-lat-izq', name: 'ALA LATERAL OESTE', tag: 'VISIÓN ANGULAR', level: 'Nivel 2 · Parter y Laterales', levelStyle: 'palcos', sector: 'west', curve: 8, rotate: -14, offsetX: 0, offsetY: 0, price: 90, start: 121, end: 176, cols: 7, span: 3, badgeColor: '#10b981' },
      { id: 'fz-parter',  name: 'PARTER CENTRAL', tag: 'BUTACAS NUMERADAS', level: 'Nivel 2 · Parter y Laterales', levelStyle: 'palcos', sector: 'field', curve: 10, rotate: 0, offsetX: 0, offsetY: 0, price: 110, start: 177, end: 272, cols: 12, span: 6, badgeColor: '#ef4444' },
      { id: 'fz-lat-der', name: 'ALA LATERAL ESTE', tag: 'VISIÓN ANGULAR', level: 'Nivel 2 · Parter y Laterales', levelStyle: 'palcos', sector: 'east', curve: 8, rotate: 14, offsetX: 0, offsetY: 0, price: 90, start: 273, end: 328, cols: 7, span: 3, badgeColor: '#10b981' },
      { id: 'fz-econ',    name: 'ECONOMY / GENERAL POSTERIOR', tag: 'ANILLO TRASERO', level: 'Nivel 3 · Economy / Galería', levelStyle: 'mezzanine', sector: 'south', curve: 18, rotate: 0, offsetX: 0, offsetY: 0, price: 65, start: 329, end: 448, cols: 20, span: 12, badgeColor: '#06b6d4' }
    ]
  },

  // 6. Congreso / Auditorio en Abanico Cóncavo hacia el Podio
  auditorium: {
    venueLayout: 'congress',
    stageLabel: 'PODIO Y PANTALLA PANORÁMICA',
    stagePosition: 'top',
    stageShape: 'arch',
    stadiumStageMode: 'north-end',
    zones: [
      { id: 'au-dir', name: 'DIRECTIVOS Y PONENTES', tag: 'ARCO FRONTAL · FILAS 1-4', level: 'Nivel 1 · Zona Frontal', levelStyle: 'platea', sector: 'field', curve: 24, rotate: 0, offsetX: 0, offsetY: 0, price: 0, start: 1, end: 64, cols: 16, span: 12, badgeColor: '#1e3a8a' },
      { id: 'au-inv', name: 'DELEGADOS E INVITADOS', tag: 'ARCO GENERAL · FILAS 5-12', level: 'Nivel 2 · Anfiteatro', levelStyle: 'mezzanine', sector: 'field', curve: 28, rotate: 0, offsetX: 0, offsetY: 0, price: 50, start: 65, end: 224, cols: 20, span: 12, badgeColor: '#0f766e' }
    ]
  }
};

export const DEFAULT_EVENT_CONFIG = {
  title: 'Sinfónica de Chiclayo',
  subtitle: 'SISTEMA DE GESTIÓN Y RESERVA DE BUTACAS',
  mapHeading: 'DISTRIBUCIÓN DE BUTACAS',
  venueLayout: 'grand_opera' === 'grand_opera' ? 'theater' : 'theater',
  stageLabel: 'ESCENARIO PRINCIPAL',
  stagePosition: 'top',
  stageShape: 'arch',
  stadiumStageMode: 'center-360',
  stageOffsetX: 0,
  stageOffsetY: 0,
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
  zones: JSON.parse(JSON.stringify(VENUE_TEMPLATES.grand_opera.zones))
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
      rotate: Number(z.rotate ?? 0),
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
  isZoneDragMode: false,
  selectedZoneIdForLiveEdit: null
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