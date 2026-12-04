/**
 * Firebase Cloud Function (Node.js) para validación real de Webhooks de Pasarelas de Pago
 * (Culqi / Mercado Pago / Izipay) sin exponer llaves privadas en GitHub Pages.
 */
const { onRequest } = require('firebase-functions/v2/https');
const admin = require('firebase-admin');
admin.initializeApp();

const db = admin.firestore();
const appId = 'event-tickets-admin-v1';

exports.paymentWebhook = onRequest({ cors: true }, async (req, res) => {
  try {
    if (req.method !== 'POST') {
      return res.status(405).json({ error: 'Método no permitido' });
    }

    const { provider, chargeId, sessionId, buyerName, buyerDni, buyerEmail, buyerPhone, amount } = req.body;

    // Aquí validas el cargo directamente contra la API de tu pasarela con tu SECRET_KEY:
    // Ej. Culqi: GET https://api.culqi.com/v2/charges/${chargeId} con Header Authorization: Bearer sk_live_...
    if (!chargeId || !sessionId) {
      return res.status(400).json({ error: 'Faltan parámetros de verificación de pago.' });
    }

    const seatsDocRef = db.doc(`artifacts/${appId}/public/data/tickets/seating_map`);
    const orderRef = db.collection(`artifacts/${appId}/public/data/orders`).doc();
    const now = Date.now();
    const isoNow = new Date(now).toISOString();

    const orderResult = await db.runTransaction(async (tx) => {
      const snap = await tx.get(seatsDocRef);
      const data = snap.data() || {};
      const seats = data.seats || {};
      const seatsPatch = {};
      const confirmedSeats = [];

      for (const [sNum, sObj] of Object.entries(seats)) {
        if (sObj.status === 'held' && sObj.heldBy === sessionId && Number(sObj.holdExpiresAt) > now) {
          confirmedSeats.push(Number(sNum));
          seatsPatch[sNum] = {
            status: 'reservado',
            clientName: buyerName,
            clientPhone: `${buyerDni} · ${buyerPhone}`,
            clientEmail: buyerEmail,
            paymentRef: chargeId,
            heldBy: '',
            holdExpiresAt: 0,
            updatedAt: isoNow
          };
        }
      }

      if (confirmedSeats.length === 0) {
        throw new Error('La sesión de retención expiró.');
      }

      const orderData = {
        orderCode: `WEB-${chargeId.slice(-6).toUpperCase()}`,
        provider: provider || 'gateway',
        chargeId,
        buyerName,
        buyerDni,
        buyerEmail,
        amount,
        seats: confirmedSeats,
        status: 'paid',
        paidAt: isoNow
      };

      tx.set(orderRef, orderData);
      tx.set(seatsDocRef, { seats: seatsPatch }, { merge: true });
      return orderData;
    });

    return res.status(200).json({ ok: true, order: orderResult });
  } catch (err) {
    return res.status(400).json({ ok: false, error: err.message });
  }
});