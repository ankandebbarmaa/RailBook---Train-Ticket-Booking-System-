import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CalendarPlus,
  Plus,
  Save,
  Trash2,
  Armchair,
  MapPin,
} from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import {
  addTrainStopAdmin,
  createScheduleWithInventoryAdmin,
  deleteTrainStopAdmin,
  fetchTrainSchedulesAdmin,
  fetchTrainStopsAdmin,
  toggleScheduleActiveAdmin,
  upsertSeatInventoryAdmin,
} from '../../services/adminService';
import {
  CLASS_ORDER,
  formatCurrency,
  formatDate,
  formatDuration,
  formatTime,
  getTodayISODate,
} from '../../utils/formatters';

const DEFAULT_CLASS_TEMPLATES = {
  '2S': { total_seats: 140, fare: 340 },
  SL: { total_seats: 144, fare: 620 },
  CC: { total_seats: 78, fare: 1180 },
  '3A': { total_seats: 96, fare: 1790 },
  '2A': { total_seats: 48, fare: 2580 },
  '1A': { total_seats: 20, fare: 4250 },
};

export default function AdminSchedulesTab({ trains, stations }) {
  const toast = useToast();
  const [selectedTrainId, setSelectedTrainId] = useState(trains[0]?.id || '');
  const [stops, setStops] = useState([]);
  const [schedules, setSchedules] = useState([]);
  const [loading, setLoading] = useState(false);

  // Stop form
  const [stopForm, setStopForm] = useState({
    station_id: stations[0]?.id || '',
    stop_sequence: 1,
    arrival_time: '',
    departure_time: '08:00',
    day_offset: 0,
    distance_from_origin: 0,
  });

  // Schedule form
  const [newScheduleDate, setNewScheduleDate] = useState(getTodayISODate());
  const [classInputs, setClassInputs] = useState(DEFAULT_CLASS_TEMPLATES);
  const [creatingSchedule, setCreatingSchedule] = useState(false);

  // Seat inventory editor
  const [selectedScheduleId, setSelectedScheduleId] = useState('');
  const [invEdits, setInvEdits] = useState({});
  const [savingInv, setSavingInv] = useState('');

  useEffect(() => {
    if (!selectedTrainId && trains.length > 0) {
      setSelectedTrainId(trains[0].id);
    }
  }, [trains, selectedTrainId]);

  useEffect(() => {
    if (!stopForm.station_id && stations.length > 0) {
      setStopForm((p) => ({ ...p, station_id: stations[0].id }));
    }
  }, [stations, stopForm.station_id]);

  const loadTrainData = async (trainId) => {
    if (!trainId) return;
    setLoading(true);
    try {
      const [stopsData, schData] = await Promise.all([
        fetchTrainStopsAdmin(trainId),
        fetchTrainSchedulesAdmin(trainId),
      ]);
      setStops(stopsData);
      setSchedules(schData);
      setStopForm((prev) => ({
        ...prev,
        stop_sequence: stopsData.length + 1,
      }));
      if (schData.length > 0) {
        const firstSch = schData[0];
        setSelectedScheduleId(firstSch.id);
        hydrateInventoryEdits(firstSch);
      } else {
        setSelectedScheduleId('');
        setInvEdits({});
      }
    } catch (err) {
      toast.error(err.message || 'Could not load train stops and schedules.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTrainData(selectedTrainId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedTrainId]);

  const hydrateInventoryEdits = (schedule) => {
    const map = {};
    CLASS_ORDER.forEach((cls) => {
      const found = (schedule?.seat_inventory || []).find((i) => i.travel_class === cls);
      map[cls] = found
        ? {
            total_seats: found.total_seats,
            available_seats: found.available_seats,
            fare: found.fare,
          }
        : {
            total_seats: DEFAULT_CLASS_TEMPLATES[cls].total_seats,
            available_seats: DEFAULT_CLASS_TEMPLATES[cls].total_seats,
            fare: DEFAULT_CLASS_TEMPLATES[cls].fare,
          };
    });
    setInvEdits(map);
  };

  const handleSelectSchedule = (sch) => {
    setSelectedScheduleId(sch.id);
    hydrateInventoryEdits(sch);
  };

  const handleAddStop = async (e) => {
    e.preventDefault();
    if (!selectedTrainId) return;
    try {
      await addTrainStopAdmin({
        train_id: selectedTrainId,
        ...stopForm,
      });
      toast.success('Route stop added.');
      await loadTrainData(selectedTrainId);
    } catch (err) {
      toast.error(err.message || 'Could not add stop (check unique sequence & station).');
    }
  };

  const handleDeleteStop = async (stopId) => {
    try {
      await deleteTrainStopAdmin(stopId);
      toast.success('Stop removed.');
      await loadTrainData(selectedTrainId);
    } catch (err) {
      toast.error(err.message || 'Could not remove stop.');
    }
  };

  const handleCreateSchedule = async (e) => {
    e.preventDefault();
    if (!selectedTrainId || !newScheduleDate) return;
    setCreatingSchedule(true);
    try {
      const classesPayload = CLASS_ORDER.map((cls) => ({
        travel_class: cls,
        total_seats: Number(classInputs[cls].total_seats),
        available_seats: Number(classInputs[cls].total_seats),
        fare: Number(classInputs[cls].fare),
      }));
      await createScheduleWithInventoryAdmin({
        trainId: selectedTrainId,
        journeyDate: newScheduleDate,
        classes: classesPayload,
      });
      toast.success(`Schedule created for ${formatDate(newScheduleDate)}.`);
      await loadTrainData(selectedTrainId);
    } catch (err) {
      toast.error(err.message || 'Could not create schedule.');
    } finally {
      setCreatingSchedule(false);
    }
  };

  const handleToggleSchedule = async (sch) => {
    try {
      await toggleScheduleActiveAdmin(sch.id, !sch.active);
      toast.success(`Schedule ${!sch.active ? 'activated' : 'deactivated'}.`);
      await loadTrainData(selectedTrainId);
    } catch (err) {
      toast.error(err.message || 'Failed to update schedule status.');
    }
  };

  const handleSaveInventoryClass = async (cls) => {
    if (!selectedScheduleId) return;
    const row = invEdits[cls];
    if (!row || Number(row.available_seats) > Number(row.total_seats)) {
      toast.error('Available seats cannot exceed total seats.');
      return;
    }
    setSavingInv(cls);
    try {
      await upsertSeatInventoryAdmin({
        scheduleId: selectedScheduleId,
        travelClass: cls,
        totalSeats: row.total_seats,
        availableSeats: row.available_seats,
        fare: row.fare,
      });
      toast.success(`${cls} inventory & fare updated.`);
      await loadTrainData(selectedTrainId);
    } catch (err) {
      toast.error(err.message || 'Could not update inventory.');
    } finally {
      setSavingInv('');
    }
  };

  if (trains.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-[#5C6F84]">
        Add a train first to configure route stops, schedules, and seat inventory.
      </div>
    );
  }

  const activeScheduleObj = schedules.find((s) => s.id === selectedScheduleId);

  const routeDurationMinutes = (() => {
    if (stops.length < 2) return null;
    const first = stops[0];
    const last = stops[stops.length - 1];
    const dep = first.departure_time || first.arrival_time;
    const arr = last.arrival_time || last.departure_time;
    if (!dep || !arr) return null;
    const [dh, dm] = dep.split(':').map(Number);
    const [ah, am] = arr.split(':').map(Number);
    return (last.day_offset - first.day_offset) * 1440 + (ah * 60 + am - (dh * 60 + dm));
  })();

  return (
    <div className="space-y-6">
      {/* Train Selector */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <label htmlFor="admin-train-select" className="block text-xs font-bold uppercase tracking-wider text-[#5C6F84]">
          Select Train to Manage Stops, Schedules & Seats
        </label>
        <select
          id="admin-train-select"
          value={selectedTrainId}
          onChange={(e) => setSelectedTrainId(e.target.value)}
          className="mt-2 w-full max-w-lg rounded-xl border border-slate-200 bg-[#F4F7FB] px-4 py-2.5 text-sm font-bold text-[#142536] focus:border-[#2878B5] focus:bg-white focus:outline-none"
        >
          {trains.map((t) => (
            <option key={t.id} value={t.id}>
              {t.train_number} — {t.train_name} {!t.active ? '(Inactive)' : ''}
            </option>
          ))}
        </select>
      </div>

      {/* Route Stops Section */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MapPin className="h-5 w-5 text-[#2878B5]" />
              <h3 className="text-base font-bold text-[#142536]">Route Stops Sequence</h3>
            </div>
            {routeDurationMinutes !== null && (
              <span className="rounded-lg bg-[#F4F7FB] px-3 py-1 text-xs font-semibold text-[#1D4E75]">
                Total Journey Duration: {formatDuration(routeDurationMinutes)}
              </span>
            )}
          </div>

          {loading ? (
            <div className="mt-4 h-36 animate-pulse rounded-xl bg-slate-100" />
          ) : stops.length === 0 ? (
            <p className="mt-4 text-sm text-[#5C6F84]">No route stops configured for this train yet.</p>
          ) : (
            <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#102D46] text-white">
                  <tr>
                    <th className="px-3 py-2.5">Seq</th>
                    <th className="px-3 py-2.5">Station</th>
                    <th className="px-3 py-2.5">Arr / Dep</th>
                    <th className="px-3 py-2.5">Day / Dist</th>
                    <th className="px-3 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {stops.map((s) => (
                    <tr key={s.id} className="bg-white">
                      <td className="px-3 py-2.5 font-bold text-[#102D46]">#{s.stop_sequence}</td>
                      <td className="px-3 py-2.5">
                        <p className="font-bold text-[#142536]">
                          {s.stations?.city} ({s.stations?.station_code})
                        </p>
                        <p className="text-[11px] text-[#5C6F84]">{s.stations?.station_name}</p>
                      </td>
                      <td className="px-3 py-2.5 tabular-nums text-[#5C6F84]">
                        {s.arrival_time ? formatTime(s.arrival_time) : 'Origin'} /{' '}
                        {s.departure_time ? formatTime(s.departure_time) : 'End'}
                      </td>
                      <td className="px-3 py-2.5 tabular-nums text-[#5C6F84]">
                        Day {s.day_offset + 1} · {s.distance_from_origin} km
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteStop(s.id)}
                          className="rounded-lg p-1.5 text-[#DC4545] hover:bg-red-50"
                          title="Remove stop"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Add Stop Form */}
        <form
          onSubmit={handleAddStop}
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-5"
        >
          <h3 className="text-base font-bold text-[#142536]">Add Route Stop</h3>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#142536]">Station</label>
              <select
                value={stopForm.station_id}
                onChange={(e) => setStopForm({ ...stopForm, station_id: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                {stations.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.city} ({st.station_code}) — {st.station_name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#142536]">Stop Sequence</label>
              <input
                type="number"
                min={1}
                required
                value={stopForm.stop_sequence}
                onChange={(e) => setStopForm({ ...stopForm, stop_sequence: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#142536]">Day Offset</label>
              <input
                type="number"
                min={0}
                required
                value={stopForm.day_offset}
                onChange={(e) => setStopForm({ ...stopForm, day_offset: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#142536]">Arrival Time</label>
              <input
                type="time"
                value={stopForm.arrival_time}
                onChange={(e) => setStopForm({ ...stopForm, arrival_time: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#142536]">Departure Time</label>
              <input
                type="time"
                value={stopForm.departure_time}
                onChange={(e) => setStopForm({ ...stopForm, departure_time: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#142536]">
                Distance From Origin (km)
              </label>
              <input
                type="number"
                min={0}
                required
                value={stopForm.distance_from_origin}
                onChange={(e) =>
                  setStopForm({ ...stopForm, distance_from_origin: e.target.value })
                }
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#102D46] py-2.5 text-sm font-bold text-white hover:bg-[#1D4E75]"
          >
            <Plus className="h-4 w-4" />
            Add Stop to Route
          </button>
        </form>
      </div>

      {/* Add Schedule + Manage Seat Inventory */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Create New Schedule */}
        <form
          onSubmit={handleCreateSchedule}
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-5"
        >
          <div className="flex items-center gap-2">
            <CalendarPlus className="h-5 w-5 text-[#2878B5]" />
            <h3 className="text-base font-bold text-[#142536]">Add Schedule Date</h3>
          </div>
          <p className="mt-1 text-xs text-[#5C6F84]">
            Publish a new journey date with class-wise seat capacities and fares.
          </p>

          <div className="mt-4">
            <label className="block text-xs font-semibold text-[#142536]">Journey Date</label>
            <input
              type="date"
              required
              min={getTodayISODate()}
              value={newScheduleDate}
              onChange={(e) => setNewScheduleDate(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <div className="mt-4 space-y-2.5">
            {CLASS_ORDER.map((cls) => (
              <div
                key={cls}
                className="grid grid-cols-3 items-center gap-2 rounded-xl bg-[#F4F7FB] p-2.5 text-xs"
              >
                <span className="font-bold text-[#102D46]">{cls}</span>
                <div>
                  <label className="block text-[10px] text-[#5C6F84]">Seats</label>
                  <input
                    type="number"
                    min={1}
                    value={classInputs[cls].total_seats}
                    onChange={(e) =>
                      setClassInputs({
                        ...classInputs,
                        [cls]: { ...classInputs[cls], total_seats: e.target.value },
                      })
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-[#5C6F84]">Fare (₹)</label>
                  <input
                    type="number"
                    min={1}
                    value={classInputs[cls].fare}
                    onChange={(e) =>
                      setClassInputs({
                        ...classInputs,
                        [cls]: { ...classInputs[cls], fare: e.target.value },
                      })
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1"
                  />
                </div>
              </div>
            ))}
          </div>

          <button
            type="submit"
            disabled={creatingSchedule}
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#2878B5] py-2.5 text-sm font-bold text-white hover:bg-[#1D4E75] disabled:opacity-60"
          >
            <Plus className="h-4 w-4" />
            {creatingSchedule ? 'Publishing...' : 'Publish Schedule'}
          </button>
        </form>

        {/* Schedules & Seat Inventory Editor */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7">
          <div className="flex items-center gap-2">
            <Armchair className="h-5 w-5 text-[#16A36A]" />
            <h3 className="text-base font-bold text-[#142536]">
              Schedules & Seat Inventory ({schedules.length})
            </h3>
          </div>

          {schedules.length === 0 ? (
            <div className="mt-4 flex items-center gap-2 rounded-xl bg-slate-50 p-4 text-sm text-[#5C6F84]">
              <AlertCircle className="h-4 w-4" />
              No schedules published for this train.
            </div>
          ) : (
            <>
              <div className="mt-4 flex max-h-44 flex-wrap gap-2 overflow-y-auto rounded-xl border border-slate-100 bg-[#F4F7FB] p-3">
                {schedules.map((sch) => {
                  const isSelected = sch.id === selectedScheduleId;
                  return (
                    <button
                      key={sch.id}
                      type="button"
                      onClick={() => handleSelectSchedule(sch)}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all ${
                        isSelected
                          ? 'border-[#2878B5] bg-[#102D46] text-white'
                          : sch.active
                          ? 'border-slate-200 bg-white text-[#142536] hover:border-[#2878B5]'
                          : 'border-slate-200 bg-slate-100 text-slate-400 line-through'
                      }`}
                    >
                      {formatDate(sch.journey_date, 'dd MMM')}
                    </button>
                  );
                })}
              </div>

              {activeScheduleObj && (
                <div className="mt-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                      <p className="text-sm font-bold text-[#142536]">
                        Date: {formatDate(activeScheduleObj.journey_date)}
                      </p>
                      <p className="text-xs text-[#5C6F84]">
                        Status:{' '}
                        <strong
                          className={
                            activeScheduleObj.active ? 'text-[#16A36A]' : 'text-[#DC4545]'
                          }
                        >
                          {activeScheduleObj.active ? 'Active' : 'Inactive'}
                        </strong>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleSchedule(activeScheduleObj)}
                      className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-[#142536] hover:bg-slate-50"
                    >
                      {activeScheduleObj.active ? 'Deactivate Date' : 'Activate Date'}
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {CLASS_ORDER.map((cls) => {
                      const row = invEdits[cls] || {
                        total_seats: 0,
                        available_seats: 0,
                        fare: 0,
                      };
                      const booked = Math.max(
                        0,
                        Number(row.total_seats) - Number(row.available_seats)
                      );
                      return (
                        <div
                          key={cls}
                          className="grid grid-cols-2 items-end gap-2.5 rounded-xl border border-slate-200 p-3 sm:grid-cols-5"
                        >
                          <div>
                            <span className="rounded bg-[#102D46] px-2 py-0.5 text-xs font-bold text-white">
                              {cls}
                            </span>
                            <p className="mt-1 text-[11px] text-[#5C6F84]">
                              Booked: <strong>{booked}</strong>
                            </p>
                          </div>

                          <div>
                            <label className="block text-[10px] font-semibold text-[#5C6F84]">
                              Total Seats
                            </label>
                            <input
                              type="number"
                              min={1}
                              value={row.total_seats}
                              onChange={(e) =>
                                setInvEdits({
                                  ...invEdits,
                                  [cls]: { ...row, total_seats: e.target.value },
                                })
                              }
                              className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                            />
                          </div>

                          <div>
                            <label className="block text-[10px] font-semibold text-[#5C6F84]">
                              Available
                            </label>
                            <input
                              type="number"
                              min={0}
                              value={row.available_seats}
                              onChange={(e) =>
                                setInvEdits({
                                  ...invEdits,
                                  [cls]: { ...row, available_seats: e.target.value },
                                })
                              }
                              className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                            />
                          </div>

                          <div>
                            <label className="block text-[10px] font-semibold text-[#5C6F84]">
                              Base Fare ({formatCurrency(row.fare)})
                            </label>
                            <input
                              type="number"
                              min={1}
                              value={row.fare}
                              onChange={(e) =>
                                setInvEdits({
                                  ...invEdits,
                                  [cls]: { ...row, fare: e.target.value },
                                })
                              }
                              className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                            />
                          </div>

                          <button
                            type="button"
                            disabled={savingInv === cls}
                            onClick={() => handleSaveInventoryClass(cls)}
                            className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#16A36A] px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                          >
                            <Save className="h-3.5 w-3.5" />
                            {savingInv === cls ? 'Saving' : 'Save'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
