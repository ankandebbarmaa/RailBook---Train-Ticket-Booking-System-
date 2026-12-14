-- RailBook Initial PostgreSQL Schema, Indexes, Triggers & RLS Policies
-- Educational Railway Reservation Platform (Supabase PostgreSQL)

CREATE SCHEMA IF NOT EXISTS private;

-- 1. Profiles table linked to auth.users
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) >= 2),
  email TEXT NOT NULL,
  phone TEXT,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Railway Stations
CREATE TABLE IF NOT EXISTS public.stations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  station_name TEXT NOT NULL,
  station_code TEXT NOT NULL UNIQUE,
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Trains
CREATE TABLE IF NOT EXISTS public.trains (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  train_number TEXT NOT NULL UNIQUE,
  train_name TEXT NOT NULL,
  description TEXT DEFAULT '',
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. Train Route Stops (ordered sequence of stations per train)
CREATE TABLE IF NOT EXISTS public.train_stops (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  train_id UUID NOT NULL REFERENCES public.trains(id) ON DELETE CASCADE,
  station_id UUID NOT NULL REFERENCES public.stations(id) ON DELETE RESTRICT,
  stop_sequence INTEGER NOT NULL CHECK (stop_sequence > 0),
  arrival_time TIME WITHOUT TIME ZONE,
  departure_time TIME WITHOUT TIME ZONE,
  day_offset INTEGER NOT NULL DEFAULT 0 CHECK (day_offset >= 0),
  distance_from_origin INTEGER NOT NULL DEFAULT 0 CHECK (distance_from_origin >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_train_stops_sequence UNIQUE (train_id, stop_sequence),
  CONSTRAINT uq_train_stops_station UNIQUE (train_id, station_id)
);

-- 5. Train Schedules (per train per journey date)
CREATE TABLE IF NOT EXISTS public.train_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  train_id UUID NOT NULL REFERENCES public.trains(id) ON DELETE CASCADE,
  journey_date DATE NOT NULL,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_train_schedule_date UNIQUE (train_id, journey_date)
);

-- 6. Seat Inventory (per schedule and travel class)
CREATE TABLE IF NOT EXISTS public.seat_inventory (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  schedule_id UUID NOT NULL REFERENCES public.train_schedules(id) ON DELETE CASCADE,
  travel_class TEXT NOT NULL CHECK (travel_class IN ('SL', '3A', '2A', '1A')),
  total_seats INTEGER NOT NULL CHECK (total_seats > 0),
  available_seats INTEGER NOT NULL CHECK (available_seats >= 0),
  fare NUMERIC(10, 2) NOT NULL CHECK (fare > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_seat_inventory_schedule_class UNIQUE (schedule_id, travel_class)
);

-- 7. Bookings
CREATE TABLE IF NOT EXISTS public.bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pnr TEXT UNIQUE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  schedule_id UUID NOT NULL REFERENCES public.train_schedules(id) ON DELETE RESTRICT,
  source_station_id UUID NOT NULL REFERENCES public.stations(id) ON DELETE RESTRICT,
  destination_station_id UUID NOT NULL REFERENCES public.stations(id) ON DELETE RESTRICT,
  travel_class TEXT NOT NULL CHECK (travel_class IN ('SL', '3A', '2A', '1A')),
  passenger_count INTEGER NOT NULL CHECK (passenger_count >= 1 AND passenger_count <= 6),
  total_fare NUMERIC(10, 2) NOT NULL CHECK (total_fare > 0),
  booking_status TEXT NOT NULL DEFAULT 'pending_payment'
    CHECK (booking_status IN ('pending_payment', 'confirmed', 'cancelled', 'payment_failed')),
  payment_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (payment_status IN ('pending', 'paid', 'failed', 'refunded')),
  contact_phone TEXT,
  booking_date TIMESTAMPTZ NOT NULL DEFAULT now(),
  cancellation_date TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 8. Passengers
CREATE TABLE IF NOT EXISTS public.passengers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  passenger_name TEXT NOT NULL CHECK (char_length(trim(passenger_name)) >= 2),
  age INTEGER NOT NULL CHECK (age >= 1 AND age <= 120),
  gender TEXT NOT NULL CHECK (gender IN ('Male', 'Female', 'Other')),
  id_type TEXT,
  id_number TEXT,
  seat_label TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 9. Payments (Demonstration Gateway Records)
CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  payment_reference TEXT NOT NULL UNIQUE,
  payment_method TEXT NOT NULL CHECK (payment_method IN ('UPI', 'Debit Card', 'Credit Card', 'Net Banking')),
  amount NUMERIC(10, 2) NOT NULL CHECK (amount > 0),
  payment_status TEXT NOT NULL CHECK (payment_status IN ('pending', 'paid', 'failed', 'refunded')),
  transaction_date TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Performance Indexes
CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(email);
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_stations_code ON public.stations(station_code);
CREATE INDEX IF NOT EXISTS idx_stations_city ON public.stations(city);
CREATE INDEX IF NOT EXISTS idx_trains_number ON public.trains(train_number);
CREATE INDEX IF NOT EXISTS idx_trains_active ON public.trains(active);
CREATE INDEX IF NOT EXISTS idx_train_stops_train_seq ON public.train_stops(train_id, stop_sequence);
CREATE INDEX IF NOT EXISTS idx_train_stops_station ON public.train_stops(station_id);
CREATE INDEX IF NOT EXISTS idx_train_schedules_date_active ON public.train_schedules(journey_date, active);
CREATE INDEX IF NOT EXISTS idx_train_schedules_train_date ON public.train_schedules(train_id, journey_date);
CREATE INDEX IF NOT EXISTS idx_seat_inventory_schedule_class ON public.seat_inventory(schedule_id, travel_class);
CREATE INDEX IF NOT EXISTS idx_bookings_pnr ON public.bookings(pnr);
CREATE INDEX IF NOT EXISTS idx_bookings_user_created ON public.bookings(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bookings_schedule ON public.bookings(schedule_id);
CREATE INDEX IF NOT EXISTS idx_bookings_status ON public.bookings(booking_status);
CREATE INDEX IF NOT EXISTS idx_bookings_source_station ON public.bookings(source_station_id);
CREATE INDEX IF NOT EXISTS idx_bookings_dest_station ON public.bookings(destination_station_id);
CREATE INDEX IF NOT EXISTS idx_passengers_booking ON public.passengers(booking_id);
CREATE INDEX IF NOT EXISTS idx_payments_booking ON public.payments(booking_id);
CREATE INDEX IF NOT EXISTS idx_payments_reference ON public.payments(payment_reference);

-- Security Helper: Check Admin Role safely in private schema
CREATE OR REPLACE FUNCTION private.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = (SELECT auth.uid())
      AND p.role = 'admin'
      AND p.active = true
  );
$$;

-- Trigger Helper: Automatically create profile when auth.users row is inserted
CREATE OR REPLACE FUNCTION private.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_full_name TEXT;
  v_phone TEXT;
BEGIN
  v_full_name := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''),
    split_part(COALESCE(NEW.email, 'Passenger'), '@', 1)
  );
  v_phone := NULLIF(trim(NEW.raw_user_meta_data ->> 'phone'), '');

  INSERT INTO public.profiles (id, full_name, email, phone, role, active)
  VALUES (NEW.id, v_full_name, COALESCE(NEW.email, ''), v_phone, 'user', true)
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION private.handle_new_user();

-- Trigger Helper: Prevent non-admins from escalating role or changing active status
CREATE OR REPLACE FUNCTION private.guard_profile_sensitive_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  IF (NEW.role IS DISTINCT FROM OLD.role OR NEW.active IS DISTINCT FROM OLD.active) THEN
    IF NOT private.is_admin() AND current_user NOT IN ('postgres', 'supabase_admin', 'service_role') THEN
      RAISE EXCEPTION 'Only administrators can modify account role or active status.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_profile_sensitive_columns ON public.profiles;
CREATE TRIGGER trg_guard_profile_sensitive_columns
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION private.guard_profile_sensitive_columns();

-- Enable Row Level Security on all public tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trains ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.train_stops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.train_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seat_inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.passengers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

-- RLS Policies: Profiles
CREATE POLICY "Users can view own profile or admins view all"
  ON public.profiles FOR SELECT TO authenticated
  USING (((SELECT auth.uid()) = id) OR (SELECT private.is_admin()));

CREATE POLICY "Users can update own profile or admins update any"
  ON public.profiles FOR UPDATE TO authenticated
  USING (((SELECT auth.uid()) = id) OR (SELECT private.is_admin()))
  WITH CHECK (((SELECT auth.uid()) = id) OR (SELECT private.is_admin()));

-- RLS Policies: Stations
CREATE POLICY "Anyone can view stations"
  ON public.stations FOR SELECT TO anon, authenticated
  USING (true);

CREATE POLICY "Admins can insert stations"
  ON public.stations FOR INSERT TO authenticated
  WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "Admins can update stations"
  ON public.stations FOR UPDATE TO authenticated
  USING ((SELECT private.is_admin()))
  WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "Admins can delete stations"
  ON public.stations FOR DELETE TO authenticated
  USING ((SELECT private.is_admin()));

-- RLS Policies: Trains
CREATE POLICY "Public can view active trains and admins view all"
  ON public.trains FOR SELECT TO anon, authenticated
  USING ((active = true) OR (SELECT private.is_admin()));

CREATE POLICY "Admins can insert trains"
  ON public.trains FOR INSERT TO authenticated
  WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "Admins can update trains"
  ON public.trains FOR UPDATE TO authenticated
  USING ((SELECT private.is_admin()))
  WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "Admins can delete trains"
  ON public.trains FOR DELETE TO authenticated
  USING ((SELECT private.is_admin()));

-- RLS Policies: Train Stops
CREATE POLICY "Public can view stops for active trains"
  ON public.train_stops FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.trains t
      WHERE t.id = train_stops.train_id
        AND (t.active = true OR (SELECT private.is_admin()))
    )
  );

CREATE POLICY "Admins can insert train stops"
  ON public.train_stops FOR INSERT TO authenticated
  WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "Admins can update train stops"
  ON public.train_stops FOR UPDATE TO authenticated
  USING ((SELECT private.is_admin()))
  WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "Admins can delete train stops"
  ON public.train_stops FOR DELETE TO authenticated
  USING ((SELECT private.is_admin()));

-- RLS Policies: Train Schedules
CREATE POLICY "Public can view active schedules and admins view all"
  ON public.train_schedules FOR SELECT TO anon, authenticated
  USING ((active = true) OR (SELECT private.is_admin()));

CREATE POLICY "Admins can insert train schedules"
  ON public.train_schedules FOR INSERT TO authenticated
  WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "Admins can update train schedules"
  ON public.train_schedules FOR UPDATE TO authenticated
  USING ((SELECT private.is_admin()))
  WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "Admins can delete train schedules"
  ON public.train_schedules FOR DELETE TO authenticated
  USING ((SELECT private.is_admin()));

-- RLS Policies: Seat Inventory
CREATE POLICY "Public can view seat inventory for active schedules"
  ON public.seat_inventory FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.train_schedules ts
      WHERE ts.id = seat_inventory.schedule_id
        AND (ts.active = true OR (SELECT private.is_admin()))
    )
  );

CREATE POLICY "Admins can insert seat inventory"
  ON public.seat_inventory FOR INSERT TO authenticated
  WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "Admins can update seat inventory"
  ON public.seat_inventory FOR UPDATE TO authenticated
  USING ((SELECT private.is_admin()))
  WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "Admins can delete seat inventory"
  ON public.seat_inventory FOR DELETE TO authenticated
  USING ((SELECT private.is_admin()));

-- RLS Policies: Bookings, Passengers & Payments (read-only via RLS; mutations via RPC)
CREATE POLICY "Users can view own bookings or admins view all"
  ON public.bookings FOR SELECT TO authenticated
  USING (((SELECT auth.uid()) = user_id) OR (SELECT private.is_admin()));

CREATE POLICY "Users can view passengers on own bookings or admins view all"
  ON public.passengers FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.bookings b
      WHERE b.id = passengers.booking_id
        AND b.user_id = (SELECT auth.uid())
    )
    OR (SELECT private.is_admin())
  );

CREATE POLICY "Users can view payments on own bookings or admins view all"
  ON public.payments FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.bookings b
      WHERE b.id = payments.booking_id
        AND b.user_id = (SELECT auth.uid())
    )
    OR (SELECT private.is_admin())
  );
