
import { useEffect, useState } from 'react';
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
};

export default function AdminDashboard() {
  const [form, setForm] = useState(initialForm);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const fetchEvents = async () => {
    try {
      setFetching(true);

      const response = await api.get('/events');

      setEvents(response.data.events || []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          'Unable to load events.'
      );
    } finally {
      setFetching(false);
    }
  };

  useEffect(() => {
    fetchEvents();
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

      // Create the event.
      const response = await api.post('/events', payload);

      const createdEvent = response.data.event;

      if (!createdEvent?._id) {
        throw new Error(
          'Event was created, but its ID was not returned.'
        );
      }

      setMessage('Event created successfully!');

      setForm(initialForm);

      // Automatically generate seats for the new event.
      try {
        await api.post('/seats', {
          eventId: createdEvent._id,
          totalSeats: payload.totalSeats,
        });

        setMessage(
          'Event created and ' +
          payload.totalSeats +
          ' seats generated successfully!'
        );
      } catch (seatError) {
        setError(
          'Event created, but seat generation failed: ' +
          (seatError.response?.data?.message ||
            seatError.message)
        );
      }

      await fetchEvents();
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

  return (
    <section className="mx-auto min-h-[70vh] max-w-6xl px-5 py-12">

      <p className="text-sm font-semibold uppercase tracking-widest text-violet-400">
        Management
      </p>

      <h1 className="mt-3 text-3xl font-bold text-white">
        Admin Dashboard
      </h1>

      <p className="mt-3 text-slate-400">
        Create events, set ticket prices and manage your events.
      </p>

      {/* Dashboard statistics */}
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-white/10 bg-white/3 p-6">
          <CalendarPlus className="text-violet-400" size={28} />

          <p className="mt-4 text-sm text-slate-400">
            Total Events
          </p>

          <h2 className="mt-1 text-3xl font-bold text-white">
            {events.length}
          </h2>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/3 p-6">
          <Ticket className="text-violet-400" size={28} />

          <p className="mt-4 text-sm text-slate-400">
            Total Seats
          </p>

          <h2 className="mt-1 text-3xl font-bold text-white">
            {events.reduce(
              (total, event) =>
                total + (Number(event.totalSeats) || 0),
              0
            )}
          </h2>
        </div>
      </div>

      {/* Create Event Form */}
      <div className="mt-10 rounded-2xl border border-white/10 bg-white/3 p-6 sm:p-8">

        <div className="flex items-center gap-3">
          <CalendarPlus className="text-violet-400" size={28} />

          <div>
            <h2 className="text-xl font-semibold text-white">
              Create New Event
            </h2>

            <p className="text-sm text-slate-400">
              Fill in the details to publish a new event.
            </p>
          </div>
        </div>

        {message && (
          <div className="mt-6 rounded-xl border border-emerald-400/20 bg-emerald-400/5 p-4 text-sm text-emerald-300">
            {message}
          </div>
        )}

        {error && (
          <div className="mt-4 rounded-xl border border-red-400/20 bg-red-400/5 p-4 text-sm text-red-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-8 space-y-5">

          <div>
            <label className="mb-2 block text-sm text-slate-300">
              Event Title
            </label>

            <input
              name="title"
              value={form.title}
              onChange={handleChange}
              required
              placeholder="Enter event title"
              className="w-full rounded-xl border border-white/10 bg-slate-900 px-4 py-3 text-white outline-none focus:border-violet-500"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm text-slate-300">
              Description
            </label>

            <textarea
              name="description"
              value={form.description}
              onChange={handleChange}
              required
              rows={4}
              placeholder="Describe your event..."
              className="w-full rounded-xl border border-white/10 bg-slate-900 px-4 py-3 text-white outline-none focus:border-violet-500"
            />
          </div>

          <div className="grid gap-5 sm:grid-cols-2">

            <div>
              <label className="mb-2 block text-sm text-slate-300">
                Venue
              </label>

              <input
                name="venue"
                value={form.venue}
                onChange={handleChange}
                required
                placeholder="Venue name"
                className="w-full rounded-xl border border-white/10 bg-slate-900 px-4 py-3 text-white outline-none focus:border-violet-500"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm text-slate-300">
                City
              </label>

              <input
                name="city"
                value={form.city}
                onChange={handleChange}
                required
                placeholder="City"
                className="w-full rounded-xl border border-white/10 bg-slate-900 px-4 py-3 text-white outline-none focus:border-violet-500"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm text-slate-300">
                Event Date
              </label>

              <input
                type="date"
                name="date"
                value={form.date}
                onChange={handleChange}
                min={new Date().toISOString().split('T')[0]}
                required
                className="w-full rounded-xl border border-white/10 bg-slate-900 px-4 py-3 text-white outline-none focus:border-violet-500"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm text-slate-300">
                Start Time
              </label>

              <input
                type="time"
                name="startTime"
                value={form.startTime}
                onChange={handleChange}
                required
                className="w-full rounded-xl border border-white/10 bg-slate-900 px-4 py-3 text-white outline-none focus:border-violet-500"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm text-slate-300">
                Total Seats
              </label>

              <input
                type="number"
                name="totalSeats"
                value={form.totalSeats}
                onChange={handleChange}
                min="1"
                step="1"
                required
                placeholder="e.g. 100"
                className="w-full rounded-xl border border-white/10 bg-slate-900 px-4 py-3 text-white outline-none focus:border-violet-500"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm text-slate-300">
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
                placeholder="e.g. 500"
                className="w-full rounded-xl border border-white/10 bg-slate-900 px-4 py-3 text-white outline-none focus:border-violet-500"
              />
            </div>

          </div>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-6 py-3 font-semibold text-white transition hover:bg-violet-500 disabled:opacity-50 sm:w-auto"
          >
            {loading ? (
              <Loader2 size={18} className="animate-spin" />
            ) : (
              <Plus size={18} />
            )}

            {loading ? 'Creating Event...' : 'Create Event'}
          </button>

        </form>
      </div>

      {/* Manage Events */}
      <div className="mt-10 rounded-2xl border border-white/10 bg-white/3 p-6 sm:p-8">

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Settings className="text-violet-400" size={27} />

            <div>
              <h2 className="text-xl font-semibold text-white">
                Manage Events
              </h2>

              <p className="text-sm text-slate-400">
                Events created in EventFlow.
              </p>
            </div>
          </div>

          <button
            onClick={fetchEvents}
            disabled={fetching}
            className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-4 py-2 text-sm text-white hover:bg-white/5"
          >
            <RefreshCw size={15} />
            Refresh
          </button>
        </div>

        {fetching ? (
          <div className="flex justify-center py-12">
            <Loader2 className="animate-spin text-violet-400" />
          </div>
        ) : events.length === 0 ? (
          <p className="py-10 text-center text-slate-400">
            No events created yet.
          </p>
        ) : (
          <div className="mt-6 space-y-4">
            {events.map((event) => (
              <div
                key={event._id}
                className="rounded-xl border border-white/10 bg-slate-900/50 p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">

                  <div>
                    <h3 className="font-semibold text-white">
                      {event.title}
                    </h3>

                    <p className="mt-2 flex items-center gap-2 text-sm text-slate-400">
                      <MapPin size={15} />
                      {event.venue}, {event.city}
                    </p>

                    <p className="mt-2 flex items-center gap-2 text-sm text-slate-400">
                      <CalendarDays size={15} />
                      {new Date(event.date).toLocaleDateString('en-IN')}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="flex items-center justify-end gap-1 font-semibold text-emerald-400">
                      <IndianRupee size={16} />
                      {event.ticketPrice ?? 'Not set'}
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      {event.totalSeats} seats
                    </p>
                  </div>

                </div>
              </div>
            ))}
          </div>
        )}
      </div>

    </section>
  );
}
