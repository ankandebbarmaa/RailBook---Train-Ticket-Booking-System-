-- RailBook Atomic Booking, Search, Payment & Cancellation Functions

CREATE OR REPLACE FUNCTION private.generate_unique_pnr()
RETURNS TEXT
LANGUAGE plpgsql
SET search_path TO ''
AS $$
DECLARE
  v_pnr TEXT;
  v_exists BOOLEAN;
BEGIN
  LOOP
    v_pnr := '84' || lpad(floor(random() * 100000000)::BIGINT::TEXT, 8, '0');
    SELECT EXISTS (SELECT 1 FROM public.bookings WHERE pnr = v_pnr) INTO v_exists;
    EXIT WHEN NOT v_exists;
  END LOOP;
  RETURN v_pnr;
END;
$$;

CREATE OR REPLACE FUNCTION private.calculate_segment_fare(
  p_base_fare NUMERIC,
  p_src_dist INTEGER,
  p_dst_dist INTEGER,
  p_max_dist INTEGER
)
RETURNS NUMERIC
LANGUAGE sql
IMMUTABLE
SET search_path TO ''
AS $$
  SELECT CASE
    WHEN p_max_dist IS NULL OR p_max_dist <= 0 THEN ROUND(p_base_fare, 0)
    ELSE ROUND(
      p_base_fare * GREATEST(0.35, LEAST(1.0, (p_dst_dist - p_src_dist)::NUMERIC / p_max_dist::NUMERIC)),
      0
    )
  END;
$$;

CREATE OR REPLACE FUNCTION public.search_trains(
  p_source_station_id UUID,
  p_dest_station_id UUID,
  p_journey_date DATE,
  p_passengers INTEGER DEFAULT 1,
  p_travel_class TEXT DEFAULT NULL
)
RETURNS TABLE (
  schedule_id UUID,
  train_id UUID,
  train_number TEXT,
  train_name TEXT,
  description TEXT,
  journey_date DATE,
  source_station_id UUID,
  source_station_name TEXT,
  source_station_code TEXT,
  source_city TEXT,
  dest_station_id UUID,
  dest_station_name TEXT,
  dest_station_code TEXT,
  dest_city TEXT,
  departure_time TIME WITHOUT TIME ZONE,
  arrival_time TIME WITHOUT TIME ZONE,
  departure_day_offset INTEGER,
  arrival_day_offset INTEGER,
  duration_minutes INTEGER,
  distance_km INTEGER,
  classes JSONB
)
LANGUAGE plpgsql
STABLE
SET search_path TO ''
AS $$
BEGIN
  IF p_source_station_id IS NULL OR p_dest_station_id IS NULL THEN
    RAISE EXCEPTION 'Source and destination stations are required.';
  END IF;

  IF p_source_station_id = p_dest_station_id THEN
    RAISE EXCEPTION 'Source and destination stations cannot be identical.';
  END IF;

  IF p_journey_date IS NULL OR p_journey_date < CURRENT_DATE THEN
    RAISE EXCEPTION 'Journey date cannot be in the past.';
  END IF;

  IF p_passengers IS NULL OR p_passengers < 1 OR p_passengers > 6 THEN
    RAISE EXCEPTION 'Passenger count must be between 1 and 6.';
  END IF;

  RETURN QUERY
  WITH route_bounds AS (
    SELECT ts_all.train_id, MAX(ts_all.distance_from_origin) AS max_dist
    FROM public.train_stops ts_all
    GROUP BY ts_all.train_id
  )
  SELECT
    sch.id AS schedule_id,
    tr.id AS train_id,
    tr.train_number,
    tr.train_name,
    tr.description,
    sch.journey_date,
    src_st.id AS source_station_id,
    src_st.station_name AS source_station_name,
    src_st.station_code AS source_station_code,
    src_st.city AS source_city,
    dst_st.id AS dest_station_id,
    dst_st.station_name AS dest_station_name,
    dst_st.station_code AS dest_station_code,
    dst_st.city AS dest_city,
    COALESCE(src_stop.departure_time, src_stop.arrival_time) AS departure_time,
    COALESCE(dst_stop.arrival_time, dst_stop.departure_time) AS arrival_time,
    src_stop.day_offset AS departure_day_offset,
    dst_stop.day_offset AS arrival_day_offset,
    (
      (dst_stop.day_offset - src_stop.day_offset) * 1440
      + ROUND(EXTRACT(EPOCH FROM (
          COALESCE(dst_stop.arrival_time, dst_stop.departure_time)
          - COALESCE(src_stop.departure_time, src_stop.arrival_time)
        )) / 60)::INTEGER
    ) AS duration_minutes,
    (dst_stop.distance_from_origin - src_stop.distance_from_origin) AS distance_km,
    (
      SELECT jsonb_agg(
        jsonb_build_object(
          'travel_class', si.travel_class,
          'total_seats', si.total_seats,
          'available_seats', si.available_seats,
          'fare', private.calculate_segment_fare(
            si.fare,
            src_stop.distance_from_origin,
            dst_stop.distance_from_origin,
            rb.max_dist
          )
        )
        ORDER BY CASE si.travel_class
          WHEN 'SL' THEN 1
          WHEN '3A' THEN 2
          WHEN '2A' THEN 3
          WHEN '1A' THEN 4
          ELSE 5
        END
      )
      FROM public.seat_inventory si
      WHERE si.schedule_id = sch.id
        AND (p_travel_class IS NULL OR p_travel_class = '' OR si.travel_class = p_travel_class)
    ) AS classes
  FROM public.train_schedules sch
  JOIN public.trains tr ON tr.id = sch.train_id
  JOIN public.train_stops src_stop ON src_stop.train_id = tr.id AND src_stop.station_id = p_source_station_id
  JOIN public.train_stops dst_stop ON dst_stop.train_id = tr.id AND dst_stop.station_id = p_dest_station_id
  JOIN public.stations src_st ON src_st.id = src_stop.station_id
  JOIN public.stations dst_st ON dst_st.id = dst_stop.station_id
  JOIN route_bounds rb ON rb.train_id = tr.id
  WHERE tr.active = true
    AND sch.active = true
    AND sch.journey_date = p_journey_date
    AND src_stop.stop_sequence < dst_stop.stop_sequence
    AND EXISTS (
      SELECT 1 FROM public.seat_inventory si2
      WHERE si2.schedule_id = sch.id
        AND (p_travel_class IS NULL OR p_travel_class = '' OR si2.travel_class = p_travel_class)
    )
  ORDER BY COALESCE(src_stop.departure_time, src_stop.arrival_time) ASC;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_train_schedule_details(
  p_schedule_id UUID,
  p_source_station_id UUID,
  p_dest_station_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SET search_path TO ''
AS $$
DECLARE
  v_result JSONB;
BEGIN
  WITH route_bounds AS (
    SELECT ts_all.train_id, MAX(ts_all.distance_from_origin) AS max_dist
    FROM public.train_stops ts_all
    GROUP BY ts_all.train_id
  )
  SELECT jsonb_build_object(
    'schedule_id', sch.id,
    'journey_date', sch.journey_date,
    'train_id', tr.id,
    'train_number', tr.train_number,
    'train_name', tr.train_name,
    'description', tr.description,
    'source_station', jsonb_build_object(
      'id', src_st.id,
      'station_name', src_st.station_name,
      'station_code', src_st.station_code,
      'city', src_st.city,
      'state', src_st.state,
      'departure_time', COALESCE(src_stop.departure_time, src_stop.arrival_time),
      'day_offset', src_stop.day_offset,
      'stop_sequence', src_stop.stop_sequence
    ),
    'dest_station', jsonb_build_object(
      'id', dst_st.id,
      'station_name', dst_st.station_name,
      'station_code', dst_st.station_code,
      'city', dst_st.city,
      'state', dst_st.state,
      'arrival_time', COALESCE(dst_stop.arrival_time, dst_stop.departure_time),
      'day_offset', dst_stop.day_offset,
      'stop_sequence', dst_stop.stop_sequence
    ),
    'duration_minutes', (
      (dst_stop.day_offset - src_stop.day_offset) * 1440
      + ROUND(EXTRACT(EPOCH FROM (
          COALESCE(dst_stop.arrival_time, dst_stop.departure_time)
          - COALESCE(src_stop.departure_time, src_stop.arrival_time)
        )) / 60)::INTEGER
    ),
    'distance_km', (dst_stop.distance_from_origin - src_stop.distance_from_origin),
    'classes', (
      SELECT jsonb_agg(
        jsonb_build_object(
          'travel_class', si.travel_class,
          'total_seats', si.total_seats,
          'available_seats', si.available_seats,
          'fare', private.calculate_segment_fare(
            si.fare,
            src_stop.distance_from_origin,
            dst_stop.distance_from_origin,
            rb.max_dist
          )
        )
        ORDER BY CASE si.travel_class
          WHEN 'SL' THEN 1
          WHEN '3A' THEN 2
          WHEN '2A' THEN 3
          WHEN '1A' THEN 4
          ELSE 5
        END
      )
      FROM public.seat_inventory si
      WHERE si.schedule_id = sch.id
    ),
    'stops', (
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', stp.id,
          'stop_sequence', stp.stop_sequence,
          'station_id', st.id,
          'station_name', st.station_name,
          'station_code', st.station_code,
          'city', st.city,
          'arrival_time', stp.arrival_time,
          'departure_time', stp.departure_time,
          'day_offset', stp.day_offset,
          'distance_from_origin', stp.distance_from_origin
        )
        ORDER BY stp.stop_sequence ASC
      )
      FROM public.train_stops stp
      JOIN public.stations st ON st.id = stp.station_id
      WHERE stp.train_id = tr.id
    )
  )
  INTO v_result
  FROM public.train_schedules sch
  JOIN public.trains tr ON tr.id = sch.train_id
  JOIN public.train_stops src_stop ON src_stop.train_id = tr.id AND src_stop.station_id = p_source_station_id
  JOIN public.train_stops dst_stop ON dst_stop.train_id = tr.id AND dst_stop.station_id = p_dest_station_id
  JOIN public.stations src_st ON src_st.id = src_stop.station_id
  JOIN public.stations dst_st ON dst_st.id = dst_stop.station_id
  JOIN route_bounds rb ON rb.train_id = tr.id
  WHERE sch.id = p_schedule_id
    AND tr.active = true
    AND sch.active = true
    AND src_stop.stop_sequence < dst_stop.stop_sequence;

  RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_popular_routes()
RETURNS TABLE (
  train_id UUID,
  train_number TEXT,
  train_name TEXT,
  source_station_id UUID,
  source_city TEXT,
  source_code TEXT,
  dest_station_id UUID,
  dest_city TEXT,
  dest_code TEXT,
  next_journey_date DATE,
  duration_minutes INTEGER,
  starting_fare NUMERIC
)
LANGUAGE sql
STABLE
SET search_path TO ''
AS $$
  WITH train_endpoints AS (
    SELECT
      tr.id AS train_id,
      tr.train_number,
      tr.train_name,
      MIN(stp.stop_sequence) AS first_seq,
      MAX(stp.stop_sequence) AS last_seq
    FROM public.trains tr
    JOIN public.train_stops stp ON stp.train_id = tr.id
    WHERE tr.active = true
    GROUP BY tr.id, tr.train_number, tr.train_name
    HAVING COUNT(*) >= 2
  ),
  upcoming_schedules AS (
    SELECT
      sch.train_id,
      MIN(sch.journey_date) AS next_date
    FROM public.train_schedules sch
    WHERE sch.active = true
      AND sch.journey_date >= CURRENT_DATE
    GROUP BY sch.train_id
  )
  SELECT
    te.train_id,
    te.train_number,
    te.train_name,
    src_st.id AS source_station_id,
    src_st.city AS source_city,
    src_st.station_code AS source_code,
    dst_st.id AS dest_station_id,
    dst_st.city AS dest_city,
    dst_st.station_code AS dest_code,
    us.next_date AS next_journey_date,
    (
      (dst_stop.day_offset - src_stop.day_offset) * 1440
      + ROUND(EXTRACT(EPOCH FROM (
          COALESCE(dst_stop.arrival_time, dst_stop.departure_time)
          - COALESCE(src_stop.departure_time, src_stop.arrival_time)
        )) / 60)::INTEGER
    ) AS duration_minutes,
    (
      SELECT MIN(si.fare)
      FROM public.train_schedules sch2
      JOIN public.seat_inventory si ON si.schedule_id = sch2.id
      WHERE sch2.train_id = te.train_id
        AND sch2.journey_date = us.next_date
    ) AS starting_fare
  FROM train_endpoints te
  JOIN upcoming_schedules us ON us.train_id = te.train_id
  JOIN public.train_stops src_stop ON src_stop.train_id = te.train_id AND src_stop.stop_sequence = te.first_seq
  JOIN public.train_stops dst_stop ON dst_stop.train_id = te.train_id AND dst_stop.stop_sequence = te.last_seq
  JOIN public.stations src_st ON src_st.id = src_stop.station_id
  JOIN public.stations dst_st ON dst_st.id = dst_stop.station_id
  ORDER BY te.train_number ASC
  LIMIT 6;
$$;

CREATE OR REPLACE FUNCTION public.create_pending_booking(
  p_schedule_id UUID,
  p_source_station_id UUID,
  p_dest_station_id UUID,
  p_travel_class TEXT,
  p_passengers JSONB,
  p_contact_phone TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_user_id UUID;
  v_user_active BOOLEAN;
  v_passenger_count INTEGER;
  v_schedule RECORD;
  v_src_stop RECORD;
  v_dst_stop RECORD;
  v_max_dist INTEGER;
  v_inventory RECORD;
  v_unit_fare NUMERIC(10, 2);
  v_total_fare NUMERIC(10, 2);
  v_booking_id UUID;
  v_passenger JSONB;
  v_name TEXT;
  v_age INTEGER;
  v_gender TEXT;
BEGIN
  v_user_id := (SELECT auth.uid());
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication is required to create a booking.';
  END IF;

  SELECT active INTO v_user_active FROM public.profiles WHERE id = v_user_id;
  IF NOT COALESCE(v_user_active, false) THEN
    RAISE EXCEPTION 'Your account is currently deactivated. Contact support.';
  END IF;

  IF p_passengers IS NULL OR jsonb_typeof(p_passengers) <> 'array' THEN
    RAISE EXCEPTION 'Passenger details must be a non-empty list.';
  END IF;

  v_passenger_count := jsonb_array_length(p_passengers);
  IF v_passenger_count < 1 OR v_passenger_count > 6 THEN
    RAISE EXCEPTION 'You can book between 1 and 6 passengers per ticket.';
  END IF;

  IF p_travel_class NOT IN ('SL', '3A', '2A', '1A') THEN
    RAISE EXCEPTION 'Invalid travel class selected.';
  END IF;

  IF p_contact_phone IS NULL OR trim(p_contact_phone) !~ '^[0-9+\-\s]{10,15}$' THEN
    RAISE EXCEPTION 'Please provide a valid contact phone number.';
  END IF;

  SELECT sch.id, sch.train_id, sch.journey_date, sch.active AS sch_active, tr.active AS tr_active
  INTO v_schedule
  FROM public.train_schedules sch
  JOIN public.trains tr ON tr.id = sch.train_id
  WHERE sch.id = p_schedule_id;

  IF NOT FOUND OR NOT v_schedule.sch_active OR NOT v_schedule.tr_active THEN
    RAISE EXCEPTION 'Selected train schedule is unavailable.';
  END IF;

  IF v_schedule.journey_date < CURRENT_DATE THEN
    RAISE EXCEPTION 'Cannot book tickets for past journey dates.';
  END IF;

  SELECT * INTO v_src_stop
  FROM public.train_stops
  WHERE train_id = v_schedule.train_id AND station_id = p_source_station_id;

  SELECT * INTO v_dst_stop
  FROM public.train_stops
  WHERE train_id = v_schedule.train_id AND station_id = p_dest_station_id;

  IF v_src_stop.id IS NULL OR v_dst_stop.id IS NULL THEN
    RAISE EXCEPTION 'Selected stations are not part of this train route.';
  END IF;

  IF v_src_stop.stop_sequence >= v_dst_stop.stop_sequence THEN
    RAISE EXCEPTION 'Invalid route direction between selected stations.';
  END IF;

  SELECT MAX(distance_from_origin) INTO v_max_dist
  FROM public.train_stops
  WHERE train_id = v_schedule.train_id;

  SELECT * INTO v_inventory
  FROM public.seat_inventory
  WHERE schedule_id = p_schedule_id
    AND travel_class = p_travel_class
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Selected travel class is not offered on this schedule.';
  END IF;

  IF v_inventory.available_seats < v_passenger_count THEN
    RAISE EXCEPTION 'Only % seats remain in % class.', v_inventory.available_seats, p_travel_class;
  END IF;

  FOR v_passenger IN SELECT * FROM jsonb_array_elements(p_passengers)
  LOOP
    v_name := trim(COALESCE(v_passenger ->> 'passenger_name', ''));
    v_age := (v_passenger ->> 'age')::INTEGER;
    v_gender := trim(COALESCE(v_passenger ->> 'gender', ''));

    IF char_length(v_name) < 2 THEN
      RAISE EXCEPTION 'Every passenger must have a valid full name.';
    END IF;
    IF v_age IS NULL OR v_age < 1 OR v_age > 120 THEN
      RAISE EXCEPTION 'Passenger age must be between 1 and 120.';
    END IF;
    IF v_gender NOT IN ('Male', 'Female', 'Other') THEN
      RAISE EXCEPTION 'Please select a valid gender for every passenger.';
    END IF;
  END LOOP;

  v_unit_fare := private.calculate_segment_fare(
    v_inventory.fare,
    v_src_stop.distance_from_origin,
    v_dst_stop.distance_from_origin,
    v_max_dist
  );
  v_total_fare := v_unit_fare * v_passenger_count;

  INSERT INTO public.bookings (
    pnr, user_id, schedule_id, source_station_id, destination_station_id,
    travel_class, passenger_count, total_fare, booking_status, payment_status, contact_phone
  )
  VALUES (
    NULL, v_user_id, p_schedule_id, p_source_station_id, p_dest_station_id,
    p_travel_class, v_passenger_count, v_total_fare, 'pending_payment', 'pending', trim(p_contact_phone)
  )
  RETURNING id INTO v_booking_id;

  FOR v_passenger IN SELECT * FROM jsonb_array_elements(p_passengers)
  LOOP
    INSERT INTO public.passengers (
      booking_id, passenger_name, age, gender, id_type, id_number
    )
    VALUES (
      v_booking_id,
      trim(v_passenger ->> 'passenger_name'),
      (v_passenger ->> 'age')::INTEGER,
      trim(v_passenger ->> 'gender'),
      NULLIF(trim(COALESCE(v_passenger ->> 'id_type', '')), ''),
      NULLIF(trim(COALESCE(v_passenger ->> 'id_number', '')), '')
    );
  END LOOP;

  RETURN jsonb_build_object(
    'booking_id', v_booking_id,
    'unit_fare', v_unit_fare,
    'total_fare', v_total_fare,
    'passenger_count', v_passenger_count,
    'booking_status', 'pending_payment'
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.process_simulated_payment(
  p_booking_id UUID,
  p_payment_method TEXT,
  p_simulate_outcome TEXT DEFAULT 'success'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_user_id UUID;
  v_booking RECORD;
  v_inventory RECORD;
  v_payment_ref TEXT;
  v_pnr TEXT;
  v_coach_prefix TEXT;
  v_seat_start INTEGER;
  v_pax RECORD;
  v_idx INTEGER := 0;
BEGIN
  v_user_id := (SELECT auth.uid());
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication is required to complete payment.';
  END IF;

  IF p_payment_method NOT IN ('UPI', 'Debit Card', 'Credit Card', 'Net Banking') THEN
    RAISE EXCEPTION 'Unsupported payment method.';
  END IF;

  IF p_simulate_outcome NOT IN ('success', 'failed') THEN
    RAISE EXCEPTION 'Invalid payment simulation outcome.';
  END IF;

  SELECT * INTO v_booking
  FROM public.bookings
  WHERE id = p_booking_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Booking not found.';
  END IF;

  IF v_booking.user_id <> v_user_id THEN
    RAISE EXCEPTION 'You are not authorized to pay for this booking.';
  END IF;

  IF v_booking.booking_status = 'confirmed' OR v_booking.payment_status = 'paid' THEN
    RAISE EXCEPTION 'This booking has already been paid and confirmed (PNR: %).', v_booking.pnr;
  END IF;

  IF v_booking.booking_status = 'cancelled' THEN
    RAISE EXCEPTION 'Cancelled bookings cannot be paid.';
  END IF;

  v_payment_ref := 'RBPAY-' || upper(substring(replace(gen_random_uuid()::TEXT, '-', '') FROM 1 FOR 12));

  IF p_simulate_outcome = 'failed' THEN
    INSERT INTO public.payments (
      booking_id, payment_reference, payment_method, amount, payment_status
    ) VALUES (
      v_booking.id, v_payment_ref, p_payment_method, v_booking.total_fare, 'failed'
    );

    UPDATE public.bookings
    SET booking_status = 'payment_failed',
        payment_status = 'failed'
    WHERE id = v_booking.id;

    RETURN jsonb_build_object(
      'success', false,
      'code', 'PAYMENT_FAILED',
      'booking_id', v_booking.id,
      'payment_reference', v_payment_ref,
      'payment_status', 'failed',
      'booking_status', 'payment_failed',
      'message', 'Simulated payment declined by demo bank gateway. You can retry payment or cancel.'
    );
  END IF;

  SELECT * INTO v_inventory
  FROM public.seat_inventory
  WHERE schedule_id = v_booking.schedule_id
    AND travel_class = v_booking.travel_class
  FOR UPDATE;

  IF NOT FOUND OR v_inventory.available_seats < v_booking.passenger_count THEN
    INSERT INTO public.payments (
      booking_id, payment_reference, payment_method, amount, payment_status
    ) VALUES (
      v_booking.id, v_payment_ref, p_payment_method, v_booking.total_fare, 'failed'
    );

    UPDATE public.bookings
    SET booking_status = 'payment_failed',
        payment_status = 'failed'
    WHERE id = v_booking.id;

    RETURN jsonb_build_object(
      'success', false,
      'code', 'SEATS_UNAVAILABLE',
      'booking_id', v_booking.id,
      'payment_reference', v_payment_ref,
      'payment_status', 'failed',
      'booking_status', 'payment_failed',
      'message', 'Not enough seats remain in this class. No seats were reserved.'
    );
  END IF;

  v_seat_start := (v_inventory.total_seats - v_inventory.available_seats) + 1;

  UPDATE public.seat_inventory
  SET available_seats = available_seats - v_booking.passenger_count
  WHERE id = v_inventory.id;

  v_pnr := private.generate_unique_pnr();

  v_coach_prefix := CASE v_booking.travel_class
    WHEN 'SL' THEN 'S4'
    WHEN '3A' THEN 'B2'
    WHEN '2A' THEN 'A1'
    WHEN '1A' THEN 'H1'
    ELSE 'C1'
  END;

  FOR v_pax IN
    SELECT id FROM public.passengers
    WHERE booking_id = v_booking.id
    ORDER BY created_at ASC
  LOOP
    v_idx := v_idx + 1;
    UPDATE public.passengers
    SET seat_label = v_coach_prefix || '-' || (v_seat_start + v_idx - 1)::TEXT
    WHERE id = v_pax.id;
  END LOOP;

  INSERT INTO public.payments (
    booking_id, payment_reference, payment_method, amount, payment_status
  ) VALUES (
    v_booking.id, v_payment_ref, p_payment_method, v_booking.total_fare, 'paid'
  );

  UPDATE public.bookings
  SET pnr = v_pnr,
      booking_status = 'confirmed',
      payment_status = 'paid'
  WHERE id = v_booking.id;

  RETURN jsonb_build_object(
    'success', true,
    'booking_id', v_booking.id,
    'pnr', v_pnr,
    'payment_reference', v_payment_ref,
    'payment_status', 'paid',
    'booking_status', 'confirmed',
    'total_fare', v_booking.total_fare
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.cancel_booking(p_booking_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_user_id UUID;
  v_is_admin BOOLEAN;
  v_booking RECORD;
  v_journey_date DATE;
  v_refund_status TEXT;
BEGIN
  v_user_id := (SELECT auth.uid());
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication is required to cancel a booking.';
  END IF;

  v_is_admin := private.is_admin();

  SELECT * INTO v_booking
  FROM public.bookings
  WHERE id = p_booking_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Booking not found.';
  END IF;

  IF v_booking.user_id <> v_user_id AND NOT v_is_admin THEN
    RAISE EXCEPTION 'You are not authorized to cancel this booking.';
  END IF;

  IF v_booking.booking_status = 'cancelled' THEN
    RAISE EXCEPTION 'This booking has already been cancelled.';
  END IF;

  SELECT journey_date INTO v_journey_date
  FROM public.train_schedules
  WHERE id = v_booking.schedule_id;

  IF v_booking.booking_status = 'confirmed' AND v_journey_date < CURRENT_DATE THEN
    RAISE EXCEPTION 'Past journeys cannot be cancelled.';
  END IF;

  IF v_booking.booking_status = 'confirmed' THEN
    PERFORM 1
    FROM public.seat_inventory
    WHERE schedule_id = v_booking.schedule_id
      AND travel_class = v_booking.travel_class
    FOR UPDATE;

    UPDATE public.seat_inventory
    SET available_seats = LEAST(total_seats, available_seats + v_booking.passenger_count)
    WHERE schedule_id = v_booking.schedule_id
      AND travel_class = v_booking.travel_class;

    UPDATE public.payments
    SET payment_status = 'refunded'
    WHERE booking_id = v_booking.id
      AND payment_status = 'paid';

    v_refund_status := 'refunded';
  ELSE
    v_refund_status := v_booking.payment_status;
  END IF;

  UPDATE public.bookings
  SET booking_status = 'cancelled',
      payment_status = v_refund_status,
      cancellation_date = now()
  WHERE id = v_booking.id;

  RETURN jsonb_build_object(
    'success', true,
    'booking_id', v_booking.id,
    'booking_status', 'cancelled',
    'payment_status', v_refund_status,
    'seats_restored', (v_booking.booking_status = 'confirmed'),
    'message', CASE
      WHEN v_booking.booking_status = 'confirmed'
      THEN 'Booking cancelled. Seats restored and simulated refund processed.'
      ELSE 'Pending booking cancelled.'
    END
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.get_admin_dashboard_stats()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_result JSONB;
BEGIN
  IF NOT private.is_admin() THEN
    RAISE EXCEPTION 'Administrator privileges required.';
  END IF;

  SELECT jsonb_build_object(
    'total_users', (SELECT COUNT(*) FROM public.profiles),
    'total_trains', (SELECT COUNT(*) FROM public.trains),
    'total_stations', (SELECT COUNT(*) FROM public.stations),
    'total_bookings', (SELECT COUNT(*) FROM public.bookings),
    'confirmed_bookings', (SELECT COUNT(*) FROM public.bookings WHERE booking_status = 'confirmed'),
    'cancelled_bookings', (SELECT COUNT(*) FROM public.bookings WHERE booking_status = 'cancelled'),
    'demo_revenue', COALESCE((
      SELECT SUM(total_fare) FROM public.bookings WHERE booking_status = 'confirmed'
    ), 0)
  ) INTO v_result;

  RETURN v_result;
END;
$$;
