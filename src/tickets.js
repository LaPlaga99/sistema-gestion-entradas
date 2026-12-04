import { jsPDF } from 'jspdf';
import { state } from './firebase.js';

/**
 * Genera un código QR visual determinístico en Canvas (sin dependencias externas)
 * basado en el código único de validación de la entrada.
 */
function drawTicketQRCodeToCanvas(canvas, payloadText) {
  const ctx = canvas.getContext('2d');
  const size = canvas.width;
  const modules = 25;
  const cell = size / modules;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, size);

  // Hash determinístico simple del payload para patrón visual único por ticket
  let hash = 2166136261;
  for (let i = 0; i < payloadText.length; i++) {
    hash ^= payloadText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  const drawFinder = (gx, gy) => {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(gx * cell, gy * cell, 7 * cell, 7 * cell);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect((gx + 1) * cell, (gy + 1) * cell, 5 * cell, 5 * cell);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect((gx + 2) * cell, (gy + 2) * cell, 3 * cell, 3 * cell);
  };

  drawFinder(1, 1);
  drawFinder(modules - 8, 1);
  drawFinder(1, modules - 8);

  ctx.fillStyle = '#0f172a';
  let seed = Math.abs(hash) || 1234567;
  for (let r = 1; r < modules - 1; r++) {
    for (let c = 1; c < modules - 1; c++) {
      const inTopLeft = r < 9 && c < 9;
      const inTopRight = r < 9 && c > modules - 10;
      const inBottomLeft = r > modules - 10 && c < 9;
      if (inTopLeft || inTopRight || inBottomLeft) continue;

      seed = (seed * 1664525 + 1013904223) % 4294967296;
      if ((seed & 3) === 0 || (seed & 7) === 1) {
        ctx.fillRect(c * cell, r * cell, cell * 0.92, cell * 0.92);
      }
    }
  }
}

/**
 * Construye los tickets individuales a partir de una orden confirmada
 */
export function buildTicketsFromOrder(order) {
  const tickets = [];
  const baseCode = order.orderCode || `ORD-${Date.now().toString(36).toUpperCase()}`;

  (order.seats || []).forEach((s, idx) => {
    const ticketCode = `${baseCode}-B${s.seatNum}`;
    tickets.push({
      ticketCode,
      orderCode: baseCode,
      eventTitle: state.eventConfig.title,
      buyerName: order.buyerName,
      buyerDni: order.buyerDni,
      zoneName: s.zoneName,
      localityLabel: `BUTACA NUMERADA #${s.seatNum}`,
      price: Number(s.price || 0),
      issuedAt: order.paidAt || new Date().toISOString(),
      qrPayload: `${ticketCode}|${order.buyerDni}|SEAT:${s.seatNum}`
    });
  });

  (order.generalAdmission || []).forEach((ga) => {
    for (let q = 1; q <= Number(ga.qty || 0); q++) {
      const ticketCode = `${baseCode}-GA-${ga.zoneId.slice(0, 4).toUpperCase()}-${q}`;
      tickets.push({
        ticketCode,
        orderCode: baseCode,
        eventTitle: state.eventConfig.title,
        buyerName: order.buyerName,
        buyerDni: order.buyerDni,
        zoneName: ga.zoneName,
        localityLabel: `ADMISIÓN GENERAL (${q} de ${ga.qty})`,
        price: Number(ga.unitPrice || 0),
        issuedAt: order.paidAt || new Date().toISOString(),
        qrPayload: `${ticketCode}|${order.buyerDni}|GA:${ga.zoneId}`
      });
    }
  });

  return tickets;
}

/**
 * Descarga un PDF multipágina con todas las entradas digitales y su código QR
 */
export function downloadOrderTicketsPDF(order) {
  const tickets = buildTicketsFromOrder(order);
  if (tickets.length === 0) return;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const accent = state.eventConfig.theme?.accentColor || '#1e3a8a';

  tickets.forEach((tk, index) => {
    if (index > 0) doc.addPage();

    // Marco principal del E-Ticket
    doc.setDrawColor(203, 213, 225);
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(15, 18, 180, 115, 5, 5, 'FD');

    // Cabecera corporativa
    doc.setFillColor(accent);
    doc.roundedRect(15, 18, 180, 24, 5, 5, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text(tk.eventTitle.toUpperCase(), 22, 30);
    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'normal');
    doc.text(`E-TICKET OFICIAL · ORDEN ${tk.orderCode}`, 22, 36);

    // Datos de la localidad
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text(tk.zoneName, 22, 53);

    doc.setFontSize(15);
    doc.setTextColor(30, 58, 138);
    doc.text(tk.localityLabel, 22, 62);

    doc.setTextColor(51, 65, 85);
    doc.setFontSize(9.5);
    doc.setFont('helvetica', 'normal');
    doc.text(`Titular: ${tk.buyerName}`, 22, 74);
    doc.text(`Documento (DNI/CE): ${tk.buyerDni}`, 22, 81);
    doc.text(`Valor Pagado: S/ ${tk.price.toFixed(2)}`, 22, 88);
    doc.text(`Código de Control: ${tk.ticketCode}`, 22, 95);

    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text('Presenta este código QR en la puerta de ingreso junto con tu documento.', 22, 116);
    doc.text('Entrada única e intransferible una vez escaneada en control de acceso.', 22, 121);

    // Generar QR en canvas temporal e insertarlo al PDF
    const qrCanvas = document.createElement('canvas');
    qrCanvas.width = 220;
    qrCanvas.height = 220;
    drawTicketQRCodeToCanvas(qrCanvas, tk.qrPayload);
    const qrDataUrl = qrCanvas.toDataURL('image/png');

    doc.setFillColor(255, 255, 255);
    doc.roundedRect(138, 48, 48, 48, 3, 3, 'F');
    doc.addImage(qrDataUrl, 'PNG', 141, 51, 42, 42);

    doc.setFontSize(7.5);
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.text(tk.ticketCode, 162, 102, { align: 'center' });
  });

  doc.save(`Entradas_${order.orderCode}.pdf`);
}

/**
 * Renderiza la vista previa visual del QR dentro del modal de confirmación
 */
export function renderTicketQRIntoElement(canvasEl, payloadText) {
  if (!canvasEl) return;
  drawTicketQRCodeToCanvas(canvasEl, payloadText);
}