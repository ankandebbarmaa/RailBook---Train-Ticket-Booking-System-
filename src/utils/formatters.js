import { format, parseISO, isValid } from 'date-fns';

export const TRAVEL_CLASSES = {
  '2S': {
    code: '2S',
    name: 'Second Sitting',
    shortName: '2S Sitting',
    category: 'Non-AC',
    description: 'Economical reserved non-AC bench seating for daytime journeys',
    coachPrefix: 'D2',
  },
  SL: {
    code: 'SL',
    name: 'Sleeper Class',
    shortName: 'Sleeper',
    category: 'Non-AC',
    description: 'Non-AC open-window sleeping berths for value overnight travel',
    coachPrefix: 'S4',
  },
  CC: {
    code: 'CC',
    name: 'AC Chair Car',
    shortName: 'Chair Car',
    category: 'AC',
    description: 'Air-conditioned reclining seats for fast intercity daytime trains',
    coachPrefix: 'C1',
  },
  '3A': {
    code: '3A',
    name: 'AC 3 Tier',
    shortName: 'AC 3 Tier',
    category: 'AC',
    description: 'Air-conditioned three-tier berths with fresh linen & bedding',
    coachPrefix: 'B2',
  },
  '2A': {
    code: '2A',
    name: 'AC 2 Tier',
    shortName: 'AC 2 Tier',
    category: 'AC',
    description: 'Spacious two-tier AC berths with reading lamps & privacy curtains',
    coachPrefix: 'A1',
  },
  '1A': {
    code: '1A',
    name: 'AC First Class',
    shortName: 'First AC',
    category: 'AC',
    description: 'Private lockable AC cabins and coupes with premium hospitality',
    coachPrefix: 'H1',
  },
};

export const CLASS_ORDER = ['2S', 'SL', 'CC', '3A', '2A', '1A'];

export const TRAVEL_INSURANCE_FEE_PER_PAX = 0.45;

export const BERTH_TYPE_NAMES = {
  LB: 'Lower Berth',
  MB: 'Middle Berth',
  UB: 'Upper Berth',
  SL: 'Side Lower',
  SU: 'Side Upper',
  WS: 'Window Seat',
  MS: 'Middle Seat',
  AS: 'Aisle Seat',
};

export function getBerthOptionsForClass(classCode) {
  if (classCode === '2S' || classCode === 'CC') {
    return ['No Preference', 'Window Seat (WS)', 'Aisle Seat (AS)'];
  }
  if (classCode === '1A') {
    return ['No Preference', 'Lower Berth (LB)', 'Upper Berth (UB)'];
  }
  if (classCode === '2A') {
    return [
      'No Preference',
      'Lower Berth (LB)',
      'Upper Berth (UB)',
      'Side Lower (SL)',
      'Side Upper (SU)',
    ];
  }
  return [
    'No Preference',
    'Lower Berth (LB)',
    'Middle Berth (MB)',
    'Upper Berth (UB)',
    'Side Lower (SL)',
    'Side Upper (SU)',
  ];
}

export function parseSeatDetails(pax = {}) {
  const rawLabel = String(pax.seat_label || '');
  const isRac = rawLabel.startsWith('RAC');
  const statusCode = !rawLabel ? 'PENDING' : isRac ? 'RAC' : 'CNF';

  let coach = pax.coach_number || null;
  let seatNo = pax.seat_number || null;
  let berthCode = pax.berth_type || null;

  if ((!coach || !seatNo) && rawLabel) {
    const match = rawLabel.match(/([A-Z]\d+)-(\d+)/);
    if (match) {
      coach = coach || match[1];
      seatNo = seatNo || Number(match[2]);
    }
  }
  if (!berthCode && rawLabel) {
    const berthMatch = rawLabel.match(/\(([A-Z]{2})\)/);
    if (berthMatch) berthCode = berthMatch[1];
  }

  return {
    statusCode,
    coach: coach || '--',
    seatNo: seatNo ? String(seatNo) : '--',
    berthCode: berthCode || '--',
    berthFullName: berthCode ? BERTH_TYPE_NAMES[berthCode] || berthCode : '--',
  };
}

export const BOOKING_STATUS_META = {
  confirmed: {
    label: 'Confirmed (CNF)',
    bg: 'bg-[#ECFDF5]',
    text: 'text-[#15803D]',
    border: 'border-[#15803D]/25',
  },
  pending_payment: {
    label: 'Pending Payment',
    bg: 'bg-[#FFFBEB]',
    text: 'text-[#B45309]',
    border: 'border-[#B45309]/25',
  },
  payment_failed: {
    label: 'Payment Failed',
    bg: 'bg-[#FEF2F2]',
    text: 'text-[#DC2626]',
    border: 'border-[#DC2626]/25',
  },
  cancelled: {
    label: 'Cancelled',
    bg: 'bg-slate-100',
    text: 'text-slate-600',
    border: 'border-slate-200',
  },
};

export const PAYMENT_STATUS_META = {
  paid: {
    label: 'Paid',
    bg: 'bg-[#ECFDF5]',
    text: 'text-[#15803D]',
  },
  pending: {
    label: 'Pending',
    bg: 'bg-[#FFFBEB]',
    text: 'text-[#B45309]',
  },
  failed: {
    label: 'Failed',
    bg: 'bg-[#FEF2F2]',
    text: 'text-[#DC2626]',
  },
  refunded: {
    label: 'Refunded (Simulated)',
    bg: 'bg-[#EFF6FF]',
    text: 'text-[#0E7490]',
  },
};

export function formatCurrency(amount) {
  const num = Number(amount || 0);
  const hasDecimals = Math.abs(num % 1) > 0.001;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: hasDecimals ? 2 : 0,
  }).format(num);
}

export function formatTime(timeStr) {
  if (!timeStr) return '--:--';
  return String(timeStr).slice(0, 5);
}

export function formatDuration(minutes) {
  if (!minutes && minutes !== 0) return '--';
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${hrs}h ${mins.toString().padStart(2, '0')}m`;
}

export function formatDate(dateStr, pattern = 'EEE, dd MMM yyyy') {
  if (!dateStr) return '--';
  try {
    const parsed = typeof dateStr === 'string' ? parseISO(dateStr) : new Date(dateStr);
    if (!isValid(parsed)) return String(dateStr);
    return format(parsed, pattern);
  } catch {
    return String(dateStr);
  }
}

export function formatDateTime(dateStr) {
  if (!dateStr) return '--';
  try {
    const parsed = typeof dateStr === 'string' ? parseISO(dateStr) : new Date(dateStr);
    if (!isValid(parsed)) return String(dateStr);
    return format(parsed, 'dd MMM yyyy, hh:mm a');
  } catch {
    return String(dateStr);
  }
}

export function getTodayISODate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysISODate(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Returns Indian Railway style availability badge:
 * - > 8 seats: Confirmed Available (CNF · AVL X)
 * - 1..8 seats: RAC Available (RAC · X left)
 * - 0 or < needed: Waitlist / Sold Out
 */
export function getSeatAvailabilityTone(availableSeats, neededSeats = 1) {
  if (availableSeats <= 0 || availableSeats < neededSeats) {
    return {
      statusCode: 'WL',
      label: availableSeats <= 0 ? 'WL / Sold Out' : `Only ${availableSeats} left`,
      color: 'text-[#DC2626]',
      bg: 'bg-[#FEF2F2]',
      border: 'border-[#DC2626]/25',
      bookable: false,
    };
  }
  if (availableSeats <= 8) {
    const racNum = 9 - availableSeats;
    return {
      statusCode: 'RAC',
      label: `RAC ${racNum} · ${availableSeats} left`,
      color: 'text-[#B45309]',
      bg: 'bg-[#FFFBEB]',
      border: 'border-[#B45309]/30',
      bookable: true,
    };
  }
  return {
    statusCode: 'CNF',
    label: `CNF · AVL ${availableSeats}`,
    color: 'text-[#15803D]',
    bg: 'bg-[#ECFDF5]',
    border: 'border-[#15803D]/25',
    bookable: true,
  };
}
