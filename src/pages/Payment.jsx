import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import QRCode from 'qrcode';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Lock,
  RefreshCw,
  Search,
  XCircle,
} from 'lucide-react';
import ConfirmDialog from '../components/ConfirmDialog';
import {
  ALL_INDIAN_BANKS,
  CardNetworkLogo,
  POPULAR_INDIAN_BANKS,
  UpiAppLogo,
} from '../components/PaymentBrands';
import { useToast } from '../context/ToastContext';
import {
  cancelBooking,
  fetchBookingById,
  processSimulatedPayment,
} from '../services/bookingService';
import { formatCurrency, formatDate, formatTime, TRAVEL_CLASSES } from '../utils/formatters';

const UPI_APPS = [
  { id: 'gpay', name: 'Google Pay', handleSuffix: '@okicici' },
  { id: 'phonepe', name: 'PhonePe', handleSuffix: '@ybl' },
  { id: 'paytm', name: 'Paytm', handleSuffix: '@paytm' },
  { id: 'bhim', name: 'BHIM UPI', handleSuffix: '@upi' },
  { id: 'amazon', name: 'Amazon Pay', handleSuffix: '@apl' },
];

export default function Payment() {
  const { bookingId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [selectedUpiApp, setSelectedUpiApp] = useState('gpay');
  const [upiId, setUpiId] = useState('passenger@okicici');
  const [upiVerified, setUpiVerified] = useState(true);
  const [qrUrl, setQrUrl] = useState('');

  const [cardNetwork, setCardNetwork] = useState('visa');
  const [selectedBank, setSelectedBank] = useState('State Bank of India (SBI)');
  const [bankQuery, setBankQuery] = useState('');

  const [processing, setProcessing] = useState(false);
  const [paymentFailure, setPaymentFailure] = useState(null);
  const [confirmPayOutcome, setConfirmPayOutcome] = useState(null);

  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchBookingById(bookingId)
      .then(async (data) => {
        if (!active) return;
        setBooking(data);
        if (data.booking_status === 'confirmed') {
          navigate(`/booking/success/${data.id}`, { replace: true });
          return;
        }
        const upiUri = `upi://pay?pa=railbook-demo@okicici&pn=RailBook%20Demo&am=${data.total_fare}&cu=INR&tn=DemoTicket`;
        const url = await QRCode.toDataURL(upiUri, {
          width: 160,
          margin: 1,
          color: { dark: '#102D46', light: '#FFFFFF' },
        });
        if (active) setQrUrl(url);
      })
      .catch((err) => {
        if (active) setLoadError(err.message || 'Could not load booking.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [bookingId, navigate]);

  const handleSelectUpiApp = (app) => {
    setSelectedUpiApp(app.id);
    const prefix = upiId.split('@')[0] || 'passenger';
    setUpiId(`${prefix}${app.handleSuffix}`);
    setUpiVerified(true);
  };

  const handleVerifyUpi = () => {
    if (!upiId.includes('@') || upiId.trim().length < 5) {
      toast.error('Enter a valid UPI ID (e.g. name@okicici or name@ybl).');
      setUpiVerified(false);
      return;
    }
    setUpiVerified(true);
    toast.success('Demo UPI VPA verified.');
  };

  const handleSimulatePayment = async (outcome) => {
    if (processing || !booking) return;
    setProcessing(true);
    setPaymentFailure(null);

    try {
      await new Promise((resolve) => setTimeout(resolve, 900));

      const result = await processSimulatedPayment({
        bookingId: booking.id,
        paymentMethod,
        simulateOutcome: outcome,
      });

      if (result?.success) {
        toast.success(`Payment successful! PNR ${result.pnr} generated.`);
        navigate(`/booking/success/${booking.id}`, { replace: true });
      } else {
        setPaymentFailure(result);
        const refreshed = await fetchBookingById(booking.id);
        setBooking(refreshed);
        toast.error(result?.message || 'Simulated payment failed.');
      }
    } catch (err) {
      toast.error(err.message || 'Payment processing error.');
    } finally {
      setProcessing(false);
    }
  };

  const handleCancelBooking = async () => {
    if (!booking || cancelling) return;
    setCancelling(true);
    try {
      await cancelBooking(booking.id);
      toast.success('Pending booking cancelled.');
      setCancelModalOpen(false);
      navigate('/my-bookings');
    } catch (err) {
      toast.error(err.message || 'Could not cancel booking.');
    } finally {
      setCancelling(false);
    }
  };

  const filteredBanks = ALL_INDIAN_BANKS.filter((b) =>
    b.toLowerCase().includes(bankQuery.trim().toLowerCase())
  );

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10">
        <div className="h-96 animate-pulse rounded-2xl bg-white p-8" />
      </div>
    );
  }

  if (loadError || !booking) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        <div className="card-elevated rounded-2xl p-8 text-center">
          <AlertCircle className="mx-auto h-10 w-10 text-[#DC2626]" />
          <h1 className="font-display mt-3 text-xl font-bold text-slate-900">
            Booking Unavailable
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">{loadError}</p>
          <Link
            to="/my-bookings"
            className="mt-5 inline-block rounded-xl bg-[#102D46] px-5 py-2.5 text-sm font-semibold text-white"
          >
            Go to My Bookings
          </Link>
        </div>
      </div>
    );
  }

  if (booking.booking_status === 'cancelled') {
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        <div className="card-elevated rounded-2xl p-8 text-center">
          <XCircle className="mx-auto h-10 w-10 text-slate-400" />
          <h1 className="font-display mt-3 text-xl font-bold text-slate-900">Booking Cancelled</h1>
          <p className="mt-1.5 text-sm text-slate-500">
            This booking has already been cancelled.
          </p>
          <Link
            to="/search"
            className="mt-5 inline-block rounded-xl bg-[#2878B5] px-5 py-2.5 text-sm font-semibold text-white"
          >
            Search Trains
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#0B2239] px-6 py-4 text-white">
        <div className="flex items-center gap-3">
          <Lock className="h-5 w-5 text-[#7CC4FA]" />
          <div>
            <h1 className="font-display text-lg font-bold">RailBook Demo Checkout</h1>
            <p className="text-xs text-slate-300">
              Simulated educational gateway — real card CVV or UPI PIN not collected
            </p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-xs uppercase tracking-wider text-slate-300">Payable Total</p>
          <p className="font-display text-2xl font-extrabold tabular-nums text-[#7CC4FA]">
            {formatCurrency(booking.total_fare)}
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-8">
          {(paymentFailure || booking.booking_status === 'payment_failed') && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-slate-900"
            >
              <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#DC2626]" />
              <div>
                <p className="font-bold text-[#DC2626]">Simulated Payment Declined</p>
                <p className="mt-0.5 text-xs">
                  {paymentFailure?.message ||
                    'Previous payment attempt failed. No seats were deducted — retry below.'}
                </p>
              </div>
            </div>
          )}

          <div className="card-elevated overflow-hidden rounded-2xl">
            <div className="grid md:grid-cols-12">
              <div className="border-b border-[#DCE5F0] bg-[#F4F7FB] p-3 md:col-span-4 md:border-b-0 md:border-r">
                <p className="px-3 py-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                  Payment Methods
                </p>
                <div className="space-y-1.5">
                  {[
                    { id: 'UPI', title: 'UPI Apps & QR', sub: 'GPay, PhonePe, Paytm, BHIM' },
                    { id: 'Debit Card', title: 'Debit Card', sub: 'Visa, Mastercard, RuPay' },
                    { id: 'Credit Card', title: 'Credit Card', sub: 'Visa, Mastercard, RuPay' },
                    { id: 'Net Banking', title: 'Net Banking', sub: 'All 36 Indian Banks' },
                  ].map((item) => {
                    const active = paymentMethod === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={processing}
                        onClick={() => setPaymentMethod(item.id)}
                        className={`w-full rounded-xl px-3.5 py-3 text-left transition-colors ${
                          active
                            ? 'bg-white text-[#102D46] shadow-sm ring-2 ring-[#2878B5]'
                            : 'text-slate-600 hover:bg-white/70'
                        }`}
                      >
                        <p className="text-sm font-bold">{item.title}</p>
                        <p className="text-xs text-slate-500">{item.sub}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-5 sm:p-6 md:col-span-8">
                {paymentMethod === 'UPI' && (
                  <div className="space-y-5">
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                      {UPI_APPS.map((app) => {
                        const selected = selectedUpiApp === app.id;
                        return (
                          <button
                            key={app.id}
                            type="button"
                            onClick={() => handleSelectUpiApp(app)}
                            className={`flex items-center gap-2.5 rounded-xl border p-3 text-left transition-all ${
                              selected
                                ? 'border-[#2878B5] bg-[#EFF6FF] ring-1 ring-[#2878B5]'
                                : 'border-[#DCE5F0] bg-white hover:border-slate-300'
                            }`}
                          >
                            <UpiAppLogo app={app.id} />
                            <span className="text-xs font-bold text-slate-900">{app.name}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="grid gap-4 rounded-xl border border-[#DCE5F0] bg-[#F4F7FB]/80 p-4 sm:grid-cols-12 sm:items-center">
                      <div className="space-y-2.5 sm:col-span-7">
                        <label className="block text-xs font-bold text-slate-800">
                          Enter UPI ID / VPA (Demo)
                        </label>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={upiId}
                            onChange={(e) => {
                              setUpiId(e.target.value);
                              setUpiVerified(false);
                            }}
                            className="font-mono-code flex-1 rounded-xl border border-[#DCE5F0] bg-white px-3 py-2 text-xs focus:border-[#2878B5] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={handleVerifyUpi}
                            className="rounded-xl bg-[#102D46] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#1D4E75]"
                          >
                            Verify
                          </button>
                        </div>
                        {upiVerified && (
                          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#15803D]">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Verified VPA (Demo Account Holder)
                          </p>
                        )}
                      </div>

                      {qrUrl && (
                        <div className="flex flex-col items-center rounded-xl border border-[#DCE5F0] bg-white p-2.5 text-center sm:col-span-5">
                          <img src={qrUrl} alt="Demo UPI QR" className="h-24 w-24" />
                          <span className="mt-1 text-[11px] font-medium text-slate-500">
                            Scan with any UPI app (Demo)
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {(paymentMethod === 'Debit Card' || paymentMethod === 'Credit Card') && (
                  <div className="space-y-5">
                    <div className="flex flex-wrap gap-3">
                      {[
                        { id: 'visa', label: 'Visa' },
                        { id: 'mastercard', label: 'Mastercard' },
                        { id: 'rupay', label: 'RuPay' },
                      ].map((net) => (
                        <button
                          key={net.id}
                          type="button"
                          onClick={() => setCardNetwork(net.id)}
                          className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2 ${
                            cardNetwork === net.id
                              ? 'border-[#2878B5] bg-[#EFF6FF] ring-1 ring-[#2878B5]'
                              : 'border-[#DCE5F0] bg-white'
                          }`}
                        >
                          <CardNetworkLogo network={net.id} />
                          <span className="text-xs font-bold text-slate-900">{net.label}</span>
                        </button>
                      ))}
                    </div>

                    <div className="rounded-2xl bg-[#102D46] p-5 text-white">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold uppercase tracking-wider text-[#7CC4FA]">
                          Simulated {paymentMethod}
                        </span>
                        <CardNetworkLogo network={cardNetwork} />
                      </div>
                      <p className="font-mono-code mt-4 text-lg font-bold tracking-widest">
                        XXXX &nbsp;XXXX &nbsp;XXXX &nbsp;4242
                      </p>
                      <p className="mt-3 text-xs text-slate-300">
                        RAILBOOK DEMO HOLDER · No real card number or CVV collected
                      </p>
                    </div>
                  </div>
                )}

                {paymentMethod === 'Net Banking' && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                      {POPULAR_INDIAN_BANKS.map((bank) => (
                        <button
                          key={bank.code}
                          type="button"
                          onClick={() => setSelectedBank(bank.name)}
                          className={`flex items-center gap-2.5 rounded-xl border p-2.5 text-left ${
                            selectedBank === bank.name
                              ? 'border-[#2878B5] bg-[#EFF6FF] ring-1 ring-[#2878B5]'
                              : 'border-[#DCE5F0] bg-white hover:border-slate-300'
                          }`}
                        >
                          <span
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[10px] font-extrabold text-white"
                            style={{ backgroundColor: bank.color }}
                          >
                            {bank.short}
                          </span>
                          <span className="truncate text-xs font-bold text-slate-900">
                            {bank.name}
                          </span>
                        </button>
                      ))}
                    </div>

                    <div className="rounded-xl border border-[#DCE5F0] bg-[#F4F7FB] p-3">
                      <div className="relative">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          value={bankQuery}
                          onChange={(e) => setBankQuery(e.target.value)}
                          placeholder="Search all 36 Indian banks..."
                          className="w-full rounded-lg border border-[#DCE5F0] bg-white py-2 pl-9 pr-3 text-xs focus:border-[#2878B5] focus:outline-none"
                        />
                      </div>
                      <select
                        aria-label="Select Indian Bank"
                        size={4}
                        value={selectedBank}
                        onChange={(e) => setSelectedBank(e.target.value)}
                        className="mt-2 w-full rounded-lg border border-[#DCE5F0] bg-white p-1.5 text-xs text-slate-900 focus:outline-none"
                      >
                        {filteredBanks.map((bankName) => (
                          <option key={bankName} value={bankName}>
                            {bankName}
                          </option>
                        ))}
                      </select>
                      <p className="mt-2 text-xs font-semibold text-[#1D4E75]">
                        Selected Bank: {selectedBank}
                      </p>
                    </div>
                  </div>
                )}

                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#DCE5F0] pt-5">
                  <div className="flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      disabled={processing}
                      onClick={() => setConfirmPayOutcome('success')}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#16A36A] px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-60"
                    >
                      {processing ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4" />
                      )}
                      {processing
                        ? 'Processing...'
                        : booking.booking_status === 'payment_failed'
                        ? `Retry & Pay ${formatCurrency(booking.total_fare)}`
                        : `Pay ${formatCurrency(booking.total_fare)}`}
                    </button>

                    <button
                      type="button"
                      disabled={processing}
                      onClick={() => setConfirmPayOutcome('failed')}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-bold text-[#B45309] hover:bg-amber-100 disabled:opacity-60"
                    >
                      <RefreshCw className="h-4 w-4" />
                      Test Failure
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={processing}
                    onClick={() => setCancelModalOpen(true)}
                    className="text-sm font-semibold text-[#DC2626] hover:underline"
                  >
                    Cancel Booking
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <aside className="lg:col-span-4">
          <div className="card-elevated sticky top-20 rounded-2xl p-6">
            <h2 className="font-display border-b border-slate-100 pb-3 text-base font-bold text-slate-900">
              Journey Summary
            </h2>

            <div className="mt-4 space-y-3.5 text-sm">
              <div>
                <p className="font-mono-code text-xs font-bold text-[#2878B5]">
                  Train #{booking.train_number}
                </p>
                <p className="font-bold text-slate-900">{booking.train_name}</p>
              </div>

              <div className="rounded-xl border border-[#DCE5F0] bg-[#F4F7FB] p-3.5 text-xs">
                <p className="font-bold text-slate-900">
                  {booking.source_city} ({booking.source_code}) → {booking.dest_city} (
                  {booking.dest_code})
                </p>
                {(booking.departure_time || booking.arrival_time) && (
                  <p className="font-mono-code mt-1 text-slate-500">
                    Dep {formatTime(booking.departure_time)} · Arr{' '}
                    {formatTime(booking.arrival_time)}
                  </p>
                )}
                <p className="mt-1 text-slate-500">
                  {formatDate(booking.journey_date)} ·{' '}
                  {TRAVEL_CLASSES[booking.travel_class]?.name || booking.travel_class}
                </p>
              </div>

              <div>
                <p className="text-xs font-semibold text-slate-500">
                  Passengers ({booking.passenger_count})
                </p>
                <ul className="mt-1.5 space-y-1.5 text-xs text-slate-800">
                  {booking.passengers.map((p) => (
                    <li key={p.id} className="flex items-center justify-between gap-2">
                      <span className="truncate font-medium">{p.passenger_name}</span>
                      <span className="shrink-0 text-slate-500">
                        {p.age}y &middot; {p.gender}
                        {p.berth_preference && p.berth_preference !== 'No Preference'
                          ? ` · ${p.berth_preference.match(/\(([A-Z]+)\)/)?.[1] || p.berth_preference}`
                          : ''}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-1.5 border-t border-slate-100 pt-3 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Base Ticket Fare</span>
                  <span className="font-semibold tabular-nums text-slate-900">
                    {formatCurrency(booking.total_fare - (booking.insurance_fee || 0))}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Travel Insurance (IRCTC Demo)</span>
                  <span className="font-semibold tabular-nums text-slate-900">
                    {booking.travel_insurance ? formatCurrency(booking.insurance_fee) : 'Not opted'}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-slate-200 pt-3">
                <span className="font-bold text-slate-900">Total Payable</span>
                <span className="font-display text-2xl font-extrabold tabular-nums text-[#EA641B]">
                  {formatCurrency(booking.total_fare)}
                </span>
              </div>
            </div>
          </div>
        </aside>
      </div>

      <ConfirmDialog
        open={Boolean(confirmPayOutcome)}
        title={
          confirmPayOutcome === 'failed'
            ? 'Confirm Simulated Payment Failure?'
            : 'Authorize Demonstration Payment'
        }
        message={
          confirmPayOutcome === 'failed'
            ? `Simulate a declined ${paymentMethod} transaction for ${formatCurrency(booking.total_fare)}?`
            : `Authorize simulated ${paymentMethod} payment of ${formatCurrency(booking.total_fare)} for Train #${booking.train_number}?`
        }
        confirmLabel={confirmPayOutcome === 'failed' ? 'Simulate Decline' : 'Confirm & Pay'}
        cancelLabel="Go Back"
        variant={confirmPayOutcome === 'failed' ? 'danger' : 'primary'}
        loading={processing}
        onConfirm={async () => {
          const outcome = confirmPayOutcome;
          setConfirmPayOutcome(null);
          await handleSimulatePayment(outcome);
        }}
        onCancel={() => setConfirmPayOutcome(null)}
      />

      <ConfirmDialog
        open={cancelModalOpen}
        title="Cancel Pending Booking?"
        message="This will mark your pending booking as cancelled. No payment has been captured."
        confirmLabel="Yes, Cancel Booking"
        cancelLabel="Continue Payment"
        loading={cancelling}
        onConfirm={handleCancelBooking}
        onCancel={() => setCancelModalOpen(false)}
      />
    </div>
  );
}
