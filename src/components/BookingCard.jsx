import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Copy, Download, Eye, Printer, ShieldCheck, TrainFront } from 'lucide-react';
import {
  BOOKING_STATUS_META,
  PAYMENT_STATUS_META,
  formatCurrency,
  formatDate,
  formatTime,
  getTodayISODate,
  parseSeatDetails,
  TRAVEL_CLASSES,
} from '../utils/formatters';

export default function BookingCard({
  booking,
  onDownloadPdf,
  onPrint,
  onCancelClick,
}) {
  const [copiedPnr, setCopiedPnr] = useState(false);

  const statusMeta = BOOKING_STATUS_META[booking.booking_status] || BOOKING_STATUS_META.pending_payment;
  const paymentMeta = PAYMENT_STATUS_META[booking.payment_status] || PAYMENT_STATUS_META.pending;

  const today = getTodayISODate();
  const isUpcoming = booking.journey_date >= today;
  const canCancel =
    booking.booking_status !== 'cancelled' &&
    (booking.booking_status !== 'confirmed' || isUpcoming);
  const needsPayment =
    booking.booking_status === 'pending_payment' || booking.booking_status === 'payment_failed';

  const handleCopyPnr = () => {
    if (!booking.pnr) return;
    navigator.clipboard?.writeText(booking.pnr);
    setCopiedPnr(true);
    setTimeout(() => setCopiedPnr(false), 1800);
  };

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-all hover:border-[#1557CC]/40 hover:shadow-md">
      {/* Top Row: Train Identity + PNR + Status */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-display text-base font-bold text-slate-900">{booking.train_name}</h3>
          <span className="font-mono-code text-xs font-semibold text-slate-500">
            #{booking.train_number}
          </span>
          {booking.travel_insurance && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#EFF6FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#1557CC]">
              <ShieldCheck className="h-3 w-3" />
              Insured
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {booking.pnr && (
            <button
              type="button"
              onClick={handleCopyPnr}
              title="Copy PNR"
              className="font-mono-code inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-bold text-slate-800 transition-colors hover:border-[#1557CC] hover:text-[#1557CC]"
            >
              <span>PNR {booking.pnr}</span>
              {copiedPnr ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-slate-400" />
              )}
            </button>
          )}
          <span
            className={`rounded-full border px-3 py-1 text-xs font-bold ${statusMeta.bg} ${statusMeta.text} ${statusMeta.border}`}
          >
            {statusMeta.label}
          </span>
        </div>
      </div>

      {/* Middle Row: Open Horizontal Timeline + Date + Fare */}
      <div className="mt-4 grid items-center gap-4 border-t border-slate-100 pt-4 sm:grid-cols-12">
        <div className="flex items-center justify-between gap-3 sm:col-span-6">
          <div className="min-w-0">
            <p className="font-mono-code text-lg font-bold text-slate-900">
              {formatTime(booking.departure_time)}
            </p>
            <p className="truncate text-xs text-slate-500">
              <span className="font-mono-code font-bold text-[#1557CC]">{booking.source_code}</span>{' '}
              &middot; {booking.source_city}
            </p>
          </div>

          <div className="flex flex-1 flex-col items-center px-2">
            <span className="text-[11px] font-semibold text-slate-500">
              {TRAVEL_CLASSES[booking.travel_class]?.shortName || booking.travel_class}
            </span>
            <div className="mt-1 flex w-full max-w-[130px] items-center gap-1">
              <TrainFront className="h-3.5 w-3.5 shrink-0 text-[#1557CC]" />
              <div className="h-px flex-1 border-t border-dashed border-slate-300" />
              <TrainFront className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
            </div>
          </div>

          <div className="min-w-0 text-right">
            <p className="font-mono-code text-lg font-bold text-slate-900">
              {formatTime(booking.arrival_time)}
            </p>
            <p className="truncate text-xs text-slate-500">
              <span className="font-mono-code font-bold text-[#1557CC]">{booking.dest_code}</span>{' '}
              &middot; {booking.dest_city}
            </p>
          </div>
        </div>

        <div className="text-sm sm:col-span-3 sm:border-l sm:border-slate-100 sm:pl-4">
          <p className="font-semibold text-slate-900">{formatDate(booking.journey_date)}</p>
          <p className="mt-0.5 text-xs text-slate-500">
            {booking.passenger_count} {booking.passenger_count === 1 ? 'Passenger' : 'Passengers'} &middot;{' '}
            {booking.travel_class}
          </p>
        </div>

        <div className="sm:col-span-3 sm:text-right">
          <p className="font-display text-xl font-bold tabular-nums text-[#EA641B]">
            {formatCurrency(booking.total_fare)}
          </p>
          <span
            className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${paymentMeta.bg} ${paymentMeta.text}`}
          >
            {paymentMeta.label}
          </span>
        </div>
      </div>

      {/* Bottom Row: Passenger Bogie/Seat Badges + Actions */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3.5">
        <div className="flex flex-wrap gap-2">
          {(booking.passengers || []).map((pax) => {
            const seat = parseSeatDetails(pax);
            return (
              <span
                key={pax.id}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs text-slate-700"
              >
                <span className="font-semibold text-slate-900">{pax.passenger_name}</span>
                {seat.coach !== '--' && (
                  <span
                    className={`font-mono-code font-bold ${
                      seat.statusCode === 'RAC' ? 'text-amber-700' : 'text-emerald-700'
                    }`}
                  >
                    &middot; {seat.coach}/{seat.seatNo} ({seat.berthCode})
                  </span>
                )}
              </span>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {needsPayment ? (
            <Link
              to={`/book/payment/${booking.id}`}
              className="inline-flex h-9 items-center rounded-lg bg-[#1557CC] px-4 text-xs font-bold text-white transition-colors hover:bg-[#1044A4]"
            >
              {booking.booking_status === 'payment_failed' ? 'Retry Payment' : 'Pay Now'}
            </Link>
          ) : (
            <Link
              to={`/booking/success/${booking.id}`}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#EA641B] px-4 text-xs font-bold text-white transition-colors hover:bg-[#D45512]"
            >
              <Eye className="h-3.5 w-3.5" />
              Boarding Pass
            </Link>
          )}

          {booking.booking_status === 'confirmed' && (
            <>
              <button
                type="button"
                onClick={() => onDownloadPdf?.(booking)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5 text-[#1557CC]" />
                PDF
              </button>
              <button
                type="button"
                onClick={() => onPrint?.(booking)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Printer className="h-3.5 w-3.5 text-slate-500" />
                Print
              </button>
            </>
          )}

          {canCancel && (
            <button
              type="button"
              onClick={() => onCancelClick?.(booking)}
              className="inline-flex h-9 items-center rounded-lg border border-red-200 bg-red-50 px-3.5 text-xs font-semibold text-[#DC4545] hover:bg-red-100"
            >
              Cancel
            </button>
          )}
        </div>
      </div>

      {booking.booking_status === 'cancelled' && (
        <p className="mt-2.5 text-xs text-slate-500">
          Cancelled on {formatDate(booking.cancellation_date, 'dd MMM yyyy')}.{' '}
          {booking.payment_status === 'refunded'
            ? 'Simulated refund processed back to demo source.'
            : 'No payment captured.'}
        </p>
      )}
    </article>
  );
}
