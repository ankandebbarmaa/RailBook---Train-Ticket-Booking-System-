import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import QRCode from 'qrcode';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Download,
  LayoutDashboard,
  Printer,
  Search,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import Logo from '../components/Logo';
import { fetchBookingById } from '../services/bookingService';
import { downloadTicketPdf } from '../utils/pdfTicket';
import {
  BOOKING_STATUS_META,
  formatCurrency,
  formatDate,
  formatDateTime,
  formatTime,
  parseSeatDetails,
  PAYMENT_STATUS_META,
  TRAVEL_CLASSES,
} from '../utils/formatters';

const BARCODE_WIDTHS = [2, 1, 3, 1, 2, 1, 1, 3, 2, 1, 2, 1, 3, 1, 1, 2, 3, 1, 2, 1, 1, 2, 3, 1, 2, 1, 2, 1, 3, 2, 1, 2];

export default function BookingSuccess() {
  const { bookingId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const [booking, setBooking] = useState(null);
  const [qrUrl, setQrUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);

    fetchBookingById(bookingId)
      .then(async (data) => {
        if (!active) return;
        setBooking(data);

        // Non-sensitive verification payload in QR code
        const payload = JSON.stringify({
          issuer: 'RailBook-Demo',
          pnr: data.pnr || 'PENDING',
          bookingId: data.id,
          train: data.train_number,
          date: data.journey_date,
          status: data.booking_status,
        });
        const url = await QRCode.toDataURL(payload, {
          width: 180,
          margin: 1,
          color: { dark: '#0B2B6B', light: '#FFFFFF' },
        });
        if (active) setQrUrl(url);
        if (active && searchParams.get('print') === '1') {
          setSearchParams({}, { replace: true });
          setTimeout(() => window.print(), 350);
        }
      })
      .catch((err) => {
        if (active) setError(err.message || 'Could not load booking ticket.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [bookingId]);

  const handleDownloadPdf = async () => {
    if (!booking || downloading) return;
    setDownloading(true);
    try {
      await downloadTicketPdf(booking);
    } finally {
      setDownloading(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <div className="h-[520px] animate-pulse rounded-3xl bg-white p-8" />
      </div>
    );
  }

  if (error || !booking) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        <div className="rounded-2xl border border-[#DC4545]/30 bg-white p-8 text-center shadow-xs">
          <AlertCircle className="mx-auto h-10 w-10 text-[#DC4545]" />
          <h1 className="font-display mt-3 text-xl font-bold text-slate-900">Ticket Not Found</h1>
          <p className="mt-1.5 text-sm text-slate-600">{error}</p>
          <Link
            to="/my-bookings"
            className="mt-6 inline-block rounded-xl bg-[#1557CC] px-5 py-2.5 text-sm font-semibold text-white"
          >
            Back to My Bookings
          </Link>
        </div>
      </div>
    );
  }

  const isConfirmed = booking.booking_status === 'confirmed';
  const statusMeta = BOOKING_STATUS_META[booking.booking_status] || BOOKING_STATUS_META.pending_payment;
  const paymentMeta = PAYMENT_STATUS_META[booking.payment_status] || PAYMENT_STATUS_META.pending;
  const classMeta = TRAVEL_CLASSES[booking.travel_class];
  const primaryPassenger = booking.passengers?.[0];
  const primarySeat = primaryPassenger ? parseSeatDetails(primaryPassenger) : null;

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Top Boarding Pass Page Header */}
      <div className="no-print mb-5 flex items-center justify-between gap-4">
        <Link
          to="/my-bookings"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
          My Bookings
        </Link>
        <h1 className="font-display text-lg font-bold text-slate-900 sm:text-xl">
          Your Boarding Pass
        </h1>
        <span
          className={`rounded-full border px-3 py-1 text-xs font-bold ${statusMeta.bg} ${statusMeta.text} ${statusMeta.border}`}
        >
          {statusMeta.label}
        </span>
      </div>

      {/* Status Banner */}
      {isConfirmed ? (
        <div className="no-print mb-5 flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-emerald-800">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
          <div className="text-xs sm:text-sm">
            <span className="font-bold">Booking Confirmed!</span> PNR{' '}
            <span className="font-mono-code font-bold">{booking.pnr}</span> issued with Bogie &amp;
            Berth details below.
          </div>
        </div>
      ) : (
        <div className="no-print mb-5 flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-slate-800">
          <XCircle className="h-5 w-5 shrink-0 text-slate-500" />
          <div className="text-xs sm:text-sm">
            <span className="font-bold">Status: {statusMeta.label}</span> &middot; Payment:{' '}
            {paymentMeta.label}
          </div>
        </div>
      )}

      {/* Printable Boarding Pass Card with Notched Ticket Cutouts */}
      <div className="print-ticket relative overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-md">
        {/* Card Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-5 sm:px-8">
          <Logo size="sm" />
          <div className="text-right">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Booking PNR
            </p>
            <p className="font-mono-code text-lg font-bold tracking-wide text-[#1557CC]">
              {booking.pnr || 'PENDING'}
            </p>
          </div>
        </div>

        {/* Boarding Pass Two-Column Details Grid */}
        <div className="px-6 py-6 sm:px-8">
          <div className="grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium text-slate-500">Primary Passenger</p>
              <p className="mt-1 text-base font-bold text-slate-900">
                {primaryPassenger?.passenger_name || 'Passenger'}
                {(booking.passengers?.length || 0) > 1 && (
                  <span className="ml-1.5 text-xs font-semibold text-[#1557CC]">
                    (+{booking.passengers.length - 1} more)
                  </span>
                )}
              </p>
            </div>

            <div>
              <p className="text-xs font-medium text-slate-500">Booking Reference</p>
              <p className="font-mono-code mt-1 text-sm font-bold text-slate-900">
                {booking.pnr || booking.id.slice(0, 8).toUpperCase()}
              </p>
            </div>

            <div>
              <p className="text-xs font-medium text-slate-500">Train</p>
              <p className="mt-1 text-sm font-bold text-slate-900">
                {booking.train_name}{' '}
                <span className="font-mono-code text-slate-500">(#{booking.train_number})</span>
              </p>
            </div>

            <div>
              <p className="text-xs font-medium text-slate-500">Bogie / Coach &amp; Seat</p>
              <p className="mt-1 text-sm font-bold text-slate-900">
                {classMeta?.code || booking.travel_class} &middot;{' '}
                {primarySeat && primarySeat.coach !== '--' ? (
                  <span className="font-mono-code text-emerald-700">
                    Bogie {primarySeat.coach}, Seat {primarySeat.seatNo} ({primarySeat.berthCode})
                  </span>
                ) : (
                  <span className="text-slate-500">Assigned on confirmation</span>
                )}
              </p>
            </div>

            <div>
              <p className="text-xs font-medium text-slate-500">Departure</p>
              <p className="mt-1 text-sm font-bold text-slate-900">
                {booking.source_city} ({booking.source_code})
              </p>
              <p className="mt-0.5 text-xs text-slate-600">
                {formatDate(booking.journey_date, 'dd MMM yyyy')} &middot;{' '}
                {formatTime(booking.departure_time)}
              </p>
            </div>

            <div>
              <p className="text-xs font-medium text-slate-500">Estimated Arrival</p>
              <p className="mt-1 text-sm font-bold text-slate-900">
                {booking.dest_city} ({booking.dest_code})
              </p>
              <p className="mt-0.5 text-xs text-slate-600">
                Arrives {formatTime(booking.arrival_time)}
              </p>
            </div>

            <div>
              <p className="text-xs font-medium text-slate-500">Total Fare Paid</p>
              <p className="font-display mt-1 text-lg font-bold text-[#EA641B]">
                {formatCurrency(booking.total_fare)}
              </p>
              {booking.travel_insurance && (
                <p className="mt-0.5 text-xs text-slate-500">
                  Includes {formatCurrency(booking.insurance_fee)} Travel Insurance
                </p>
              )}
            </div>

            <div>
              <p className="text-xs font-medium text-slate-500">Payment &amp; Insurance</p>
              <p className="mt-1 text-sm font-bold text-slate-900">
                {paymentMeta.label}{' '}
                <span className="text-xs font-normal text-slate-500">
                  ({booking.payment_method || 'Simulated'})
                </span>
              </p>
              {booking.travel_insurance && (
                <p className="mt-0.5 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Policy: {booking.insurance_policy_no || 'Active on Confirmation'}
                </p>
              )}
            </div>
          </div>

          {/* Full Passenger Roster with Bogie, Seat No, Berth Type & Preference */}
          {booking.passengers && booking.passengers.length > 0 && (
            <div className="mt-6 border-t border-slate-100 pt-5">
              <p className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                Passenger, Bogie &amp; Berth Allocation ({booking.passengers.length})
              </p>
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                    <tr>
                      <th className="px-3 py-2.5">#</th>
                      <th className="px-3 py-2.5">Name</th>
                      <th className="px-3 py-2.5">Age / Sex</th>
                      <th className="px-3 py-2.5">Status</th>
                      <th className="px-3 py-2.5">Bogie</th>
                      <th className="px-3 py-2.5">Seat No.</th>
                      <th className="px-3 py-2.5">Berth Type</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {booking.passengers.map((pax, idx) => {
                      const seat = parseSeatDetails(pax);
                      return (
                        <tr key={pax.id} className="bg-white">
                          <td className="px-3 py-2.5 font-medium text-slate-500">{idx + 1}</td>
                          <td className="px-3 py-2.5">
                            <p className="font-semibold text-slate-900">{pax.passenger_name}</p>
                            {pax.berth_preference && pax.berth_preference !== 'No Preference' && (
                              <p className="text-[11px] text-slate-500">
                                Pref: {pax.berth_preference}
                              </p>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-slate-600">
                            {pax.age}y &middot; {pax.gender}
                          </td>
                          <td className="px-3 py-2.5">
                            <span
                              className={`font-mono-code rounded-md px-2 py-0.5 text-xs font-bold ${
                                seat.statusCode === 'RAC'
                                  ? 'bg-amber-50 text-amber-700'
                                  : seat.statusCode === 'CNF'
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {seat.statusCode}
                            </span>
                          </td>
                          <td className="font-mono-code px-3 py-2.5 font-bold text-[#0B2B6B]">
                            {seat.coach}
                          </td>
                          <td className="font-mono-code px-3 py-2.5 font-bold text-slate-900">
                            {seat.seatNo}
                          </td>
                          <td className="px-3 py-2.5 font-semibold text-[#1557CC]">
                            {seat.berthCode !== '--'
                              ? `${seat.berthFullName} (${seat.berthCode})`
                              : '--'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Semicircular Ticket Tear Divider */}
        <div className="relative flex items-center px-6 sm:px-8">
          <div className="h-6 w-6 -ml-9 shrink-0 rounded-full border border-slate-200 bg-[#F4F6FA]" />
          <div className="mx-2 flex-1 border-t-2 border-dashed border-slate-200" />
          <div className="h-6 w-6 -mr-9 shrink-0 rounded-full border border-slate-200 bg-[#F4F6FA]" />
        </div>

        {/* Verification QR & Barcode Strip */}
        <div className="flex flex-col items-center justify-between gap-5 px-6 py-6 sm:flex-row sm:px-8">
          <div className="flex items-center gap-4">
            {qrUrl && (
              <img
                src={qrUrl}
                alt={`Verification QR code for PNR ${booking.pnr || booking.id}`}
                className="h-20 w-20 rounded-xl border border-slate-200 bg-white p-1"
              />
            )}
            <div className="text-xs text-slate-500">
              <p className="font-bold text-slate-900">Digital Verification</p>
              <p className="mt-0.5">Booked: {formatDateTime(booking.booking_date)}</p>
              <p className="mt-0.5">Educational demo — not valid on Indian Railways.</p>
            </div>
          </div>

          <div className="flex flex-col items-center">
            <div className="flex h-11 items-stretch gap-[2px]" aria-hidden="true">
              {BARCODE_WIDTHS.map((w, idx) => (
                <span
                  key={idx}
                  className={idx % 2 === 0 ? 'bg-slate-900' : 'bg-transparent'}
                  style={{ width: `${w * 2}px` }}
                />
              ))}
            </div>
            <span className="font-mono-code mt-1.5 text-[11px] font-semibold tracking-wider text-slate-600">
              RAILBOOK.{booking.pnr || booking.id.slice(0, 8).toUpperCase()}
            </span>
          </div>
        </div>
      </div>

      {/* Primary Orange Boarding Pass Download + Secondary Actions */}
      <div className="no-print mt-6 space-y-3">
        <button
          type="button"
          disabled={downloading}
          onClick={handleDownloadPdf}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#EA641B] px-6 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#D45512] disabled:opacity-60"
        >
          <Download className="h-4 w-4" />
          {downloading ? 'Preparing Boarding Pass PDF...' : 'Download Boarding Pass PDF'}
        </button>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            <Printer className="h-4 w-4 text-slate-500" />
            Print Ticket
          </button>

          <Link
            to="/dashboard"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            <LayoutDashboard className="h-4 w-4 text-[#1557CC]" />
            Go to Dashboard
          </Link>

          <Link
            to="/search"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[#1557CC] px-4 text-sm font-bold text-white hover:bg-[#1044A4]"
          >
            <Search className="h-4 w-4" />
            Book Another Ticket
          </Link>
        </div>
      </div>
    </div>
  );
}
