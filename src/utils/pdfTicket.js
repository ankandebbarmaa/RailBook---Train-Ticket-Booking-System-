import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import {
  formatDate,
  formatDateTime,
  formatTime,
  parseSeatDetails,
  TRAVEL_CLASSES,
} from './formatters';

function formatPdfCurrency(amount) {
  const num = Number(amount || 0);
  const hasDecimals = Math.abs(num % 1) > 0.001;
  return `INR ${new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: hasDecimals ? 2 : 0,
  }).format(num)}`;
}

/**
 * Draws a crisp vector RailBook train emblem at (x, y) of size s x s mm.
 */
function drawPdfLogoEmblem(doc, x, y, s = 12) {
  doc.setFillColor(21, 87, 204); // #1557CC
  doc.roundedRect(x, y, s, s, 2.5, 2.5, 'F');

  // Inner cabin outline
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(x + s * 0.25, y + s * 0.2, s * 0.5, s * 0.48, 1, 1, 'F');

  // Windshield inside train body
  doc.setFillColor(11, 43, 107);
  doc.roundedRect(x + s * 0.32, y + s * 0.27, s * 0.36, s * 0.2, 0.5, 0.5, 'F');

  // Twin headlights
  doc.setFillColor(21, 87, 204);
  doc.circle(x + s * 0.35, y + s * 0.57, s * 0.045, 'F');
  doc.circle(x + s * 0.65, y + s * 0.57, s * 0.045, 'F');

  // Rail track sleepers
  doc.setDrawColor(255, 255, 255);
  doc.setLineWidth(0.5);
  doc.line(x + s * 0.35, y + s * 0.71, x + s * 0.26, y + s * 0.84);
  doc.line(x + s * 0.65, y + s * 0.71, x + s * 0.74, y + s * 0.84);
  doc.line(x + s * 0.3, y + s * 0.79, x + s * 0.7, y + s * 0.79);
}

/**
 * Generates and downloads a publication-grade Electronic Reservation Slip PDF
 * featuring Bogie/Coach, Seat Number, Berth Type, Travel Insurance, and Verification QR.
 */
export async function downloadTicketPdf(booking) {
  if (!booking) return;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;

  // 1. Royal Navy Top Banner
  doc.setFillColor(11, 43, 107); // #0B2B6B
  doc.rect(0, 0, pageWidth, 35, 'F');
  doc.setFillColor(234, 100, 27); // Crisp orange accent line (#EA641B)
  doc.rect(0, 35, pageWidth, 1.5, 'F');

  drawPdfLogoEmblem(doc, margin, 9.5, 13);

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(19);
  doc.text('RailBook', margin + 17, 16.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(196, 218, 250);
  doc.text('Electronic Reservation Slip (ERS) · Academic Demonstration', margin + 17, 22.5);
  doc.text(`Booked: ${formatDateTime(booking.booking_date)}`, margin + 17, 28);

  // PNR Card in header right
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(pageWidth - margin - 54, 7, 54, 21, 2.5, 2.5, 'F');
  doc.setTextColor(100, 116, 139);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text('PNR NUMBER', pageWidth - margin - 49, 13);
  doc.setTextColor(21, 87, 204); // #1557CC
  doc.setFontSize(13.5);
  doc.text(booking.pnr || 'PENDING', pageWidth - margin - 49, 20.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text(`ID: ${String(booking.id || '').slice(0, 13).toUpperCase()}`, pageWidth - margin - 49, 25.5);

  // 2. Status Banner Strip
  const isConfirmed = booking.booking_status === 'confirmed';
  const isCancelled = booking.booking_status === 'cancelled';
  if (isConfirmed) {
    doc.setFillColor(236, 253, 245);
    doc.setDrawColor(167, 243, 208);
  } else if (isCancelled) {
    doc.setFillColor(241, 245, 249);
    doc.setDrawColor(203, 213, 225);
  } else {
    doc.setFillColor(254, 242, 242);
    doc.setDrawColor(254, 202, 202);
  }
  doc.roundedRect(margin, 41, contentWidth, 9.5, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(isConfirmed ? 21 : isCancelled ? 71 : 220, isConfirmed ? 128 : isCancelled ? 85 : 38, isConfirmed ? 61 : isCancelled ? 105 : 38);
  const statusLabel = (booking.booking_status || '').toUpperCase().replace('_', ' ');
  const payLabel = (booking.payment_status || '').toUpperCase();
  doc.text(
    `STATUS: ${statusLabel}   |   PAYMENT: ${payLabel} (${booking.payment_method || 'Simulated'})`,
    margin + 4,
    47
  );
  if (booking.travel_insurance) {
    doc.setTextColor(21, 87, 204);
    doc.text('TRAVEL INSURANCE: INSURED', pageWidth - margin - 46, 47);
  }

  // 3. Journey Details + QR Verification Card
  const cardTop = 55;
  const cardHeight = 56;
  doc.setDrawColor(220, 229, 240);
  doc.setFillColor(248, 250, 253);
  doc.roundedRect(margin, cardTop, contentWidth, cardHeight, 3, 3, 'FD');

  const qrSplitX = pageWidth - margin - 44;
  doc.setDrawColor(203, 213, 225);
  doc.setLineDashPattern([1.5, 1.5], 0);
  doc.line(qrSplitX, cardTop + 4, qrSplitX, cardTop + cardHeight - 4);
  doc.setLineDashPattern([], 0);

  // Left: Train & Class header
  doc.setFillColor(11, 43, 107);
  doc.roundedRect(margin + 5, cardTop + 5, 19, 6.5, 1.5, 1.5, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text(`#${booking.train_number || '-----'}`, margin + 7, cardTop + 9.6);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(12.5);
  doc.text(String(booking.train_name || 'Express Train').slice(0, 38), margin + 27, cardTop + 10);

  const classInfo = TRAVEL_CLASSES[booking.travel_class]?.name || booking.travel_class;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Class: ${classInfo} (${booking.travel_class})   |   Journey Date: ${formatDate(booking.journey_date, 'EEE, dd MMM yyyy')}   |   Quota: General (GN)`,
    margin + 5,
    cardTop + 17.5
  );

  // Origin -> Destination boxes
  doc.setDrawColor(226, 232, 240);
  doc.line(margin + 5, cardTop + 21, qrSplitX - 5, cardTop + 21);

  // Origin
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('BOARDING FROM', margin + 5, cardTop + 27);
  doc.setFontSize(13.5);
  doc.setTextColor(11, 43, 107);
  doc.text(`${booking.source_code || 'SRC'}`, margin + 5, cardTop + 34);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(String(booking.source_city || ''), margin + 21, cardTop + 34);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text(String(booking.source_name || '').slice(0, 28), margin + 5, cardTop + 39.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(21, 87, 204);
  doc.text(`Departs: ${formatTime(booking.departure_time)}`, margin + 5, cardTop + 45.5);

  // Track Arrow in center
  const trackX1 = margin + 66;
  const trackX2 = margin + 84;
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.6);
  doc.line(trackX1, cardTop + 33, trackX2, cardTop + 33);
  doc.setFillColor(21, 87, 204);
  doc.circle(trackX1, cardTop + 33, 1.1, 'F');
  doc.setFillColor(22, 163, 106);
  doc.circle(trackX2, cardTop + 33, 1.1, 'F');

  // Destination
  const destX = margin + 89;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('ARRIVING AT', destX, cardTop + 27);
  doc.setFontSize(13.5);
  doc.setTextColor(11, 43, 107);
  doc.text(`${booking.dest_code || 'DST'}`, destX, cardTop + 34);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(String(booking.dest_city || ''), destX + 16, cardTop + 34);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text(String(booking.dest_name || '').slice(0, 28), destX, cardTop + 39.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(22, 163, 106);
  doc.text(`Arrives: ${formatTime(booking.arrival_time)}`, destX, cardTop + 45.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Passenger Mobile: ${booking.contact_phone || 'Not provided'}   |   Booking ID: ${booking.id}`,
    margin + 5,
    cardTop + 52.5
  );

  // Right: Verification QR
  const qrPayload = JSON.stringify({
    issuer: 'RailBook-Demo',
    pnr: booking.pnr || 'PENDING',
    bookingId: booking.id,
    train: booking.train_number,
    date: booking.journey_date,
    status: booking.booking_status,
  });

  try {
    const qrDataUrl = await QRCode.toDataURL(qrPayload, {
      width: 200,
      margin: 1,
      color: { dark: '#0B2B6B', light: '#FFFFFF' },
    });
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(qrSplitX + 5, cardTop + 5.5, 34, 34, 2, 2, 'F');
    doc.addImage(qrDataUrl, 'PNG', qrSplitX + 6.5, cardTop + 7, 31, 31);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(11, 43, 107);
    doc.text('SCAN TO VERIFY', qrSplitX + 22, cardTop + 44.5, { align: 'center' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(100, 116, 139);
    doc.text('PNR · Train · Date', qrSplitX + 22, cardTop + 48.5, { align: 'center' });
  } catch (err) {
    console.warn('QR generation skipped:', err);
  }

  // 4. Passenger, Bogie/Coach, Seat No. & Berth Allocation Table
  let y = 119;
  doc.setTextColor(11, 43, 107);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('Passenger, Bogie / Coach & Berth Allocation', margin, y);

  y += 3.5;
  doc.setFillColor(11, 43, 107);
  doc.roundedRect(margin, y, contentWidth, 8.5, 1.5, 1.5, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8);
  doc.text('#', margin + 3, y + 5.7);
  doc.text('Passenger Name', margin + 10, y + 5.7);
  doc.text('Age / Sex', margin + 62, y + 5.7);
  doc.text('Status', margin + 86, y + 5.7);
  doc.text('Bogie / Coach', margin + 104, y + 5.7);
  doc.text('Seat No.', margin + 131, y + 5.7);
  doc.text('Berth Type', margin + 149, y + 5.7);

  y += 8.5;
  const passengers = booking.passengers || [];
  passengers.forEach((pax, index) => {
    const seat = parseSeatDetails(pax);
    const hasSubNote =
      pax.id_type || (pax.berth_preference && pax.berth_preference !== 'No Preference');
    const rowH = hasSubNote ? 12.5 : 9;

    if (index % 2 === 0) {
      doc.setFillColor(248, 250, 252);
    } else {
      doc.setFillColor(255, 255, 255);
    }
    doc.setDrawColor(232, 238, 246);
    doc.rect(margin, y, contentWidth, rowH, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(String(index + 1), margin + 3, y + 5.8);

    doc.setTextColor(15, 23, 42);
    doc.text(String(pax.passenger_name || '').slice(0, 27), margin + 10, y + 5.8);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    doc.text(`${pax.age} / ${String(pax.gender || '').charAt(0).toUpperCase()}`, margin + 62, y + 5.8);

    // Status pill text
    doc.setFont('helvetica', 'bold');
    if (seat.statusCode === 'CNF') {
      doc.setTextColor(21, 128, 61);
    } else if (seat.statusCode === 'RAC') {
      doc.setTextColor(180, 83, 9);
    } else {
      doc.setTextColor(100, 116, 139);
    }
    doc.text(seat.statusCode, margin + 86, y + 5.8);

    // Bogie / Coach
    doc.setTextColor(11, 43, 107);
    doc.text(seat.coach, margin + 108, y + 5.8);

    // Seat Number
    doc.setTextColor(15, 23, 42);
    doc.text(seat.seatNo, margin + 134, y + 5.8);

    // Berth Type
    doc.setTextColor(21, 87, 204);
    const berthDisplay =
      seat.berthCode !== '--' ? `${seat.berthFullName} (${seat.berthCode})` : 'TBA';
    doc.text(berthDisplay, margin + 149, y + 5.8);

    if (hasSubNote) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(100, 116, 139);
      const parts = [];
      if (pax.berth_preference && pax.berth_preference !== 'No Preference') {
        parts.push(`Preferred: ${pax.berth_preference}`);
      }
      if (pax.id_type) {
        parts.push(`ID: ${pax.id_type}`);
      }
      doc.text(parts.join('   |   '), margin + 10, y + 10.3);
    }

    y += rowH;
  });

  // 5. Travel Insurance & Fare Summary Row
  y += 7;
  const boxGap = 5;
  const leftW = (contentWidth - boxGap) * 0.52;
  const rightW = contentWidth - boxGap - leftW;
  const boxH = 38;

  // Left: IRCTC-style Travel Insurance Card
  doc.setDrawColor(220, 229, 240);
  doc.setFillColor(booking.travel_insurance ? 240 : 248, booking.travel_insurance ? 253 : 250, booking.travel_insurance ? 244 : 252);
  doc.roundedRect(margin, y, leftW, boxH, 2.5, 2.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(11, 43, 107);
  doc.text('Travel Insurance (IRCTC Style Demo)', margin + 4.5, y + 8);

  if (booking.travel_insurance) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(21, 128, 61);
    doc.text('INSURED · SIMULATED COVER UP TO INR 10 LAKH', margin + 4.5, y + 15);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(51, 65, 85);
    doc.text(
      `Policy Number: ${booking.insurance_policy_no || 'Issued on confirmation'}`,
      margin + 4.5,
      y + 22
    );
    doc.text(
      `Premium Paid: ${formatPdfCurrency(booking.insurance_fee)} (INR 0.45 / passenger)`,
      margin + 4.5,
      y + 28
    );
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text('Simulated academic insurance policy for demonstration only.', margin + 4.5, y + 34);
  } else {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text('Travel Insurance: Not Opted', margin + 4.5, y + 16);
    doc.setFontSize(7.5);
    doc.text('Passenger declined optional IRCTC-style travel cover.', margin + 4.5, y + 22.5);
  }

  // Right: Fare & Payment Breakdown Card
  const rightX = margin + leftW + boxGap;
  doc.setDrawColor(220, 229, 240);
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(rightX, y, rightW, boxH, 2.5, 2.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(11, 43, 107);
  doc.text('Fare & Payment Summary', rightX + 4.5, y + 8);

  const baseFare = Math.max(0, Number(booking.total_fare || 0) - Number(booking.insurance_fee || 0));
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text('Base Ticket Fare:', rightX + 4.5, y + 15.5);
  doc.text(formatPdfCurrency(baseFare), rightX + rightW - 4.5, y + 15.5, { align: 'right' });

  doc.text('Travel Insurance:', rightX + 4.5, y + 21);
  doc.text(
    booking.travel_insurance ? formatPdfCurrency(booking.insurance_fee) : 'INR 0',
    rightX + rightW - 4.5,
    y + 21,
    { align: 'right' }
  );

  doc.setFontSize(7.5);
  doc.text(`Ref: ${booking.payment_reference || 'Pending'}`, rightX + 4.5, y + 26.5);

  // Orange total strip inside fare card
  doc.setFillColor(255, 247, 237);
  doc.roundedRect(rightX + 3.5, y + 29, rightW - 7, 7, 1.5, 1.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text('Total Fare Paid', rightX + 6, y + 34);
  doc.setTextColor(234, 100, 27);
  doc.text(formatPdfCurrency(booking.total_fare), rightX + rightW - 6, y + 34, { align: 'right' });

  // 6. Important Instructions & Educational Disclaimer Footer
  const footerY = Math.max(y + boxH + 10, 256);
  doc.setDrawColor(226, 232, 240);
  doc.setLineDashPattern([1.5, 1.5], 0);
  doc.line(margin, footerY, pageWidth - margin, footerY);
  doc.setLineDashPattern([], 0);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(51, 65, 85);
  doc.text('Important Journey Guidelines (Demo)', margin, footerY + 6);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    '1. Verify your Bogie / Coach number, Seat No., and Berth Type before boarding.',
    margin,
    footerY + 11
  );
  doc.text(
    '2. Carry a valid original photo ID proof during rail travel (Aadhaar / PAN / Passport / Voter ID / DL).',
    margin,
    footerY + 15.5
  );
  doc.text(
    'Disclaimer: RailBook is a Diploma CSE educational project and is NOT affiliated with Indian Railways or IRCTC. All tickets & payments are simulated.',
    margin,
    footerY + 22
  );

  const fileName = `RailBook-ERS-${booking.pnr || booking.id.slice(0, 8)}.pdf`;
  doc.save(fileName);
}
