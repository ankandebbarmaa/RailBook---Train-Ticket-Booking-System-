# RailBook — Train Ticket Booking & Reservation System

> **"Your Journey Starts Here."**
>
> *Educational Disclaimer: RailBook is a Diploma in Computer Science & Engineering academic demonstration project and is **not affiliated with Indian Railways or IRCTC**. All train numbers, schedules, fares, seat inventory, PNR numbers, and payments are simulated for academic evaluation.*

---

## 1. Project Overview

**RailBook** is a full-stack web application modeled after modern commercial travel booking platforms. Passengers can register, log in, search trains across multi-stop Indian railway routes, check real-time class-wise seat availability (`SL`, `3A`, `2A`, `1A`), enter passenger manifests, complete a safe simulated payment (testing both success and failure/retry), receive an atomic 10-digit PNR with coach/seat numbers and a verification QR code, download formatted PDF e-tickets, and cancel upcoming bookings with seat restoration. Administrators have a role-protected dashboard to manage trains, stations, route stops, schedules, seat inventory, bookings, and user accounts.

---

## 2. Technology Stack

- **Frontend:** React 19, Vite 6, JavaScript, Tailwind CSS v4, React Router DOM, Lucide React
- **Backend & Database:** Supabase (PostgreSQL 17, Supabase Authentication, Row Level Security, PL/pgSQL RPC functions, Database Triggers)
- **PDF & Utilities:** `jspdf`, `qrcode`, `date-fns`

---

## 3. Database Design & Relationships

All schema migrations live in `supabase/migrations/` and demonstration seed data lives in `supabase/seed.sql`.

| Table | Purpose | Key Relationships |
|---|---|---|
| `profiles` | Passenger & admin user details (`full_name`, `email`, `phone`, `role`, `active`) | `id` → `auth.users(id)` (created automatically via trigger `on_auth_user_created`) |
| `stations` | Railway stations (`station_name`, `station_code` unique, `city`, `state`) | Referenced by `train_stops` and `bookings` |
| `trains` | Train master list (`train_number` unique, `train_name`, `description`, `active`) | Referenced by `train_stops` and `train_schedules` |
| `train_stops` | Ordered route stops (`stop_sequence`, `arrival_time`, `departure_time`, `day_offset`, `distance_from_origin`) | `train_id` → `trains(id)`, `station_id` → `stations(id)` |
| `train_schedules` | Active running dates per train (`journey_date`, `active`) | `train_id` → `trains(id)` (unique on `train_id, journey_date`) |
| `seat_inventory` | Class-wise capacity, remaining seats & base fare (`SL`, `3A`, `2A`, `1A`) | `schedule_id` → `train_schedules(id)` (unique on `schedule_id, travel_class`) |
| `bookings` | Reservation records (`pnr` unique, `total_fare`, `booking_status`, `payment_status`) | `user_id` → `profiles(id)`, `schedule_id` → `train_schedules(id)`, `source_station_id` & `destination_station_id` → `stations(id)` |
| `passengers` | Individual traveler rows (`passenger_name`, `age`, `gender`, `id_type`, `id_number`, `seat_label`) | `booking_id` → `bookings(id)` |
| `payments` | Simulated payment transactions (`payment_reference` unique, `payment_method`, `amount`, `payment_status`) | `booking_id` → `bookings(id)` |

---

## 4. How the Booking Workflow & Concurrency Work

1. **Train Search (`search_trains` RPC):** Checks that origin ≠ destination, date ≥ today, and joins `train_stops` so `src_stop.stop_sequence < dst_stop.stop_sequence`. Calculates segment fares dynamically using `private.calculate_segment_fare()`.
2. **Pending Booking (`create_pending_booking` RPC):** Validates user auth, passenger count (1–6), route direction, and locks the `seat_inventory` row (`FOR UPDATE`). Computes `total_fare` strictly on the PostgreSQL server (never trusting frontend totals) and creates a `pending_payment` booking + `passengers` rows.
3. **Simulated Payment (`process_simulated_payment` RPC):** Locks both the `bookings` row and `seat_inventory` row (`FOR UPDATE`).
   - If simulated **failure** is chosen (or seats ran out), records a `failed` payment and sets booking status to `payment_failed` without deducting any seats.
   - If simulated **success** is chosen, atomically deducts `available_seats`, assigns coach/seat labels (`S4-..`, `B2-..`, `A1-..`, `H1-..`), generates a unique 10-digit PNR via `private.generate_unique_pnr()`, logs a `paid` payment, and sets status to `confirmed`.
4. **Cancellation (`cancel_booking` RPC):** Verifies ownership (or admin role), prevents duplicate cancellations or cancelling past journeys, restores `available_seats` back to `seat_inventory`, sets `payment_status = 'refunded'`, and timestamps `cancellation_date`.

---

## 5. Security (Row Level Security)

- RLS is enabled on all 9 `public` tables.
- Passengers can only read/update their own `profiles` row (a `BEFORE UPDATE` trigger `trg_guard_profile_sensitive_columns` prevents users from modifying `role` or `active` themselves).
- Passengers can read only their own `bookings`, `passengers`, and `payments`.
- Sensitive `SECURITY DEFINER` RPCs revoke `EXECUTE` from `anon` and check `auth.uid()` / `private.is_admin()` inside PostgreSQL.
- Only the Supabase publishable/anon key is used in `.env`; the `service_role` key is never exposed in React.

---

## 6. Setup & Installation

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env
# Fill in VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY

# 3. Run database migrations & seed data in Supabase SQL Editor (or Supabase CLI)
#    Execute files in supabase/migrations/ in chronological order, then supabase/seed.sql

# 4. Start development server
npm run dev

# 5. Build for production
npm run build
```

### Creating a Demo Administrator Securely

1. Register a normal user account through `/register`.
2. In the **Supabase Dashboard → SQL Editor**, promote that account to `admin`:
   ```sql
   UPDATE public.profiles
   SET role = 'admin'
   WHERE email = 'admin@example.com';
   ```
3. Log in at `/login` — you will be redirected to `/admin`.

---

## 7. Project Folder Structure

```text
railbook/
├── public/images/          # Railway & destination photography
├── src/
│   ├── components/         # Navbar, Footer, Logo, SearchForm, TrainCard, BookingCard, ProtectedRoute, ConfirmDialog
│   ├── context/            # AuthContext, ToastContext
│   ├── lib/supabase.js     # Supabase client configuration
│   ├── pages/              # Home, Login, Register, SearchTrains, TrainDetails, PassengerDetails, Payment, BookingSuccess, Dashboard, MyBookings, About
│   │   └── admin/          # AdminDashboard, AdminSchedulesTab, AdminBookingsUsersTab
│   ├── services/           # trainService.js, bookingService.js, adminService.js
│   ├── utils/              # formatters.js, pdfTicket.js
│   ├── App.jsx
│   └── main.jsx
├── supabase/
│   ├── migrations/         # PostgreSQL schema, RPCs, triggers, RLS hardening
│   └── seed.sql            # Sample Indian stations, trains, schedules
└── README.md
```

---

## 8. Academic Viva Testing Checklist

- **Authentication:** Register a new user, log in, verify wrong password error, log out, and verify `/dashboard` & `/admin` redirect protection.
- **Train Search:** Search `Howrah → New Delhi`, test identical-station error, test sorting/filtering (`SL`/`3A`/`2A`/`1A`), and test empty state.
- **Booking & Payment:** Select train & class → fill passenger details → test **Simulate Failure** → **Retry Payment** → complete payment → verify PNR, QR code, and **Download PDF Ticket**.
- **Cancellation:** Cancel booking from `/my-bookings` → confirm seat count restores in search results and status shows `Refunded (Simulated)`.
- **Admin:** Log in as admin → add/edit train or station → inspect bookings & users → confirm normal user cannot open `/admin`.
