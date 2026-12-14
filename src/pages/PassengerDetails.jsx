import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Phone,
  ShieldCheck,
  TrainFront,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { fetchTrainScheduleDetails } from '../services/trainService';
import { createPendingBooking } from '../services/bookingService';
import {
  formatCurrency,
  formatDate,
  formatTime,
  getBerthOptionsForClass,
  TRAVEL_CLASSES,
  TRAVEL_INSURANCE_FEE_PER_PAX,
} from '../utils/formatters';

function createEmptyPassenger() {
  return {
    passenger_name: '',
    age: '',
    gender: '',
    berth_preference: 'No Preference',
    id_type: '',
    id_number: '',
  };
}

export default function PassengerDetails() {
  const { profile } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const state = location.state || {};
  const scheduleId = state.trainDetails?.schedule_id || searchParams.get('scheduleId') || '';
  const sourceId = state.trainDetails?.source_station?.id || searchParams.get('from') || '';
  const destId = state.trainDetails?.dest_station?.id || searchParams.get('to') || '';
  const classCode = state.selectedClass?.travel_class || searchParams.get('class') || '';
  const paxCount = Math.min(
    6,
    Math.max(1, Number(state.passengers || searchParams.get('passengers') || 1))
  );

  const [details, setDetails] = useState(state.trainDetails || null);
  const [selectedClass, setSelectedClass] = useState(state.selectedClass || null);
  const [loadingDetails, setLoadingDetails] = useState(!state.trainDetails);

  const [passengers, setPassengers] = useState(() =>
    Array.from({ length: paxCount }, createEmptyPassenger)
  );
  const [contactPhone, setContactPhone] = useState(profile?.phone || '');
  const [travelInsurance, setTravelInsurance] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (profile?.phone && !contactPhone) {
      setContactPhone(profile.phone);
    }
  }, [profile?.phone, contactPhone]);

  useEffect(() => {
    if (details && selectedClass) return;
    if (!scheduleId || !sourceId || !destId) {
      setError('Booking session details are missing. Please select a train again.');
      setLoadingDetails(false);
      return;
    }

    let active = true;
    setLoadingDetails(true);
    fetchTrainScheduleDetails({
      scheduleId,
      sourceStationId: sourceId,
      destStationId: destId,
    })
      .then((data) => {
        if (!active) return;
        setDetails(data);
        const cls = (data.classes || []).find((c) => c.travel_class === classCode);
        if (!cls) {
          setError('Selected travel class is unavailable on this train.');
        } else {
          setSelectedClass(cls);
        }
      })
      .catch((err) => {
        if (active) setError(err.message || 'Could not load booking summary.');
      })
      .finally(() => {
        if (active) setLoadingDetails(false);
      });

    return () => {
      active = false;
    };
  }, [details, selectedClass, scheduleId, sourceId, destId, classCode]);

  const updatePassenger = (idx, field, value) => {
    setPassengers((prev) =>
      prev.map((p, i) => (i === idx ? { ...p, [field]: value } : p))
    );
    setError('');
  };

  const validate = () => {
    for (let i = 0; i < passengers.length; i += 1) {
      const p = passengers[i];
      if (!p.passenger_name || p.passenger_name.trim().length < 2) {
        return `Passenger ${i + 1}: Full name must be at least 2 characters.`;
      }
      const ageNum = Number(p.age);
      if (!Number.isInteger(ageNum) || ageNum < 1 || ageNum > 120) {
        return `Passenger ${i + 1}: Please enter a valid age between 1 and 120.`;
      }
      if (!['Male', 'Female', 'Other'].includes(p.gender)) {
        return `Passenger ${i + 1}: Please select a gender.`;
      }
      if (p.id_type && !p.id_number.trim()) {
        return `Passenger ${i + 1}: Enter the ID number for ${p.id_type} or leave ID Type blank.`;
      }
    }

    const digits = contactPhone.replace(/\D/g, '');
    if (digits.length < 10 || digits.length > 15) {
      return 'Please enter a valid 10 to 15 digit contact phone number.';
    }
    return '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const validationMsg = validate();
    if (validationMsg) {
      setError(validationMsg);
      return;
    }

    setSubmitting(true);
    try {
      const formattedPassengers = passengers.map((p) => ({
        passenger_name: p.passenger_name.trim(),
        age: Number(p.age),
        gender: p.gender,
        berth_preference: p.berth_preference || 'No Preference',
        id_type: p.id_type || null,
        id_number: p.id_number.trim() || null,
      }));

      const res = await createPendingBooking({
        scheduleId,
        sourceStationId: sourceId,
        destStationId: destId,
        travelClass: classCode,
        passengers: formattedPassengers,
        contactPhone: contactPhone.trim(),
        travelInsurance,
      });

      toast.info('Booking created. Complete simulated payment to confirm your seats.');
      navigate(`/book/payment/${res.booking_id}`);
    } catch (err) {
      const msg = err.message || 'Could not save passenger details.';
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingDetails) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10">
        <div className="h-72 animate-pulse rounded-2xl bg-white p-6" />
      </div>
    );
  }

  const unitFare = Number(selectedClass?.fare || 0);
  const ticketFare = unitFare * paxCount;
  const insuranceFee = travelInsurance
    ? Number((paxCount * TRAVEL_INSURANCE_FEE_PER_PAX).toFixed(2))
    : 0;
  const totalFare = ticketFare + insuranceFee;
  const classMeta = TRAVEL_CLASSES[classCode];
  const berthOptions = getBerthOptionsForClass(classCode);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[#1D4E75] hover:text-[#102D46]"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Class Selection
      </button>

      <div className="mb-6">
        <h1 className="text-2xl font-extrabold text-[#142536]">Passenger Details</h1>
        <p className="mt-1 text-sm text-[#5C6F84]">
          Enter details for {paxCount} {paxCount === 1 ? 'passenger' : 'passengers'}. Fares and
          availability are verified on the server.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Passenger Forms */}
        <form onSubmit={handleSubmit} noValidate className="space-y-5 lg:col-span-8">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-[#DC4545]/30 bg-red-50 p-4 text-sm text-[#DC4545]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {passengers.map((pax, idx) => (
            <div
              key={idx}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
            >
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#102D46] text-xs font-bold text-white">
                  {idx + 1}
                </span>
                <h2 className="text-base font-bold text-[#142536]">
                  Passenger {idx + 1}
                </h2>
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-12">
                <div className="sm:col-span-6">
                  <label className="block text-xs font-semibold text-[#142536]">
                    Full Name <span className="text-[#DC4545]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={pax.passenger_name}
                    onChange={(e) => updatePassenger(idx, 'passenger_name', e.target.value)}
                    placeholder="As on government ID"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-[#F4F7FB]/60 px-3.5 py-2.5 text-sm text-[#142536] focus:border-[#2878B5] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-3">
                  <label className="block text-xs font-semibold text-[#142536]">
                    Age <span className="text-[#DC4545]">*</span>
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={120}
                    required
                    value={pax.age}
                    onChange={(e) => updatePassenger(idx, 'age', e.target.value)}
                    placeholder="Years"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-[#F4F7FB]/60 px-3.5 py-2.5 text-sm text-[#142536] focus:border-[#2878B5] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-3">
                  <label className="block text-xs font-semibold text-[#142536]">
                    Gender <span className="text-[#DC4545]">*</span>
                  </label>
                  <select
                    required
                    value={pax.gender}
                    onChange={(e) => updatePassenger(idx, 'gender', e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-[#F4F7FB]/60 px-3 py-2.5 text-sm text-[#142536] focus:border-[#2878B5] focus:bg-white focus:outline-none"
                  >
                    <option value="">Select</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div className="sm:col-span-4">
                  <label className="block text-xs font-semibold text-[#142536]">
                    Preferred Berth / Seat
                  </label>
                  <select
                    value={pax.berth_preference}
                    onChange={(e) => updatePassenger(idx, 'berth_preference', e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-[#F4F7FB]/60 px-3 py-2.5 text-sm text-[#142536] focus:border-[#1557CC] focus:bg-white focus:outline-none"
                  >
                    {berthOptions.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-4">
                  <label className="block text-xs font-semibold text-[#142536]">
                    ID Proof Type <span className="text-[#5C6F84] font-normal">(Optional)</span>
                  </label>
                  <select
                    value={pax.id_type}
                    onChange={(e) => updatePassenger(idx, 'id_type', e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-[#F4F7FB]/60 px-3 py-2.5 text-sm text-[#142536] focus:border-[#1557CC] focus:bg-white focus:outline-none"
                  >
                    <option value="">Not Provided</option>
                    <option value="Aadhaar">Aadhaar Card</option>
                    <option value="PAN Card">PAN Card</option>
                    <option value="Passport">Passport</option>
                    <option value="Voter ID">Voter ID</option>
                    <option value="Driving License">Driving License</option>
                  </select>
                </div>

                <div className="sm:col-span-4">
                  <label className="block text-xs font-semibold text-[#142536]">
                    ID Number <span className="text-[#5C6F84] font-normal">(Optional)</span>
                  </label>
                  <input
                    type="text"
                    disabled={!pax.id_type}
                    value={pax.id_number}
                    onChange={(e) => updatePassenger(idx, 'id_number', e.target.value)}
                    placeholder={pax.id_type ? `Enter ${pax.id_type} number` : 'Select ID type first'}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-[#F4F7FB]/60 px-3.5 py-2.5 text-sm text-[#142536] focus:border-[#1557CC] focus:bg-white focus:outline-none disabled:opacity-50"
                  />
                </div>
              </div>
            </div>
          ))}

          {/* Travel Insurance (IRCTC-style Opt-in) */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-[#1557CC]" />
                <h2 className="text-base font-bold text-[#142536]">
                  Travel Insurance <span className="text-xs font-medium text-slate-500">(IRCTC Style Demo)</span>
                </h2>
              </div>
              <span className="rounded-full bg-[#EFF6FF] px-3 py-1 text-xs font-bold text-[#1557CC]">
                ₹0.45 / Passenger
              </span>
            </div>

            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              Do you want to opt for RailBook Travel Insurance? Covers up to ₹10,00,000 simulated
              accidental protection during your journey with an instant digital policy number on your
              e-ticket.
            </p>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors ${
                  travelInsurance
                    ? 'border-[#1557CC] bg-[#EFF6FF]/60'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <input
                  type="radio"
                  name="travel-insurance"
                  checked={travelInsurance}
                  onChange={() => setTravelInsurance(true)}
                  className="mt-0.5 h-4 w-4 accent-[#1557CC]"
                />
                <div className="text-xs">
                  <p className="font-bold text-slate-900">
                    Yes, opt for Travel Insurance (+{formatCurrency(paxCount * TRAVEL_INSURANCE_FEE_PER_PAX)})
                  </p>
                  <p className="mt-0.5 text-slate-500">Recommended for rail journeys</p>
                </div>
              </label>

              <label
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors ${
                  !travelInsurance
                    ? 'border-[#1557CC] bg-[#EFF6FF]/60'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <input
                  type="radio"
                  name="travel-insurance"
                  checked={!travelInsurance}
                  onChange={() => setTravelInsurance(false)}
                  className="mt-0.5 h-4 w-4 accent-[#1557CC]"
                />
                <div className="text-xs">
                  <p className="font-bold text-slate-900">No, I don&apos;t need travel insurance</p>
                  <p className="mt-0.5 text-slate-500">Continue without coverage</p>
                </div>
              </label>
            </div>
          </div>

          {/* Contact Information */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-center gap-2">
              <Phone className="h-4 w-4 text-[#2878B5]" />
              <h2 className="text-base font-bold text-[#142536]">Contact Information</h2>
            </div>
            <p className="mt-1 text-xs text-[#5C6F84]">
              Your PNR and booking confirmation reference will be linked to this mobile number.
            </p>
            <div className="mt-3 max-w-sm">
              <label htmlFor="contact-phone" className="block text-xs font-semibold text-[#142536]">
                Mobile Number <span className="text-[#DC4545]">*</span>
              </label>
              <input
                id="contact-phone"
                type="tel"
                required
                value={contactPhone}
                onChange={(e) => {
                  setContactPhone(e.target.value);
                  setError('');
                }}
                placeholder="+91 9876543210"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-[#F4F7FB]/60 px-3.5 py-2.5 text-sm text-[#142536] focus:border-[#2878B5] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {/* Navigation Buttons */}
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-[#142536] hover:bg-slate-50"
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </button>
            <button
              type="submit"
              disabled={submitting || !details || !selectedClass}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#2878B5] px-6 py-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#1D4E75] disabled:opacity-60"
            >
              <UserCheck className="h-4 w-4" />
              {submitting ? 'Reserving Details...' : 'Continue to Payment'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </form>

        {/* Right: Sticky Booking Summary */}
        <aside className="lg:col-span-4">
          <div className="sticky top-20 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <TrainFront className="h-5 w-5 text-[#2878B5]" />
              <h2 className="text-base font-bold text-[#142536]">Booking Summary</h2>
            </div>

            {details && selectedClass && (
              <div className="mt-4 space-y-3.5 text-sm">
                <div>
                  <p className="text-xs font-bold text-[#2878B5] tabular-nums">
                    Train #{details.train_number}
                  </p>
                  <p className="font-bold text-[#142536]">{details.train_name}</p>
                </div>

                <div className="rounded-xl bg-[#F4F7FB] p-3.5 text-xs">
                  <div className="flex justify-between font-bold text-[#142536]">
                    <span>
                      {details.source_station.city} ({details.source_station.station_code})
                    </span>
                    <span>→</span>
                    <span>
                      {details.dest_station.city} ({details.dest_station.station_code})
                    </span>
                  </div>
                  <div className="mt-1 flex justify-between text-[#5C6F84] tabular-nums">
                    <span>Dep {formatTime(details.source_station.departure_time)}</span>
                    <span>Arr {formatTime(details.dest_station.arrival_time)}</span>
                  </div>
                </div>

                <div className="space-y-2 border-t border-slate-100 pt-3 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[#5C6F84]">Journey Date</span>
                    <span className="font-semibold text-[#142536]">
                      {formatDate(details.journey_date)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#5C6F84]">Travel Class</span>
                    <span className="font-semibold text-[#142536]">
                      {classMeta?.name || classCode} ({classCode})
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#5C6F84]">Passengers</span>
                    <span className="font-semibold text-[#142536]">{paxCount}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#5C6F84]">Fare per Passenger</span>
                    <span className="font-semibold tabular-nums text-[#142536]">
                      {formatCurrency(unitFare)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#5C6F84]">Ticket Fare ({paxCount} pax)</span>
                    <span className="font-semibold tabular-nums text-[#142536]">
                      {formatCurrency(ticketFare)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#5C6F84]">Travel Insurance</span>
                    <span className="font-semibold tabular-nums text-[#142536]">
                      {travelInsurance ? formatCurrency(insuranceFee) : 'Not opted'}
                    </span>
                  </div>
                </div>

                <div className="border-t border-slate-200 pt-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-[#142536]">Total Fare</span>
                    <span className="text-2xl font-extrabold tabular-nums text-[#EA641B]">
                      {formatCurrency(totalFare)}
                    </span>
                  </div>
                  <p className="mt-1 flex items-center gap-1.5 text-[11px] text-[#16A36A]">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Final fare is computed and verified on PostgreSQL
                  </p>
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
