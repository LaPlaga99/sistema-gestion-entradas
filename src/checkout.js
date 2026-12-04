import { doc, collection, runTransaction } from 'firebase/firestore';
import { db, appId, state } from './firebase.js';
import { getBuyerSessionId, isSeatHoldActive, getMyActiveCartSummary } from './holds.js';
import { buildTicketsFromOrder, downloadOrderTicketsPDF, renderTicketQRIntoElement } from './tickets.js';
import { showToast, refreshIcons, updateHoldCartBarUI, renderAllGrids, updateKPIs } from './ui.js';

let lastConfirmedOrder = null;

/**
 * Configuración de Pasarela de Pago (Editable desde Config o por defecto Sandbox listo para pruebas)
 */
export function getPaymentGatewayConfig() {
  const pg = state.eventConfig.paymentGateway || {};
  return {
    provider: pg.provider || 'sandbox', // 'sandbox' | 'culqi' | 'mercadopago' | 'yape_plin'
    publicKey: pg.publicKey || '',
    yapePhone: pg.yapePhone || '999 888 777',
    yapeHolder: pg.yapeHolder || state.eventConfig.title || 'Recaudación Oficial',
    currency: pg.currency || 'PEN'
  };
}

/**
 * Ejecuta la transacción atómica que convierte las localidades retenidas ('held')
 * en entradas vendidas ('reservado'), actualiza el stock GA y registra la orden pagada.
 */
async function finalizeAtomicOrderTransaction({ buyerName, buyerDni, buyerEmail, buyerPhone, paymentMethod, paymentRef }) {
  const seatsDocRef = doc(db, 'artifacts', appId, 'public', 'data', 'tickets', 'seating_map');
  const orderDocRef = doc(collection(db, 'artifacts', appId, 'public', 'data', 'orders'));
  const integrantDocRef = doc(collection(db, 'artifacts', appId, 'public', 'data', 'integrants'));

  const sessionId = getBuyerSessionId();
  const now = Date.now();
  const isoNow = new Date(now).toISOString();
  const orderCode = `TK-${new Date().getFullYear()}-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;

  return await runTransaction(db, async (tx) => {
    const snap = await tx.get(seatsDocRef);
    if (!snap.exists()) {
      throw new Error('No se encontró el mapa de localidades activo.');
    }

    const data = snap.data();
    const currentSeats = data.seats || {};
    const currentGaSold = data.gaSold || {};
    const currentGaHolds = data.gaHolds || {};

    const confirmedSeats = [];
    const seatsPatch = {};
    let totalAmount = 0;

    // 1. Validar y confirmar butacas numeradas retenidas por esta sesión
    for (const [seatNumStr, sObj] of Object.entries(currentSeats)) {
      if (isSeatHoldActive(sObj, now) && sObj.heldBy === sessionId) {
        const seatNum = Number(seatNumStr);
        const zone = (state.eventConfig.zones || []).find(z => z.zoneType !== 'general' && seatNum >= z.start && seatNum <= z.end);
        const price = Number(zone?.price || 0);

        confirmedSeats.push({
          seatNum,
          zoneId: zone?.id || '',
          zoneName: zone?.name || 'Localidad',
          price
        });
        totalAmount += price;

        seatsPatch[seatNum] = {
          status: 'reservado',
          clientName: buyerName,
          clientPhone: `${buyerDni} · ${buyerPhone}`,
          clientEmail: buyerEmail,
          orderCode,
          paymentMethod,
          heldBy: '',
          holdExpiresAt: 0,
          updatedAt: isoNow
        };
      }
    }

    // 2. Validar y confirmar cupos de Admisión General retenidos por esta sesión
    const confirmedGA = [];
    const gaSoldPatch = {};
    const gaHoldsPatch = {};

    for (const zone of (state.eventConfig.zones || [])) {
      if (zone.zoneType !== 'general') continue;
      const myHold = currentGaHolds[zone.id]?.[sessionId];
      if (myHold && Number(myHold.qty || 0) > 0 && Number(myHold.expiresAt || 0) > now) {
        const qty = Number(myHold.qty);
        const unitPrice = Number(zone.price || 0);
        const subtotal = qty * unitPrice;

        const alreadySold = Number(currentGaSold[zone.id] || 0);
        if (alreadySold + qty > Number(zone.capacity || 0)) {
          throw new Error(`El stock de ${zone.name} ya se agotó.`);
        }

        confirmedGA.push({
          zoneId: zone.id,
          zoneName: zone.name,
          qty,
          unitPrice,
          subtotal
        });
        totalAmount += subtotal;

        gaSoldPatch[zone.id] = alreadySold + qty;
        gaHoldsPatch[zone.id] = {
          [sessionId]: { qty: 0, expiresAt: 0 }
        };
      }
    }

    if (confirmedSeats.length === 0 && confirmedGA.length === 0) {
      throw new Error('Tu retención temporal expiró antes de confirmar el pago. Vuelve a seleccionar tus localidades.');
    }

    confirmedSeats.sort((a, b) => a.seatNum - b.seatNum);

    const orderPayload = {
      orderCode,
      eventTitle: state.eventConfig.title,
      buyerName,
      buyerDni,
      buyerEmail,
      buyerPhone,
      paymentMethod,
      paymentRef: paymentRef || `PAY-${Date.now()}`,
      status: 'paid',
      currency: 'PEN',
      totalAmount,
      seats: confirmedSeats,
      generalAdmission: confirmedGA,
      paidAt: isoNow
    };

    // Guardar venta en colección 'orders'
    tx.set(orderDocRef, orderPayload);

    // Sincronizar también en 'integrants' para que aparezca en el padrón de Taquilla y Reportes PDF/CSV
    tx.set(integrantDocRef, {
      name: buyerName,
      dni: buyerDni,
      email: buyerEmail,
      phone: buyerPhone,
      seatStatus: 'reservado',
      seats: confirmedSeats.map(s => s.seatNum),
      generalAdmission: confirmedGA,
      orderCode,
      paymentMethod,
      totalAmount,
      createdAt: isoNow
    });

    // Actualizar el mapa atómicamente
    tx.set(seatsDocRef, {
      seats: seatsPatch,
      gaSold: gaSoldPatch,
      gaHolds: gaHoldsPatch
    }, { merge: true });

    return orderPayload;
  });
}

/**
 * Abre el modal de Pasarela de Pago con el carrito retenido actual
 */
export function openCheckoutModal() {
  const summary = getMyActiveCartSummary(Date.now());
  if (summary.totalItems <= 0) {
    showToast('Selecciona al menos una localidad antes de ir al pago.', 'warning');
    return;
  }

  const modal = document.getElementById('checkout-modal');
  if (!modal) return;

  // Resetear vistas internas del modal
  document.getElementById('checkout-step-form').classList.remove('hidden');
  document.getElementById('checkout-step-success').classList.add('hidden');

  const pg = getPaymentGatewayConfig();
  document.getElementById('yape-dest-phone').innerText = pg.yapePhone;
  document.getElementById('yape-dest-holder').innerText = pg.yapeHolder;

  // Renderizar desglose de localidades
  const listEl = document.getElementById('checkout-items-list');
  listEl.innerHTML = '';

  summary.heldSeats.forEach(s => {
    const row = document.createElement('div');
    row.className = 'flex items-center justify-between text-xs py-1.5 border-b border-slate-200/60';
    row.innerHTML = `
      <span><strong>Butaca #${s.seatNum}</strong> · ${s.zoneName}</span>
      <span class="font-bold">S/ ${s.price.toFixed(2)}</span>
    `;
    listEl.appendChild(row);
  });

  summary.heldGA.forEach(g => {
    const row = document.createElement('div');
    row.className = 'flex items-center justify-between text-xs py-1.5 border-b border-slate-200/60';
    row.innerHTML = `
      <span><strong>${g.qty}×</strong> ${g.zoneName} (Admisión General)</span>
      <span class="font-bold">S/ ${g.subtotal.toFixed(2)}</span>
    `;
    listEl.appendChild(row);
  });

  document.getElementById('checkout-total-display').innerText = `S/ ${summary.totalAmount.toFixed(2)}`;
  document.getElementById('btn-pay-now-amount').innerText = `S/ ${summary.totalAmount.toFixed(2)}`;

  modal.classList.remove('hidden');
  refreshIcons();
}

export function closeCheckoutModal() {
  document.getElementById('checkout-modal')?.classList.add('hidden');
}

/**
 * Inicializa todos los listeners del flujo de Checkout y Pasarela de Pagos
 */
export function initCheckoutListeners() {
  const modal = document.getElementById('checkout-modal');
  if (!modal) return;

  document.getElementById('btn-close-checkout')?.addEventListener('click', closeCheckoutModal);
  document.getElementById('btn-finish-success-modal')?.addEventListener('click', closeCheckoutModal);

  // Cambio de método de pago (Tarjeta vs Yape/Plin vs Culqi/MercadoPago)
  const methodRadios = document.querySelectorAll('input[name="checkout-pay-method"]');
  const syncPaymentMethodPanels = () => {
    const selected = document.querySelector('input[name="checkout-pay-method"]:checked')?.value || 'card';
    document.getElementById('pay-panel-card')?.classList.toggle('hidden', selected !== 'card');
    document.getElementById('pay-panel-yape')?.classList.toggle('hidden', selected !== 'yape');
    document.getElementById('pay-panel-gateway')?.classList.toggle('hidden', selected !== 'gateway');
  };
  methodRadios.forEach(r => r.addEventListener('change', syncPaymentMethodPanels));
  syncPaymentMethodPanels();

  // Formateo visual de número de tarjeta
  document.getElementById('pay-card-number')?.addEventListener('input', (e) => {
    const digits = e.target.value.replace(/\D/g, '').slice(0, 16);
    e.target.value = digits.replace(/(.{4})/g, '$1 ').trim();
  });

  // Envío y procesamiento de pago
  document.getElementById('checkout-payment-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();

    const buyerName = document.getElementById('chk-buyer-name').value.trim();
    const buyerDni = document.getElementById('chk-buyer-dni').value.trim();
    const buyerEmail = document.getElementById('chk-buyer-email').value.trim();
    const buyerPhone = document.getElementById('chk-buyer-phone').value.trim();
    const paymentMethod = document.querySelector('input[name="checkout-pay-method"]:checked')?.value || 'card';

    if (!buyerName || !buyerDni || !buyerEmail) {
      showToast('Completa tus datos personales para emitir tus entradas.', 'warning');
      return;
    }

    let paymentRef = '';
    if (paymentMethod === 'card') {
      const cardNum = document.getElementById('pay-card-number').value.replace(/\s+/g, '');
      const cardExp = document.getElementById('pay-card-exp').value.trim();
      const cardCvv = document.getElementById('pay-card-cvv').value.trim();
      if (cardNum.length < 13 || !cardExp || cardCvv.length < 3) {
        showToast('Verifica los datos de la tarjeta (número, vencimiento y CVV).', 'warning');
        return;
      }
      paymentRef = `CARD-****${cardNum.slice(-4)}`;
    } else if (paymentMethod === 'yape') {
      const opCode = document.getElementById('pay-yape-code').value.trim();
      if (opCode.length < 4) {
        showToast('Ingresa el código de operación / aprobación de Yape o Plin.', 'warning');
        return;
      }
      paymentRef = `YAPE-PLIN-${opCode}`;
    } else {
      const pg = getPaymentGatewayConfig();
      paymentRef = `GW-${pg.provider.toUpperCase()}-${Date.now().toString().slice(-6)}`;
    }

    const btnPay = document.getElementById('btn-submit-payment');
    const origHtml = btnPay.innerHTML;

    try {
      btnPay.disabled = true;
      btnPay.innerHTML = `<span class="animate-pulse">Procesando pago seguro...</span>`;

      // Simulación breve de autorización bancaria (en producción aquí se invoca Culqi.open() o tu Cloud Function)
      await new Promise(res => setTimeout(res, 900));

      const order = await finalizeAtomicOrderTransaction({
        buyerName,
        buyerDni,
        buyerEmail,
        buyerPhone,
        paymentMethod,
        paymentRef
      });

      lastConfirmedOrder = order;

      // Mostrar pantalla de éxito con E-Tickets QR
      document.getElementById('checkout-step-form').classList.add('hidden');
      document.getElementById('checkout-step-success').classList.remove('hidden');

      document.getElementById('success-order-code').innerText = order.orderCode;
      document.getElementById('success-buyer-summary').innerText = `${order.buyerName} · ${order.buyerEmail}`;

      const tickets = buildTicketsFromOrder(order);
      const ticketsGrid = document.getElementById('success-tickets-preview');
      ticketsGrid.innerHTML = '';

      tickets.forEach(tk => {
        const card = document.createElement('div');
        card.className = 'flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-900';
        card.innerHTML = `
          <div class="min-w-0">
            <div class="text-[10px] font-extrabold uppercase text-blue-700">${tk.ticketCode}</div>
            <div class="text-xs font-extrabold truncate">${tk.zoneName}</div>
            <div class="text-[11px] font-semibold text-slate-600">${tk.localityLabel}</div>
          </div>
          <canvas class="ticket-qr-canvas w-14 h-14 rounded bg-white p-1 border border-slate-200 shrink-0" width="112" height="112"></canvas>
        `;
        renderTicketQRIntoElement(card.querySelector('.ticket-qr-canvas'), tk.qrPayload);
        ticketsGrid.appendChild(card);
      });

      updateHoldCartBarUI();
      renderAllGrids();
      updateKPIs();
      refreshIcons();
      showToast(`¡Pago confirmado! Orden ${order.orderCode} emitida con éxito.`, 'success');
    } catch (err) {
      showToast(err.message || 'No se pudo completar el pago.', 'error');
    } finally {
      btnPay.disabled = false;
      btnPay.innerHTML = origHtml;
      refreshIcons();
    }
  });

  document.getElementById('btn-download-etickets-pdf')?.addEventListener('click', () => {
    if (lastConfirmedOrder) {
      downloadOrderTicketsPDF(lastConfirmedOrder);
    }
  });
}