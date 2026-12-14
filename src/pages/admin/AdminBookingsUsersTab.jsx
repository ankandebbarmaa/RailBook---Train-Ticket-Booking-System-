import { useMemo, useState } from 'react';
import { Eye, Search, UserCheck, UserX, X } from 'lucide-react';
import {
  BOOKING_STATUS_META,
  formatCurrency,
  formatDate,
  formatDateTime,
  PAYMENT_STATUS_META,
} from '../../utils/formatters';

export function AdminBookingsTab({ bookings }) {
  const [pnrQuery, setPnrQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedBooking, setSelectedBooking] = useState(null);

  const filtered = useMemo(() => {
    const q = pnrQuery.trim().toLowerCase();
    return bookings.filter((b) => {
      if (statusFilter !== 'all' && b.booking_status !== statusFilter) return false;
      if (!q) return true;
      return (
        (b.pnr || '').toLowerCase().includes(q) ||
        (b.train_number || '').toLowerCase().includes(q) ||
        (b.profile?.email || '').toLowerCase().includes(q) ||
        (b.profile?.full_name || '').toLowerCase().includes(q)
      );
    });
  }, [bookings, pnrQuery, statusFilter]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
        <div className="relative w-full sm:w-80">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5C6F84]" />
          <input
            type="text"
            value={pnrQuery}
            onChange={(e) => setPnrQuery(e.target.value)}
            placeholder="Search by PNR, train #, or user email..."
            className="w-full rounded-xl border border-slate-200 bg-[#F4F7FB] py-2 pl-9 pr-3 text-sm focus:border-[#2878B5] focus:bg-white focus:outline-none"
          />
        </div>

        <select
          aria-label="Filter bookings by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-[#142536]"
        >
          <option value="all">All Statuses</option>
          <option value="confirmed">Confirmed</option>
          <option value="pending_payment">Pending Payment</option>
          <option value="payment_failed">Payment Failed</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-xs sm:text-sm">
          <thead className="bg-[#102D46] text-xs uppercase text-white">
            <tr>
              <th className="px-4 py-3">PNR / ID</th>
              <th className="px-4 py-3">Passenger Account</th>
              <th className="px-4 py-3">Train & Route</th>
              <th className="px-4 py-3">Journey Date</th>
              <th className="px-4 py-3">Fare</th>
              <th className="px-4 py-3">Booking / Payment</th>
              <th className="px-4 py-3 text-right">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-sm text-[#5C6F84]">
                  No bookings match the current filter.
                </td>
              </tr>
            ) : (
              filtered.map((b) => {
                const bMeta = BOOKING_STATUS_META[b.booking_status] || BOOKING_STATUS_META.pending_payment;
                const pMeta = PAYMENT_STATUS_META[b.payment_status] || PAYMENT_STATUS_META.pending;
                return (
                  <tr key={b.id} className="hover:bg-[#F4F7FB]/60">
                    <td className="px-4 py-3">
                      <p className="font-bold tabular-nums text-[#102D46]">
                        {b.pnr || 'No PNR'}
                      </p>
                      <p className="font-mono text-[11px] text-[#5C6F84]">{b.id.slice(0, 8)}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#142536]">
                        {b.profile?.full_name || 'Passenger'}
                      </p>
                      <p className="text-xs text-[#5C6F84]">{b.profile?.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#142536]">
                        {b.train_number} · {b.source_code} → {b.dest_code}
                      </p>
                      <p className="text-xs text-[#5C6F84]">
                        {b.travel_class} · {b.passenger_count} Pax
                      </p>
                    </td>
                    <td className="px-4 py-3 tabular-nums text-[#142536]">
                      {formatDate(b.journey_date, 'dd MMM yyyy')}
                    </td>
                    <td className="px-4 py-3 font-bold tabular-nums text-[#102D46]">
                      {formatCurrency(b.total_fare)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${bMeta.bg} ${bMeta.text} ${bMeta.border}`}
                      >
                        {bMeta.label}
                      </span>
                      <p className={`mt-1 text-[11px] font-semibold ${pMeta.text}`}>
                        {pMeta.label}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedBooking(b)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-[#142536] hover:bg-slate-50"
                      >
                        <Eye className="h-3.5 w-3.5 text-[#2878B5]" />
                        Inspect
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Inspection Modal */}
      {selectedBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#102D46]/50 p-4 backdrop-blur-xs">
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-lg font-extrabold text-[#142536]">
                  Booking Inspection · {selectedBooking.pnr || selectedBooking.id.slice(0, 8)}
                </h3>
                <p className="text-xs text-[#5C6F84]">
                  Booked {formatDateTime(selectedBooking.booking_date)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBooking(null)}
                className="rounded-lg p-1.5 text-[#5C6F84] hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-sm">
              <div className="grid gap-3 rounded-xl bg-[#F4F7FB] p-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs text-[#5C6F84]">Train & Route</p>
                  <p className="font-bold text-[#142536]">
                    {selectedBooking.train_number} - {selectedBooking.train_name}
                  </p>
                  <p className="text-xs text-[#5C6F84]">
                    {selectedBooking.source_city} ({selectedBooking.source_code}) →{' '}
                    {selectedBooking.dest_city} ({selectedBooking.dest_code})
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#5C6F84]">Fare & Payment</p>
                  <p className="font-bold text-[#102D46]">
                    {formatCurrency(selectedBooking.total_fare)} ({selectedBooking.payment_status})
                  </p>
                  <p className="text-xs text-[#5C6F84]">
                    Ref: {selectedBooking.payment_reference || 'None'} ·{' '}
                    {selectedBooking.payment_method || 'N/A'}
                  </p>
                </div>
              </div>

              {selectedBooking.cancellation_date && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-[#5C6F84]">
                  Cancelled on: <strong>{formatDateTime(selectedBooking.cancellation_date)}</strong>
                </div>
              )}

              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#5C6F84]">
                  Passengers ({selectedBooking.passengers.length})
                </h4>
                <div className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200">
                  {selectedBooking.passengers.map((p) => (
                    <div key={p.id} className="flex items-center justify-between px-3.5 py-2.5 text-xs">
                      <div>
                        <p className="font-bold text-[#142536]">{p.passenger_name}</p>
                        <p className="text-[#5C6F84]">
                          {p.age} yrs · {p.gender} {p.id_type ? `· ${p.id_type}: ${p.id_number}` : ''}
                        </p>
                      </div>
                      <span className="rounded bg-[#16A36A]/10 px-2 py-0.5 font-bold text-[#16A36A]">
                        {p.seat_label || 'Unassigned'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminUsersTab({ users, bookings, onToggleUserActive }) {
  const [selectedUser, setSelectedUser] = useState(null);

  const userBookings = useMemo(() => {
    if (!selectedUser) return [];
    return bookings.filter((b) => b.user_id === selectedUser.id);
  }, [selectedUser, bookings]);

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-xs sm:text-sm">
          <thead className="bg-[#102D46] text-xs uppercase text-white">
            <tr>
              <th className="px-4 py-3">User Name</th>
              <th className="px-4 py-3">Email & Phone</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Joined</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.map((u) => (
              <tr key={u.id} className="hover:bg-[#F4F7FB]/60">
                <td className="px-4 py-3 font-bold text-[#142536]">{u.full_name}</td>
                <td className="px-4 py-3">
                  <p className="text-[#142536]">{u.email}</p>
                  <p className="text-xs text-[#5C6F84]">{u.phone || 'No phone'}</p>
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-md px-2 py-0.5 text-xs font-bold uppercase ${
                      u.role === 'admin'
                        ? 'bg-[#E9A23B]/20 text-[#B7791F]'
                        : 'bg-[#F4F7FB] text-[#1D4E75]'
                    }`}
                  >
                    {u.role}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      u.active
                        ? 'bg-[#16A36A]/10 text-[#16A36A]'
                        : 'bg-[#DC4545]/10 text-[#DC4545]'
                    }`}
                  >
                    {u.active ? 'Active' : 'Deactivated'}
                  </span>
                </td>
                <td className="px-4 py-3 text-xs text-[#5C6F84]">
                  {formatDate(u.created_at, 'dd MMM yyyy')}
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedUser(u)}
                      className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-[#142536] hover:bg-slate-50"
                    >
                      History
                    </button>
                    {u.role !== 'admin' && (
                      <button
                        type="button"
                        onClick={() => onToggleUserActive(u)}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                          u.active
                            ? 'bg-red-50 text-[#DC4545] hover:bg-red-100'
                            : 'bg-emerald-50 text-[#16A36A] hover:bg-emerald-100'
                        }`}
                      >
                        {u.active ? (
                          <>
                            <UserX className="h-3.5 w-3.5" />
                            Deactivate
                          </>
                        ) : (
                          <>
                            <UserCheck className="h-3.5 w-3.5" />
                            Activate
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* User Booking History Modal */}
      {selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#102D46]/50 p-4 backdrop-blur-xs">
          <div className="max-h-[80vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-lg font-bold text-[#142536]">
                  {selectedUser.full_name} — Booking History
                </h3>
                <p className="text-xs text-[#5C6F84]">{selectedUser.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                className="rounded-lg p-1.5 text-[#5C6F84] hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {userBookings.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#5C6F84]">
                This user has not created any bookings yet.
              </p>
            ) : (
              <div className="mt-4 space-y-2.5">
                {userBookings.map((b) => (
                  <div
                    key={b.id}
                    className="flex items-center justify-between rounded-xl border border-slate-200 p-3 text-xs"
                  >
                    <div>
                      <p className="font-bold text-[#142536]">
                        {b.pnr || 'Pending'} · {b.train_number} ({b.source_code} → {b.dest_code})
                      </p>
                      <p className="text-[#5C6F84]">
                        {formatDate(b.journey_date)} · {b.travel_class} · {b.passenger_count} Pax
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-[#102D46]">{formatCurrency(b.total_fare)}</p>
                      <p className="capitalize text-[#5C6F84]">
                        {b.booking_status.replace('_', ' ')}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
