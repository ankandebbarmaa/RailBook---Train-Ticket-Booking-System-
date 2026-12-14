import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Search, Ticket } from 'lucide-react';
import BookingCard from '../components/BookingCard';
import ConfirmDialog from '../components/ConfirmDialog';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { cancelBooking, fetchUserBookings } from '../services/bookingService';
import { downloadTicketPdf } from '../utils/pdfTicket';
import { getTodayISODate } from '../utils/formatters';

const TABS = [
  { id: 'all', label: 'All Bookings' },
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'completed', label: 'Completed' },
  { id: 'pending', label: 'Pending / Failed' },
  { id: 'cancelled', label: 'Cancelled' },
];

export default function MyBookings() {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('all');
  const [query, setQuery] = useState('');
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const loadBookings = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const data = await fetchUserBookings(user.id);
      setBookings(data);
    } catch (err) {
      toast.error(err.message || 'Could not load bookings.');
    } finally {
      setLoading(false);
    }
  }, [user?.id, toast]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const filteredBookings = useMemo(() => {
    const today = getTodayISODate();
    const q = query.trim().toLowerCase();

    return bookings.filter((b) => {
      if (tab === 'upcoming' && !(b.booking_status === 'confirmed' && b.journey_date >= today)) {
        return false;
      }
      if (tab === 'completed' && !(b.booking_status === 'confirmed' && b.journey_date < today)) {
        return false;
      }
      if (
        tab === 'pending' &&
        !['pending_payment', 'payment_failed'].includes(b.booking_status)
      ) {
        return false;
      }
      if (tab === 'cancelled' && b.booking_status !== 'cancelled') {
        return false;
      }

      if (!q) return true;
      return (
        (b.pnr || '').toLowerCase().includes(q) ||
        (b.train_number || '').toLowerCase().includes(q) ||
        (b.train_name || '').toLowerCase().includes(q) ||
        (b.source_city || '').toLowerCase().includes(q) ||
        (b.dest_city || '').toLowerCase().includes(q)
      );
    });
  }, [bookings, tab, query]);

  const handleConfirmCancel = async () => {
    if (!cancelTarget || cancelling) return;
    setCancelling(true);
    try {
      const res = await cancelBooking(cancelTarget.id);
      toast.success(res?.message || 'Booking cancelled.');
      setCancelTarget(null);
      await loadBookings();
    } catch (err) {
      toast.error(err.message || 'Cancellation failed.');
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="pb-12">
      {/* Top Royal Blue Header Strip */}
      <section className="bg-gradient-to-r from-[#0B2B6B] via-[#1346A8] to-[#1557CC] text-white">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-4 px-4 py-8 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
              My Bookings
            </h1>
            <p className="mt-1 text-sm text-blue-100">
              View boarding passes, download PDF slips, retry payments, or cancel upcoming trips.
            </p>
          </div>

          <Link
            to="/search"
            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full bg-[#EA641B] px-5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#D45512]"
          >
            <Plus className="h-4 w-4" />
            Book New Journey
          </Link>
        </div>
      </section>

      <div className="mx-auto mt-6 max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Clean Pill Filter Strip + Search */}
        <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-3.5 lg:flex-row lg:items-center">
          <div className="flex flex-wrap gap-1.5">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                  tab === t.id
                    ? 'bg-[#1557CC] text-white'
                    : 'text-slate-600 hover:bg-white hover:text-slate-900'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by PNR, train, or city..."
              className="h-9 w-full rounded-full border border-slate-200 bg-white pl-9 pr-4 text-sm text-slate-900 focus:border-[#1557CC] focus:outline-none"
            />
          </div>
        </div>

        {/* Bookings List */}
        <div className="mt-5">
          {loading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-44 animate-pulse rounded-2xl bg-white p-6" />
              ))}
            </div>
          ) : filteredBookings.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-xs">
              <Ticket className="mx-auto h-10 w-10 text-slate-400" />
              <h2 className="font-display mt-3 text-lg font-bold text-slate-900">
                No Matching Bookings
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {bookings.length === 0
                  ? 'You have not made any reservations yet.'
                  : 'No bookings match the selected filter or search text.'}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredBookings.map((booking) => (
                <BookingCard
                  key={booking.id}
                  booking={booking}
                  onDownloadPdf={downloadTicketPdf}
                  onPrint={(bk) => navigate(`/booking/success/${bk.id}?print=1`)}
                  onCancelClick={setCancelTarget}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Confirm Booking Cancellation"
        message={
          cancelTarget?.booking_status === 'confirmed'
            ? `Cancel confirmed booking PNR ${cancelTarget?.pnr}? Your ${cancelTarget?.passenger_count} seat(s) will be restored and payment status will update to Refunded (Simulated).`
            : 'Cancel this pending/failed booking?'
        }
        confirmLabel="Cancel Booking"
        cancelLabel="Keep It"
        loading={cancelling}
        onConfirm={handleConfirmCancel}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
}
