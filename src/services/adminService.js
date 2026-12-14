import { supabase } from '../lib/supabase';
import { normalizeBookingRecord } from './bookingService';

export async function fetchAdminDashboardStats() {
  const { data, error } = await supabase.rpc('get_admin_dashboard_stats');
  if (error) throw error;
  return data;
}

// --- Trains ---
export async function fetchAllTrainsAdmin() {
  const { data, error } = await supabase
    .from('trains')
    .select('id, train_number, train_name, description, active, created_at')
    .order('train_number', { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function createTrainAdmin({ trainNumber, trainName, description, active = true }) {
  const { data, error } = await supabase
    .from('trains')
    .insert({
      train_number: trainNumber.trim(),
      train_name: trainName.trim(),
      description: description?.trim() || '',
      active: Boolean(active),
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateTrainAdmin(trainId, updates) {
  const { data, error } = await supabase
    .from('trains')
    .update(updates)
    .eq('id', trainId)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteTrainAdmin(trainId) {
  const { error } = await supabase.from('trains').delete().eq('id', trainId);
  if (error) throw error;
}

// --- Stations ---
export async function fetchAllStationsAdmin() {
  const { data, error } = await supabase
    .from('stations')
    .select('id, station_name, station_code, city, state, created_at')
    .order('station_code', { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function createStationAdmin({ stationName, stationCode, city, state }) {
  const { data, error } = await supabase
    .from('stations')
    .insert({
      station_name: stationName.trim(),
      station_code: stationCode.trim().toUpperCase(),
      city: city.trim(),
      state: state.trim(),
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateStationAdmin(stationId, updates) {
  const payload = { ...updates };
  if (payload.station_code) {
    payload.station_code = payload.station_code.trim().toUpperCase();
  }
  const { data, error } = await supabase
    .from('stations')
    .update(payload)
    .eq('id', stationId)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteStationAdmin(stationId) {
  const { error } = await supabase.from('stations').delete().eq('id', stationId);
  if (error) throw error;
}

// --- Train Stops ---
export async function fetchTrainStopsAdmin(trainId) {
  const { data, error } = await supabase
    .from('train_stops')
    .select(`
      id,
      train_id,
      station_id,
      stop_sequence,
      arrival_time,
      departure_time,
      day_offset,
      distance_from_origin,
      stations (id, station_name, station_code, city)
    `)
    .eq('train_id', trainId)
    .order('stop_sequence', { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function addTrainStopAdmin(stop) {
  const { data, error } = await supabase
    .from('train_stops')
    .insert({
      train_id: stop.train_id,
      station_id: stop.station_id,
      stop_sequence: Number(stop.stop_sequence),
      arrival_time: stop.arrival_time || null,
      departure_time: stop.departure_time || null,
      day_offset: Number(stop.day_offset) || 0,
      distance_from_origin: Number(stop.distance_from_origin) || 0,
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteTrainStopAdmin(stopId) {
  const { error } = await supabase.from('train_stops').delete().eq('id', stopId);
  if (error) throw error;
}

// --- Schedules & Seat Inventory ---
export async function fetchTrainSchedulesAdmin(trainId) {
  const { data, error } = await supabase
    .from('train_schedules')
    .select(`
      id,
      train_id,
      journey_date,
      active,
      created_at,
      seat_inventory (
        id,
        travel_class,
        total_seats,
        available_seats,
        fare
      )
    `)
    .eq('train_id', trainId)
    .order('journey_date', { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function createScheduleWithInventoryAdmin({ trainId, journeyDate, classes }) {
  const { data: schedule, error: schErr } = await supabase
    .from('train_schedules')
    .insert({
      train_id: trainId,
      journey_date: journeyDate,
      active: true,
    })
    .select()
    .single();
  if (schErr) throw schErr;

  if (classes && classes.length > 0) {
    const rows = classes.map((c) => ({
      schedule_id: schedule.id,
      travel_class: c.travel_class,
      total_seats: Number(c.total_seats),
      available_seats: Number(c.available_seats ?? c.total_seats),
      fare: Number(c.fare),
    }));

    const { error: invErr } = await supabase.from('seat_inventory').insert(rows);
    if (invErr) throw invErr;
  }

  return schedule;
}

export async function toggleScheduleActiveAdmin(scheduleId, active) {
  const { data, error } = await supabase
    .from('train_schedules')
    .update({ active })
    .eq('id', scheduleId)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function upsertSeatInventoryAdmin({
  scheduleId,
  travelClass,
  totalSeats,
  availableSeats,
  fare,
}) {
  const { data, error } = await supabase
    .from('seat_inventory')
    .upsert(
      {
        schedule_id: scheduleId,
        travel_class: travelClass,
        total_seats: Number(totalSeats),
        available_seats: Number(availableSeats),
        fare: Number(fare),
      },
      { onConflict: 'schedule_id,travel_class' }
    )
    .select()
    .single();

  if (error) throw error;
  return data;
}

// --- Bookings (Admin View) ---
export async function fetchAllBookingsAdmin() {
  const { data, error } = await supabase
    .from('bookings')
    .select(`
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
      profiles (
        id,
        full_name,
        email,
        phone
      ),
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
    `)
    .order('created_at', { ascending: false })
    .limit(100);

  if (error) throw error;
  return (data || []).map((row) => normalizeBookingRecord(row));
}

// --- Users (Admin View) ---
export async function fetchAllUsersAdmin() {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, email, phone, role, active, created_at')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function toggleUserActiveAdmin(userId, active) {
  const { data, error } = await supabase
    .from('profiles')
    .update({ active })
    .eq('id', userId)
    .select('id, full_name, email, phone, role, active, created_at')
    .single();
  if (error) throw error;
  return data;
}
