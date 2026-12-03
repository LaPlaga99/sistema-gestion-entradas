import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, doc, getDoc, onSnapshot, setDoc, collection, addDoc, updateDoc, deleteDoc, writeBatch } from 'firebase/firestore';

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

export const DEFAULT_EVENT_CONFIG = {
  title: 'Sinfónica de Chiclayo',
  subtitle: 'SISTEMA DE GESTIÓN Y RESERVA DE BUTACAS',
  mapHeading: 'DISTRIBUCIÓN DE BUTACAS',
  stageLabel: 'ESCENARIO PRINCIPAL',
  stagePosition: 'top',
  logoUrl: '',
  theme: {
    mode: 'light', // 'light' | 'dark'
    preset: 'corporate-light',
    accentColor: '#1e3a8a',
    accentText: '#ffffff',
    bgPage: '#f1f5f9',
    bgSurface: '#ffffff',
    textPrimary: '#0f172a',
    seatShape: 'rounded',
    stageStyle: 'modern'
  },
  zones: [
    { id: 'z-vip-a', name: 'VIP A', tag: 'COLABORACIONES', price: 30, start: 169, end: 300, cols: 11, span: 3, badgeColor: '#0284c7' },
    { id: 'z-plat',  name: 'PLATINUM', tag: 'ZONA CENTRAL', price: 40, start: 1, end: 168, cols: 14, span: 6, badgeColor: '#1e3a8a' },
    { id: 'z-vip-b', name: 'VIP B', tag: 'COLABORACIONES', price: 30, start: 301, end: 432, cols: 11, span: 3, badgeColor: '#0284c7' },
    { id: 'z-gen-a', name: 'GENERAL A', tag: '', price: 20, start: 433, end: 542, cols: 11, span: 3, badgeColor: '#475569' },
    { id: 'z-gen-b', name: 'GENERAL B', tag: '', price: 25, start: 543, end: 682, cols: 14, span: 6, badgeColor: '#334155' },
    { id: 'z-gen-c', name: 'GENERAL C', tag: '', price: 20, start: 683, end: 792, cols: 11, span: 3, badgeColor: '#475569' }
  ]
};

function normalizeZones(rawZones) {
  if (Array.isArray(rawZones) && rawZones.length > 0) {
    return rawZones.map((z, idx) => ({
      id: z.id || `zone-${idx + 1}`,
      name: z.name || `ZONA ${idx + 1}`,
      tag: z.tag || '',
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
    const mapped = order.filter(k => rawZones[k]).map(k => ({
      id: k,
      name: rawZones[k].name,
      tag: rawZones[k].tag || '',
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
  // Si en Firestore quedó guardado el fondo negro antiguo sin texto claro, aseguramos contraste legítimo
  const isDarkBg = rawTheme.bgPage === '#020617' || rawTheme.bgPage === '#090d16' || rawTheme.bgPage === '#061311' || rawTheme.bgPage === '#12070b' || rawTheme.mode === 'dark';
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
  currentUserRole: 'guest'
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
  await setDoc(configDocRef, payload, { merge: true });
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
  if (backupData.eventConfig) batch.set(configDocRef, backupData.eventConfig, { merge: true });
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