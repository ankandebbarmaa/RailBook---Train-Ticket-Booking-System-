import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowDownUp,
  SearchX,
  TrainFront,
} from 'lucide-react';
import SearchForm from '../components/SearchForm';
import TrainCard from '../components/TrainCard';
import { fetchPopularRoutes, fetchStations, searchTrains } from '../services/trainService';
import {
  addDaysISODate,
  formatCurrency,
  formatDate,
  getTodayISODate,
  TRAVEL_CLASSES,
} from '../utils/formatters';

function buildSevenDayStrip(selectedDateStr) {
  const todayStr = getTodayISODate();
  const baseDate =
    selectedDateStr && selectedDateStr >= todayStr ? new Date(`${selectedDateStr}T00:00:00`) : new Date(`${todayStr}T00:00:00`);
  const todayDate = new Date(`${todayStr}T00:00:00`);

  // Start strip 1 day before selectedDate unless that goes into the past
  const start = new Date(baseDate);
  start.setDate(start.getDate() - 1);
  if (start < todayDate) {
    start.setTime(todayDate.getTime());
  }

  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const iso = `${yyyy}-${mm}-${dd}`;
    return {
      iso,
      dayNum: formatDate(iso, 'dd MMM'),
      weekday: formatDate(iso, 'EEE'),
    };
  });
}

export default function SearchTrains() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const [stations, setStations] = useState([]);
  const [popularRoutes, setPopularRoutes] = useState([]);
  const [results, setResults] = useState([]);
  const [loadingStations, setLoadingStations] = useState(true);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState('');

  const [sortBy, setSortBy] = useState('departure');
  const [classFilter, setClassFilter] = useState(searchParams.get('class') || '');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [onlyAvailable, setOnlyAvailable] = useState(false);

  const fromId = searchParams.get('from') || '';
  const toId = searchParams.get('to') || '';
  const dateParam = searchParams.get('date') || addDaysISODate(1);
  const passengersParam = Math.max(1, Math.min(6, Number(searchParams.get('passengers')) || 1));

  useEffect(() => {
    let active = true;
    async function loadStationsAndPopular() {
      try {
        const [stationList, routeList] = await Promise.all([
          fetchStations(),
          fetchPopularRoutes(),
        ]);
        if (!active) return;
        setStations(stationList);
        setPopularRoutes(routeList);
      } catch (err) {
        if (active) setError(err.message || 'Unable to load railway stations.');
      } finally {
        if (active) setLoadingStations(false);
      }
    }
    loadStationsAndPopular();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    async function runSearch() {
      if (!fromId || !toId) {
        setResults([]);
        return;
      }

      const today = getTodayISODate();
      if (fromId === toId) {
        setError('Origin and destination stations cannot be identical.');
        setResults([]);
        return;
      }
      if (dateParam < today) {
        setError('Journey date cannot be in the past.');
        setResults([]);
        return;
      }

      setError('');
      setSearching(true);
      try {
        const data = await searchTrains({
          sourceStationId: fromId,
          destStationId: toId,
          journeyDate: dateParam,
          passengers: passengersParam,
          travelClass: null,
        });
        if (!active) return;
        setResults(data);
      } catch (err) {
        if (active) setError(err.message || 'Failed to search trains. Please try again.');
      } finally {
        if (active) setSearching(false);
      }
    }

    runSearch();
    return () => {
      active = false;
    };
  }, [fromId, toId, dateParam, passengersParam]);

  const handleFormSearch = ({ sourceStationId, destStationId, journeyDate, passengers, travelClass }) => {
    setClassFilter(travelClass || '');
    const next = new URLSearchParams({
      from: sourceStationId,
      to: destStationId,
      date: journeyDate,
      passengers: String(passengers),
    });
    if (travelClass) next.set('class', travelClass);
    setSearchParams(next);
  };

  const handleDateStripSelect = (isoDate) => {
    if (!fromId || !toId) return;
    const next = new URLSearchParams({
      from: fromId,
      to: toId,
      date: isoDate,
      passengers: String(passengersParam),
    });
    if (classFilter) next.set('class', classFilter);
    setSearchParams(next);
  };

  const handleSelectTrain = (train, preselectedClass) => {
    const params = new URLSearchParams({
      from: train.source_station_id,
      to: train.dest_station_id,
      passengers: String(passengersParam),
    });
    if (preselectedClass) params.set('class', preselectedClass);
    navigate(`/trains/${train.schedule_id}?${params.toString()}`);
  };

  const sourceStation = stations.find((s) => s.id === fromId);
  const destStation = stations.find((s) => s.id === toId);
  const dateStrip = useMemo(() => buildSevenDayStrip(dateParam), [dateParam]);

  const filteredAndSorted = useMemo(() => {
    let list = [...results];

    if (categoryFilter === 'Non-AC') {
      list = list
        .map((train) => ({
          ...train,
          classes: (train.classes || []).filter(
            (c) => TRAVEL_CLASSES[c.travel_class]?.category === 'Non-AC'
          ),
        }))
        .filter((train) => train.classes.length > 0);
    } else if (categoryFilter === 'AC') {
      list = list
        .map((train) => ({
          ...train,
          classes: (train.classes || []).filter(
            (c) => TRAVEL_CLASSES[c.travel_class]?.category === 'AC'
          ),
        }))
        .filter((train) => train.classes.length > 0);
    }

    if (classFilter) {
      list = list.filter((train) =>
        (train.classes || []).some((c) => c.travel_class === classFilter)
      );
    }

    if (onlyAvailable) {
      list = list.filter((train) =>
        (train.classes || []).some(
          (c) =>
            (!classFilter || c.travel_class === classFilter) &&
            c.available_seats >= passengersParam
        )
      );
    }

    const lowestFareFor = (train) => {
      const relevant = (train.classes || []).filter(
        (c) => !classFilter || c.travel_class === classFilter
      );
      if (relevant.length === 0) return Infinity;
      return Math.min(...relevant.map((c) => Number(c.fare)));
    };

    list.sort((a, b) => {
      if (sortBy === 'fare') return lowestFareFor(a) - lowestFareFor(b);
      if (sortBy === 'duration') return (a.duration_minutes || 0) - (b.duration_minutes || 0);
      if (sortBy === 'arrival') return String(a.arrival_time).localeCompare(String(b.arrival_time));
      return String(a.departure_time).localeCompare(String(b.departure_time));
    });

    return list;
  }, [results, classFilter, categoryFilter, onlyAvailable, sortBy, passengersParam]);

  const hasActiveSearch = Boolean(fromId && toId);

  return (
    <div className="pb-14">
      {/* Top Royal Blue Banner */}
      <section className="relative z-20 bg-gradient-to-r from-[#0B2B6B] via-[#1346A8] to-[#1557CC]">
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <img
            src="/images/hero-train.jpg"
            alt=""
            className="h-full w-full object-cover object-center opacity-30 mix-blend-luminosity"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0B2B6B]/95 via-[#1346A8]/80 to-[#1557CC]/60" />
        </div>

        <div className="relative mx-auto max-w-7xl px-4 pt-6 pb-24 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
                {sourceStation && destStation
                  ? `${sourceStation.city} (${sourceStation.station_code}) → ${destStation.city} (${destStation.station_code})`
                  : 'Search Trains & Seat Availability'}
              </h1>
              <p className="mt-1 text-sm text-blue-100">
                {hasActiveSearch
                  ? `${formatDate(dateParam, 'EEE, dd MMM yyyy')} · ${passengersParam} ${
                      passengersParam === 1 ? 'Passenger' : 'Passengers'
                    }`
                  : 'Compare live routes, coach fares, and CNF/RAC seat inventory across India.'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Floating Search Card */}
      <div className="relative z-30 mx-auto -mt-16 max-w-7xl px-4 sm:px-6 lg:px-8">
        <SearchForm
          stations={stations}
          initialValues={{
            sourceStationId: fromId || stations.find((s) => s.station_code === 'HWH')?.id || '',
            destStationId: toId || stations.find((s) => s.station_code === 'NDLS')?.id || '',
            journeyDate: dateParam,
            passengers: passengersParam,
            travelClass: classFilter,
          }}
          onSearch={handleFormSearch}
          showClassFilter
          loading={searching || loadingStations}
        />

        {/* Horizontal 7-Day Date Strip */}
        {hasActiveSearch && (
          <div className="mt-4 flex items-center gap-2 overflow-x-auto pb-1">
            {dateStrip.map((item) => {
              const isSelected = item.iso === dateParam;
              return (
                <button
                  key={item.iso}
                  type="button"
                  onClick={() => handleDateStripSelect(item.iso)}
                  className={`flex min-w-[92px] shrink-0 flex-col items-center rounded-xl border px-3 py-2 text-center transition-colors ${
                    isSelected
                      ? 'border-[#1557CC] bg-[#1557CC] text-white shadow-xs'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-[#1557CC]/50 hover:text-[#1557CC]'
                  }`}
                >
                  <span className="text-xs font-bold">{item.dayNum}</span>
                  <span
                    className={`text-[11px] ${isSelected ? 'text-blue-100' : 'text-slate-500'}`}
                  >
                    {item.weekday}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Main Results Workspace */}
      <div className="mx-auto mt-6 max-w-7xl px-4 sm:px-6 lg:px-8">
        {error && (
          <div
            role="alert"
            className="mb-5 flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#DC4545]"
          >
            <AlertCircle className="h-5 w-5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* TrainFast Pill Filters & Sort Bar */}
        {hasActiveSearch && !searching && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {[
                { key: 'all', label: 'All Coaches' },
                { key: 'Non-AC', label: 'Non-AC (2S, SL)' },
                { key: 'AC', label: 'AC (CC, 3A, 2A, 1A)' },
              ].map((cat) => (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => setCategoryFilter(cat.key)}
                  className={`rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    categoryFilter === cat.key
                      ? 'border-[#1557CC] bg-[#EFF6FF] text-[#1557CC]'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {cat.label}
                </button>
              ))}

              <button
                type="button"
                onClick={() => setOnlyAvailable((v) => !v)}
                className={`rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  onlyAvailable
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {onlyAvailable ? 'Showing Bookable Only' : 'Bookable Only'}
              </button>

              {classFilter && (
                <button
                  type="button"
                  onClick={() => setClassFilter('')}
                  className="rounded-xl border border-[#1557CC] bg-[#1557CC] px-3 py-1.5 text-xs font-semibold text-white"
                >
                  Class: {classFilter} &times;
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-500">
                {filteredAndSorted.length} {filteredAndSorted.length === 1 ? 'train' : 'trains'}
              </span>
              <div className="relative flex items-center rounded-xl border border-slate-200 bg-white px-3 py-1.5">
                <ArrowDownUp className="mr-1.5 h-3.5 w-3.5 text-slate-400" />
                <select
                  aria-label="Sort trains"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="bg-transparent text-xs font-semibold text-slate-800 focus:outline-none"
                >
                  <option value="departure">Earliest Departure</option>
                  <option value="fare">Lowest Price</option>
                  <option value="duration">Shortest Duration</option>
                  <option value="arrival">Earliest Arrival</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {/* Loading Skeletons */}
        {searching && (
          <div className="grid gap-4 xl:grid-cols-2">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
              />
            ))}
          </div>
        )}

        {/* 2-Column Train Results Grid */}
        {!searching && hasActiveSearch && filteredAndSorted.length > 0 && (
          <div className="grid gap-4 xl:grid-cols-2">
            {filteredAndSorted.map((train) => (
              <TrainCard
                key={train.schedule_id}
                train={train}
                passengers={passengersParam}
                onSelect={handleSelectTrain}
              />
            ))}
          </div>
        )}

        {/* Empty Results */}
        {!searching && hasActiveSearch && filteredAndSorted.length === 0 && !error && (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
            <SearchX className="mx-auto h-10 w-10 text-slate-400" />
            <h2 className="font-display mt-3 text-lg font-bold text-slate-900">
              No Trains Found For This Selection
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">
              Try another date from the strip above, clear active coach filters, or pick a popular
              rail corridor below.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {classFilter || categoryFilter !== 'all' || onlyAvailable ? (
                <button
                  type="button"
                  onClick={() => {
                    setClassFilter('');
                    setCategoryFilter('all');
                    setOnlyAvailable(false);
                  }}
                  className="rounded-xl bg-[#1557CC] px-4 py-2 text-xs font-semibold text-white"
                >
                  Reset Filters
                </button>
              ) : null}
              {popularRoutes.slice(0, 4).map((route) => (
                <button
                  key={`${route.train_id}-${route.source_station_id}`}
                  type="button"
                  onClick={() =>
                    handleFormSearch({
                      sourceStationId: route.source_station_id,
                      destStationId: route.dest_station_id,
                      journeyDate: route.next_journey_date || addDaysISODate(1),
                      passengers: passengersParam,
                      travelClass: '',
                    })
                  }
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-[#1557CC] hover:text-[#1557CC]"
                >
                  {route.source_code} → {route.dest_code}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Initial State Before Selecting Route */}
        {!searching && !hasActiveSearch && (
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Available Demonstration Corridors
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Pick a route below to immediately view trains, coach classes, and live seats.
            </p>
            <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {popularRoutes.map((route) => (
                <button
                  key={`${route.train_id}-${route.source_station_id}`}
                  type="button"
                  onClick={() =>
                    handleFormSearch({
                      sourceStationId: route.source_station_id,
                      destStationId: route.dest_station_id,
                      journeyDate: route.next_journey_date || addDaysISODate(1),
                      passengers: 1,
                      travelClass: '',
                    })
                  }
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-xs transition-all hover:border-[#1557CC]/50 hover:shadow-md"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-mono-code text-xs font-bold text-[#1557CC]">
                        #{route.train_number}
                      </p>
                      <h3 className="font-display mt-0.5 text-base font-bold text-slate-900">
                        {route.train_name}
                      </h3>
                    </div>
                    <TrainFront className="h-5 w-5 text-slate-300" />
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
                    <span className="text-sm font-semibold text-slate-700">
                      {route.source_city} ({route.source_code}) → {route.dest_city} ({route.dest_code})
                    </span>
                    <span className="font-display text-sm font-bold text-[#EA641B]">
                      {route.starting_fare ? formatCurrency(route.starting_fare) : ''}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
