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

// Recintos de tipo Teatro / Sala Sinfónica / Auditorio mantienen vista directa rectangular por zonas
export const THEATER_AUDITORIUM_LAYOUTS = ['theater', 'orchestra_hall', 'congress'];

export function isTheaterOrAuditoriumLayout(layout) {
  return THEATER_AUDITORIUM_LAYOUTS.includes(layout);
}

export const VENUE_TEMPLATES = {
  // 0. Mega Estadio / Festival Masivo 100,000+ (Navegación Jerárquica Drill-Down + Admisión General)
  mega_festival: {
    venueLayout: 'stadium',
    scaleMode: 'macro',
    stageLabel: 'ESCENARIO PRINCIPAL STADIUM TOUR',
    stagePosition: 'north-end',
    stageShape: 'rect',
    stadiumStageMode: 'north-end',
    zones: [
      { id: 'mf-norte-baja', name: 'TRIBUNA NORTE BAJA', tag: 'NUMERADA · BLOQUE N1', zoneType: 'numbered', capacity: 800, level: 'Anillo Tribunas', levelStyle: 'platea', sector: 'north', curve: 22, rotate: 0, offsetX: 0, offsetY: 0, price: 120, start: 1, end: 800, cols: 40, span: 12, badgeColor: '#1e3a8a' },
      { id: 'mf-norte-alta', name: 'TRIBUNA NORTE ALTA', tag: 'NUMERADA · BLOQUE N2', zoneType: 'numbered', capacity: 1000, level: 'Anillo Tribunas', levelStyle: 'galeria', sector: 'north', curve: 22, rotate: 0, offsetX: 0, offsetY: 0, price: 85, start: 801, end: 1800, cols: 50, span: 12, badgeColor: '#3b82f6' },
      { id: 'mf-oriente-1',  name: 'ORIENTE PREFERENCIAL', tag: 'NUMERADA · BLOQUE E1', zoneType: 'numbered', capacity: 900, level: 'Anillo Tribunas', levelStyle: 'palcos', sector: 'east', curve: 22, rotate: 0, offsetX: 0, offsetY: 0, price: 240, start: 1801, end: 2700, cols: 30, span: 3, badgeColor: '#0f766e' },
      { id: 'mf-oriente-2',  name: 'ORIENTE ALTA PANORÁMICA', tag: 'ADMISIÓN GENERAL · CUPOS', zoneType: 'general', capacity: 18000, level: 'Anillo Tribunas', levelStyle: 'galeria', sector: 'east', curve: 22, rotate: 0, offsetX: 0, offsetY: 0, price: 110, start: 0, end: 0, cols: 30, span: 3, badgeColor: '#14b8a6' },
      { id: 'mf-sur-general', name: 'TRIBUNA SUR POPULARS', tag: 'ADMISIÓN GENERAL · CUPOS', zoneType: 'general', capacity: 28000, level: 'Anillo Tribunas', levelStyle: 'galeria', sector: 'south', curve: 22, rotate: 0, offsetX: 0, offsetY: 0, price: 75, start: 0, end: 0, cols: 40, span: 12, badgeColor: '#475569' },
      { id: 'mf-occidente-1', name: 'OCCIDENTE NUMERADA VIP', tag: 'NUMERADA · BLOQUE O1', zoneType: 'numbered', capacity: 900, level: 'Anillo Tribunas', levelStyle: 'palcos', sector: 'west', curve: 22, rotate: 0, offsetX: 0, offsetY: 0, price: 260, start: 2701, end: 3600, cols: 30, span: 3, badgeColor: '#7c3aed' },
      { id: 'mf-occidente-2', name: 'OCCIDENTE ALTA', tag: 'ADMISIÓN GENERAL · CUPOS', zoneType: 'general', capacity: 18000, level: 'Anillo Tribunas', levelStyle: 'galeria', sector: 'west', curve: 22, rotate: 0, offsetX: 0, offsetY: 0, price: 115, start: 0, end: 0, cols: 30, span: 3, badgeColor: '#8b5cf6' },
      { id: 'mf-campo-platinum', name: 'CAMPO PLATINUM FRONT STAGE', tag: 'ADMISIÓN GENERAL · DE PIE', zoneType: 'general', capacity: 12000, level: 'Cancha Masiva', levelStyle: 'platea', sector: 'field', curve: 0, rotate: 0, offsetX: 0, offsetY: 0, price: 420, start: 0, end: 0, priceLabel: '', cols: 10, span: 6, badgeColor: '#e11d48' },
      { id: 'mf-campo-vip',      name: 'CAMPO VIP GENERAL', tag: 'ADMISIÓN GENERAL · DE PIE', zoneType: 'general', capacity: 25000, level: 'Cancha Masiva', levelStyle: 'platea', sector: 'field', curve: 0, rotate: 0, offsetX: 0, offsetY: 0, price: 210, start: 0, end: 0, cols: 10, span: 6, badgeColor: '#f59e0b' }
    ]
  },

  // 1. Gran Teatro / Ópera (Diseño Rectangular por Zonas y Niveles — Butacas Directas)
  grand_opera: {
    venueLayout: 'theater',
    scaleMode: 'direct',
    stageLabel: 'ESCENARIO GRAN TEATRO',
    stagePosition: 'top',
    stageShape: 'rect',
    stadiumStageMode: 'center-360',
    zones: [
      { id: 'go-plat-izq', name: 'PLATEA OESTE', tag: 'PISO 1 · ALA IZQ.', zoneType: 'numbered', capacity: 48, level: 'Nivel 1 · Platea y Platinum', levelStyle: 'platea', sector: 'west', curve: 0, rotate: 0, offsetX: 0, offsetY: 0, price: 380, start: 1, end: 48, cols: 6, span: 3, badgeColor: '#10b981' },
      { id: 'go-platinum', name: 'PLATINUM CENTRAL', tag: 'FRENTE A ESCENA', zoneType: 'numbered', capacity: 120, level: 'Nivel 1 · Platea y Platinum', levelStyle: 'platea', sector: 'field', curve: 0, rotate: 0, offsetX: 0, offsetY: 0, price: 437, start: 49, end: 168, cols: 15, span: 6, badgeColor: '#059669' },
      { id: 'go-plat-der', name: 'PLATEA ESTE', tag: 'PISO 1 · ALA DER.', zoneType: 'numbered', capacity: 48, level: 'Nivel 1 · Platea y Platinum', levelStyle: 'platea', sector: 'east', curve: 0, rotate: 0, offsetX: 0, offsetY: 0, price: 380, start: 169, end: 216, cols: 6, span: 3, badgeColor: '#10b981' },
      { id: 'go-palcos',   name: 'PALCOS ALTOS Y BAJOS', tag: 'PISO 2', zoneType: 'numbered', capacity: 90, level: 'Nivel 2 · Palcos', levelStyle: 'palcos', sector: 'south', curve: 0, rotate: 0, offsetX: 0, offsetY: 0, price: 322, start: 217, end: 306, cols: 30, span: 12, badgeColor: '#d946ef' },
      { id: 'go-galeria',  name: 'GALERÍA PANORÁMICA', tag: 'PISO 3', zoneType: 'numbered', capacity: 108, level: 'Nivel 3 · Galería', levelStyle: 'mezzanine', sector: 'south', curve: 0, rotate: 0, offsetX: 0, offsetY: 0, price: 207, start: 307, end: 414, cols: 36, span: 12, badgeColor: '#06b6d4' },
      { id: 'go-cazuela4', name: 'CAZUELA PISO 4', tag: 'PISO 4', zoneType: 'numbered', capacity: 108, level: 'Nivel 4 · Cazuela', levelStyle: 'palcos', sector: 'south', curve: 0, rotate: 0, offsetX: 0, offsetY: 0, price: 149, start: 415, end: 522, cols: 36, span: 12, badgeColor: '#ea580c' },
      { id: 'go-cazuela5', name: 'CAZUELA ALTA CULTURAL', tag: 'PISO 5', zoneType: 'numbered', capacity: 90, level: 'Nivel 5 · Cazuela Alta', levelStyle: 'galeria', sector: 'south', curve: 0, rotate: 0, offsetX: 0, offsetY: 0, price: 48, start: 523, end: 612, cols: 30, span: 12, badgeColor: '#0284c7' }
    ]
  },

  // 2. Orchestra Hall / Sala Sinfónica (Diseño Rectangular por Bloques — Butacas Directas)
  orchestra_hall: {
    venueLayout: 'orchestra_hall',
    scaleMode: 'direct',
    stageLabel: 'ESCENARIO SINFÓNICO',
    stagePosition: 'top',
    stageShape: 'rect',
    stadiumStageMode: 'center-360',
    zones: [
      { id: 'oh-lat-izq', name: 'TERRAZA OESTE', tag: 'BALCÓN IZQ.', zoneType: 'numbered', capacity: 48, level: 'Nivel 1 · Sala Principal', levelStyle: 'palcos', sector: 'west', curve: 0, rotate: 0, offsetX: 0, offsetY: 0, price: 65, start: 211, end: 258, cols: 8, span: 2, badgeColor: '#475569' },
      { id: 'oh-sec-izq', name: 'PLATEA IZQUIERDA', tag: 'ALA OESTE', zoneType: 'numbered', capacity: 70, level: 'Nivel 1 · Sala Principal', levelStyle: 'platea', sector: 'field', curve: 0, rotate: 0, offsetX: 0, offsetY: 0, price: 95, start: 1, end: 70, cols: 10, span: 3, badgeColor: '#1e3a8a' },
      { id: 'oh-cen',     name: 'ORQUESTA CENTRAL', tag: 'ZONA ACÚSTICA VIP', zoneType: 'numbered', capacity: 70, level: 'Nivel 1 · Sala Principal', levelStyle: 'platea', sector: 'field', curve: 0, rotate: 0, offsetX: 0, offsetY: 0, price: 130, start: 71, end: 140, cols: 10, span: 2, badgeColor: '#0f766e' },
      { id: 'oh-sec-der', name: 'PLATEA DERECHA', tag: 'ALA ESTE', zoneType: 'numbered', capacity: 70, level: 'Nivel 1 · Sala Principal', levelStyle: 'platea', sector: 'field', curve: 0, rotate: 0, offsetX: 0, offsetY: 0, price: 95, start: 141, end: 210, cols: 10, span: 3, badgeColor: '#1e3a8a' },
      { id: 'oh-lat-der', name: 'TERRAZA ESTE', tag: 'BALCÓN DER.', zoneType: 'numbered', capacity: 48, level: 'Nivel 1 · Sala Principal', levelStyle: 'palcos', sector: 'east', curve: 0, rotate: 0, offsetX: 0, offsetY: 0, price: 65, start: 259, end: 306, cols: 8, span: 2, badgeColor: '#475569' },
      { id: 'oh-coro',    name: 'ANFITEATRO CORAL POSTERIOR', tag: 'NIVEL ELEVADO', zoneType: 'numbered', capacity: 120, level: 'Nivel 2 · Balcón Posterior', levelStyle: 'mezzanine', sector: 'south', curve: 0, rotate: 0, offsetX: 0, offsetY: 0, price: 50, start: 307, end: 426, cols: 30, span: 12, badgeColor: '#334155' }
    ]
  },

  // 3. Estadio Doble Anillo Polar + 6 Subzonas de Cancha A-F (Navegación Jerárquica Drill-Down)
  stadium_double_ring: {
    venueLayout: 'stadium',
    scaleMode: 'macro',
    stageLabel: 'ESCENARIO ESTADIO',
    stagePosition: 'north-end',
    stageShape: 'rect',
    stadiumStageMode: 'north-end',
    zones: [
      { id: 'st-norte', name: 'TRIBUNA NORTE (EXT / INT)', tag: 'ARCO NORTE', zoneType: 'numbered', capacity: 150, level: 'Anillo Tribunas', levelStyle: 'platea', sector: 'north', curve: 22, rotate: 0, offsetX: 0, offsetY: 0, price: 40, start: 1, end: 150, cols: 30, span: 12, badgeColor: '#1e293b' },
      { id: 'st-ori',   name: 'ORIENTE H / I / J / K', tag: 'ARCO ESTE', zoneType: 'numbered', capacity: 120, level: 'Anillo Tribunas', levelStyle: 'palcos', sector: 'east', curve: 22, rotate: 0, offsetX: 0, offsetY: 0, price: 95, start: 151, end: 270, cols: 24, span: 3, badgeColor: '#334155' },
      { id: 'st-sur',   name: 'TRIBUNA SUR P / Q', tag: 'ARCO SUR', zoneType: 'numbered', capacity: 150, level: 'Anillo Tribunas', levelStyle: 'platea', sector: 'south', curve: 22, rotate: 0, offsetX: 0, offsetY: 0, price: 40, start: 271, end: 420, cols: 30, span: 12, badgeColor: '#1e293b' },
      { id: 'st-occ',   name: 'OCCIDENTE L / M / N / O', tag: 'ARCO OESTE', zoneType: 'numbered', capacity: 120, level: 'Anillo Tribunas', levelStyle: 'palcos', sector: 'west', curve: 22, rotate: 0, offsetX: 0, offsetY: 0, price: 95, start: 421, end: 540, cols: 24, span: 3, badgeColor: '#334155' },
      { id: 'st-int-a', name: 'SECTOR INTERIOR A', tag: 'CANCHA FRONTAL IZQ.', zoneType: 'numbered', capacity: 36, level: 'Cancha Interior', levelStyle: 'platea', sector: 'field', curve: 0, rotate: 0, offsetX: 0, offsetY: 0, price: 180, start: 541, end: 576, cols: 9, span: 6, badgeColor: '#6366f1' },
      { id: 'st-int-b', name: 'SECTOR INTERIOR B', tag: 'CANCHA FRONTAL DER.', zoneType: 'numbered', capacity: 36, level: 'Cancha Interior', levelStyle: 'platea', sector: 'field', curve: 0, rotate: 0, offsetX: 0, offsetY: 0, price: 180, start: 577, end: 612, cols: 9, span: 6, badgeColor: '#ec4899' },
      { id: 'st-int-c', name: 'SECTOR INTERIOR C', tag: 'CANCHA MEDIA IZQ.', zoneType: 'numbered', capacity: 36, level: 'Cancha Interior', levelStyle: 'platea', sector: 'field', curve: 0, rotate: 0, offsetX: 0, offsetY: 0, price: 140, start: 613, end: 648, cols: 9, span: 6, badgeColor: '#6366f1' },
      { id: 'st-int-d', name: 'SECTOR INTERIOR D', tag: 'CANCHA MEDIA DER.', zoneType: 'numbered', capacity: 36, level: 'Cancha Interior', levelStyle: 'platea', sector: 'field', curve: 0, rotate: 0, offsetX: 0, offsetY: 0, price: 140, start: 649, end: 684, cols: 9, span: 6, badgeColor: '#ec4899' },
      { id: 'st-int-e', name: 'SECTOR INTERIOR E', tag: 'CANCHA POSTERIOR IZQ.', zoneType: 'numbered', capacity: 36, level: 'Cancha Interior', levelStyle: 'platea', sector: 'field', curve: 0, rotate: 0, offsetX: 0, offsetY: 0, price: 110, start: 685, end: 720, cols: 9, span: 6, badgeColor: '#818cf8' },
      { id: 'st-int-f', name: 'SECTOR INTERIOR F', tag: 'CANCHA POSTERIOR DER.', zoneType: 'numbered', capacity: 36, level: 'Cancha Interior', levelStyle: 'platea', sector: 'field', curve: 0, rotate: 0, offsetX: 0, offsetY: 0, price: 110, start: 721, end: 756, cols: 9, span: 6, badgeColor: '#f472b6' }
    ]
  },

  // 4. Coliseo / Arena 360° de Cuñas Polares Multinivel (Navegación Jerárquica Drill-Down)
  coliseum_360: {
    venueLayout: 'stadium',
    scaleMode: 'macro',
    stageLabel: 'STAGE 360° CENTRAL',
    stagePosition: 'center',
    stageShape: 'bone-360',
    stadiumStageMode: 'center-360',
    zones: [
      { id: 'col-sup-n',  name: 'NIVEL SUPERIOR NORTE (U213-U218)', tag: 'ANILLO ALTO NORTE', zoneType: 'numbered', capacity: 120, level: 'Nivel Superior', levelStyle: 'galeria', sector: 'north', curve: 24, rotate: 0, offsetX: 0, offsetY: 0, price: 35, start: 1, end: 120, cols: 30, span: 12, badgeColor: '#f97316' },
      { id: 'col-prin-e', name: 'NIVEL PRINCIPAL ESTE (L105-L110)', tag: 'ANILLO ESTE', zoneType: 'numbered', capacity: 96, level: 'Nivel Principal', levelStyle: 'mezzanine', sector: 'east', curve: 24, rotate: 0, offsetX: 0, offsetY: 0, price: 95, start: 121, end: 216, cols: 24, span: 3, badgeColor: '#8b5cf6' },
      { id: 'col-sup-s',  name: 'NIVEL SUPERIOR SUR (U204-U228)', tag: 'ANILLO ALTO SUR', zoneType: 'numbered', capacity: 120, level: 'Nivel Superior', levelStyle: 'galeria', sector: 'south', curve: 24, rotate: 0, offsetX: 0, offsetY: 0, price: 35, start: 217, end: 336, cols: 30, span: 12, badgeColor: '#f97316' },
      { id: 'col-prin-o', name: 'NIVEL PRINCIPAL OESTE (L118-L123)', tag: 'ANILLO OESTE', zoneType: 'numbered', capacity: 96, level: 'Nivel Principal', levelStyle: 'mezzanine', sector: 'west', curve: 24, rotate: 0, offsetX: 0, offsetY: 0, price: 95, start: 337, end: 432, cols: 24, span: 3, badgeColor: '#8b5cf6' },
      { id: 'col-arena-n', name: 'ARENA RINGSIDE NORTE (4-7)', tag: 'VIP CENTRAL', zoneType: 'numbered', capacity: 36, level: 'Arena', levelStyle: 'platea', sector: 'field', curve: 0, rotate: 0, offsetX: 0, offsetY: 0, price: 250, start: 433, end: 468, cols: 9, span: 6, badgeColor: '#e11d48' },
      { id: 'col-club-n',  name: 'CLUB SEATS NORTE (113-116)', tag: 'PREFERENCIAL', zoneType: 'numbered', capacity: 36, level: 'Club Seat', levelStyle: 'palcos', sector: 'field', curve: 0, rotate: 0, offsetX: 0, offsetY: 0, price: 125, start: 469, end: 504, cols: 9, span: 6, badgeColor: '#0284c7' },
      { id: 'col-arena-s', name: 'ARENA RINGSIDE SUR (1-2 / 9-10)', tag: 'VIP CENTRAL', zoneType: 'numbered', capacity: 36, level: 'Arena', levelStyle: 'platea', sector: 'field', curve: 0, rotate: 0, offsetX: 0, offsetY: 0, price: 250, start: 505, end: 540, cols: 9, span: 6, badgeColor: '#e11d48' },
      { id: 'col-club-s',  name: 'CLUB SEATS SUR (101-128)', tag: 'PREFERENCIAL', zoneType: 'numbered', capacity: 36, level: 'Club Seat', levelStyle: 'palcos', sector: 'field', curve: 0, rotate: 0, offsetX: 0, offsetY: 0, price: 125, start: 541, end: 576, cols: 9, span: 6, badgeColor: '#0284c7' }
    ]
  },

  // 5. Concierto Fan Zone + Parter + Admisión General (Navegación Jerárquica Drill-Down + GA)
  concert_fanzone: {
    venueLayout: 'stadium',
    scaleMode: 'macro',
    stageLabel: 'SCENE / ESCENARIO CONCIERTO',
    stagePosition: 'north-end',
    stageShape: 't-runway',
    stadiumStageMode: 't-runway',
    zones: [
      { id: 'fz-1', name: 'FAN ZONE 1 (IZQ.)', tag: 'FRENTE AL ESCENARIO', zoneType: 'numbered', capacity: 48, level: 'Nivel 1 · Fan Zone VIP', levelStyle: 'platea', sector: 'field', curve: 0, rotate: 0, offsetX: 0, offsetY: 0, price: 180, start: 1, end: 48, cols: 12, span: 6, badgeColor: '#3b82f6' },
      { id: 'fz-2', name: 'FAN ZONE 2 (DER.)', tag: 'FRENTE AL ESCENARIO', zoneType: 'numbered', capacity: 48, level: 'Nivel 1 · Fan Zone VIP', levelStyle: 'platea', sector: 'field', curve: 0, rotate: 0, offsetX: 0, offsetY: 0, price: 180, start: 49, end: 96, cols: 12, span: 6, badgeColor: '#ec4899' },
      { id: 'fz-parter-a', name: 'PARTER VIP OESTE', tag: 'BUTACAS NUMERADAS', zoneType: 'numbered', capacity: 60, level: 'Nivel 2 · Parter', levelStyle: 'palcos', sector: 'field', curve: 0, rotate: 0, offsetX: 0, offsetY: 0, price: 120, start: 97, end: 156, cols: 12, span: 6, badgeColor: '#ef4444' },
      { id: 'fz-parter-b', name: 'PARTER VIP ESTE', tag: 'BUTACAS NUMERADAS', zoneType: 'numbered', capacity: 60, level: 'Nivel 2 · Parter', levelStyle: 'palcos', sector: 'field', curve: 0, rotate: 0, offsetX: 0, offsetY: 0, price: 120, start: 157, end: 216, cols: 12, span: 6, badgeColor: '#f97316' },
      { id: 'fz-lat-izq', name: 'TRIBUNA LATERAL OESTE', tag: 'VISIÓN ANGULAR', zoneType: 'numbered', capacity: 80, level: 'Tribunas Laterales', levelStyle: 'palcos', sector: 'west', curve: 22, rotate: 0, offsetX: 0, offsetY: 0, price: 90, start: 217, end: 296, cols: 20, span: 3, badgeColor: '#10b981' },
      { id: 'fz-lat-der', name: 'TRIBUNA LATERAL ESTE', tag: 'VISIÓN ANGULAR', zoneType: 'numbered', capacity: 80, level: 'Tribunas Laterales', levelStyle: 'palcos', sector: 'east', curve: 22, rotate: 0, offsetX: 0, offsetY: 0, price: 90, start: 297, end: 376, cols: 20, span: 3, badgeColor: '#10b981' },
      { id: 'fz-econ',    name: 'EXPLANADA GENERAL (DE PIE)', tag: 'ADMISIÓN GENERAL · CUPOS', zoneType: 'general', capacity: 2500, level: 'Nivel 3 · Explanada General', levelStyle: 'mezzanine', sector: 'south', curve: 22, rotate: 0, offsetX: 0, offsetY: 0, price: 65, start: 0, end: 0, cols: 30, span: 12, badgeColor: '#06b6d4' }
    ]
  },

  // 6. Congreso / Auditorio (Diseño Rectangular por Bloques — Butacas Directas)
  auditorium: {
    venueLayout: 'congress',
    scaleMode: 'direct',
    stageLabel: 'PODIO Y PANTALLA PANORÁMICA',
    stagePosition: 'top',
    stageShape: 'rect',
    stadiumStageMode: 'north-end',
    zones: [
      { id: 'au-dir', name: 'DIRECTIVOS Y PONENTES', tag: 'ZONA FRONTAL · FILAS 1-4', zoneType: 'numbered', capacity: 72, level: 'Nivel 1 · Zona Frontal', levelStyle: 'platea', sector: 'field', curve: 0, rotate: 0, offsetX: 0, offsetY: 0, price: 0, start: 1, end: 72, cols: 18, span: 12, badgeColor: '#1e3a8a' },
      { id: 'au-inv', name: 'DELEGADOS E INVITADOS', tag: 'SALA GENERAL · FILAS 5-12', zoneType: 'numbered', capacity: 168, level: 'Nivel 2 · Sala General', levelStyle: 'mezzanine', sector: 'south', curve: 0, rotate: 0, offsetX: 0, offsetY: 0, price: 50, start: 73, end: 240, cols: 28, span: 12, badgeColor: '#0f766e' }
    ]
  }
};

export const DEFAULT_EVENT_CONFIG = {
  title: 'Sinfónica de Chiclayo',
  subtitle: 'SISTEMA DE GESTIÓN Y RESERVA DE BUTACAS',
  mapHeading: 'DISTRIBUCIÓN DE BUTACAS',
  venueLayout: 'stadium',
  scaleMode: 'macro',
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
  zones: JSON.parse(JSON.stringify(VENUE_TEMPLATES.coliseum_360.zones))
};

function normalizeZones(rawZones) {
  if (Array.isArray(rawZones) && rawZones.length > 0) {
    return rawZones.map((z, idx) => {
      const zoneType = z.zoneType === 'general' ? 'general' : 'numbered';
      const start = Number(z.start || 1);
      const end = Number(z.end || 1);
      const computedCap = zoneType === 'general'
        ? Math.max(1, Number(z.capacity || 500))
        : Math.max(1, end - start + 1);

      return {
        id: z.id || `zone-${idx + 1}`,
        name: z.name || `ZONA ${idx + 1}`,
        tag: z.tag || '',
        zoneType,
        capacity: computedCap,
        level: z.level || 'Nivel 1 · Principal',
        levelStyle: z.levelStyle || 'platea',
        sector: z.sector || 'field',
        curve: Number(z.curve ?? 0),
        rotate: Number(z.rotate ?? 0),
        offsetX: Number(z.offsetX ?? 0),
        offsetY: Number(z.offsetY ?? 0),
        price: Number(z.price || 0),
        start,
        end,
        cols: Number(z.cols || 12),
        span: Number(z.span || 4),
        badgeColor: z.badgeColor || '#1e3a8a'
      };
    });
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
  gaSold: {},
  gaHolds: {},
  integrantsList: [],
  operatorSelectedSeats: new Set(),
  highlightedIntegrantSeats: new Set(),
  currentHighlightedIntegrantId: null,
  editingIntegrantId: null,
  currentUserRole: 'guest',
  isZoneDragMode: false,
  selectedZoneIdForLiveEdit: null,
  activeDrilldownZoneId: null
};

/**
 * Regla de Navegación:
 * - Teatros, Salas Sinfónicas y Auditorios ('theater', 'orchestra_hall', 'congress') -> Siempre vista rectangular directa de butacas.
 * - Estadios, Coliseos, Conciertos y recintos masivos -> Navegación Jerárquica con Drill-Down (a menos que se fuerce 'direct').
 */
export function isMacroDrilldownActive() {
  const layout = state.eventConfig.venueLayout || 'stadium';
  if (isTheaterOrAuditoriumLayout(layout)) {
    return false;
  }

  const mode = state.eventConfig.scaleMode || 'auto';
  if (mode === 'direct') return false;
  return true; // 'macro' o 'auto' en estadios, coliseos y conciertos activa la navegación jerárquica
}

export function getSeatPrice(seatNum) {
  const num = Number(seatNum);
  for (const zone of (state.eventConfig.zones || [])) {
    if (zone.zoneType !== 'general' && num >= zone.start && num <= zone.end) {
      return Number(zone.price || 0);
    }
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
            seats: { [s]: { status: 'disponible', clientName: '', clientPhone: '', notes: '', heldBy: '', holdExpiresAt: 0, updatedAt: now } }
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
    seatsUpdate[seatNum] = { status: seatStatus, clientName: name, clientPhone: dni, notes: '', heldBy: '', holdExpiresAt: 0, updatedAt: now };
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
      seatsUpdate[s] = { status: 'disponible', clientName: '', clientPhone: '', notes: '', heldBy: '', holdExpiresAt: 0, updatedAt: now };
    });
    batch.set(seatsDocRef, { seats: seatsUpdate }, { merge: true });
  }
  batch.delete(integrantDocRef);
  await batch.commit();
}

export async function resetAllData() {
  const seatsDocRef = doc(db, 'artifacts', appId, 'public', 'data', 'tickets', 'seating_map');
  const batch = writeBatch(db);
  batch.set(seatsDocRef, { seats: {}, gaSold: {}, gaHolds: {} });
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
  batch.set(seatsDocRef, {
    seats: backupData.seats,
    gaSold: backupData.gaSold || {},
    gaHolds: {}
  });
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
    if (docSnap.exists()) {
      const data = docSnap.data();
      state.seatsData = data.seats || {};
      state.gaSold = data.gaSold || {};
      state.gaHolds = data.gaHolds || {};
    } else {
      state.seatsData = {};
      state.gaSold = {};
      state.gaHolds = {};
    }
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