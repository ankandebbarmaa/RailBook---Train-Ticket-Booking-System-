import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Calendar,
  Download,
  Eye,
  Mail,
  PencilLine,
  Phone,
  Plus,
  Search,
  TrainFront,
  X,
} from 'lucide-react';
import BookingCard from '../components/BookingCard';
import ConfirmDialog from '../components/ConfirmDialog';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { cancelBooking, fetchUserBookings } from '../services/bookingService';
import { downloadTicketPdf } from '../utils/pdfTicket';
import { formatDate, formatTime, getTodayISODate, parseSeatDetails } from '../utils/formatters';

const TRIP_TABS = [
  { id: 'all', label: 'All Trips' },
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'completed', label: 'Completed' },
  { id: 'cancelled', label: 'Cancelled' },
  { id: 'pending', label: 'Pending' },
];

export default function Dashboard() {
  const { user, profile, updateProfile } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const [editingProfile, setEditingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({ fullName: '', phone: '' });
  const [savingProfile, setSavingProfile] = useState(false);

  const loadBookings = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const data = await fetchUserBookings(user.id);
      setBookings(data);
    } catch (err) {
      toast.error(err.message || 'Failed to load your bookings.');
    } finally {
      setLoading(false);
    }
  }, [user?.id, toast]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  useEffect(() => {
    if (profile) {
      setProfileForm({
        fullName: profile.full_name || '',
        phone: profile.phone || '',
      });
    }
  }, [profile]);

  const today = getTodayISODate();

  const stats = useMemo(() => {
    const total = bookings.length;
    const upcomingList = bookings
      .filter((b) => b.booking_status === 'confirmed' && b.journey_date >= today)
      .sort((a, b) => String(a.journey_date).localeCompare(String(b.journey_date)));
    const completed = bookings.filter(
      (b) => b.booking_status === 'confirmed' && b.journey_date < today
    ).length;
    const cancelled = bookings.filter((b) => b.booking_status === 'cancelled').length;
    return {
      total,
      upcoming: upcomingList.length,
      nextTrip: upcomingList[0] || null,
      completed,
      cancelled,
    };
  }, [bookings, today]);

  const filteredTrips = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bookings.filter((b) => {
      if (activeTab === 'upcoming' && !(b.booking_status === 'confirmed' && b.journey_date >= today)) {
        return false;
      }
      if (activeTab === 'completed' && !(b.booking_status === 'confirmed' && b.journey_date < today)) {
        return false;
      }
      if (activeTab === 'cancelled' && b.booking_status !== 'cancelled') {
        return false;
      }
      if (activeTab === 'pending' && !['pending_payment', 'payment_failed'].includes(b.booking_status)) {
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
  }, [bookings, activeTab, searchQuery, today]);

  const handleConfirmCancel = async () => {
    if (!cancelTarget || cancelling) return;
    setCancelling(true);
    try {
      const res = await cancelBooking(cancelTarget.id);
      toast.success(res?.message || 'Booking cancelled successfully.');
      setCancelTarget(null);
      await loadBookings();
    } catch (err) {
      toast.error(err.message || 'Could not cancel booking.');
    } finally {
      setCancelling(false);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (profileForm.fullName.trim().length < 2) {
      toast.error('Full name must be at least 2 characters.');
      return;
    }
    setSavingProfile(true);
    try {
      await updateProfile(profileForm);
      toast.success('Profile updated.');
      setEditingProfile(false);
    } catch (err) {
      toast.error(err.message || 'Could not update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const displayName = profile?.full_name || user?.email?.split('@')[0] || 'Passenger';
  const nextPrimarySeat = stats.nextTrip?.passengers?.[0]
    ? parseSeatDetails(stats.nextTrip.passengers[0])
    : null;

  return (
    <div className="pb-12">
      {/* Fluid Top Profile Hero Header (Non-boxy full-bleed strip) */}
      <section className="bg-gradient-to-r from-[#0B2B6B] via-[#1346A8] to-[#1557CC] text-white">
        <div
          className={`mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8 ${
            stats.nextTrip ? 'pb-20' : 'pb-10'
          }`}
        >
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
            {/* Avatar + Passenger Info */}
            <div className="flex items-start gap-4 sm:items-center">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-2 border-white/30 bg-white/15 text-2xl font-bold text-white backdrop-blur-xs">
                {displayName.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="font-display truncate text-2xl font-bold tracking-tight sm:text-3xl">
                    {displayName}
                  </h1>
                  <button
                    type="button"
                    onClick={() => setEditingProfile((p) => !p)}
                    className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white transition-colors hover:bg-white/25"
                  >
                    {editingProfile ? (
                      <>
                        <X className="h-3 w-3" />
                        Close
                      </>
                    ) : (
                      <>
                        <PencilLine className="h-3 w-3" />
                        Edit Profile
                      </>
                    )}
                  </button>
                </div>

                <div className="mt-1.5 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-blue-100 sm:text-sm">
                  <span className="inline-flex items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5 text-blue-200" />
                    {profile?.email || user?.email}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 text-blue-200" />
                    {profile?.phone || 'Add phone number'}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-blue-200" />
                    Joined {formatDate(profile?.created_at || user?.created_at, 'MMM yyyy')}
                  </span>
                </div>
              </div>
            </div>

            {/* Borderless Horizontal Stats Row + Primary Book CTA */}
            <div className="flex flex-wrap items-center justify-between gap-6 lg:justify-end">
              <div className="flex items-center divide-x divide-white/20">
                <div className="pr-5">
                  <p className="font-display text-2xl font-bold tabular-nums">{stats.total}</p>
                  <p className="text-xs text-blue-100">Total Trips</p>
                </div>
                <div className="px-5">
                  <p className="font-display text-2xl font-bold tabular-nums text-emerald-300">
                    {stats.upcoming}
                  </p>
                  <p className="text-xs text-blue-100">Upcoming</p>
                </div>
                <div className="px-5">
                  <p className="font-display text-2xl font-bold tabular-nums">{stats.completed}</p>
                  <p className="text-xs text-blue-100">Completed</p>
                </div>
                <div className="pl-5">
                  <p className="font-display text-2xl font-bold tabular-nums">{stats.cancelled}</p>
                  <p className="text-xs text-blue-100">Cancelled</p>
                </div>
              </div>

              <Link
                to="/search"
                className="inline-flex h-10 items-center gap-2 rounded-full bg-[#EA641B] px-5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#D45512]"
              >
                <Plus className="h-4 w-4" />
                Book Ticket
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Slide-down Smooth Profile Editor */}
      {editingProfile && (
        <div className="border-b border-slate-200 bg-white">
          <form
            onSubmit={handleSaveProfile}
            className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-end sm:px-6 lg:px-8"
          >
            <div className="flex-1">
              <label className="block text-xs font-semibold text-slate-600">Full Name</label>
              <input
                type="text"
                required
                value={profileForm.fullName}
                onChange={(e) => setProfileForm({ ...profileForm, fullName: e.target.value })}
                placeholder="Full Name"
                className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 focus:border-[#1557CC] focus:bg-white focus:outline-none"
              />
            </div>
            <div className="flex-1">
              <label className="block text-xs font-semibold text-slate-600">Mobile Number</label>
              <input
                type="tel"
                value={profileForm.phone}
                onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                placeholder="10-digit mobile number"
                className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 focus:border-[#1557CC] focus:bg-white focus:outline-none"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={savingProfile}
                className="h-10 rounded-xl bg-[#1557CC] px-5 text-sm font-semibold text-white hover:bg-[#1044A4] disabled:opacity-60"
              >
                {savingProfile ? 'Saving...' : 'Save Profile'}
              </button>
              <button
                type="button"
                onClick={() => setEditingProfile(false)}
                className="h-10 rounded-xl border border-slate-200 px-4 text-sm font-medium text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Floating Next Trip Spotlight Card */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {stats.nextTrip && (
          <section className="relative z-10 -mt-12 mb-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_14px_38px_-14px_rgba(11,43,107,0.18)]">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-bold text-emerald-700">
                    Next Upcoming Journey
                  </span>
                  <span className="font-mono-code font-bold text-[#1557CC]">
                    PNR {stats.nextTrip.pnr}
                  </span>
                  <span className="text-slate-500">
                    &middot; {formatDate(stats.nextTrip.journey_date)}
                  </span>
                  {nextPrimarySeat && nextPrimarySeat.coach !== '--' && (
                    <span className="font-mono-code font-semibold text-slate-700">
                      &middot; Bogie {nextPrimarySeat.coach}, Seat {nextPrimarySeat.seatNo} (
                      {nextPrimarySeat.berthCode})
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="font-display text-lg font-bold text-slate-900 sm:text-xl">
                    {stats.nextTrip.source_city} ({stats.nextTrip.source_code}) →{' '}
                    {stats.nextTrip.dest_city} ({stats.nextTrip.dest_code})
                  </h2>
                </div>

                <p className="flex items-center gap-2 text-xs text-slate-500 sm:text-sm">
                  <TrainFront className="h-4 w-4 text-[#1557CC]" />
                  <span>
                    #{stats.nextTrip.train_number} {stats.nextTrip.train_name} &middot; Departs{' '}
                    {formatTime(stats.nextTrip.departure_time)}
                  </span>
                </p>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2.5">
                <Link
                  to={`/booking/success/${stats.nextTrip.id}`}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#EA641B] px-5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#D45512]"
                >
                  <Eye className="h-4 w-4" />
                  View Boarding Pass
                </Link>
                <button
                  type="button"
                  onClick={() => downloadTicketPdf(stats.nextTrip)}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Download className="h-4 w-4 text-[#1557CC]" />
                  Download PDF
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Clean Underline Tabs & Pill Search Bar */}
        <div
          className={`flex flex-col justify-between gap-4 border-b border-slate-200 pb-3 sm:flex-row sm:items-center ${
            stats.nextTrip ? '' : 'mt-6'
          }`}
        >
          <div className="flex flex-wrap items-center gap-1.5">
            {TRIP_TABS.map((t) => {
              const isActive = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                    isActive
                      ? 'bg-[#1557CC] text-white'
                      : 'text-slate-600 hover:bg-white hover:text-slate-900'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3">
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search PNR, train or city..."
                className="h-9 w-full rounded-full border border-slate-200 bg-white pl-9 pr-4 text-sm text-slate-900 focus:border-[#1557CC] focus:outline-none"
              />
            </div>
            <Link
              to="/my-bookings"
              className="hidden shrink-0 text-xs font-semibold text-[#1557CC] hover:underline sm:inline"
            >
              All Bookings
            </Link>
          </div>
        </div>

        {/* Trips Feed */}
        <div className="mt-5">
          {loading ? (
            <div className="space-y-4">
              {[1, 2].map((i) => (
                <div key={i} className="h-44 animate-pulse rounded-2xl bg-white p-6" />
              ))}
            </div>
          ) : filteredTrips.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
              <h3 className="font-display text-lg font-bold text-slate-900">
                {bookings.length === 0 ? 'No Trips Booked Yet' : 'No Matching Trips'}
              </h3>
              <p className="mt-1.5 text-sm text-slate-500">
                {bookings.length === 0
                  ? 'Search trains across India to book your first ticket.'
                  : 'Try switching tabs or clearing the search filter.'}
              </p>
              <Link
                to="/search"
                className="mt-5 inline-block rounded-xl bg-[#1557CC] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#1044A4]"
              >
                Search Trains
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredTrips.map((b) => (
                <BookingCard
                  key={b.id}
                  booking={b}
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
        title="Cancel Train Booking?"
        message={
          cancelTarget?.booking_status === 'confirmed'
            ? `Are you sure you want to cancel PNR ${cancelTarget?.pnr}? Reserved seats will be restored to inventory and a simulated refund will be recorded.`
            : 'Are you sure you want to cancel this pending booking?'
        }
        confirmLabel="Yes, Cancel Booking"
        cancelLabel="Keep Booking"
        loading={cancelling}
        onConfirm={handleConfirmCancel}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
}
