import { doc, collection, runTransaction, query, where, getDocs } from 'firebase/firestore';
import { db, appId, state } from './firebase.js';
import { getBuyerSessionId, isSeatHoldActive, getMyActiveCartSummary } from './holds.js';
import { buildTicketsFromOrder, downloadOrderTicketsPDF, renderTicketQRIntoElement } from './tickets.js';
import { showToast, refreshIcons, updateHoldCartBarUI, renderAllGrids, updateKPIs } from './ui.js';

let lastConfirmedOrder = null;

export function getPaymentGatewayConfig() {
  const pg = state.eventConfig.paymentGateway || {};
  return {
    provider: pg.provider || 'sandbox',
    publicKey: pg.publicKey || '',
    yapePhone: pg.yapePhone || '999 888 777',
    yapeHolder: pg.yapeHolder || state.eventConfig.title || 'Recaudación Oficial',
    currency: pg.currency || 'PEN'
  };
}

/**
 * Validaciones de identidad del comprador antes de procesar el cobro
 */
function validateBuyerForm({ buyerName, buyerDni, buyerEmail, buyerPhone, acceptedTerms }) {
  if (!buyerName || buyerName.length < 4 || !buyerName.includes(' ')) {
    return 'Ingresa tus nombres y apellidos completos.';
  }
  const cleanDni = buyerDni.replace(/\s+/g, '');
  if (!/^[A-Za-z0-9]{8,12}$/.test(cleanDni)) {
    return 'Ingresa un DNI (8 dígitos) o CE/Pasaporte válido.';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(buyerEmail)) {
    return 'Ingresa un correo electrónico válido para recibir tus entradas.';
  }
  const cleanPhone = buyerPhone.replace(/\D/g, '');
  if (cleanPhone.length < 9) {
    return 'Ingresa un número de celular válido de al menos 9 dígitos.';
  }
  if (!acceptedTerms) {
    return 'Debes aceptar los términos y condiciones de compra para continuar.';
  }
  return null;
}

/**
 * Ejecuta la transacción atómica desde Vista Pública:
 * Convierte 'held' -> 'reservado' en seating_map y crea la orden en 'orders'
 * (No toca 'integrants' para no chocar con permisos exclusivos de Staff).
 */
async function finalizeAtomicOrderTransaction({ buyerName, buyerDni, buyerEmail, buyerPhone, paymentMethod, paymentRef }) {
  const seatsDocRef = doc(db, 'artifacts', appId, 'public', 'data', 'tickets', 'seating_map');
  const orderDocRef = doc(collection(db, 'artifacts', appId, 'public', 'data', 'orders'));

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
      throw new Error('Tu retención temporal expiró antes de confirmar el pago. Selecciona nuevamente tus localidades.');
    }

    confirmedSeats.sort((a, b) => a.seatNum - b.seatNum);

    const orderPayload = {
      orderCode,
      eventTitle: state.eventConfig.title,
      buyerName,
      buyerDni: buyerDni.toUpperCase(),
      buyerEmail: buyerEmail.toLowerCase(),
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

    tx.set(orderDocRef, orderPayload);
    tx.set(seatsDocRef, {
      seats: seatsPatch,
      gaSold: gaSoldPatch,
      gaHolds: gaHoldsPatch
    }, { merge: true });

    return orderPayload;
  });
}

function renderConfirmedOrderTickets(order) {
  lastConfirmedOrder = order;

  // Guardar referencia en localStorage para acceso rápido del comprador
  try {
    const saved = JSON.parse(localStorage.getItem('my_purchased_orders') || '[]');
    saved.unshift(order);
    localStorage.setItem('my_purchased_orders', JSON.stringify(saved.slice(0, 10)));
  } catch {}

  document.getElementById('checkout-step-form').classList.add('hidden');
  document.getElementById('checkout-step-success').classList.remove('hidden');

  document.getElementById('success-order-code').innerText = order.orderCode;
  document.getElementById('success-buyer-summary').innerText = `${order.buyerName} (DNI: ${order.buyerDni}) · ${order.buyerEmail}`;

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

  refreshIcons();
}

export function openCheckoutModal() {
  const summary = getMyActiveCartSummary(Date.now());
  if (summary.totalItems <= 0) {
    showToast('Selecciona al menos una localidad en el mapa antes de continuar al pago.', 'warning');
    return;
  }

  const modal = document.getElementById('checkout-modal');
  if (!modal) return;

  document.getElementById('checkout-step-form').classList.remove('hidden');
  document.getElementById('checkout-step-success').classList.add('hidden');

  const pg = getPaymentGatewayConfig();
  document.getElementById('yape-dest-phone').innerText = pg.yapePhone;
  document.getElementById('yape-dest-holder').innerText = pg.yapeHolder;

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
 * Consulta y descarga entradas compradas anteriormente usando DNI del comprador
 */
export async function lookupOrdersByBuyerDni(dniInput) {
  const cleanDni = (dniInput || '').trim().toUpperCase();
  if (!cleanDni) throw new Error('Ingresa el DNI con el que realizaste la compra.');

  const ordersRef = collection(db, 'artifacts', appId, 'public', 'data', 'orders');
  const q = query(ordersRef, where('buyerDni', '==', cleanDni));
  const snap = await getDocs(q);

  const results = [];
  snap.forEach(d => results.push({ id: d.id, ...d.data() }));
  results.sort((a, b) => String(b.paidAt || '').localeCompare(String(a.paidAt || '')));
  return results;
}

export function initCheckoutListeners() {
  const modal = document.getElementById('checkout-modal');
  if (!modal) return;

  document.getElementById('btn-close-checkout')?.addEventListener('click', closeCheckoutModal);
  document.getElementById('btn-finish-success-modal')?.addEventListener('click', closeCheckoutModal);

  const methodRadios = document.querySelectorAll('input[name="checkout-pay-method"]');
  const syncPaymentMethodPanels = () => {
    const selected = document.querySelector('input[name="checkout-pay-method"]:checked')?.value || 'card';
    document.getElementById('pay-panel-card')?.classList.toggle('hidden', selected !== 'card');
    document.getElementById('pay-panel-yape')?.classList.toggle('hidden', selected !== 'yape');
    document.getElementById('pay-panel-gateway')?.classList.toggle('hidden', selected !== 'gateway');
  };
  methodRadios.forEach(r => r.addEventListener('change', syncPaymentMethodPanels));
  syncPaymentMethodPanels();

  document.getElementById('pay-card-number')?.addEventListener('input', (e) => {
    const digits = e.target.value.replace(/\D/g, '').slice(0, 16);
    e.target.value = digits.replace(/(.{4})/g, '$1 ').trim();
  });

  document.getElementById('pay-card-exp')?.addEventListener('input', (e) => {
    let digits = e.target.value.replace(/\D/g, '').slice(0, 4);
    if (digits.length >= 3) digits = `${digits.slice(0, 2)}/${digits.slice(2)}`;
    e.target.value = digits;
  });

  document.getElementById('checkout-payment-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();

    const buyerName = document.getElementById('chk-buyer-name').value.trim();
    const buyerDni = document.getElementById('chk-buyer-dni').value.trim();
    const buyerEmail = document.getElementById('chk-buyer-email').value.trim();
    const buyerPhone = document.getElementById('chk-buyer-phone').value.trim();
    const acceptedTerms = Boolean(document.getElementById('chk-accept-terms')?.checked);
    const paymentMethod = document.querySelector('input[name="checkout-pay-method"]:checked')?.value || 'card';

    const validationError = validateBuyerForm({ buyerName, buyerDni, buyerEmail, buyerPhone, acceptedTerms });
    if (validationError) {
      showToast(validationError, 'warning');
      return;
    }

    let paymentRef = '';
    if (paymentMethod === 'card') {
      const cardNum = document.getElementById('pay-card-number').value.replace(/\s+/g, '');
      const cardExp = document.getElementById('pay-card-exp').value.trim();
      const cardCvv = document.getElementById('pay-card-cvv').value.trim();
      if (cardNum.length < 13 || cardExp.length < 5 || cardCvv.length < 3) {
        showToast('Verifica los datos de la tarjeta (número, MM/AA y CVV).', 'warning');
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
      btnPay.innerHTML = `<span class="animate-pulse">Validando pago y emitiendo tickets...</span>`;

      await new Promise(res => setTimeout(res, 850));

      const order = await finalizeAtomicOrderTransaction({
        buyerName,
        buyerDni,
        buyerEmail,
        buyerPhone,
        paymentMethod,
        paymentRef
      });

      renderConfirmedOrderTickets(order);
      updateHoldCartBarUI();
      renderAllGrids();
      updateKPIs();
      showToast(`¡Compra exitosa! Orden ${order.orderCode} confirmada.`, 'success');
    } catch (err) {
      showToast(err.message || 'No se pudo procesar la compra.', 'error');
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

  // Modal "Mis Entradas" para re-descarga pública por DNI
  const myTicketsModal = document.getElementById('my-tickets-modal');
  document.getElementById('btn-open-my-tickets')?.addEventListener('click', () => {
    myTicketsModal?.classList.remove('hidden');
    refreshIcons();
  });
  document.getElementById('btn-close-my-tickets')?.addEventListener('click', () => {
    myTicketsModal?.classList.add('hidden');
  });

  document.getElementById('my-tickets-lookup-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const dni = document.getElementById('lookup-buyer-dni').value;
    const resultsBox = document.getElementById('my-tickets-results');
    resultsBox.innerHTML = '<p class="text-xs opacity-70">Buscando entradas...</p>';

    try {
      const orders = await lookupOrdersByBuyerDni(dni);
      if (orders.length === 0) {
        resultsBox.innerHTML = '<p class="text-xs text-amber-600 font-semibold">No se encontraron compras registradas con ese documento.</p>';
        return;
      }

      resultsBox.innerHTML = '';
      orders.forEach(ord => {
        const item = document.createElement('div');
        item.className = 'p-3 rounded-xl border border-slate-300/70 bg-slate-500/5 flex items-center justify-between gap-3 text-xs';
        const seatCount = (ord.seats || []).length + (ord.generalAdmission || []).reduce((a, g) => a + Number(g.qty || 0), 0);
        item.innerHTML = `
          <div>
            <div class="font-extrabold text-blue-600">${ord.orderCode} · ${ord.eventTitle || ''}</div>
            <div class="font-semibold mt-0.5">${ord.buyerName} · ${seatCount} entrada(s) · S/ ${Number(ord.totalAmount || 0).toFixed(2)}</div>
          </div>
          <button type="button" class="btn-reprint-order brand-btn-primary px-3 py-2 rounded-lg font-bold text-[11px] shrink-0">Descargar PDF</button>
        `;
        item.querySelector('.btn-reprint-order').addEventListener('click', () => downloadOrderTicketsPDF(ord));
        resultsBox.appendChild(item);
      });
    } catch (err) {
      resultsBox.innerHTML = `<p class="text-xs text-rose-600 font-semibold">${err.message}</p>`;
    }
  });
}