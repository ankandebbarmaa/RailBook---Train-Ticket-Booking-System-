import { useState, useMemo } from 'react';
import { Route, TrainFront, MoreHorizontal } from 'lucide-react';
import {
  CLASS_ORDER,
  formatCurrency,
  formatDuration,
  formatTime,
  getSeatAvailabilityTone,
  TRAVEL_CLASSES,
} from '../utils/formatters';

export default function TrainCard({ train, passengers = 1, onSelect }) {
  const classes = useMemo(() => {
    const raw = Array.isArray(train.classes) ? [...train.classes] : [];
    return raw.sort(
      (a, b) => CLASS_ORDER.indexOf(a.travel_class) - CLASS_ORDER.indexOf(b.travel_class)
    );
  }, [train.classes]);

  const defaultClass = useMemo(() => {
    const bookable = classes.find((c) => getSeatAvailabilityTone(c.available_seats, passengers).bookable);
    return bookable?.travel_class || classes[0]?.travel_class || '';
  }, [classes, passengers]);

  const [selectedClass, setSelectedClass] = useState(defaultClass);

  const activeClass =
    classes.find((c) => c.travel_class === selectedClass) || classes[0] || null;

  const activeTone = activeClass
    ? getSeatAvailabilityTone(activeClass.available_seats, passengers)
    : null;

  const dayDiff = (train.arrival_day_offset || 0) - (train.departure_day_offset || 0);

  const coachSummary = useMemo(() => {
    const hasAc = classes.some((c) => TRAVEL_CLASSES[c.travel_class]?.category === 'AC');
    const hasNonAc = classes.some((c) => TRAVEL_CLASSES[c.travel_class]?.category === 'Non-AC');
    if (hasAc && hasNonAc) return 'AC & Non-AC';
    if (hasAc) return 'AC Coaches';
    if (hasNonAc) return 'Non-AC';
    return 'Express';
  }, [classes]);

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition-all hover:border-[#1557CC]/45 hover:shadow-md">
      <div className="flex flex-col gap-4 sm:flex-row">
        {/* Left Identity & Fare Column */}
        <div className="flex shrink-0 flex-row items-center justify-between gap-3 border-b border-slate-100 pb-3 sm:w-44 sm:flex-col sm:items-start sm:border-b-0 sm:border-r sm:pb-0 sm:pr-4">
          <div className="min-w-0">
            <h3 className="font-display text-base font-bold leading-snug text-slate-900">
              {train.train_name}
            </h3>
            <p className="mt-0.5 text-xs font-medium text-slate-500">
              <span className="font-mono-code font-semibold text-slate-700">
                #{train.train_number}
              </span>{' '}
              &middot; {coachSummary}
            </p>
          </div>

          <div className="text-right sm:mt-4 sm:text-left">
            <p className="font-display text-lg font-bold tabular-nums text-[#EA641B]">
              {activeClass ? formatCurrency(activeClass.fare) : '--'}
              <span className="ml-1 text-xs font-medium text-slate-500">/Pax</span>
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {activeClass ? TRAVEL_CLASSES[activeClass.travel_class]?.label || activeClass.travel_class : 'Select class'}
            </p>
          </div>
        </div>

        {/* Right Schedule, Availability & Classes Column */}
        <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
          {/* Top Route Link & Seat Count */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 flex-wrap items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => onSelect(train, activeClass?.travel_class)}
                className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline"
              >
                <span className="flex h-4 w-4 items-center justify-center rounded bg-emerald-600 text-white">
                  <Route className="h-3 w-3" />
                </span>
                See routes
              </button>
              {activeTone && (
                <span
                  className={`font-semibold ${
                    activeClass?.available_seats > 15
                      ? 'text-emerald-700'
                      : activeTone.bookable
                        ? 'text-[#DC4545]'
                        : 'text-slate-500'
                  }`}
                >
                  &bull; {activeTone.label}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => onSelect(train, activeClass?.travel_class)}
              title="View train details"
              className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>
          </div>

          {/* Middle Departure - Duration - Arrival Timeline */}
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="font-mono-code text-lg font-bold leading-tight text-slate-900">
                {formatTime(train.departure_time)}
              </p>
              <p className="truncate text-xs text-slate-500">
                {train.source_city} ({train.source_station_code})
              </p>
            </div>

            <div className="flex min-w-0 flex-1 flex-col items-center px-1.5">
              <span className="truncate text-[11px] font-medium text-slate-500">
                {formatDuration(train.duration_minutes)}
              </span>
              <div className="mt-1 flex w-full max-w-[140px] items-center gap-1">
                <TrainFront className="h-3.5 w-3.5 shrink-0 text-[#1557CC]" />
                <div className="h-px flex-1 border-t border-dashed border-slate-300" />
                <TrainFront className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
              </div>
              <span className="mt-0.5 text-[11px] text-slate-400">{train.distance_km} km</span>
            </div>

            <div className="min-w-0 text-right">
              <p className="font-mono-code text-lg font-bold leading-tight text-slate-900">
                {formatTime(train.arrival_time)}
                {dayDiff > 0 && (
                  <sup className="ml-0.5 rounded bg-[#EFF6FF] px-1 py-0.5 text-[10px] font-bold text-[#1557CC]">
                    +{dayDiff}d
                  </sup>
                )}
              </p>
              <p className="truncate text-xs text-slate-500">
                {train.dest_city} ({train.dest_station_code})
              </p>
            </div>
          </div>

          {/* Bottom Class Chips + Select CTA */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {classes.map((cls) => {
                const isSelected = activeClass?.travel_class === cls.travel_class;
                const tone = getSeatAvailabilityTone(cls.available_seats, passengers);
                return (
                  <button
                    key={cls.travel_class}
                    type="button"
                    onClick={() => setSelectedClass(cls.travel_class)}
                    className={`rounded-lg border px-2 py-1 text-left text-xs transition-colors ${
                      isSelected
                        ? 'border-[#1557CC] bg-[#EFF6FF] font-semibold text-[#0B2B6B]'
                        : tone.bookable
                          ? 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-white'
                          : 'border-slate-200 bg-slate-50 text-slate-400 opacity-75'
                    }`}
                  >
                    <span className="font-mono-code font-bold">{cls.travel_class}</span>
                    <span className="ml-1 text-[11px] tabular-nums">
                      {formatCurrency(cls.fare)}
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => onSelect(train, activeClass?.travel_class)}
              className="ml-auto inline-flex h-9 shrink-0 items-center justify-center rounded-lg bg-[#EA641B] px-5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#D45512]"
            >
              Select
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
