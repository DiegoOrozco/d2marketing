import { jsPDF } from 'jspdf';
import {
  DEFAULT_D2_OBSERVATIONS,
  ProposalRecord,
  buildShareLink,
  computeProformaTotals,
} from './api';

/** Clean B2B Costa Rica currency format compatible with jsPDF Latin-1 fonts */
function fmtPdfCRC(amount: number): string {
  const rounded = Math.round(amount * 100) / 100;
  const [intPart, decPart] = rounded.toFixed(2).split('.');
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `CRC ${formattedInt}.${decPart}`;
}

/**
 * Renders any image URL cleanly into a fixed aspect-ratio JPEG using object-fit: contain
 * so tall lanyards, square mugs, and 4:3 showcase photos NEVER stretch or distort in the PDF!
 */
async function imageUrlToContainedDataUrl(
  url: string,
  targetW = 540,
  targetH = 290
): Promise<string | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const iw = img.naturalWidth || 400;
        const ih = img.naturalHeight || 400;
        const c = document.createElement('canvas');
        c.width = targetW;
        c.height = targetH;
        const ctx = c.getContext('2d')!;
        ctx.fillStyle = '#F6F5F2';
        ctx.fillRect(0, 0, targetW, targetH);

        const pad = 12;
        const availW = targetW - pad * 2;
        const availH = targetH - pad * 2;
        const scale = Math.min(availW / iw, availH / ih);
        const dw = iw * scale;
        const dh = ih * scale;
        ctx.drawImage(img, (targetW - dw) / 2, (targetH - dh) / 2, dw, dh);
        resolve(c.toDataURL('image/jpeg', 0.92));
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

/**
 * Generates and downloads an official, multi-item D2 Marketing Group Cotización / Proforma PDF
 * with crisp typography, proper Spanish accents, non-distorted product thumbnails, and zero text overlap.
 */
export async function downloadAutomaticProformaPdf(proposal: ProposalRecord): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'letter' });
  const pageW = doc.internal.pageSize.getWidth(); // 215.9mm
  const pageH = doc.internal.pageSize.getHeight(); // 279.4mm
  const margin = 14;
  const contentW = pageW - margin * 2;

  const proforma = proposal.proforma || {
    number: `PRO-${proposal.code}`,
    validDays: 'Vigencia 15 días',
    contactPerson: proposal.clientName,
    city: 'San José',
    paymentMethod: '50% adelanto · 50% entrega',
    discountPercent: 0,
    items: [
      {
        id: 'auto-1',
        description: `${proposal.productName} (${
          proposal.technique === 'dtf' ? 'DTF HD' : 'Sublimación Full Color'
        })`,
        quantity: proposal.quantity,
        unitPrice: proposal.unitPrice,
        unitLabel: 'Unidad',
      },
    ],
    shippingCost: 0,
    includeIva: true,
    paymentTerms:
      '50% adelanto para iniciar producción (SINPE Móvil 7154-2038) · 50% contra entrega.',
    observations: DEFAULT_D2_OBSERVATIONS,
    accepted: proposal.status === 'aprobado',
  };

  const totals = computeProformaTotals(proforma, proposal.totalPrice);
  const dateStr = new Date(proposal.updatedAt || proposal.createdAt).toLocaleDateString('es-CR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  // 1. Official D2 Header Band
  doc.setFillColor(11, 12, 14);
  doc.rect(0, 0, pageW, 35, 'F');
  doc.setFillColor(255, 68, 41);
  doc.rect(0, 35, pageW, 1.8, 'F');

  // Official D2 Marketing Group Logo inside PDF header (with crisp fallback)
  const headerLogoData = await new Promise<string | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const c = document.createElement('canvas');
        c.width = img.naturalWidth || 512;
        c.height = img.naturalHeight || 460;
        c.getContext('2d')!.drawImage(img, 0, 0);
        resolve(c.toDataURL('image/png'));
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = '/assets/brand/d2-logo-white.png';
  });

  if (headerLogoData) {
    doc.addImage(headerLogoData, 'PNG', 14, 6.2, 23, 20.6, undefined, 'FAST');
  } else {
    doc.setFillColor(255, 255, 255);
    doc.circle(22.5, 17.5, 8.2, 'F');
    doc.setTextColor(11, 12, 14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text('D2', 22.5, 18.2, { align: 'center' });
  }

  // Brand Title & Info
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('D2 MARKETING GROUP', 41.5, 14.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(195, 197, 204);
  doc.text('SUBLIMACIÓN & DTF · COSTA RICA · WhatsApp +506 7154-2038 · @d2_marketinggroup', 41.5, 20.5);
  doc.setTextColor(235, 236, 240);
  doc.setFontSize(8.5);
  doc.text(proposal.projectTitle, 41.5, 26.8, { maxWidth: 108 });

  // Right Quotation Badge Box (generous padding & crisp centering)
  const pillW = 48;
  const pillX = pageW - margin - pillW;
  doc.setFillColor(255, 68, 41);
  doc.roundedRect(pillX, 6.5, pillW, 7.2, 1.8, 1.8, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.text('COTIZACIÓN / PROFORMA', pillX + pillW / 2, 11.3, { align: 'center' });

  doc.setFontSize(11.5);
  doc.text(proforma.number, pillX + pillW / 2, 20.4, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(200, 202, 210);
  doc.text(dateStr, pillX + pillW / 2, 26.2, { align: 'center' });

  // 2. Client Metadata Grid (generous height so 2-line payment terms NEVER touch the border!)
  let y = 42;
  const metaH = 29;
  doc.setFillColor(246, 245, 242);
  doc.setDrawColor(220, 218, 212);
  doc.roundedRect(margin, y, contentW, metaH, 2.5, 2.5, 'FD');

  const drawMetaCell = (label: string, val: string, x: number, rowY: number, maxW: number) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(120, 122, 130);
    doc.text(label, x, rowY);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.4);
    doc.setTextColor(11, 12, 14);
    const wrapped = doc.splitTextToSize(val || '—', maxW);
    doc.text(wrapped.slice(0, 2), x, rowY + 4.3);
  };

  drawMetaCell('CLIENTE', proposal.clientName, margin + 4, y + 5.2, 48);
  drawMetaCell('CONTACTO', proforma.contactPerson || proposal.clientName, margin + 56, y + 5.2, 42);
  drawMetaCell('CIUDAD', proforma.city || 'San José', margin + 102, y + 5.2, 34);
  drawMetaCell('VIGENCIA', proforma.validDays || 'Vigencia 15 días', margin + 140, y + 5.2, 44);

  doc.setDrawColor(228, 226, 220);
  doc.line(margin + 2, y + 13.5, pageW - margin - 2, y + 13.5);

  drawMetaCell('WHATSAPP', proposal.clientPhone || 'N/D', margin + 4, y + 18.2, 40);
  drawMetaCell('CORREO ELECTRÓNICO', proposal.clientEmail || 'N/D', margin + 48, y + 18.2, 54);
  drawMetaCell('DESCUENTO (%)', `${totals.discountPercent}%`, margin + 106, y + 18.2, 26);
  drawMetaCell(
    'FORMA DE PAGO',
    proforma.paymentMethod || '50% adelanto · 50% entrega',
    margin + 136,
    y + 18.2,
    49
  );

  // 3. Visual Mockups Strip (contained aspect ratio — ZERO stretching!)
  y += metaH + 7;
  const previewUrls: Array<{ label: string; url: string }> = [];
  const seen = new Set<string>();
  proforma.items.forEach((it, idx) => {
    if (it.previewUrl && !seen.has(it.previewUrl)) {
      seen.add(it.previewUrl);
      previewUrls.push({ label: `Ítem ${idx + 1}`, url: it.previewUrl });
    }
  });
  proposal.manualMockups.forEach((m, idx) => {
    if (m.url && !seen.has(m.url)) {
      seen.add(m.url);
      previewUrls.push({ label: m.label || `Vista ${idx + 1}`, url: m.url });
    }
  });

  const thumbsToDraw = previewUrls.slice(0, 3);
  if (thumbsToDraw.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(115, 117, 125);
    doc.text('PREVIAS VISUALES INCLUIDAS EN ESTA COTIZACIÓN', margin, y);
    y += 3;

    const gap = 5;
    const boxW = (contentW - gap * 2) / 3; // ~59.3mm each
    const imgH = 31.8;
    const boxH = imgH + 7.2;

    for (let i = 0; i < thumbsToDraw.length; i++) {
      const bx = margin + i * (boxW + gap);
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(225, 223, 217);
      doc.roundedRect(bx, y, boxW, boxH, 2.2, 2.2, 'FD');

      const imgData = await imageUrlToContainedDataUrl(thumbsToDraw[i].url, 540, 290);
      if (imgData) {
        doc.addImage(imgData, 'JPEG', bx + 1.5, y + 1.5, boxW - 3, imgH - 1.5);
      }

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7);
      doc.setTextColor(65, 67, 74);
      doc.text(thumbsToDraw[i].label.slice(0, 30), bx + boxW / 2, y + boxH - 2.3, {
        align: 'center',
      });
    }
    y += boxH + 7;
  }

  // 4. Multi-Item Official Quotation Table
  doc.setFillColor(11, 12, 14);
  doc.roundedRect(margin, y, contentW, 8.8, 1.8, 1.8, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.text('ÍTEM', margin + 5.5, y + 5.7, { align: 'center' });
  doc.text('DESCRIPCIÓN', margin + 14, y + 5.7);
  doc.text('CANT.', margin + 109, y + 5.7, { align: 'center' });
  doc.text('UNIDAD', margin + 126, y + 5.7, { align: 'center' });
  doc.text('VALOR UNIT.', margin + 157, y + 5.7, { align: 'right' });
  doc.text('VALOR TOTAL', pageW - margin - 3, y + 5.7, { align: 'right' });

  y += 11.5;
  doc.setFontSize(8.5);
  proforma.items.forEach((item, idx) => {
    const descLines = doc.splitTextToSize(item.description, 88);
    const rowH = Math.max(9.5, descLines.length * 4.3 + 4.2);

    if (y + rowH > pageH - 60) {
      doc.addPage();
      y = 20;
    }

    if (idx % 2 === 1) {
      doc.setFillColor(248, 247, 244);
      doc.rect(margin, y - 4, contentW, rowH, 'F');
    }

    doc.setTextColor(255, 68, 41);
    doc.setFont('helvetica', 'bold');
    doc.text(String(idx + 1), margin + 5.5, y + 1.2, { align: 'center' });

    doc.setTextColor(11, 12, 14);
    doc.setFont('helvetica', 'normal');
    doc.text(descLines, margin + 14, y + 1.2);
    doc.setFont('helvetica', 'bold');
    doc.text(String(item.quantity), margin + 109, y + 1.2, { align: 'center' });
    doc.setFont('helvetica', 'normal');
    doc.text(item.unitLabel || 'Unidad', margin + 126, y + 1.2, { align: 'center' });
    doc.text(fmtPdfCRC(item.unitPrice), margin + 157, y + 1.2, { align: 'right' });
    doc.setFont('helvetica', 'bold');
    doc.text(fmtPdfCRC(item.quantity * item.unitPrice), pageW - margin - 3, y + 1.2, {
      align: 'right',
    });

    doc.setDrawColor(232, 230, 224);
    doc.line(margin, y + rowH - 4, pageW - margin, y + rowH - 4);
    y += rowH;
  });

  // 5. Observaciones (Left) + Totals Stack (Right) with Dynamic Non-Overlapping Heights
  y += 5;
  if (y > pageH - 78) {
    doc.addPage();
    y = 20;
  }

  const obsW = 108;
  const obsText = `${proforma.observations || DEFAULT_D2_OBSERVATIONS}\n\nCondiciones de pago: ${proforma.paymentTerms}`;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.4);
  const obsWrapped = doc.splitTextToSize(obsText, obsW - 8);
  const obsBoxH = Math.max(44, obsWrapped.length * 3.7 + 14);

  doc.setFillColor(249, 248, 245);
  doc.setDrawColor(225, 223, 217);
  doc.roundedRect(margin, y, obsW, obsBoxH, 2.2, 2.2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(11, 12, 14);
  doc.text('OBSERVACIONES Y CONDICIONES:', margin + 4, y + 6.2);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.4);
  doc.setTextColor(75, 77, 84);
  doc.text(obsWrapped, margin + 4, y + 11.2);

  // Right Totals Stack
  const totX = margin + obsW + 6;
  const totW = pageW - margin - totX;
  let ty = y;

  const drawTotalRow = (label: string, val: string, highlight = false) => {
    if (highlight) {
      doc.setFillColor(11, 12, 14);
      doc.roundedRect(totX, ty + 1, totW, 10.5, 1.8, 1.8, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.8);
      doc.text(label, totX + 3.5, ty + 7.5);
      doc.setTextColor(255, 68, 41);
      doc.setFontSize(10.2);
      doc.text(val, pageW - margin - 3, ty + 7.5, { align: 'right' });
      ty += 13;
      return;
    }
    doc.setFillColor(246, 245, 242);
    doc.rect(totX, ty, totW, 6.9, 'F');
    doc.setDrawColor(230, 228, 222);
    doc.line(totX, ty + 6.9, totX + totW, ty + 6.9);
    doc.setTextColor(80, 82, 90);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.1);
    doc.text(label, totX + 3.5, ty + 4.8);
    doc.setTextColor(11, 12, 14);
    doc.setFont('helvetica', 'bold');
    doc.text(val, pageW - margin - 3, ty + 4.8, { align: 'right' });
    ty += 6.9;
  };

  drawTotalRow('Importe', fmtPdfCRC(totals.importe));
  drawTotalRow(`Descuento (${totals.discountPercent}%)`, fmtPdfCRC(totals.discountAmount));
  if (totals.shipping > 0) drawTotalRow('Envío', fmtPdfCRC(totals.shipping));
  drawTotalRow('Subtotal', fmtPdfCRC(totals.subtotal));
  if (proforma.includeIva) drawTotalRow('IVA (13%)', fmtPdfCRC(totals.iva));
  drawTotalRow('TOTAL', fmtPdfCRC(totals.grandTotal), true);

  // 50% SINPE Deposit Pill
  doc.setFillColor(255, 244, 242);
  doc.roundedRect(totX, ty, totW, 8.2, 1.6, 1.6, 'F');
  doc.setTextColor(185, 42, 20);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.6);
  doc.text('Adelanto 50% (SINPE):', totX + 3, ty + 5.3);
  doc.text(fmtPdfCRC(totals.deposit50), pageW - margin - 3, ty + 5.3, { align: 'right' });
  ty += 10;

  // 6. Online Approval Certificate / Verification Link
  let stampY = Math.max(y + obsBoxH + 7, ty + 5);
  if (stampY > pageH - 30) {
    doc.addPage();
    stampY = 20;
  }

  if (proforma.accepted) {
    doc.setFillColor(236, 253, 245);
    doc.setDrawColor(16, 185, 129);
    doc.roundedRect(margin, stampY, contentW, 18, 2.5, 2.5, 'FD');
    doc.setTextColor(6, 95, 70);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.2);
    doc.text('COTIZACIÓN Y MONTAJES APROBADOS EN LÍNEA POR EL CLIENTE', margin + 5, stampY + 7);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    const when = proforma.acceptedAt
      ? new Date(proforma.acceptedAt).toLocaleString('es-CR')
      : dateStr;
    doc.text(
      `Autorizado por: ${proforma.acceptedBy || proposal.clientName}   |   Fecha: ${when}`,
      margin + 5,
      stampY + 13.2
    );
  } else {
    doc.setFillColor(248, 247, 244);
    doc.setDrawColor(215, 213, 206);
    doc.roundedRect(margin, stampY, contentW, 16.5, 2.5, 2.5, 'FD');
    doc.setTextColor(11, 12, 14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.4);
    doc.text('VISUALIZACIÓN Y APROBACIÓN EN LÍNEA:', margin + 5, stampY + 6.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(80, 82, 90);
    doc.text(
      `Revise los montajes de cada artículo y confirme esta proforma en: ${buildShareLink(proposal.id)}`,
      margin + 5,
      stampY + 12.2,
      { maxWidth: contentW - 10 }
    );
  }

  // Clean Footer
  doc.setFontSize(7.2);
  doc.setTextColor(145, 147, 154);
  doc.text(
    'D2 Marketing Group · Costa Rica · Documento generado automáticamente desde Estudio D2',
    pageW / 2,
    pageH - 9,
    { align: 'center' }
  );

  doc.save(`Cotizacion-${proforma.number}.pdf`);
}
