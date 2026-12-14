-- 1. Add IRCTC-style Travel Insurance columns to bookings
ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS travel_insurance BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS insurance_fee NUMERIC(10, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS insurance_policy_no TEXT;

-- 2. Add Preferred Berth and structured Bogie / Seat / Berth allocation columns to passengers
ALTER TABLE public.passengers
  ADD COLUMN IF NOT EXISTS berth_preference TEXT NOT NULL DEFAULT 'No Preference',
  ADD COLUMN IF NOT EXISTS coach_number TEXT,
  ADD COLUMN IF NOT EXISTS seat_number INTEGER,
  ADD COLUMN IF NOT EXISTS berth_type TEXT;

-- 3. Helper function inside private schema to map Indian Railways coach/seat -> berth code
CREATE OR REPLACE FUNCTION private.get_indian_berth_type(
  p_travel_class TEXT,
  p_seat_no INTEGER
)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
SET search_path TO ''
AS $fn$
DECLARE
  v_mod INTEGER;
BEGIN
  IF p_seat_no IS NULL OR p_seat_no < 1 THEN
    RETURN 'LB';
  END IF;

  IF p_travel_class IN ('2S', 'CC') THEN
    v_mod := p_seat_no % 5;
    IF v_mod IN (1, 0) THEN RETURN 'WS';
    ELSIF v_mod = 2 THEN RETURN 'MS';
    ELSE RETURN 'AS';
    END IF;
  ELSIF p_travel_class = '2A' THEN
    v_mod := p_seat_no % 6;
    IF v_mod IN (1, 3) THEN RETURN 'LB';
    ELSIF v_mod IN (2, 4) THEN RETURN 'UB';
    ELSIF v_mod = 5 THEN RETURN 'SL';
    ELSE RETURN 'SU';
    END IF;
  ELSIF p_travel_class = '1A' THEN
    v_mod := p_seat_no % 4;
    IF v_mod IN (1, 3) THEN RETURN 'LB';
    ELSE RETURN 'UB';
    END IF;
  ELSE
    -- SL and 3A use standard 8-berth bays
    v_mod := p_seat_no % 8;
    IF v_mod IN (1, 4) THEN RETURN 'LB';
    ELSIF v_mod IN (2, 5) THEN RETURN 'MB';
    ELSIF v_mod IN (3, 6) THEN RETURN 'UB';
    ELSIF v_mod = 7 THEN RETURN 'SL';
    ELSE RETURN 'SU';
    END IF;
  END IF;
END;
$fn$;

-- 4. Backfill existing confirmed passenger records cleanly
WITH parsed AS (
  SELECT
    p.id,
    b.travel_class,
    regexp_match(p.seat_label, '([A-Z][0-9]+)-([0-9]+)') AS m
  FROM public.passengers p
  JOIN public.bookings b ON b.id = p.booking_id
  WHERE p.seat_label IS NOT NULL
    AND p.coach_number IS NULL
)
UPDATE public.passengers p
SET
  coach_number = parsed.m[1],
  seat_number = (parsed.m[2])::INTEGER,
  berth_type = private.get_indian_berth_type(parsed.travel_class, (parsed.m[2])::INTEGER)
FROM parsed
WHERE p.id = parsed.id
  AND parsed.m IS NOT NULL;

-- 5. Update create_pending_booking with berth_preference and travel_insurance (INR 0.45 / pax)
DROP FUNCTION IF EXISTS public.create_pending_booking(uuid, uuid, uuid, text, jsonb, text);

CREATE OR REPLACE FUNCTION public.create_pending_booking(
  p_schedule_id uuid,
  p_source_station_id uuid,
  p_dest_station_id uuid,
  p_travel_class text,
  p_passengers jsonb,
  p_contact_phone text,
  p_travel_insurance boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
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
  v_ticket_fare NUMERIC(10, 2);
  v_insurance_fee NUMERIC(10, 2);
  v_total_fare NUMERIC(10, 2);
  v_booking_id UUID;
  v_passenger JSONB;
  v_name TEXT;
  v_age INTEGER;
  v_gender TEXT;
  v_pref TEXT;
  v_allowed_prefs TEXT[] := ARRAY[
    'No Preference',
    'Lower Berth (LB)',
    'Middle Berth (MB)',
    'Upper Berth (UB)',
    'Side Lower (SL)',
    'Side Upper (SU)',
    'Window Seat (WS)',
    'Aisle Seat (AS)'
  ];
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

  IF p_travel_class NOT IN ('2S', 'SL', 'CC', '3A', '2A', '1A') THEN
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
    v_pref := COALESCE(NULLIF(trim(COALESCE(v_passenger ->> 'berth_preference', '')), ''), 'No Preference');

    IF char_length(v_name) < 2 THEN
      RAISE EXCEPTION 'Every passenger must have a valid full name.';
    END IF;
    IF v_age IS NULL OR v_age < 1 OR v_age > 120 THEN
      RAISE EXCEPTION 'Passenger age must be between 1 and 120.';
    END IF;
    IF v_gender NOT IN ('Male', 'Female', 'Other') THEN
      RAISE EXCEPTION 'Please select a valid gender for every passenger.';
    END IF;
    IF NOT (v_pref = ANY(v_allowed_prefs)) THEN
      RAISE EXCEPTION 'Invalid berth preference selected.';
    END IF;
  END LOOP;

  v_unit_fare := private.calculate_segment_fare(
    v_inventory.fare,
    v_src_stop.distance_from_origin,
    v_dst_stop.distance_from_origin,
    v_max_dist
  );
  v_ticket_fare := v_unit_fare * v_passenger_count;
  v_insurance_fee := CASE
    WHEN COALESCE(p_travel_insurance, false) THEN ROUND((v_passenger_count * 0.45)::NUMERIC, 2)
    ELSE 0.00
  END;
  v_total_fare := v_ticket_fare + v_insurance_fee;

  INSERT INTO public.bookings (
    pnr, user_id, schedule_id, source_station_id, destination_station_id,
    travel_class, passenger_count, total_fare, booking_status, payment_status,
    contact_phone, travel_insurance, insurance_fee
  )
  VALUES (
    NULL, v_user_id, p_schedule_id, p_source_station_id, p_dest_station_id,
    p_travel_class, v_passenger_count, v_total_fare, 'pending_payment', 'pending',
    trim(p_contact_phone), COALESCE(p_travel_insurance, false), v_insurance_fee
  )
  RETURNING id INTO v_booking_id;

  FOR v_passenger IN SELECT * FROM jsonb_array_elements(p_passengers)
  LOOP
    v_pref := COALESCE(NULLIF(trim(COALESCE(v_passenger ->> 'berth_preference', '')), ''), 'No Preference');
    INSERT INTO public.passengers (
      booking_id, passenger_name, age, gender, id_type, id_number, berth_preference
    )
    VALUES (
      v_booking_id,
      trim(v_passenger ->> 'passenger_name'),
      (v_passenger ->> 'age')::INTEGER,
      trim(v_passenger ->> 'gender'),
      NULLIF(trim(COALESCE(v_passenger ->> 'id_type', '')), ''),
      NULLIF(trim(COALESCE(v_passenger ->> 'id_number', '')), ''),
      v_pref
    );
  END LOOP;

  RETURN jsonb_build_object(
    'booking_id', v_booking_id,
    'unit_fare', v_unit_fare,
    'ticket_fare', v_ticket_fare,
    'travel_insurance', COALESCE(p_travel_insurance, false),
    'insurance_fee', v_insurance_fee,
    'total_fare', v_total_fare,
    'passenger_count', v_passenger_count,
    'booking_status', 'pending_payment'
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.create_pending_booking(uuid, uuid, uuid, text, jsonb, text, boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_pending_booking(uuid, uuid, uuid, text, jsonb, text, boolean) FROM anon;
GRANT EXECUTE ON FUNCTION public.create_pending_booking(uuid, uuid, uuid, text, jsonb, text, boolean) TO authenticated;

-- 6. Update process_simulated_payment to assign realistic coach/bogie, seat no, berth type, and insurance policy no
CREATE OR REPLACE FUNCTION public.process_simulated_payment(
  p_booking_id uuid,
  p_payment_method text,
  p_simulate_outcome text DEFAULT 'success'::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_user_id UUID;
  v_booking RECORD;
  v_inventory RECORD;
  v_payment_ref TEXT;
  v_pnr TEXT;
  v_policy_no TEXT;
  v_coach_prefix TEXT;
  v_coach_num INTEGER;
  v_seat_start INTEGER;
  v_pax RECORD;
  v_idx INTEGER := 0;
  v_is_rac BOOLEAN := false;
  v_target_code TEXT;
  v_candidate INTEGER;
  v_assigned_seat INTEGER;
  v_assigned_berth TEXT;
  v_used_seats INTEGER[] := '{}';
  v_scan INTEGER;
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

  v_is_rac := (v_inventory.available_seats <= 8);
  v_seat_start := (v_inventory.total_seats - v_inventory.available_seats) + 1;

  UPDATE public.seat_inventory
  SET available_seats = available_seats - v_booking.passenger_count
  WHERE id = v_inventory.id;

  v_pnr := private.generate_unique_pnr();
  v_policy_no := CASE
    WHEN COALESCE(v_booking.travel_insurance, false)
    THEN 'RBINS-' || to_char(CURRENT_DATE, 'YYYYMMDD') || '-' || upper(substring(replace(gen_random_uuid()::TEXT, '-', '') FROM 1 FOR 6))
    ELSE NULL
  END;

  v_coach_num := ((abs(hashtext(v_booking.id::TEXT)) % 4) + 1);
  v_coach_prefix := CASE v_booking.travel_class
    WHEN '2S' THEN 'D' || v_coach_num::TEXT
    WHEN 'SL' THEN 'S' || (v_coach_num + 1)::TEXT
    WHEN 'CC' THEN 'C' || v_coach_num::TEXT
    WHEN '3A' THEN 'B' || v_coach_num::TEXT
    WHEN '2A' THEN 'A' || LEAST(v_coach_num, 3)::TEXT
    WHEN '1A' THEN 'H1'
    ELSE 'S1'
  END;

  FOR v_pax IN
    SELECT id, berth_preference
    FROM public.passengers
    WHERE booking_id = v_booking.id
    ORDER BY created_at ASC
  LOOP
    v_idx := v_idx + 1;
    v_candidate := GREATEST(1, ((v_seat_start + v_idx - 2) % 72) + 1);

    v_target_code := CASE
      WHEN v_pax.berth_preference LIKE '%(LB)%' THEN 'LB'
      WHEN v_pax.berth_preference LIKE '%(MB)%' THEN 'MB'
      WHEN v_pax.berth_preference LIKE '%(UB)%' THEN 'UB'
      WHEN v_pax.berth_preference LIKE '%(SL)%' THEN 'SL'
      WHEN v_pax.berth_preference LIKE '%(SU)%' THEN 'SU'
      WHEN v_pax.berth_preference LIKE '%(WS)%' THEN 'WS'
      WHEN v_pax.berth_preference LIKE '%(AS)%' THEN 'AS'
      ELSE NULL
    END;

    v_assigned_seat := NULL;

    IF v_target_code IS NOT NULL AND NOT v_is_rac THEN
      FOR v_scan IN 0..15 LOOP
        DECLARE
          v_try INTEGER := ((v_candidate - 1 + v_scan) % 72) + 1;
        BEGIN
          IF NOT (v_try = ANY(v_used_seats))
             AND private.get_indian_berth_type(v_booking.travel_class, v_try) = v_target_code THEN
            v_assigned_seat := v_try;
            EXIT;
          END IF;
        END;
      END LOOP;
    END IF;

    IF v_assigned_seat IS NULL THEN
      v_assigned_seat := v_candidate;
      WHILE v_assigned_seat = ANY(v_used_seats) LOOP
        v_assigned_seat := (v_assigned_seat % 72) + 1;
      END LOOP;
    END IF;

    v_used_seats := array_append(v_used_seats, v_assigned_seat);
    v_assigned_berth := CASE
      WHEN v_is_rac THEN 'SL'
      ELSE private.get_indian_berth_type(v_booking.travel_class, v_assigned_seat)
    END;

    UPDATE public.passengers
    SET coach_number = v_coach_prefix,
        seat_number = v_assigned_seat,
        berth_type = v_assigned_berth,
        seat_label = (CASE WHEN v_is_rac THEN 'RAC/' ELSE 'CNF/' END)
                     || v_coach_prefix || '-' || v_assigned_seat::TEXT
                     || ' (' || v_assigned_berth || ')'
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
      payment_status = 'paid',
      insurance_policy_no = v_policy_no
  WHERE id = v_booking.id;

  RETURN jsonb_build_object(
    'success', true,
    'booking_id', v_booking.id,
    'pnr', v_pnr,
    'payment_reference', v_payment_ref,
    'payment_status', 'paid',
    'booking_status', 'confirmed',
    'insurance_policy_no', v_policy_no,
    'total_fare', v_booking.total_fare
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.process_simulated_payment(uuid, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.process_simulated_payment(uuid, text, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.process_simulated_payment(uuid, text, text) TO authenticated;
