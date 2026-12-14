import { supabase } from '../lib/supabase';

/**
 * Normalize a raw booking query record into a flat structure for Ticket/Card UI and PDF generation.
 */
export function normalizeBookingRecord(raw, stopsMap = {}) {
  if (!raw) return null;

  const schedule = raw.train_schedules || {};
  const train = schedule.trains || {};
  const srcStation = raw.source_station || {};
  const dstStation = raw.destination_station || {};
  const payments = Array.isArray(raw.payments) ? [...raw.payments] : [];
  payments.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  const latestPayment = payments[0] || null;

  const trainStops = stopsMap[train.id] || [];
  const srcStop = trainStops.find((s) => s.station_id === raw.source_station_id);
  const dstStop = trainStops.find((s) => s.station_id === raw.destination_station_id);

  return {
    id: raw.id,
    pnr: raw.pnr,
    user_id: raw.user_id,
    schedule_id: raw.schedule_id,
    source_station_id: raw.source_station_id,
    destination_station_id: raw.destination_station_id,
    travel_class: raw.travel_class,
    passenger_count: raw.passenger_count,
    total_fare: Number(raw.total_fare),
    travel_insurance: Boolean(raw.travel_insurance),
    insurance_fee: Number(raw.insurance_fee || 0),
    insurance_policy_no: raw.insurance_policy_no || null,
    booking_status: raw.booking_status,
    payment_status: raw.payment_status,
    contact_phone: raw.contact_phone,
    booking_date: raw.booking_date,
    cancellation_date: raw.cancellation_date,
    created_at: raw.created_at,
    journey_date: schedule.journey_date,
    train_id: train.id,
    train_number: train.train_number,
    train_name: train.train_name,
    source_name: srcStation.station_name,
    source_code: srcStation.station_code,
    source_city: srcStation.city,
    dest_name: dstStation.station_name,
    dest_code: dstStation.station_code,
    dest_city: dstStation.city,
    departure_time: srcStop ? srcStop.departure_time || srcStop.arrival_time : null,
    arrival_time: dstStop ? dstStop.arrival_time || dstStop.departure_time : null,
    passengers: (raw.passengers || []).sort((a, b) =>
      String(a.created_at).localeCompare(String(b.created_at))
    ),
    payments,
    payment_reference: latestPayment?.payment_reference || null,
    payment_method: latestPayment?.payment_method || null,
    transaction_date: latestPayment?.transaction_date || null,
    profile: raw.profiles || null,
  };
}

/**
 * Create a pending booking on the server (calculates fare and validates seats atomically).
 */
export async function createPendingBooking({
  scheduleId,
  sourceStationId,
  destStationId,
  travelClass,
  passengers,
  contactPhone,
  travelInsurance = false,
}) {
  const { data, error } = await supabase.rpc('create_pending_booking', {
    p_schedule_id: scheduleId,
    p_source_station_id: sourceStationId,
    p_dest_station_id: destStationId,
    p_travel_class: travelClass,
    p_passengers: passengers,
    p_contact_phone: contactPhone,
    p_travel_insurance: Boolean(travelInsurance),
  });

  if (error) throw error;
  return data;
}

/**
 * Process a simulated payment through the database transaction function.
 */
export async function processSimulatedPayment({
  bookingId,
  paymentMethod,
  simulateOutcome = 'success',
}) {
  const { data, error } = await supabase.rpc('process_simulated_payment', {
    p_booking_id: bookingId,
    p_payment_method: paymentMethod,
    p_simulate_outcome: simulateOutcome,
  });

  if (error) throw error;
  return data;
}

/**
 * Cancel an eligible booking and restore seat inventory + simulate refund.
 */
export async function cancelBooking(bookingId) {
  const { data, error } = await supabase.rpc('cancel_booking', {
    p_booking_id: bookingId,
  });

  if (error) throw error;
  return data;
}

/**
 * Helper to fetch train_stops for a list of train IDs to attach departure/arrival times.
 */
async function fetchStopsMapForTrains(trainIds) {
  const uniqueIds = [...new Set(trainIds.filter(Boolean))];
  if (uniqueIds.length === 0) return {};

  const { data, error } = await supabase
    .from('train_stops')
    .select('train_id, station_id, arrival_time, departure_time, day_offset, stop_sequence')
    .in('train_id', uniqueIds);

  if (error) {
    console.warn('Could not load stop timings:', error.message);
    return {};
  }

  const map = {};
  (data || []).forEach((stop) => {
    if (!map[stop.train_id]) map[stop.train_id] = [];
    map[stop.train_id].push(stop);
  });
  return map;
}

const BOOKING_SELECT = `
  id,
  pnr,
  user_id,
  schedule_id,
  source_station_id,
  destination_station_id,
  travel_class,
  passenger_count,
  total_fare,
  travel_insurance,
  insurance_fee,
  insurance_policy_no,
  booking_status,
  payment_status,
  contact_phone,
  booking_date,
  cancellation_date,
  created_at,
  train_schedules (
    id,
    journey_date,
    trains (
      id,
      train_number,
      train_name
    )
  ),
  source_station:stations!bookings_source_station_id_fkey (
    id,
    station_name,
    station_code,
    city
  ),
  destination_station:stations!bookings_destination_station_id_fkey (
    id,
    station_name,
    station_code,
    city
  ),
  passengers (
    id,
    passenger_name,
    age,
    gender,
    id_type,
    id_number,
    berth_preference,
    coach_number,
    seat_number,
    berth_type,
    seat_label,
    created_at
  ),
  payments (
    id,
    payment_reference,
    payment_method,
    amount,
    payment_status,
    transaction_date,
    created_at
  )
`;

/**
 * Fetch a single booking by ID (RLS enforces user ownership or admin access).
 */
export async function fetchBookingById(bookingId) {
  const { data, error } = await supabase
    .from('bookings')
    .select(BOOKING_SELECT)
    .eq('id', bookingId)
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error('Booking not found or access denied.');

  const trainId = data.train_schedules?.trains?.id;
  const stopsMap = await fetchStopsMapForTrains([trainId]);
  return normalizeBookingRecord(data, stopsMap);
}

/**
 * Fetch all bookings for the signed-in user.
 */
export async function fetchUserBookings(userId) {
  const { data, error } = await supabase
    .from('bookings')
    .select(BOOKING_SELECT)
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw error;

  const rows = data || [];
  const trainIds = rows.map((r) => r.train_schedules?.trains?.id);
  const stopsMap = await fetchStopsMapForTrains(trainIds);
  return rows.map((r) => normalizeBookingRecord(r, stopsMap));
}
