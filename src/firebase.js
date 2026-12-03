import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword, onAuthStateChanged, signOut } from 'firebase/auth';
import { getFirestore, doc, collection, onSnapshot, getDoc, setDoc, getDocs, writeBatch, deleteField } from 'firebase/firestore';

export const appId = 'event-tickets-admin-v1';

const firebaseConfig = {
  apiKey: "AIzaSyBuPc_eomrdE5FCWFQJikaSgWKI2FFceoY",
  authDomain: "gestion-eventos-f750e.firebaseapp.com",
  projectId: "gestion-eventos-f750e",
  storageBucket: "gestion-eventos-f750e.firebasestorage.app",
  messagingSenderId: "404066870963",
  appId: "1:404066870963:web:66de28774e0715664b32c6",
  measurementId: "G-3NWW8QFCY9"
};

export const DEFAULT_EVENT_CONFIG = {
  title: 'Auditorio Corporativo & Eventos',
  subtitle: 'SISTEMA DE GESTIÓN Y RESERVA DE BUTACAS',
  mapHeading: 'PLANO DE UBICACIONES',
  stageLabel: 'ESCENARIO PRINCIPAL',
  stagePosition: 'top', // 'top' | 'bottom' | 'left' | 'right' | 'center'
  logoUrl: '',
  theme: {
    preset: 'corporate-light',
    accentColor: '#1e3a8a',    // Azul marino corporativo
    accentText: '#ffffff',
    bgPage: '#f1f5f9',         // Gris perla tenue
    bgSurface: '#ffffff',      // Blanco limpio
    textPrimary: '#0f172a',
    seatShape: 'rounded',      // 'square' | 'rounded' | 'circle'
    stageStyle: 'modern'       // 'modern' | 'curtain' | 'minimal'
  },
  zones: [
    { id: 'z-vip-a', name: 'VIP A', tag: 'PREFERENCIAL', price: 30, start: 169, end: 300, cols: 11, span: 3, badgeColor: '#0284c7' },
    { id: 'z-plat',  name: 'PLATINUM', tag: 'ZONA CENTRAL', price: 40, start: 1, end: 168, cols: 14, span: 6, badgeColor: '#1e3a8a' },
    { id: 'z-vip-b', name: 'VIP B', tag: 'PREFERENCIAL', price: 30, start: 301, end: 432, cols: 11, span: 3, badgeColor: '#0284c7' },
    { id: 'z-gen-a', name: 'GENERAL A', tag: '', price: 20, start: 433, end: 542, cols: 11, span: 3, badgeColor: '#475569' },
    { id: 'z-gen-b', name: 'GENERAL B', tag: '', price: 25, start: 543, end: 682, cols: 14, span: 6, badgeColor: '#334155' },
    { id: 'z-gen-c', name: 'GENERAL C', tag: '', price: 20, start: 683, end: 792, cols: 11, span: 3, badgeColor: '#475569' }
  ]
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

export const state = {
  eventConfig: JSON.parse(JSON.stringify(DEFAULT_EVENT_CONFIG)),
  seatsData: {},
  integrantsList: [],
  operatorSelectedSeats: new Set(),
  currentHighlightedIntegrantId: null,
  highlightedIntegrantSeats: new Set(),
  editingIntegrantId: null,
  currentUserRole: 'guest'
};

export const getMapDocRef = () => doc(db, 'artifacts', appId, 'public', 'data', 'tickets', 'seating_map');
export const getEventConfigDocRef = () => doc(db, 'artifacts', appId, 'public', 'data', 'tickets', 'event_config');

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
  await setDoc(getEventConfigDocRef(), payload, { merge: true });
}

export async function saveIntegrantAssignment({ name, dni, seatStatus, seatsArray }) {
  const targetId = state.editingIntegrantId || ('int_' + Date.now());
  const atomicMapUpdates = {};

  for (const [sNum, sInfo] of Object.entries(state.seatsData)) {
    if (sInfo && (
      (state.editingIntegrantId && sInfo.integrantId === state.editingIntegrantId) ||
      (sInfo.clientName && sInfo.clientName.toLowerCase() === name.toLowerCase())
    )) {
      atomicMapUpdates[`seats.${sNum}`] = deleteField();
    }
  }

  seatsArray.forEach(sNum => {
    atomicMapUpdates[`seats.${sNum}`] = {
      status: seatStatus,
      clientName: name,
      clientDni: dni,
      integrantId: targetId,
      updatedAt: new Date().toISOString()
    };
  });

  const batch = writeBatch(db);
  batch.update(getMapDocRef(), atomicMapUpdates);
  batch.set(doc(db, 'integrants', targetId), {
    name,
    dni,
    seatStatus,
    seats: seatsArray,
    updatedAt: new Date().toISOString()
  }, { merge: true });

  await batch.commit();
}

export async function deleteIntegrantAndSeats(item) {
  const batch = writeBatch(db);
  const atomicUpdates = {};
  for (const sNum of (item.seats || [])) {
    atomicUpdates[`seats.${sNum}`] = deleteField();
  }
  if (Object.keys(atomicUpdates).length > 0) {
    batch.update(getMapDocRef(), atomicUpdates);
  }
  batch.delete(doc(db, 'integrants', item.id));
  await batch.commit();
}

export async function resetAllData() {
  const batch = writeBatch(db);
  const integrantsSnap = await getDocs(collection(db, 'integrants'));
  integrantsSnap.forEach((d) => batch.delete(d.ref));
  batch.set(getMapDocRef(), { seats: {} });
  await batch.commit();
}

export function subscribeRealtimeData(callbacks) {
  onSnapshot(getEventConfigDocRef(), (cfgSnap) => {
    if (cfgSnap.exists()) {
      const remote = cfgSnap.data();
      state.eventConfig = {
        ...DEFAULT_EVENT_CONFIG,
        ...remote,
        zones: { ...DEFAULT_EVENT_CONFIG.zones, ...(remote.zones || {}) },
        theme: { ...DEFAULT_EVENT_CONFIG.theme, ...(remote.theme || {}) }
      };
    } else {
      state.eventConfig = JSON.parse(JSON.stringify(DEFAULT_EVENT_CONFIG));
    }
    callbacks.onConfigChange();
  });

  onSnapshot(getMapDocRef(), (docSnap) => {
    state.seatsData = docSnap.exists() ? (docSnap.data().seats || {}) : {};
    callbacks.onMapChange();
  });

  let unsubscribeIntegrants = null;

  onAuthStateChanged(auth, async (user) => {
    if (unsubscribeIntegrants) {
      unsubscribeIntegrants();
      unsubscribeIntegrants = null;
    }

    if (user) {
      try {
        const userSnap = await getDoc(doc(db, 'users', user.uid));
        state.currentUserRole = (userSnap.exists() && userSnap.data().role) ? userSnap.data().role : 'guest';
      } catch {
        state.currentUserRole = 'guest';
      }

      if (state.currentUserRole === 'admin' || state.currentUserRole === 'operator') {
        unsubscribeIntegrants = onSnapshot(collection(db, 'integrants'), (querySnap) => {
          state.integrantsList = [];
          querySnap.forEach((d) => state.integrantsList.push({ id: d.id, ...d.data() }));
          callbacks.onIntegrantsChange();
        });
      }
    } else {
      state.currentUserRole = 'guest';
      state.integrantsList = [];
    }
    callbacks.onAuthChange(user);
  });

  function normalizeZones(rawZones) {
    if (Array.isArray(rawZones)) return rawZones;
    if (rawZones && typeof rawZones === 'object') {
      const order = ['grid-vip-a', 'grid-platinum', 'grid-vip-b', 'grid-gen-a', 'grid-gen-b', 'grid-gen-c'];
      const spans = { 'grid-platinum': 6, 'grid-gen-b': 6 };
      const cols = { 'grid-platinum': 14, 'grid-gen-b': 14 };
      return order.filter(k => rawZones[k]).map(k => ({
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
    }
    return DEFAULT_EVENT_CONFIG.zones;
  }
}

export async function restoreDatabaseBackup(backupData) {
  if (!backupData || typeof backupData !== 'object' || !backupData.seats) {
    throw new Error('El archivo JSON no tiene una estructura válida de respaldo.');
  }

  const batch = writeBatch(db);

  // 1. Limpiar integrantes actuales y cargar los del respaldo
  const currentIntegrantsSnap = await getDocs(collection(db, 'integrants'));
  currentIntegrantsSnap.forEach((d) => batch.delete(d.ref));

  if (Array.isArray(backupData.integrants)) {
    backupData.integrants.forEach((item) => {
      if (item.id) {
        const { id, ...cleanData } = item;
        batch.set(doc(db, 'integrants', id), cleanData);
      }
    });
  }

  // 2. Restaurar el mapa exacto de butacas
  batch.set(getMapDocRef(), { seats: backupData.seats || {} });

  // 3. Restaurar configuración del evento si viene incluida
  if (backupData.eventConfig) {
    batch.set(getEventConfigDocRef(), backupData.eventConfig);
  }

  await batch.commit();
}