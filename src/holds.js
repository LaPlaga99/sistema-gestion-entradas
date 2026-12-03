import { doc, runTransaction } from 'firebase/firestore';
import { db, appId, state } from './firebase.js';

export const HOLD_DURATION_MS = 10 * 60 * 1000; // 10 minutos de retención temporal

/**
 * Genera o recupera un ID único de sesión para el comprador actual
 */
export function getBuyerSessionId() {
  let sid = sessionStorage.getItem('venue_buyer_session_id');
  if (!sid) {
    sid = `sess_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
    sessionStorage.setItem('venue_buyer_session_id', sid);
  }
  return sid;
}

/**
 * Verifica si un asiento tiene una retención temporal vigente (no expirada)
 */
export function isSeatHoldActive(seatObj, now = Date.now()) {
  if (!seatObj || seatObj.status !== 'held') return false;
  const exp = Number(seatObj.holdExpiresAt || 0);
  return exp > now;
}

/**
 * Calcula cuántos cupos retenidos temporalmente siguen vigentes en una zona de Admisión General
 */
export function getActiveGAHeldCount(zoneId, now = Date.now()) {
  const holdsMap = state.gaHolds?.[zoneId] || {};
  let total = 0;
  for (const h of Object.values(holdsMap)) {
    if (Number(h.expiresAt || 0) > now) {
      total += Number(h.qty || 0);
    }
  }
  return total;
}

/**
 * Calcula la disponibilidad real de una zona (Numerada o Admisión General)
 */
export function getZoneAvailabilityStats(zone, now = Date.now()) {
  const sessionId = getBuyerSessionId();

  if (zone.zoneType === 'general') {
    const capacity = Math.max(0, Number(zone.capacity || 0));
    const sold = Math.max(0, Number(state.gaSold?.[zone.id] || 0));
    const heldOthers = Object.entries(state.gaHolds?.[zone.id] || {}).reduce((acc, [sid, h]) => {
      if (sid !== sessionId && Number(h.expiresAt || 0) > now) {
        return acc + Number(h.qty || 0);
      }
      return acc;
    }, 0);
    const myHeld = Number(state.gaHolds?.[zone.id]?.[sessionId]?.expiresAt || 0) > now
      ? Number(state.gaHolds[zone.id][sessionId].qty || 0)
      : 0;

    const available = Math.max(0, capacity - sold - heldOthers - myHeld);
    return { capacity, sold, heldOthers, myHeld, available };
  }

  // Zona Numerada
  let capacity = 0;
  let sold = 0;
  let heldOthers = 0;
  let myHeld = 0;

  for (let i = Number(zone.start); i <= Number(zone.end); i++) {
    capacity++;
    const s = state.seatsData[i];
    if (!s) continue;
    if (s.status === 'reservado' || s.status === 'asignado') {
      sold++;
    } else if (isSeatHoldActive(s, now)) {
      if (s.heldBy === sessionId) myHeld++;
      else heldOthers++;
    }
  }

  const available = Math.max(0, capacity - sold - heldOthers - myHeld);
  return { capacity, sold, heldOthers, myHeld, available };
}

/**
 * Retiene o libera una butaca numerada mediante Transacción Atómica en Firestore
 */
export async function toggleSeatTemporaryHold(seatNum, zone) {
  const seatsDocRef = doc(db, 'artifacts', appId, 'public', 'data', 'tickets', 'seating_map');
  const sessionId = getBuyerSessionId();
  const now = Date.now();
  const expiresAt = now + HOLD_DURATION_MS;

  return await runTransaction(db, async (tx) => {
    const snap = await tx.get(seatsDocRef);
    const currentSeats = snap.exists() ? (snap.data().seats || {}) : {};
    const existing = currentSeats[seatNum];

    // Si ya es mía y está retenida, la libero
    if (existing && isSeatHoldActive(existing, now) && existing.heldBy === sessionId) {
      tx.set(seatsDocRef, {
        seats: {
          [seatNum]: {
            status: 'disponible',
            heldBy: '',
            holdExpiresAt: 0,
            updatedAt: new Date(now).toISOString()
          }
        }
      }, { merge: true });
      return { action: 'released', seatNum };
    }

    // Validar que no esté ocupada ni retenida por otro comprador
    if (existing) {
      if (existing.status === 'reservado' || existing.status === 'asignado') {
        throw new Error(`La butaca #${seatNum} ya no está disponible.`);
      }
      if (isSeatHoldActive(existing, now) && existing.heldBy !== sessionId) {
        throw new Error(`La butaca #${seatNum} está siendo reservada por otro usuario en este momento.`);
      }
    }

    tx.set(seatsDocRef, {
      seats: {
        [seatNum]: {
          status: 'held',
          heldBy: sessionId,
          holdExpiresAt: expiresAt,
          zoneId: zone.id,
          updatedAt: new Date(now).toISOString()
        }
      }
    }, { merge: true });

    return { action: 'held', seatNum, expiresAt };
  });
}

/**
 * Actualiza la cantidad retenida en una zona de Admisión General (Stock) de forma atómica
 */
export async function setGeneralAdmissionHold(zone, desiredQty) {
  const seatsDocRef = doc(db, 'artifacts', appId, 'public', 'data', 'tickets', 'seating_map');
  const sessionId = getBuyerSessionId();
  const now = Date.now();
  const expiresAt = now + HOLD_DURATION_MS;
  const cleanQty = Math.max(0, Math.min(20, Math.floor(Number(desiredQty || 0))));

  return await runTransaction(db, async (tx) => {
    const snap = await tx.get(seatsDocRef);
    const data = snap.exists() ? snap.data() : {};
    const gaSold = Number(data.gaSold?.[zone.id] || 0);
    const zoneHolds = data.gaHolds?.[zone.id] || {};

    let heldByOthers = 0;
    for (const [sid, h] of Object.entries(zoneHolds)) {
      if (sid !== sessionId && Number(h.expiresAt || 0) > now) {
        heldByOthers += Number(h.qty || 0);
      }
    }

    const maxAvailableForMe = Math.max(0, Number(zone.capacity || 0) - gaSold - heldByOthers);
    if (cleanQty > maxAvailableForMe) {
      throw new Error(`Solo quedan ${maxAvailableForMe} entradas disponibles en ${zone.name}.`);
    }

    tx.set(seatsDocRef, {
      gaHolds: {
        [zone.id]: {
          [sessionId]: {
            qty: cleanQty,
            expiresAt: cleanQty > 0 ? expiresAt : 0,
            zoneName: zone.name,
            unitPrice: Number(zone.price || 0)
          }
        }
      }
    }, { merge: true });

    return { qty: cleanQty, expiresAt };
  });
}

/**
 * Libera todas las retenciones temporales del comprador actual
 */
export async function releaseAllMyHolds() {
  const seatsDocRef = doc(db, 'artifacts', appId, 'public', 'data', 'tickets', 'seating_map');
  const sessionId = getBuyerSessionId();
  const now = Date.now();

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(seatsDocRef);
    if (!snap.exists()) return;
    const data = snap.data();
    const seats = data.seats || {};
    const gaHolds = data.gaHolds || {};

    const seatsPatch = {};
    for (const [sNum, sObj] of Object.entries(seats)) {
      if (sObj && sObj.status === 'held' && sObj.heldBy === sessionId) {
        seatsPatch[sNum] = {
          status: 'disponible',
          heldBy: '',
          holdExpiresAt: 0,
          updatedAt: new Date(now).toISOString()
        };
      }
    }

    const gaPatch = {};
    for (const [zId, zMap] of Object.entries(gaHolds)) {
      if (zMap && zMap[sessionId]) {
        gaPatch[zId] = {
          [sessionId]: { qty: 0, expiresAt: 0 }
        };
      }
    }

    tx.set(seatsDocRef, { seats: seatsPatch, gaHolds: gaPatch }, { merge: true });
  });
}

/**
 * Construye el resumen activo del carrito retenido por este navegador
 */
export function getMyActiveCartSummary(now = Date.now()) {
  const sessionId = getBuyerSessionId();
  const heldSeats = [];
  let earliestExpiry = Infinity;

  for (const [seatNumStr, sObj] of Object.entries(state.seatsData || {})) {
    if (isSeatHoldActive(sObj, now) && sObj.heldBy === sessionId) {
      const seatNum = Number(seatNumStr);
      const zone = (state.eventConfig.zones || []).find(z => z.zoneType !== 'general' && seatNum >= z.start && seatNum <= z.end);
      heldSeats.push({
        seatNum,
        zoneId: zone?.id || '',
        zoneName: zone?.name || 'Butaca',
        price: Number(zone?.price || 0)
      });
      earliestExpiry = Math.min(earliestExpiry, Number(sObj.holdExpiresAt));
    }
  }

  heldSeats.sort((a, b) => a.seatNum - b.seatNum);

  const heldGA = [];
  for (const zone of (state.eventConfig.zones || [])) {
    if (zone.zoneType !== 'general') continue;
    const h = state.gaHolds?.[zone.id]?.[sessionId];
    if (h && Number(h.qty || 0) > 0 && Number(h.expiresAt || 0) > now) {
      heldGA.push({
        zoneId: zone.id,
        zoneName: zone.name,
        qty: Number(h.qty),
        unitPrice: Number(zone.price || 0),
        subtotal: Number(h.qty) * Number(zone.price || 0)
      });
      earliestExpiry = Math.min(earliestExpiry, Number(h.expiresAt));
    }
  }

  const totalItems = heldSeats.length + heldGA.reduce((acc, g) => acc + g.qty, 0);
  const totalAmount = heldSeats.reduce((acc, s) => acc + s.price, 0) + heldGA.reduce((acc, g) => acc + g.subtotal, 0);
  const remainingMs = earliestExpiry === Infinity ? 0 : Math.max(0, earliestExpiry - now);

  return {
    sessionId,
    heldSeats,
    heldGA,
    totalItems,
    totalAmount,
    remainingMs,
    expiresAt: earliestExpiry === Infinity ? 0 : earliestExpiry
  };
}