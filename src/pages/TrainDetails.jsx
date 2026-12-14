import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Info,
  MapPin,
  TrainFront,
  Users,
} from 'lucide-react';
import { fetchTrainScheduleDetails } from '../services/trainService';
import {
  formatCurrency,
  formatDate,
  formatDuration,
  formatTime,
  getSeatAvailabilityTone,
  TRAVEL_CLASSES,
} from '../utils/formatters';

export default function TrainDetails() {
  const { scheduleId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const sourceId = searchParams.get('from') || '';
  const destId = searchParams.get('to') || '';
  const passengers = Number(searchParams.get('passengers') || 1);
  const preselectedClass = searchParams.get('class') || '';

  const [details, setDetails] = useState(null);
  const [selectedClass, setSelectedClass] = useState(preselectedClass);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!scheduleId || !sourceId || !destId) {
      setError('Missing route parameters. Please search for a train again.');
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    setError('');

    fetchTrainScheduleDetails({
      scheduleId,
      sourceStationId: sourceId,
      destStationId: destId,
    })
      .then((data) => {
        if (!active) return;
        setDetails(data);
        const classes = data.classes || [];
        if (
          preselectedClass &&
          classes.some((c) => c.travel_class === preselectedClass && c.available_seats >= passengers)
        ) {
          setSelectedClass(preselectedClass);
        } else {
          const firstBookable = classes.find((c) => c.available_seats >= passengers);
          if (firstBookable) setSelectedClass(firstBookable.travel_class);
        }
      })
      .catch((err) => {
        if (active) setError(err.message || 'Could not load train details.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [scheduleId, sourceId, destId, passengers, preselectedClass]);

  const activeClassObj = details?.classes?.find((c) => c.travel_class === selectedClass);

  const handleContinue = () => {
    if (!details || !activeClassObj) return;
    const params = new URLSearchParams({
      scheduleId: details.schedule_id,
      from: details.source_station.id,
      to: details.dest_station.id,
      class: activeClassObj.travel_class,
      passengers: String(passengers),
    });

    navigate(`/book/passengers?${params.toString()}`, {
      state: {
        trainDetails: details,
        selectedClass: activeClassObj,
        passengers,
      },
    });
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="space-y-4">
          <div className="h-44 animate-pulse rounded-2xl bg-white p-6" />
          <div className="grid gap-4 md:grid-cols-2">
            <div className="h-64 animate-pulse rounded-2xl bg-white p-6" />
            <div className="h-64 animate-pulse rounded-2xl bg-white p-6" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !details) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <div className="card-elevated rounded-2xl p-8 text-center">
          <AlertCircle className="mx-auto h-10 w-10 text-[#DC2626]" />
          <h1 className="font-display mt-3 text-xl font-bold text-[#142536]">
            Unable to Load Train Details
          </h1>
          <p className="mt-1.5 text-sm text-[#5C6F84]">{error}</p>
          <button
            type="button"
            onClick={() => navigate('/search')}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#102D46] px-5 py-2.5 text-sm font-semibold text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Search
          </button>
        </div>
      </div>
    );
  }

  const dayDiff =
    (details.dest_station?.day_offset || 0) - (details.source_station?.day_offset || 0);

  const nonAcClasses = (details.classes || []).filter(
    (c) => TRAVEL_CLASSES[c.travel_class]?.category === 'Non-AC'
  );
  const acClasses = (details.classes || []).filter(
    (c) => TRAVEL_CLASSES[c.travel_class]?.category !== 'Non-AC'
  );

  const renderClassButton = (cls) => {
    const meta = TRAVEL_CLASSES[cls.travel_class];
    const tone = getSeatAvailabilityTone(cls.available_seats, passengers);
    const isSelected = selectedClass === cls.travel_class;
    const totalForPax = Number(cls.fare) * passengers;
    const isNonAc = meta?.category === 'Non-AC';

    return (
      <button
        key={cls.travel_class}
        type="button"
        disabled={!tone.bookable}
        onClick={() => setSelectedClass(cls.travel_class)}
        className={`flex w-full items-center justify-between gap-4 rounded-2xl border p-4 text-left transition-all ${
          !tone.bookable
            ? 'cursor-not-allowed border-slate-200 bg-slate-50 opacity-65'
            : isSelected
            ? 'border-[#2878B5] bg-[#EFF6FF] ring-2 ring-[#2878B5]/25'
            : 'border-[#DCE5F0] bg-white hover:border-[#2878B5]'
        }`}
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono-code rounded-md bg-[#102D46] px-2.5 py-0.5 text-xs font-bold text-white">
              {cls.travel_class}
            </span>
            <span className="font-display text-base font-bold text-[#142536]">
              {meta?.name || cls.travel_class}
            </span>
            <span
              className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                isNonAc
                  ? 'bg-[#F4F7FB] text-[#5C6F84] ring-1 ring-[#DCE5F0]'
                  : 'bg-[#DBEAFE] text-[#1D4E75]'
              }`}
            >
              {meta?.category || 'AC'}
            </span>
            {isSelected && <CheckCircle2 className="h-4 w-4 text-[#2878B5]" />}
          </div>
          <p className="mt-1 text-xs text-[#5C6F84]">
            {meta?.description || 'Standard reserved coach'}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2.5">
            <span
              className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-bold ${tone.bg} ${tone.color} ${tone.border}`}
            >
              {tone.label}
            </span>
            <span className="text-xs text-[#5C6F84] tabular-nums">
              Coach Capacity: {cls.total_seats} seats
            </span>
          </div>
        </div>

        <div className="shrink-0 text-right">
          <p className="font-display text-xl font-extrabold tabular-nums text-[#102D46]">
            {formatCurrency(cls.fare)}
          </p>
          <p className="text-[11px] text-[#5C6F84]">per passenger</p>
          {passengers > 1 && (
            <p className="mt-1 text-xs font-bold tabular-nums text-[#2878B5]">
              Total: {formatCurrency(totalForPax)}
            </p>
          )}
        </div>
      </button>
    );
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[#1D4E75] hover:text-[#102D46]"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Search Results
      </button>

      {/* Train Header Card */}
      <div className="card-elevated rounded-2xl p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-mono-code inline-flex items-center gap-1.5 rounded-lg bg-[#102D46] px-3 py-1 text-xs font-bold text-white">
                <TrainFront className="h-3.5 w-3.5 text-[#7CC4FA]" />
                {details.train_number}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#EFF6FF] px-3 py-1 text-xs font-semibold text-[#1D4E75]">
                <Calendar className="h-3.5 w-3.5 text-[#2878B5]" />
                {formatDate(details.journey_date)}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#EFF6FF] px-3 py-1 text-xs font-semibold text-[#1D4E75]">
                <Users className="h-3.5 w-3.5 text-[#2878B5]" />
                {passengers} {passengers === 1 ? 'Passenger' : 'Passengers'}
              </span>
            </div>
            <h1 className="font-display mt-3 text-2xl font-extrabold text-[#142536]">
              {details.train_name}
            </h1>
            {details.description && (
              <p className="mt-1 text-sm text-[#5C6F84]">{details.description}</p>
            )}
          </div>

          <div className="flex items-center gap-6 rounded-2xl border border-[#DCE5F0] bg-[#F4F7FB] px-5 py-3.5">
            <div>
              <p className="font-mono-code text-xl font-bold text-[#142536]">
                {formatTime(details.source_station.departure_time)}
              </p>
              <p className="font-mono-code text-xs font-bold text-[#2878B5]">
                {details.source_station.station_code}
              </p>
              <p className="text-xs text-[#5C6F84]">{details.source_station.city}</p>
            </div>
            <div className="text-center">
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#5C6F84]">
                <Clock className="h-3.5 w-3.5 text-[#2878B5]" />
                {formatDuration(details.duration_minutes)}
              </span>
              <div className="my-1.5 h-[2px] w-20 bg-[#CBD5E1]" />
              <span className="font-mono-code text-[11px] font-medium text-[#5C6F84]">
                {details.distance_km} km
              </span>
            </div>
            <div className="text-right">
              <p className="font-mono-code text-xl font-bold text-[#142536]">
                {formatTime(details.dest_station.arrival_time)}
                {dayDiff > 0 && (
                  <sup className="ml-1 rounded bg-[#DBEAFE] px-1 text-[10px] font-bold text-[#1D4E75]">
                    +{dayDiff}d
                  </sup>
                )}
              </p>
              <p className="font-mono-code text-xs font-bold text-[#2878B5]">
                {details.dest_station.station_code}
              </p>
              <p className="text-xs text-[#5C6F84]">{details.dest_station.city}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Class Selection */}
        <div className="lg:col-span-7">
          <div className="card-elevated rounded-2xl p-6">
            <h2 className="font-display text-lg font-bold text-[#142536]">
              Select Coach &amp; Travel Class
            </h2>
            <p className="mt-1 text-xs text-[#5C6F84]">
              Choose from Non-AC or AC coaches. Status shows Confirmed (CNF) or RAC availability.
            </p>

            {/* RAC / CNF legend */}
            <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl bg-[#F4F7FB] px-3.5 py-2 text-[11px] text-[#5C6F84]">
              <Info className="h-3.5 w-3.5 text-[#2878B5]" />
              <span>
                <strong className="text-[#15803D]">CNF</strong> = Confirmed Berth
              </span>
              <span>
                <strong className="text-[#B45309]">RAC</strong> = Reservation Against Cancellation
              </span>
              <span>
                <strong className="text-[#DC2626]">WL</strong> = Waitlist / Sold Out
              </span>
            </div>

            {nonAcClasses.length > 0 && (
              <div className="mt-5">
                <p className="mb-2.5 text-xs font-bold uppercase tracking-wider text-[#1D4E75]">
                  Non-AC Coaches (2S &amp; Sleeper)
                </p>
                <div className="space-y-3">{nonAcClasses.map(renderClassButton)}</div>
              </div>
            )}

            {acClasses.length > 0 && (
              <div className="mt-6">
                <p className="mb-2.5 text-xs font-bold uppercase tracking-wider text-[#102D46]">
                  AC Coaches (Chair Car, 3A, 2A &amp; First AC)
                </p>
                <div className="space-y-3">{acClasses.map(renderClassButton)}</div>
              </div>
            )}

            <div className="mt-6 flex flex-col items-center justify-between gap-4 border-t border-[#DCE5F0] pt-5 sm:flex-row">
              <div>
                {activeClassObj ? (
                  <>
                    <p className="text-xs text-[#5C6F84]">
                      Selected:{' '}
                      <strong className="text-[#142536]">
                        {TRAVEL_CLASSES[activeClassObj.travel_class]?.name ||
                          activeClassObj.travel_class}
                      </strong>{' '}
                      · {passengers} {passengers === 1 ? 'Passenger' : 'Passengers'}
                    </p>
                    <p className="font-display text-lg font-extrabold tabular-nums text-[#102D46]">
                      Total Fare: {formatCurrency(Number(activeClassObj.fare) * passengers)}
                    </p>
                  </>
                ) : (
                  <p className="text-sm font-medium text-[#DC2626]">
                    Please choose an available travel class to continue.
                  </p>
                )}
              </div>

              <button
                type="button"
                disabled={!activeClassObj}
                onClick={handleContinue}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#2878B5] px-6 py-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#1D4E75] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
              >
                Continue to Passenger Details
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Route Timeline */}
        <div className="lg:col-span-5">
          <div className="card-elevated rounded-2xl p-6">
            <div className="flex items-center gap-2">
              <MapPin className="h-5 w-5 text-[#2878B5]" />
              <h2 className="font-display text-lg font-bold text-[#142536]">
                Full Route Schedule ({details.stops?.length || 0} Stops)
              </h2>
            </div>
            <p className="mt-1 text-xs text-[#5C6F84]">
              Your boarding and alighting stations are highlighted below.
            </p>

            <ol className="mt-5 space-y-0">
              {(details.stops || []).map((stop, idx) => {
                const isBoard = stop.station_id === details.source_station.id;
                const isAlight = stop.station_id === details.dest_station.id;
                const isInSegment =
                  stop.stop_sequence >= details.source_station.stop_sequence &&
                  stop.stop_sequence <= details.dest_station.stop_sequence;
                const isLast = idx === details.stops.length - 1;

                return (
                  <li key={stop.id} className="relative flex gap-4 pb-5">
                    {!isLast && (
                      <span
                        className={`absolute left-[11px] top-6 h-full w-0.5 ${
                          isInSegment && !isAlight ? 'bg-[#2878B5]' : 'bg-slate-200'
                        }`}
                        aria-hidden="true"
                      />
                    )}
                    <span
                      className={`relative z-10 mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 text-[10px] font-bold ${
                        isBoard || isAlight
                          ? 'border-[#2878B5] bg-[#2878B5] text-white'
                          : isInSegment
                          ? 'border-[#1D4E75] bg-white text-[#1D4E75]'
                          : 'border-slate-300 bg-white text-slate-400'
                      }`}
                    >
                      {stop.stop_sequence}
                    </span>
                    <div
                      className={`flex-1 rounded-xl p-2.5 ${
                        isBoard || isAlight
                          ? 'border border-[#2878B5]/35 bg-[#EFF6FF]'
                          : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-bold text-[#142536]">
                          {stop.city}{' '}
                          <span className="font-mono-code text-xs font-semibold text-[#2878B5]">
                            ({stop.station_code})
                          </span>
                        </p>
                        {(isBoard || isAlight) && (
                          <span className="rounded bg-[#102D46] px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                            {isBoard ? 'Boarding' : 'Alighting'}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#5C6F84]">{stop.station_name}</p>
                      <div className="font-mono-code mt-1 flex flex-wrap gap-3 text-[11px] font-medium text-[#5C6F84]">
                        <span>Arr: {stop.arrival_time ? formatTime(stop.arrival_time) : 'Origin'}</span>
                        <span>Dep: {stop.departure_time ? formatTime(stop.departure_time) : 'End'}</span>
                        <span>Day {stop.day_offset + 1} · {stop.distance_from_origin} km</span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}
