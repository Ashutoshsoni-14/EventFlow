import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarPlus,
  Settings,
  Ticket,
  MapPin,
  CalendarDays,
  IndianRupee,
  Loader2,
  Plus,
  RefreshCw,
  QrCode,
  CheckCircle2,
  XCircle,
  Trash2,
  Ban,
  RotateCcw,
  ExternalLink,
  CreditCard,
} from 'lucide-react';
import api from '../services/api';

const initialForm = {
  title: '',
  description: '',
  venue: '',
  city: '',
  date: '',
  startTime: '',
  totalSeats: '',
  ticketPrice: '',
  category: 'Music',
};

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState('CREATE');
  const [form, setForm] = useState(initialForm);
  const [events, setEvents] = useState([]);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [actionId, setActionId] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  // Ticket verification state
  const [qrInput, setQrInput] = useState('');
  const [selectedEventFilter, setSelectedEventFilter] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verifyResult, setVerifyResult] = useState(null);

  const fetchDashboardData = async () => {
    try {
      setFetching(true);
      const [eventsRes, paymentsRes] = await Promise.all([
        api.get('/events'),
        api.get('/payments').catch(() => ({ data: { payments: [] } })),
      ]);
      setEvents(eventsRes.data.events || []);
      setPayments(paymentsRes.data.payments || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load dashboard data.');
    } finally {
      setFetching(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      api.get('/events'),
      api.get('/payments').catch(() => ({ data: { payments: [] } })),
    ])
      .then(([eventsRes, paymentsRes]) => {
        if (cancelled) return;
        setEvents(eventsRes.data.events || []);
        setPayments(paymentsRes.data.payments || []);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.response?.data?.message || 'Unable to load dashboard data.');
        }
      })
      .finally(() => {
        if (!cancelled) setFetching(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');
    setError('');

    try {
      const payload = {
        ...form,
        totalSeats: Number(form.totalSeats),
        ticketPrice: Number(form.ticketPrice),
      };

      const response = await api.post('/events', payload);
      const createdEvent = response.data.event;

      if (!createdEvent?._id) {
        throw new Error('Event was created, but its ID was not returned.');
      }

      setMessage('Event created successfully!');
      setForm(initialForm);

      try {
        await api.post('/seats', {
          eventId: createdEvent._id,
          totalSeats: payload.totalSeats,
        });

        setMessage(
          `Event "${createdEvent.title}" created and ${payload.totalSeats} seats generated!`
        );
      } catch (seatError) {
        setError(
          'Event created, but seat generation failed: ' +
            (seatError.response?.data?.message || seatError.message)
        );
      }

      await fetchDashboardData();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          'Unable to create event.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleToggleEventStatus = async (event) => {
    const nextStatus = event.status === 'CANCELLED' ? 'ACTIVE' : 'CANCELLED';
    setActionId(event._id);
    setError('');
    setMessage('');

    try {
      await api.put(`/events/${event._id}`, { status: nextStatus });
      setMessage(
        `Event "${event.title}" marked as ${nextStatus.toLowerCase()}.`
      );
      await fetchDashboardData();
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to update event status.');
    } finally {
      setActionId(null);
    }
  };

  const handleDeleteEvent = async (event) => {
    if (!window.confirm(`Delete "${event.title}"? This cannot be undone.`)) {
      return;
    }

    setActionId(event._id);
    setError('');
    setMessage('');

    try {
      await api.delete(`/events/${event._id}`);
      setMessage(`Event "${event.title}" deleted.`);
      await fetchDashboardData();
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to delete event.');
    } finally {
      setActionId(null);
    }
  };

  const handleVerifyTicket = async (e) => {
    e.preventDefault();
    const raw = qrInput.trim();
    if (!raw) return;

    let bookingId = raw;
    let parsedEventId = selectedEventFilter || undefined;

    if (raw.startsWith('{')) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed.bookingId) bookingId = parsed.bookingId;
        if (!parsedEventId && parsed.eventId) parsedEventId = parsed.eventId;
      } catch {
        // Treat as raw bookingId
      }
    }

    setVerifying(true);
    setVerifyResult(null);

    try {
      const response = await api.post('/bookings/verify-ticket', {
        bookingId,
        ...(parsedEventId ? { eventId: parsedEventId } : {}),
      });
      setVerifyResult(response.data);
    } catch (err) {
      setVerifyResult(
        err.response?.data || {
          valid: false,
          message: 'Ticket verification failed.',
        }
      );
    } finally {
      setVerifying(false);
    }
  };

  const successfulRevenue = payments
    .filter((p) => p.status === 'SUCCESS')
    .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

  const totalSeatsCount = events.reduce(
    (total, event) => total + (Number(event.totalSeats) || 0),
    0
  );

  return (
    <section className="mx-auto min-h-[75vh] max-w-6xl px-5 py-12 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-violet-400">
            Admin Console
          </p>
          <h1 className="mt-2 text-3xl font-bold text-white">
            EventFlow Management
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Create events, manage inventory, and verify attendee QR tickets.
          </p>
        </div>

        <button
          onClick={fetchDashboardData}
          disabled={fetching}
          className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-white hover:bg-white/10 disabled:opacity-50"
        >
          <RefreshCw size={15} className={fetching ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      {/* Dashboard statistics */}
      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-white/10 bg-[#0d1220] p-5">
          <CalendarPlus className="text-violet-400" size={24} />
          <p className="mt-3 text-xs text-slate-400">Total Events</p>
          <h2 className="mt-1 text-3xl font-bold text-white">{events.length}</h2>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#0d1220] p-5">
          <Ticket className="text-rose-400" size={24} />
          <p className="mt-3 text-xs text-slate-400">Total Seat Capacity</p>
          <h2 className="mt-1 text-3xl font-bold text-white">
            {totalSeatsCount.toLocaleString('en-IN')}
          </h2>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#0d1220] p-5">
          <CreditCard className="text-emerald-400" size={24} />
          <p className="mt-3 text-xs text-slate-400">Confirmed Revenue</p>
          <h2 className="mt-1 text-3xl font-bold text-emerald-400">
            ₹{successfulRevenue.toLocaleString('en-IN')}
          </h2>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="mt-8 flex flex-wrap gap-2 border-b border-white/10 pb-3">
        {[
          { id: 'CREATE', label: 'Create Event', icon: CalendarPlus },
          { id: 'MANAGE', label: `Manage Events (${events.length})`, icon: Settings },
          { id: 'VERIFY', label: 'Verify QR Ticket', icon: QrCode },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                active
                  ? 'bg-violet-600 text-white shadow-lg shadow-violet-600/20'
                  : 'text-slate-300 hover:bg-white/5 hover:text-white'
              }`}
            >
              <Icon size={16} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {message && (
        <div className="mt-6 rounded-xl border border-emerald-400/25 bg-emerald-400/10 p-4 text-sm text-emerald-300">
          {message}
        </div>
      )}

      {error && (
        <div className="mt-6 rounded-xl border border-red-400/25 bg-red-400/10 p-4 text-sm text-red-300">
          {error}
        </div>
      )}

      {/* TAB 1: Create Event */}
      {activeTab === 'CREATE' && (
        <div className="mt-6 rounded-2xl border border-white/10 bg-[#0d1220] p-6 sm:p-8">
          <h2 className="text-xl font-semibold text-white">Create New Event</h2>
          <p className="mt-1 text-sm text-slate-400">
            Publish a new event and automatically generate its seat inventory.
          </p>

          <form onSubmit={handleSubmit} className="mt-7 space-y-5">
            <div className="grid gap-5 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-2 block text-xs font-medium text-slate-300">
                  Event Title
                </label>
                <input
                  name="title"
                  value={form.title}
                  onChange={handleChange}
                  required
                  placeholder="e.g. Sunburn Arena Live"
                  className="w-full rounded-xl border border-white/10 bg-[#080b14] px-4 py-3 text-sm text-white outline-none focus:border-violet-500"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-medium text-slate-300">
                  Category
                </label>
                <select
                  name="category"
                  value={form.category}
                  onChange={handleChange}
                  className="w-full rounded-xl border border-white/10 bg-[#080b14] px-4 py-3 text-sm text-white outline-none focus:border-violet-500"
                >
                  <option value="Music">Music</option>
                  <option value="Technology">Technology</option>
                  <option value="Arts & Culture">Arts &amp; Culture</option>
                  <option value="Comedy">Comedy</option>
                  <option value="Sports">Sports</option>
                  <option value="General">General</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-2 block text-xs font-medium text-slate-300">
                Description
              </label>
              <textarea
                name="description"
                value={form.description}
                onChange={handleChange}
                required
                rows={3}
                placeholder="Describe your event..."
                className="w-full rounded-xl border border-white/10 bg-[#080b14] px-4 py-3 text-sm text-white outline-none focus:border-violet-500"
              />
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label className="mb-2 block text-xs font-medium text-slate-300">
                  Venue
                </label>
                <input
                  name="venue"
                  value={form.venue}
                  onChange={handleChange}
                  required
                  placeholder="Venue name"
                  className="w-full rounded-xl border border-white/10 bg-[#080b14] px-4 py-3 text-sm text-white outline-none focus:border-violet-500"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-medium text-slate-300">
                  City
                </label>
                <input
                  name="city"
                  value={form.city}
                  onChange={handleChange}
                  required
                  placeholder="City"
                  className="w-full rounded-xl border border-white/10 bg-[#080b14] px-4 py-3 text-sm text-white outline-none focus:border-violet-500"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-medium text-slate-300">
                  Event Date
                </label>
                <input
                  type="date"
                  name="date"
                  value={form.date}
                  onChange={handleChange}
                  min={new Date().toISOString().split('T')[0]}
                  required
                  className="w-full rounded-xl border border-white/10 bg-[#080b14] px-4 py-3 text-sm text-white outline-none focus:border-violet-500"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-medium text-slate-300">
                  Start Time
                </label>
                <input
                  type="time"
                  name="startTime"
                  value={form.startTime}
                  onChange={handleChange}
                  required
                  className="w-full rounded-xl border border-white/10 bg-[#080b14] px-4 py-3 text-sm text-white outline-none focus:border-violet-500"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-medium text-slate-300">
                  Total Seats
                </label>
                <input
                  type="number"
                  name="totalSeats"
                  value={form.totalSeats}
                  onChange={handleChange}
                  min="1"
                  max="2000"
                  step="1"
                  required
                  placeholder="e.g. 50"
                  className="w-full rounded-xl border border-white/10 bg-[#080b14] px-4 py-3 text-sm text-white outline-none focus:border-violet-500"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-medium text-slate-300">
                  Ticket Price (₹)
                </label>
                <input
                  type="number"
                  name="ticketPrice"
                  value={form.ticketPrice}
                  onChange={handleChange}
                  min="0"
                  step="0.01"
                  required
                  placeholder="e.g. 499"
                  className="w-full rounded-xl border border-white/10 bg-[#080b14] px-4 py-3 text-sm text-white outline-none focus:border-violet-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-rose-500 px-6 py-3.5 text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-50 sm:w-auto"
            >
              {loading ? (
                <Loader2 size={18} className="animate-spin" />
              ) : (
                <Plus size={18} />
              )}
              {loading ? 'Creating Event...' : 'Create Event & Generate Seats'}
            </button>
          </form>
        </div>
      )}

      {/* TAB 2: Manage Events */}
      {activeTab === 'MANAGE' && (
        <div className="mt-6 rounded-2xl border border-white/10 bg-[#0d1220] p-6 sm:p-8">
          <h2 className="text-xl font-semibold text-white">Manage Events</h2>
          <p className="mt-1 text-sm text-slate-400">
            Cancel, reactivate, or remove events.
          </p>

          {fetching ? (
            <div className="flex justify-center py-12">
              <Loader2 className="animate-spin text-violet-400" />
            </div>
          ) : events.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-400">
              No events created yet.
            </p>
          ) : (
            <div className="mt-6 space-y-4">
              {events.map((event) => {
                const isCancelled = event.status === 'CANCELLED';
                const busy = actionId === event._id;
                return (
                  <div
                    key={event._id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/10 bg-[#080b14] p-5"
                  >
                    <div>
                      <div className="flex items-center gap-2.5">
                        <h3 className="font-semibold text-white">
                          {event.title}
                        </h3>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                            isCancelled
                              ? 'bg-red-500/15 text-red-300'
                              : 'bg-emerald-500/15 text-emerald-300'
                          }`}
                        >
                          {event.status || 'ACTIVE'}
                        </span>
                      </div>

                      <div className="mt-2 flex flex-wrap gap-4 text-xs text-slate-400">
                        <span className="flex items-center gap-1.5">
                          <MapPin size={14} className="text-rose-400" />
                          {event.venue}, {event.city}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <CalendarDays size={14} className="text-violet-400" />
                          {new Date(event.date).toLocaleDateString('en-IN')}
                        </span>
                        <span className="flex items-center gap-1 font-semibold text-emerald-400">
                          <IndianRupee size={13} />
                          {event.ticketPrice ?? 0}
                        </span>
                        <span>{event.totalSeats} seats</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        to={`/events/${event._id}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/5 hover:text-white"
                      >
                        <ExternalLink size={13} />
                        View
                      </Link>

                      <button
                        onClick={() => handleToggleEventStatus(event)}
                        disabled={busy}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition disabled:opacity-50 ${
                          isCancelled
                            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                            : 'border-amber-500/30 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
                        }`}
                      >
                        {isCancelled ? (
                          <>
                            <RotateCcw size={13} /> Reactivate
                          </>
                        ) : (
                          <>
                            <Ban size={13} /> Cancel
                          </>
                        )}
                      </button>

                      <button
                        onClick={() => handleDeleteEvent(event)}
                        disabled={busy}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-xs font-medium text-red-300 hover:bg-red-500/20 disabled:opacity-50"
                      >
                        <Trash2 size={13} />
                        Delete
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Verify Ticket */}
      {activeTab === 'VERIFY' && (
        <div className="mt-6 rounded-2xl border border-white/10 bg-[#0d1220] p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-500/15 text-violet-400">
              <QrCode size={22} />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-white">
                Gate Ticket Verification
              </h2>
              <p className="text-sm text-slate-400">
                Enter a Booking ID or paste the scanned QR JSON payload to
                verify and check in an attendee.
              </p>
            </div>
          </div>

          <form onSubmit={handleVerifyTicket} className="mt-6 space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-2 block text-xs font-medium text-slate-300">
                  Booking ID or QR Payload
                </label>
                <input
                  type="text"
                  value={qrInput}
                  onChange={(e) => setQrInput(e.target.value)}
                  required
                  placeholder='Paste Booking ID or {"bookingId":"...","eventId":"..."}'
                  className="w-full rounded-xl border border-white/10 bg-[#080b14] px-4 py-3 font-mono text-sm text-white outline-none focus:border-violet-500"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-medium text-slate-300">
                  Restrict to Event (Optional)
                </label>
                <select
                  value={selectedEventFilter}
                  onChange={(e) => setSelectedEventFilter(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#080b14] px-4 py-3 text-sm text-white outline-none focus:border-violet-500"
                >
                  <option value="">Any Event</option>
                  {events.map((ev) => (
                    <option key={ev._id} value={ev._id}>
                      {ev.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={verifying}
              className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-6 py-3 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-50"
            >
              {verifying ? (
                <Loader2 size={17} className="animate-spin" />
              ) : (
                <CheckCircle2 size={17} />
              )}
              {verifying ? 'Verifying...' : 'Verify & Check In'}
            </button>
          </form>

          {verifyResult && (
            <div
              className={`mt-6 rounded-2xl border p-5 ${
                verifyResult.valid
                  ? 'border-emerald-500/30 bg-emerald-500/10'
                  : 'border-red-500/30 bg-red-500/10'
              }`}
            >
              <div className="flex items-start gap-3">
                {verifyResult.valid ? (
                  <CheckCircle2 className="shrink-0 text-emerald-400" size={24} />
                ) : (
                  <XCircle className="shrink-0 text-red-400" size={24} />
                )}
                <div>
                  <h3
                    className={`text-base font-bold ${
                      verifyResult.valid ? 'text-emerald-300' : 'text-red-300'
                    }`}
                  >
                    {verifyResult.valid ? 'ENTRY ALLOWED' : 'ENTRY DENIED'}
                  </h3>
                  <p className="mt-1 text-sm text-slate-200">
                    {verifyResult.message}
                  </p>
                  {verifyResult.ticket && (
                    <div className="mt-3 space-y-1 text-xs text-slate-300">
                      <p>Booking ID: {verifyResult.ticket.bookingId}</p>
                      <p>
                        Seats Count: {verifyResult.ticket.seatIds?.length || 0}
                      </p>
                      <p>
                        Checked In At:{' '}
                        {new Date(
                          verifyResult.ticket.ticketUsedAt
                        ).toLocaleString('en-IN')}
                      </p>
                    </div>
                  )}
                  {verifyResult.ticketUsedAt && !verifyResult.ticket && (
                    <p className="mt-2 text-xs text-red-200">
                      Previously scanned at:{' '}
                      {new Date(verifyResult.ticketUsedAt).toLocaleString(
                        'en-IN'
                      )}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
