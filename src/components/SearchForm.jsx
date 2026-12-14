import { useState, useEffect, useRef, useMemo } from 'react';
import {
  ArrowLeftRight,
  Calendar,
  ChevronDown,
  Search,
  AlertCircle,
  TrainFront,
  Users,
  MapPin,
} from 'lucide-react';
import { getTodayISODate, addDaysISODate, TRAVEL_CLASSES } from '../utils/formatters';

function StationPicker({
  label,
  stations,
  value,
  onChange,
  placeholder,
  excludeId,
  disabled,
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapperRef = useRef(null);

  const selectedStation = stations.find((s) => s.id === value);

  useEffect(() => {
    function handleOutside(e) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setOpen(false);
        setQuery('');
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = stations.filter((s) => {
      if (!q) return true;
      return (
        s.city.toLowerCase().includes(q) ||
        s.station_name.toLowerCase().includes(q) ||
        s.station_code.toLowerCase().includes(q) ||
        s.state.toLowerCase().includes(q)
      );
    });
    if (!q) {
      const priority = { 'West Bengal': 1, Assam: 2, Tripura: 3, Delhi: 4, Maharashtra: 5 };
      return [...list].sort((a, b) => {
        const pa = priority[a.state] || 9;
        const pb = priority[b.state] || 9;
        if (pa !== pb) return pa - pb;
        return a.city.localeCompare(b.city);
      });
    }
    return list;
  }, [stations, query]);

  return (
    <div ref={wrapperRef} className="relative flex-1 min-w-0">
      <span className="mb-1.5 block text-xs font-medium text-slate-500">{label}</span>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        className="flex h-11 w-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 text-left text-sm transition-colors hover:border-[#1557CC]/50 focus:border-[#1557CC] focus:outline-none focus:ring-2 focus:ring-[#1557CC]/15 disabled:opacity-60"
      >
        <div className="flex min-w-0 items-center gap-2">
          <TrainFront className="h-4 w-4 shrink-0 text-slate-400" />
          {selectedStation ? (
            <span className="truncate font-semibold text-slate-900">
              {selectedStation.city} ({selectedStation.station_code})
            </span>
          ) : (
            <span className="truncate text-slate-400">{placeholder}</span>
          )}
        </div>
        <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
      </button>

      {open && (
        <div className="absolute left-0 top-full z-50 mt-2 w-full min-w-[300px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
          <div className="border-b border-slate-100 px-3.5 pt-3 pb-2.5">
            <p className="mb-2 text-xs font-semibold text-slate-900">Select City or Station</p>
            <div className="relative">
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Enter city, station or code (HWH, NDLS)..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-3 pr-8 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1557CC] focus:bg-white focus:outline-none"
              />
              <Search className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            </div>
          </div>
          <ul className="max-h-72 overflow-y-auto py-1.5">
            {filtered.length === 0 ? (
              <li className="px-4 py-3 text-sm text-slate-500">No matching stations found.</li>
            ) : (
              filtered.map((station) => {
                const isSelected = station.id === value;
                const isSameAsOther = station.id === excludeId;
                const isWB = station.state === 'West Bengal';
                return (
                  <li key={station.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onChange(station.id);
                        setOpen(false);
                        setQuery('');
                      }}
                      className={`flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-sm transition-colors ${
                        isSelected
                          ? 'bg-[#EFF6FF] text-[#0B2B6B]'
                          : 'text-slate-800 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EFF6FF] text-[#1557CC]">
                          <MapPin className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="flex items-center gap-1.5 truncate font-semibold text-slate-900">
                            <span>{station.city}</span>
                            {isWB && (
                              <span className="rounded bg-[#DBEAFE] px-1.5 py-0.5 text-[10px] font-bold text-[#1557CC]">
                                WB
                              </span>
                            )}
                            {isSameAsOther && (
                              <span className="text-xs font-normal text-amber-700">(other)</span>
                            )}
                          </p>
                          <p className="truncate text-xs text-slate-500">
                            {station.station_name}, {station.state}
                          </p>
                        </div>
                      </div>
                      <span className="font-mono-code shrink-0 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-700">
                        {station.station_code}
                      </span>
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}

export default function SearchForm({
  stations = [],
  initialValues = {},
  onSearch,
  showClassFilter = false,
  loading = false,
  compact = false,
}) {
  const today = getTodayISODate();
  const [sourceId, setSourceId] = useState(initialValues.sourceStationId || '');
  const [destId, setDestId] = useState(initialValues.destStationId || '');
  const [journeyDate, setJourneyDate] = useState(
    initialValues.journeyDate || addDaysISODate(1)
  );
  const [passengers, setPassengers] = useState(Number(initialValues.passengers) || 1);
  const [travelClass, setTravelClass] = useState(initialValues.travelClass || '');
  const [error, setError] = useState('');

  useEffect(() => {
    if (initialValues.sourceStationId !== undefined) setSourceId(initialValues.sourceStationId);
    if (initialValues.destStationId !== undefined) setDestId(initialValues.destStationId);
    if (initialValues.journeyDate) setJourneyDate(initialValues.journeyDate);
    if (initialValues.passengers) setPassengers(Number(initialValues.passengers));
    if (initialValues.travelClass !== undefined) setTravelClass(initialValues.travelClass);
  }, [
    initialValues.sourceStationId,
    initialValues.destStationId,
    initialValues.journeyDate,
    initialValues.passengers,
    initialValues.travelClass,
  ]);

  const handleSwap = () => {
    setSourceId(destId);
    setDestId(sourceId);
    setError('');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');

    if (!sourceId || !destId) {
      setError('Please select both origin and destination stations.');
      return;
    }
    if (sourceId === destId) {
      setError('Origin and destination stations cannot be identical.');
      return;
    }
    if (!journeyDate || journeyDate < today) {
      setError('Journey date cannot be in the past.');
      return;
    }
    if (passengers < 1 || passengers > 6) {
      setError('Passenger count must be between 1 and 6.');
      return;
    }

    onSearch({
      sourceStationId: sourceId,
      destStationId: destId,
      journeyDate,
      passengers: Number(passengers),
      travelClass,
    });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="relative z-30 w-full">
      <div
        className={`rounded-2xl border border-slate-200 bg-white ${
          compact ? 'p-4 shadow-sm' : 'p-5 shadow-[0_14px_38px_-14px_rgba(11,43,107,0.18)]'
        }`}
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#1557CC] text-white">
              <TrainFront className="h-4 w-4" />
            </span>
            <h2 className="font-display text-base font-bold text-slate-900">
              Find Your Train Schedule
            </h2>
          </div>
          <span className="hidden text-xs font-medium text-[#1557CC] sm:inline">
            61 Indian Stations &middot; 57 Active Trains
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end md:col-span-6">
            <StationPicker
              label="Origin"
              stations={stations}
              value={sourceId}
              onChange={(val) => {
                setSourceId(val);
                setError('');
              }}
              placeholder="Select origin station"
              excludeId={destId}
              disabled={loading}
            />

            <button
              type="button"
              onClick={handleSwap}
              title="Swap stations"
              aria-label="Swap origin and destination stations"
              className="mx-auto flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 transition-colors hover:border-[#1557CC] hover:text-[#1557CC] sm:mb-1"
            >
              <ArrowLeftRight className="h-4 w-4" />
            </button>

            <StationPicker
              label="Destination"
              stations={stations}
              value={destId}
              onChange={(val) => {
                setDestId(val);
                setError('');
              }}
              placeholder="Select destination"
              excludeId={sourceId}
              disabled={loading}
            />
          </div>

          <div className={showClassFilter ? 'md:col-span-2' : 'md:col-span-3'}>
            <label
              htmlFor="journey-date-input"
              className="mb-1.5 block text-xs font-medium text-slate-500"
            >
              Departure
            </label>
            <div className="relative flex h-11 items-center rounded-xl border border-slate-200 bg-white px-3 focus-within:border-[#1557CC] focus-within:ring-2 focus-within:ring-[#1557CC]/15">
              <Calendar className="mr-2 h-4 w-4 shrink-0 text-slate-400" />
              <input
                id="journey-date-input"
                type="date"
                min={today}
                value={journeyDate}
                onChange={(e) => {
                  setJourneyDate(e.target.value);
                  setError('');
                }}
                className="w-full bg-transparent text-sm font-semibold text-slate-900 focus:outline-none"
              />
            </div>
          </div>

          <div className={showClassFilter ? 'md:col-span-2' : 'md:col-span-3'}>
            <label
              htmlFor="passenger-count-select"
              className="mb-1.5 block text-xs font-medium text-slate-500"
            >
              Passenger
            </label>
            <div className="relative flex h-11 items-center rounded-xl border border-slate-200 bg-white px-3 focus-within:border-[#1557CC] focus-within:ring-2 focus-within:ring-[#1557CC]/15">
              <Users className="mr-2 h-4 w-4 shrink-0 text-slate-400" />
              <select
                id="passenger-count-select"
                value={passengers}
                onChange={(e) => setPassengers(Number(e.target.value))}
                className="w-full appearance-none bg-transparent pr-5 text-sm font-semibold text-slate-900 focus:outline-none"
              >
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? 'Passenger' : 'Passengers'}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            </div>
          </div>

          {showClassFilter && (
            <div className="md:col-span-2">
              <label
                htmlFor="travel-class-select"
                className="mb-1.5 block text-xs font-medium text-slate-500"
              >
                Class
              </label>
              <div className="relative flex h-11 items-center rounded-xl border border-slate-200 bg-white px-3 focus-within:border-[#1557CC] focus-within:ring-2 focus-within:ring-[#1557CC]/15">
                <select
                  id="travel-class-select"
                  value={travelClass}
                  onChange={(e) => setTravelClass(e.target.value)}
                  className="w-full appearance-none bg-transparent pr-5 text-sm font-semibold text-slate-900 focus:outline-none"
                >
                  <option value="">All Classes</option>
                  {Object.values(TRAVEL_CLASSES).map((cls) => (
                    <option key={cls.code} value={cls.code}>
                      {cls.code} - {cls.label}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              </div>
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          {error ? (
            <div
              role="alert"
              className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-[#DC2626]"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          ) : (
            <p className="text-xs text-slate-500">
              Select stations &amp; date to check CNF / RAC seat availability and fares.
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="ml-auto inline-flex h-10 min-w-[156px] items-center justify-center gap-2 rounded-xl bg-[#1557CC] px-6 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#1044A4] focus:outline-none focus:ring-2 focus:ring-[#0B2B6B] disabled:opacity-60"
          >
            <Search className="h-4 w-4" />
            {loading ? 'Searching...' : 'Search Trains'}
          </button>
        </div>
      </div>
    </form>
  );
}
