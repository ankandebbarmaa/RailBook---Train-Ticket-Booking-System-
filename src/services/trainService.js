import { supabase } from '../lib/supabase';

/**
 * Fetch all railway stations ordered by city and station name.
 */
export async function fetchStations() {
  const { data, error } = await supabase
    .from('stations')
    .select('id, station_name, station_code, city, state')
    .order('city', { ascending: true });

  if (error) throw error;
  return data || [];
}

/**
 * Fetch popular routes computed dynamically from active trains and upcoming schedules.
 */
export async function fetchPopularRoutes() {
  const { data, error } = await supabase.rpc('get_popular_routes');
  if (error) throw error;
  return data || [];
}

/**
 * Search trains using PostgreSQL route validation and live seat inventory.
 */
export async function searchTrains({
  sourceStationId,
  destStationId,
  journeyDate,
  passengers = 1,
  travelClass = null,
}) {
  const { data, error } = await supabase.rpc('search_trains', {
    p_source_station_id: sourceStationId,
    p_dest_station_id: destStationId,
    p_journey_date: journeyDate,
    p_passengers: Number(passengers) || 1,
    p_travel_class: travelClass || null,
  });

  if (error) throw error;
  return data || [];
}

/**
 * Fetch detailed schedule info, full route stops, and class-wise seat inventory.
 */
export async function fetchTrainScheduleDetails({
  scheduleId,
  sourceStationId,
  destStationId,
}) {
  const { data, error } = await supabase.rpc('get_train_schedule_details', {
    p_schedule_id: scheduleId,
    p_source_station_id: sourceStationId,
    p_dest_station_id: destStationId,
  });

  if (error) throw error;
  if (!data) {
    throw new Error('Train schedule not found or route stops do not match.');
  }
  return data;
}
