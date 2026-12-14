import { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Building,
  CalendarClock,
  CheckCircle2,
  Edit2,
  IndianRupee,
  Plus,
  ShieldCheck,
  Ticket,
  TrainFront,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import ConfirmDialog from '../../components/ConfirmDialog';
import { useToast } from '../../context/ToastContext';
import {
  createStationAdmin,
  createTrainAdmin,
  deleteStationAdmin,
  deleteTrainAdmin,
  fetchAdminDashboardStats,
  fetchAllBookingsAdmin,
  fetchAllStationsAdmin,
  fetchAllTrainsAdmin,
  fetchAllUsersAdmin,
  toggleUserActiveAdmin,
  updateStationAdmin,
  updateTrainAdmin,
} from '../../services/adminService';
import { formatCurrency } from '../../utils/formatters';
import AdminSchedulesTab from './AdminSchedulesTab';
import { AdminBookingsTab, AdminUsersTab } from './AdminBookingsUsersTab';

const TABS = [
  { id: 'overview', label: 'Overview', icon: BarChart3 },
  { id: 'trains', label: 'Trains', icon: TrainFront },
  { id: 'stations', label: 'Stations', icon: Building },
  { id: 'schedules', label: 'Schedules & Seats', icon: CalendarClock },
  { id: 'bookings', label: 'Bookings', icon: Ticket },
  { id: 'users', label: 'Users', icon: Users },
];

export default function AdminDashboard() {
  const toast = useToast();
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);

  const [stats, setStats] = useState(null);
  const [trains, setTrains] = useState([]);
  const [stations, setStations] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [users, setUsers] = useState([]);

  // Train CRUD state
  const [trainForm, setTrainForm] = useState({
    id: null,
    train_number: '',
    train_name: '',
    description: '',
    active: true,
  });
  const [savingTrain, setSavingTrain] = useState(false);

  // Station CRUD state
  const [stationForm, setStationForm] = useState({
    id: null,
    station_name: '',
    station_code: '',
    city: '',
    state: '',
  });
  const [savingStation, setSavingStation] = useState(false);

  const [confirmDelete, setConfirmDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadAllAdminData = useCallback(async () => {
    setLoading(true);
    try {
      const [statsRes, trainsRes, stationsRes, bookingsRes, usersRes] = await Promise.all([
        fetchAdminDashboardStats(),
        fetchAllTrainsAdmin(),
        fetchAllStationsAdmin(),
        fetchAllBookingsAdmin(),
        fetchAllUsersAdmin(),
      ]);
      setStats(statsRes);
      setTrains(trainsRes);
      setStations(stationsRes);
      setBookings(bookingsRes);
      setUsers(usersRes);
    } catch (err) {
      toast.error(err.message || 'Failed to load admin data.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadAllAdminData();
  }, [loadAllAdminData]);

  // --- Train Handlers ---
  const handleTrainSubmit = async (e) => {
    e.preventDefault();
    if (!trainForm.train_number.trim() || !trainForm.train_name.trim()) {
      toast.error('Train number and train name are required.');
      return;
    }
    setSavingTrain(true);
    try {
      if (trainForm.id) {
        await updateTrainAdmin(trainForm.id, {
          train_number: trainForm.train_number.trim(),
          train_name: trainForm.train_name.trim(),
          description: trainForm.description.trim(),
          active: trainForm.active,
        });
        toast.success('Train updated.');
      } else {
        await createTrainAdmin({
          trainNumber: trainForm.train_number,
          trainName: trainForm.train_name,
          description: trainForm.description,
          active: trainForm.active,
        });
        toast.success('New train added.');
      }
      setTrainForm({ id: null, train_number: '', train_name: '', description: '', active: true });
      await loadAllAdminData();
    } catch (err) {
      toast.error(err.message || 'Could not save train.');
    } finally {
      setSavingTrain(false);
    }
  };

  const handleToggleTrainActive = async (train) => {
    try {
      await updateTrainAdmin(train.id, { active: !train.active });
      toast.success(`Train ${train.train_number} ${!train.active ? 'activated' : 'deactivated'}.`);
      await loadAllAdminData();
    } catch (err) {
      toast.error(err.message || 'Failed to update train status.');
    }
  };

  // --- Station Handlers ---
  const handleStationSubmit = async (e) => {
    e.preventDefault();
    if (
      !stationForm.station_name.trim() ||
      !stationForm.station_code.trim() ||
      !stationForm.city.trim() ||
      !stationForm.state.trim()
    ) {
      toast.error('All station fields are required.');
      return;
    }
    setSavingStation(true);
    try {
      if (stationForm.id) {
        await updateStationAdmin(stationForm.id, {
          station_name: stationForm.station_name.trim(),
          station_code: stationForm.station_code.trim().toUpperCase(),
          city: stationForm.city.trim(),
          state: stationForm.state.trim(),
        });
        toast.success('Station updated.');
      } else {
        await createStationAdmin({
          stationName: stationForm.station_name,
          stationCode: stationForm.station_code,
          city: stationForm.city,
          state: stationForm.state,
        });
        toast.success('Station added.');
      }
      setStationForm({ id: null, station_name: '', station_code: '', city: '', state: '' });
      await loadAllAdminData();
    } catch (err) {
      toast.error(err.message || 'Could not save station.');
    } finally {
      setSavingStation(false);
    }
  };

  // --- Delete Handler ---
  const handleConfirmDelete = async () => {
    if (!confirmDelete || deleting) return;
    setDeleting(true);
    try {
      if (confirmDelete.type === 'train') {
        await deleteTrainAdmin(confirmDelete.id);
        toast.success('Train deleted.');
      } else if (confirmDelete.type === 'station') {
        await deleteStationAdmin(confirmDelete.id);
        toast.success('Station deleted.');
      }
      setConfirmDelete(null);
      await loadAllAdminData();
    } catch (err) {
      toast.error(
        err.message?.includes('foreign key')
          ? 'Cannot delete because this record is referenced by existing stops or bookings. Deactivate instead.'
          : err.message || 'Delete failed.'
      );
    } finally {
      setDeleting(false);
    }
  };

  // --- User Toggle ---
  const handleToggleUserActive = async (userRow) => {
    try {
      await toggleUserActiveAdmin(userRow.id, !userRow.active);
      toast.success(`Account ${!userRow.active ? 'activated' : 'deactivated'}.`);
      await loadAllAdminData();
    } catch (err) {
      toast.error(err.message || 'Could not update user status.');
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Admin Header */}
      <div className="rounded-3xl bg-[#102D46] p-6 text-white shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-[#7CC4FA]">
              <ShieldCheck className="h-3.5 w-3.5" />
              Role-Protected Operations Console
            </span>
            <h1 className="mt-2 text-2xl font-extrabold sm:text-3xl">
              RailBook Admin Dashboard
            </h1>
            <p className="mt-1 text-sm text-slate-300">
              Manage trains, stations, route stops, schedules, seat inventory, bookings, and users.
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mt-6 flex flex-wrap gap-2">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-colors sm:text-sm ${
                  active
                    ? 'bg-[#2878B5] text-white shadow-sm'
                    : 'bg-white/10 text-slate-200 hover:bg-white/15'
                }`}
              >
                <Icon className="h-4 w-4" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Content */}
      <div className="mt-6">
        {loading && !stats ? (
          <div className="grid gap-4 sm:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-28 animate-pulse rounded-2xl bg-white p-6" />
            ))}
          </div>
        ) : null}

        {/* 1. OVERVIEW */}
        {activeTab === 'overview' && stats && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[
                { label: 'Total Registered Users', value: stats.total_users, icon: Users, tone: 'text-[#2878B5] bg-[#2878B5]/10' },
                { label: 'Total Trains', value: stats.total_trains, icon: TrainFront, tone: 'text-[#1D4E75] bg-[#1D4E75]/10' },
                { label: 'Total Bookings', value: stats.total_bookings, icon: Ticket, tone: 'text-[#102D46] bg-slate-100' },
                { label: 'Confirmed Bookings', value: stats.confirmed_bookings, icon: CheckCircle2, tone: 'text-[#16A36A] bg-[#16A36A]/10' },
                { label: 'Cancelled Bookings', value: stats.cancelled_bookings, icon: XCircle, tone: 'text-[#DC4545] bg-[#DC4545]/10' },
                {
                  label: 'Total Demo Revenue',
                  value: formatCurrency(stats.demo_revenue),
                  icon: IndianRupee,
                  tone: 'text-[#16A36A] bg-[#16A36A]/10',
                },
              ].map((stat) => {
                const Icon = stat.icon;
                return (
                  <div
                    key={stat.label}
                    className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                  >
                    <div>
                      <p className="text-xs font-semibold text-[#5C6F84]">{stat.label}</p>
                      <p className="mt-1 text-3xl font-extrabold tabular-nums text-[#142536]">
                        {stat.value}
                      </p>
                    </div>
                    <div className={`flex h-12 w-12 items-center justify-center rounded-2xl ${stat.tone}`}>
                      <Icon className="h-6 w-6" />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-base font-bold text-[#142536]">Recent System Bookings</h2>
              <p className="mt-0.5 text-xs text-[#5C6F84]">
                Latest reservations recorded across all passenger accounts.
              </p>
              <div className="mt-4">
                <AdminBookingsTab bookings={bookings.slice(0, 8)} />
              </div>
            </div>
          </div>
        )}

        {/* 2. TRAINS */}
        {activeTab === 'trains' && (
          <div className="grid gap-6 lg:grid-cols-12">
            <form
              onSubmit={handleTrainSubmit}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-4"
            >
              <h2 className="text-base font-bold text-[#142536]">
                {trainForm.id ? 'Edit Train' : 'Add New Train'}
              </h2>
              <div className="mt-4 space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[#142536]">Train Number</label>
                  <input
                    type="text"
                    required
                    value={trainForm.train_number}
                    onChange={(e) => setTrainForm({ ...trainForm, train_number: e.target.value })}
                    placeholder="e.g. 12424"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#142536]">Train Name</label>
                  <input
                    type="text"
                    required
                    value={trainForm.train_name}
                    onChange={(e) => setTrainForm({ ...trainForm, train_name: e.target.value })}
                    placeholder="e.g. Dibrugarh - New Delhi Demo"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#142536]">Description</label>
                  <textarea
                    rows={3}
                    value={trainForm.description}
                    onChange={(e) => setTrainForm({ ...trainForm, description: e.target.value })}
                    placeholder="Brief route description..."
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                  />
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#142536]">
                  <input
                    type="checkbox"
                    checked={trainForm.active}
                    onChange={(e) => setTrainForm({ ...trainForm, active: e.target.checked })}
                    className="h-4 w-4 accent-[#2878B5]"
                  />
                  Active in Public Search
                </label>
              </div>

              <div className="mt-5 flex gap-2">
                <button
                  type="submit"
                  disabled={savingTrain}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#2878B5] py-2.5 text-sm font-bold text-white hover:bg-[#1D4E75]"
                >
                  <Plus className="h-4 w-4" />
                  {savingTrain ? 'Saving...' : trainForm.id ? 'Update Train' : 'Add Train'}
                </button>
                {trainForm.id && (
                  <button
                    type="button"
                    onClick={() =>
                      setTrainForm({
                        id: null,
                        train_number: '',
                        train_name: '',
                        description: '',
                        active: true,
                      })
                    }
                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>

            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm lg:col-span-8">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-[#102D46] text-xs uppercase text-white">
                  <tr>
                    <th className="px-4 py-3">Number</th>
                    <th className="px-4 py-3">Train Name</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {trains.map((t) => (
                    <tr key={t.id} className="hover:bg-[#F4F7FB]/60">
                      <td className="px-4 py-3 font-bold tabular-nums text-[#102D46]">
                        {t.train_number}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-bold text-[#142536]">{t.train_name}</p>
                        <p className="line-clamp-1 text-xs text-[#5C6F84]">{t.description}</p>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => handleToggleTrainActive(t)}
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            t.active
                              ? 'bg-[#16A36A]/10 text-[#16A36A]'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {t.active ? 'Active' : 'Inactive'}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setTrainForm({
                                id: t.id,
                                train_number: t.train_number,
                                train_name: t.train_name,
                                description: t.description || '',
                                active: t.active,
                              })
                            }
                            className="rounded-lg p-1.5 text-[#2878B5] hover:bg-slate-100"
                            title="Edit train"
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmDelete({
                                type: 'train',
                                id: t.id,
                                name: `${t.train_number} ${t.train_name}`,
                              })
                            }
                            className="rounded-lg p-1.5 text-[#DC4545] hover:bg-red-50"
                            title="Delete train"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 3. STATIONS */}
        {activeTab === 'stations' && (
          <div className="grid gap-6 lg:grid-cols-12">
            <form
              onSubmit={handleStationSubmit}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-4"
            >
              <h2 className="text-base font-bold text-[#142536]">
                {stationForm.id ? 'Edit Station' : 'Add Station'}
              </h2>
              <div className="mt-4 space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[#142536]">Station Name</label>
                  <input
                    type="text"
                    required
                    value={stationForm.station_name}
                    onChange={(e) =>
                      setStationForm({ ...stationForm, station_name: e.target.value })
                    }
                    placeholder="e.g. Ahmedabad Junction"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#142536]">Station Code</label>
                  <input
                    type="text"
                    required
                    value={stationForm.station_code}
                    onChange={(e) =>
                      setStationForm({ ...stationForm, station_code: e.target.value.toUpperCase() })
                    }
                    placeholder="e.g. ADI"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm uppercase"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#142536]">City</label>
                  <input
                    type="text"
                    required
                    value={stationForm.city}
                    onChange={(e) => setStationForm({ ...stationForm, city: e.target.value })}
                    placeholder="e.g. Ahmedabad"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#142536]">State</label>
                  <input
                    type="text"
                    required
                    value={stationForm.state}
                    onChange={(e) => setStationForm({ ...stationForm, state: e.target.value })}
                    placeholder="e.g. Gujarat"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="mt-5 flex gap-2">
                <button
                  type="submit"
                  disabled={savingStation}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#2878B5] py-2.5 text-sm font-bold text-white hover:bg-[#1D4E75]"
                >
                  <Plus className="h-4 w-4" />
                  {savingStation
                    ? 'Saving...'
                    : stationForm.id
                    ? 'Update Station'
                    : 'Add Station'}
                </button>
                {stationForm.id && (
                  <button
                    type="button"
                    onClick={() =>
                      setStationForm({
                        id: null,
                        station_name: '',
                        station_code: '',
                        city: '',
                        state: '',
                      })
                    }
                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>

            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm lg:col-span-8">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-[#102D46] text-xs uppercase text-white">
                  <tr>
                    <th className="px-4 py-3">Code</th>
                    <th className="px-4 py-3">Station Name</th>
                    <th className="px-4 py-3">City & State</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {stations.map((st) => (
                    <tr key={st.id} className="hover:bg-[#F4F7FB]/60">
                      <td className="px-4 py-3">
                        <span className="rounded bg-[#F4F7FB] px-2 py-0.5 font-bold text-[#1D4E75]">
                          {st.station_code}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-semibold text-[#142536]">
                        {st.station_name}
                      </td>
                      <td className="px-4 py-3 text-[#5C6F84]">
                        {st.city}, {st.state}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setStationForm({
                                id: st.id,
                                station_name: st.station_name,
                                station_code: st.station_code,
                                city: st.city,
                                state: st.state,
                              })
                            }
                            className="rounded-lg p-1.5 text-[#2878B5] hover:bg-slate-100"
                            title="Edit station"
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmDelete({
                                type: 'station',
                                id: st.id,
                                name: `${st.station_name} (${st.station_code})`,
                              })
                            }
                            className="rounded-lg p-1.5 text-[#DC4545] hover:bg-red-50"
                            title="Delete station"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 4. SCHEDULES & SEATS */}
        {activeTab === 'schedules' && (
          <AdminSchedulesTab trains={trains} stations={stations} />
        )}

        {/* 5. BOOKINGS */}
        {activeTab === 'bookings' && <AdminBookingsTab bookings={bookings} />}

        {/* 6. USERS */}
        {activeTab === 'users' && (
          <AdminUsersTab
            users={users}
            bookings={bookings}
            onToggleUserActive={handleToggleUserActive}
          />
        )}
      </div>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title={`Delete ${confirmDelete?.type === 'train' ? 'Train' : 'Station'}?`}
        message={`Are you sure you want to delete "${confirmDelete?.name}"? Referenced stations or trains with bookings cannot be deleted and should be deactivated instead.`}
        confirmLabel="Delete"
        cancelLabel="Cancel"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}
