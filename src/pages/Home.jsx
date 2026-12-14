import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, ChevronDown, Route, TrainFront } from 'lucide-react';
import SearchForm from '../components/SearchForm';
import { fetchPopularRoutes, fetchStations } from '../services/trainService';
import { addDaysISODate, formatCurrency, formatDate, formatDuration } from '../utils/formatters';

const QUICK_CORRIDORS = [
  { label: 'Howrah → New Delhi', from: 'HWH', to: 'NDLS' },
  { label: 'Sealdah → New Delhi', from: 'SDAH', to: 'NDLS' },
  { label: 'Kolkata → Mumbai', from: 'KOAA', to: 'MMCT' },
  { label: 'Howrah → Mumbai CSMT', from: 'HWH', to: 'CSMT' },
  { label: 'Shalimar → Mumbai LTT', from: 'SHM', to: 'LTT' },
  { label: 'New Jalpaiguri → New Delhi', from: 'NJP', to: 'NDLS' },
];

const WHY_CHOOSE = [
  {
    title: 'Real-Time Seat Inventory',
    desc: 'Live class-wise CNF and RAC availability across 2S, SL, CC, 3A, 2A, and 1A coaches backed by PostgreSQL transactions.',
  },
  {
    title: 'Atomic PNR & Fare Engine',
    desc: 'Row-level locking prevents double booking while calculating fares server-side and issuing a unique 10-digit PNR.',
  },
  {
    title: 'Instant Boarding Pass PDF',
    desc: 'Download or print clean A4 rail tickets with scannable QR verification codes immediately after simulated payment.',
  },
];

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Search Route & Date',
    desc: 'Pick origin and destination stations across 59 Indian junctions and compare schedules side-by-side.',
  },
  {
    step: '02',
    title: 'Choose Coach Class',
    desc: 'Inspect live seat counts and fares for Sleeper, Chair Car, or AC tiers before entering passenger details.',
  },
  {
    step: '03',
    title: 'Simulated Checkout',
    desc: 'Test UPI, Debit/Credit Card, or Net Banking flows safely without entering any real banking credentials.',
  },
  {
    step: '04',
    title: 'Get Boarding Pass',
    desc: 'Receive an instant confirmed PNR, download your PDF ticket, or manage cancellations from My Bookings.',
  },
];

const DESTINATIONS = [
  {
    city: 'New Delhi',
    code: 'NDLS',
    subtitle: 'Capital rail hub & northern corridors',
    image: '/images/dest-delhi.jpg',
  },
  {
    city: 'Mumbai',
    code: 'CSMT',
    subtitle: 'Western & central coastal terminus',
    image: '/images/dest-mumbai.jpg',
  },
  {
    city: 'Kolkata & Howrah',
    code: 'HWH',
    subtitle: 'Eastern rail gateway on the Hooghly',
    image: '/images/dest-kolkata.jpg',
  },
  {
    city: 'Bengaluru',
    code: 'SBC',
    subtitle: 'Garden city & southern junction',
    image: '/images/dest-bengaluru.jpg',
  },
  {
    city: 'Jaipur',
    code: 'JP',
    subtitle: 'The Pink City & Rajasthan gateways',
    image: '/images/dest-jaipur.jpg',
  },
  {
    city: 'Chennai',
    code: 'MAS',
    subtitle: 'Coromandel coast & southern hub',
    image: '/images/dest-chennai.jpg',
  },
];

const FAQS = [
  {
    q: 'Are these real Indian Railways or IRCTC tickets?',
    a: 'No. RailBook is a Diploma in Computer Science & Engineering academic demonstration project. All train schedules, seat availability, fares, PNR numbers, and payments are simulated for educational evaluation.',
  },
  {
    q: 'Which stations and routes are supported?',
    a: 'RailBook includes 59 stations across India (including 13 across West Bengal) connected to Delhi, Mumbai, Chennai, Bengaluru, Hyderabad, Pune, Jaipur, and more.',
  },
  {
    q: 'How does seat availability stay accurate during booking?',
    a: 'PostgreSQL transactions and row-level locking (SELECT ... FOR UPDATE) inside Supabase RPC functions ensure seats are deducted atomically when payment succeeds.',
  },
  {
    q: 'Do I need to enter real debit card, credit card, or UPI PIN details?',
    a: 'Never. The simulated payment gateway lets you test UPI, Card, and Net Banking flows safely without collecting real banking credentials, CVV, or UPI PINs.',
  },
  {
    q: 'Can I cancel a confirmed booking and get a simulated refund?',
    a: 'Yes. Upcoming confirmed bookings can be cancelled from your Dashboard or My Bookings, restoring seats to inventory and recording a simulated refund.',
  },
];

export default function Home() {
  const navigate = useNavigate();
  const [stations, setStations] = useState([]);
  const [popularRoutes, setPopularRoutes] = useState([]);
  const [loadingRoutes, setLoadingRoutes] = useState(true);
  const [openFaq, setOpenFaq] = useState(0);

  useEffect(() => {
    let active = true;
    async function loadHomeData() {
      try {
        const [stationData, routeData] = await Promise.all([
          fetchStations(),
          fetchPopularRoutes(),
        ]);
        if (!active) return;
        setStations(stationData);
        setPopularRoutes(routeData);
      } catch (err) {
        console.error('Failed to load home data:', err);
      } finally {
        if (active) setLoadingRoutes(false);
      }
    }
    loadHomeData();
    return () => {
      active = false;
    };
  }, []);

  const defaultFromId = stations.find((s) => s.station_code === 'HWH')?.id || '';
  const defaultToId = stations.find((s) => s.station_code === 'NDLS')?.id || '';

  const handleSearch = ({ sourceStationId, destStationId, journeyDate, passengers }) => {
    const params = new URLSearchParams({
      from: sourceStationId,
      to: destStationId,
      date: journeyDate,
      passengers: String(passengers),
    });
    navigate(`/search?${params.toString()}`);
  };

  const handleQuickCorridor = (fromCode, toCode) => {
    const fromSt = stations.find((s) => s.station_code === fromCode);
    const toSt = stations.find((s) => s.station_code === toCode);
    if (!fromSt || !toSt) {
      navigate('/search');
      return;
    }
    const params = new URLSearchParams({
      from: fromSt.id,
      to: toSt.id,
      date: addDaysISODate(1),
      passengers: '1',
    });
    navigate(`/search?${params.toString()}`);
  };

  const handleRouteClick = (route) => {
    const params = new URLSearchParams({
      from: route.source_station_id,
      to: route.dest_station_id,
      date: route.next_journey_date || addDaysISODate(1),
      passengers: '1',
    });
    navigate(`/search?${params.toString()}`);
  };

  const handleDestinationClick = (destCode) => {
    const destStation = stations.find((s) => s.station_code === destCode);
    const defaultFrom =
      stations.find((s) => s.station_code === (destCode === 'HWH' ? 'NDLS' : 'HWH')) ||
      stations[0];
    if (destStation && defaultFrom) {
      const params = new URLSearchParams({
        from: defaultFrom.id,
        to: destStation.id,
        date: addDaysISODate(1),
        passengers: '1',
      });
      navigate(`/search?${params.toString()}`);
    } else {
      navigate('/search');
    }
  };

  return (
    <div className="pb-12">
      {/* Top Royal Blue Hero Banner */}
      <section className="relative z-20 bg-gradient-to-r from-[#0B2B6B] via-[#1346A8] to-[#1557CC]">
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <img
            src="/images/hero-train.jpg"
            alt=""
            className="h-full w-full object-cover object-center opacity-35 mix-blend-luminosity"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0B2B6B]/95 via-[#1346A8]/80 to-[#1557CC]/60" />
        </div>

        <div className="relative mx-auto max-w-7xl px-4 pt-7 pb-28 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-4xl">
                Book Your Train Journey With Ease.
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-blue-100 sm:text-base">
                Find trains, compare schedules, check availability and reserve your tickets in just
                a few steps.
              </p>
            </div>

            <div className="hidden items-center gap-3 text-white sm:flex">
              <div className="rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-center backdrop-blur-xs">
                <p className="font-display text-lg font-bold tabular-nums">59</p>
                <p className="text-[11px] text-blue-100">Stations</p>
              </div>
              <div className="rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-center backdrop-blur-xs">
                <p className="font-display text-lg font-bold tabular-nums">28</p>
                <p className="text-[11px] text-blue-100">Trains</p>
              </div>
              <div className="rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-center backdrop-blur-xs">
                <p className="font-display text-lg font-bold tabular-nums">6</p>
                <p className="text-[11px] text-blue-100">Classes</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Floating Search Card + Quick Corridors */}
      <div className="relative z-30 mx-auto -mt-20 max-w-7xl px-4 sm:px-6 lg:px-8">
        <SearchForm
          stations={stations}
          initialValues={{
            sourceStationId: defaultFromId,
            destStationId: defaultToId,
            journeyDate: addDaysISODate(1),
            passengers: 1,
          }}
          onSearch={handleSearch}
        />

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-500">Quick corridors:</span>
          {QUICK_CORRIDORS.map((corridor) => (
            <button
              key={corridor.label}
              type="button"
              onClick={() => handleQuickCorridor(corridor.from, corridor.to)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-[#1557CC] hover:text-[#1557CC]"
            >
              {corridor.label}
            </button>
          ))}
        </div>
      </div>

      {/* Popular Routes (2-Column TrainFast Card Grid from Seeded DB) */}
      <section className="mx-auto mt-10 max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900 sm:text-2xl">
              Popular Rail Corridors
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Live schedules and starting fares queried directly from PostgreSQL.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/search')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1557CC] hover:underline"
          >
            Browse all trains
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        {loadingRoutes ? (
          <div className="mt-5 grid gap-4 xl:grid-cols-2">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white p-4"
              />
            ))}
          </div>
        ) : (
          <div className="mt-5 grid gap-4 xl:grid-cols-2">
            {popularRoutes.slice(0, 6).map((route) => (
              <article
                key={`${route.train_id}-${route.source_station_id}`}
                onClick={() => handleRouteClick(route)}
                className="flex cursor-pointer flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition-all hover:border-[#1557CC]/45 hover:shadow-md sm:flex-row"
              >
                <div className="flex shrink-0 flex-row items-center justify-between gap-3 border-b border-slate-100 pb-3 sm:w-44 sm:flex-col sm:items-start sm:border-b-0 sm:border-r sm:pb-0 sm:pr-4">
                  <div className="min-w-0">
                    <h3 className="font-display text-base font-bold text-slate-900">
                      {route.train_name}
                    </h3>
                    <p className="mt-0.5 font-mono-code text-xs font-semibold text-slate-500">
                      #{route.train_number}
                    </p>
                  </div>
                  <div className="text-right sm:mt-3 sm:text-left">
                    <p className="font-display text-lg font-bold tabular-nums text-[#EA641B]">
                      {route.starting_fare ? formatCurrency(route.starting_fare) : '--'}
                      <span className="ml-1 text-xs font-medium text-slate-500">/Pax</span>
                    </p>
                    <p className="text-xs text-slate-500">Starts from</p>
                  </div>
                </div>

                <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                      <span className="flex h-4 w-4 items-center justify-center rounded bg-emerald-600 text-white">
                        <Route className="h-3 w-3" />
                      </span>
                      Direct corridor
                    </span>
                    <span className="text-slate-500">
                      {route.next_journey_date
                        ? `Next: ${formatDate(route.next_journey_date, 'dd MMM')}`
                        : 'Daily'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-display text-base font-bold text-slate-900">
                        {route.source_code}
                      </p>
                      <p className="truncate text-xs text-slate-500">{route.source_city}</p>
                    </div>

                    <div className="flex flex-1 flex-col items-center px-2">
                      <span className="text-[11px] font-medium text-slate-500">
                        {formatDuration(route.duration_minutes)}
                      </span>
                      <div className="mt-1 flex w-full max-w-[120px] items-center gap-1">
                        <TrainFront className="h-3.5 w-3.5 shrink-0 text-[#1557CC]" />
                        <div className="h-px flex-1 border-t border-dashed border-slate-300" />
                        <TrainFront className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      </div>
                    </div>

                    <div className="min-w-0 text-right">
                      <p className="font-display text-base font-bold text-slate-900">
                        {route.dest_code}
                      </p>
                      <p className="truncate text-xs text-slate-500">{route.dest_city}</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-slate-100 pt-2.5">
                    <span className="text-xs text-slate-500">2S &middot; SL &middot; 3A &middot; 2A</span>
                    <span className="inline-flex h-8 items-center justify-center rounded-lg bg-[#EA641B] px-4 text-xs font-bold text-white">
                      Select
                    </span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Why Choose RailBook & Booking Benefits */}
      <section className="mx-auto mt-12 max-w-7xl px-4 sm:px-6 lg:px-8">
        <h2 className="font-display text-xl font-bold text-slate-900 sm:text-2xl">
          Why Choose RailBook?
        </h2>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {WHY_CHOOSE.map((item) => (
            <div
              key={item.title}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <h3 className="font-display text-base font-bold text-slate-900">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section className="mx-auto mt-12 max-w-7xl px-4 sm:px-6 lg:px-8">
        <h2 className="font-display text-xl font-bold text-slate-900 sm:text-2xl">
          How It Works
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {HOW_IT_WORKS.map((step) => (
            <div
              key={step.step}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#EFF6FF] font-mono-code text-xs font-bold text-[#1557CC]">
                {step.step}
              </span>
              <h3 className="font-display mt-3 text-base font-bold text-slate-900">{step.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{step.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Popular Destinations */}
      <section className="mx-auto mt-12 max-w-7xl px-4 sm:px-6 lg:px-8">
        <h2 className="font-display text-xl font-bold text-slate-900 sm:text-2xl">
          Popular Destinations
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Click any destination city to check direct express trains and fares.
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {DESTINATIONS.map((dest) => (
            <button
              key={dest.code}
              type="button"
              onClick={() => handleDestinationClick(dest.code)}
              className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-white text-left shadow-xs transition-all hover:border-[#1557CC]/50 hover:shadow-md"
            >
              <div className="aspect-[16/9] w-full overflow-hidden bg-slate-100">
                <img
                  src={dest.image}
                  alt={dest.city}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              </div>
              <div className="p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-base font-bold text-slate-900">{dest.city}</h3>
                  <span className="font-mono-code rounded bg-[#EFF6FF] px-2 py-0.5 text-xs font-bold text-[#1557CC]">
                    {dest.code}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-600">{dest.subtitle}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* FAQs */}
      <section className="mx-auto mt-12 max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="font-display text-xl font-bold text-slate-900">
            Frequently Asked Questions
          </h2>
          <div className="mt-4 divide-y divide-slate-100">
            {FAQS.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={faq.q} className="py-3.5">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                    className="flex w-full items-center justify-between gap-4 text-left text-sm font-semibold text-slate-900"
                  >
                    <span>{faq.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
                        isOpen ? 'rotate-180 text-[#1557CC]' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">{faq.a}</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
