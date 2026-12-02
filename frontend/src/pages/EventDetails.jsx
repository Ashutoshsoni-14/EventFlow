import { useCallback, useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  CalendarDays,
  MapPin,
  ArrowLeft,
  Clock,
  Ticket,
  RefreshCw,
  IndianRupee,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react';
import api from '../services/api';

export default function EventDetails() {
  const { eventId } = useParams();

  const [event, setEvent] = useState(null);
  const [seatStats, setSeatStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadEventData = useCallback(async () => {
    const [eventRes, seatRes] = await Promise.all([
      api.get(`/events/${eventId}`),
      api.get(`/seats/event/${eventId}`).catch(() => null),
    ]);

    const data = eventRes.data;
    const eventData = data.event ?? data.data ?? data;

    let stats = null;
    if (seatRes?.data?.seats) {
      const seats = seatRes.data.seats;
      const available = seats.filter((s) => s.status === 'AVAILABLE').length;
      const booked = seats.filter((s) => s.status === 'BOOKED').length;
      stats = { total: seats.length, available, booked };
    }

    return { eventData, stats };
  }, [eventId]);

  const fetchEvent = async () => {
    try {
      setLoading(true);
      setError('');
      const { eventData, stats } = await loadEventData();
      setEvent(eventData);
      setSeatStats(stats);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          'Unable to load event details. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    loadEventData()
      .then(({ eventData, stats }) => {
        if (cancelled) return;
        setEvent(eventData);
        setSeatStats(stats);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err.response?.data?.message ||
              'Unable to load event details. Please try again.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [loadEventData]);

  const formatDate = (date) => {
    if (!date) return 'Date to be announced';
    const parsedDate = new Date(date);
    if (Number.isNaN(parsedDate.getTime())) return date;
    return parsedDate.toLocaleDateString('en-IN', {
      weekday: 'short',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  };

  const isCancelled = event?.status === 'CANCELLED';
  const isSoldOut = seatStats && seatStats.total > 0 && seatStats.available === 0;

  return (
    <section className="mx-auto min-h-[75vh] max-w-5xl px-5 py-12 lg:px-8">
      <Link
        to="/events"
        className="inline-flex items-center gap-2 text-sm font-medium text-slate-400 transition hover:text-white"
      >
        <ArrowLeft size={17} />
        Back to events
      </Link>

      {loading ? (
        <div className="mt-8 animate-pulse space-y-6 rounded-2xl border border-white/10 bg-white/5 p-8">
          <div className="h-6 w-32 rounded-full bg-white/10" />
          <div className="h-10 w-2/3 rounded bg-white/10" />
          <div className="h-24 w-full rounded bg-white/10" />
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="h-20 rounded-xl bg-white/10" />
            <div className="h-20 rounded-xl bg-white/10" />
          </div>
        </div>
      ) : error ? (
        <div className="mt-8 rounded-2xl border border-red-400/20 bg-red-400/5 p-8">
          <h1 className="text-2xl font-bold text-white">
            Could not load event
          </h1>
          <p className="mt-3 text-sm text-red-300">{error}</p>

          <button
            onClick={fetchEvent}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-500"
          >
            <RefreshCw size={15} />
            Try again
          </button>
        </div>
      ) : !event || !(event._id || event.id || eventId) ? (
        <div className="mt-8 rounded-2xl border border-white/10 bg-white/3 p-8">
          <h1 className="text-2xl font-bold text-white">Event not found</h1>
          <p className="mt-3 text-slate-400">
            This event may no longer be available.
          </p>
        </div>
      ) : (
        <div className="mt-8 overflow-hidden rounded-3xl border border-white/10 bg-[#0d1220]">
          {/* Banner Header */}
          <div className="bg-gradient-to-br from-violet-600/30 via-fuchsia-600/15 to-[#0d1220] p-6 sm:p-10">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="rounded-full border border-violet-400/30 bg-violet-500/15 px-3.5 py-1 text-xs font-semibold text-violet-200">
                {event.category || 'General'}
              </span>
              {isCancelled ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-red-400/30 bg-red-500/20 px-3.5 py-1 text-xs font-semibold text-red-300">
                  <AlertTriangle size={13} />
                  Event Cancelled
                </span>
              ) : isSoldOut ? (
                <span className="rounded-full border border-amber-400/30 bg-amber-500/20 px-3.5 py-1 text-xs font-semibold text-amber-300">
                  Sold Out
                </span>
              ) : (
                <span className="rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3.5 py-1 text-xs font-semibold text-emerald-300">
                  Booking Open
                </span>
              )}
            </div>

            <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
              {event.title || 'Untitled event'}
            </h1>

            <p className="mt-4 max-w-3xl text-base leading-7 text-slate-300">
              {event.description || 'No description available for this event.'}
            </p>
          </div>

          {/* Info Grid + CTA */}
          <div className="p-6 sm:p-10">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-white/10 bg-[#080b14] p-4">
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <CalendarDays size={15} className="text-violet-400" />
                  Date
                </div>
                <p className="mt-2 text-sm font-semibold text-white">
                  {formatDate(event.date)}
                </p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#080b14] p-4">
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <Clock size={15} className="text-violet-400" />
                  Start Time
                </div>
                <p className="mt-2 text-sm font-semibold text-white">
                  {event.startTime || 'To be announced'}
                </p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#080b14] p-4">
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <MapPin size={15} className="text-rose-400" />
                  Venue
                </div>
                <p className="mt-2 text-sm font-semibold text-white">
                  {[event.venue, event.city].filter(Boolean).join(', ') ||
                    'To be announced'}
                </p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#080b14] p-4">
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <Ticket size={15} className="text-emerald-400" />
                  Availability
                </div>
                <p className="mt-2 text-sm font-semibold text-white">
                  {seatStats
                    ? `${seatStats.available} / ${seatStats.total} seats available`
                    : `${event.totalSeats ?? 0} total seats`}
                </p>
              </div>
            </div>

            {/* Bottom Action Bar */}
            <div className="mt-8 flex flex-wrap items-center justify-between gap-5 rounded-2xl border border-white/10 bg-[#080b14] p-5 sm:p-6">
              <div>
                <p className="text-xs uppercase tracking-wider text-slate-400">
                  Ticket Price
                </p>
                <p className="mt-1 flex items-center gap-1 text-2xl font-bold text-white">
                  <IndianRupee size={20} className="text-emerald-400" />
                  {Number(event.ticketPrice || 0).toLocaleString('en-IN')}
                  <span className="text-xs font-normal text-slate-400">
                    / seat
                  </span>
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-400">
                  <ShieldCheck size={14} className="text-emerald-400" />
                  5-minute seat lock &amp; instant QR pass
                </p>
              </div>

              {isCancelled || isSoldOut ? (
                <button
                  disabled
                  className="inline-flex cursor-not-allowed items-center justify-center gap-2 rounded-xl bg-slate-800 px-7 py-3.5 text-sm font-semibold text-slate-400"
                >
                  <Ticket size={18} />
                  {isCancelled ? 'Event Cancelled' : 'Sold Out'}
                </button>
              ) : (
                <Link
                  to={`/seats/${event._id || event.id || eventId}`}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-rose-500 px-7 py-3.5 text-sm font-semibold text-white shadow-lg shadow-violet-600/25 transition hover:brightness-110"
                >
                  <Ticket size={18} />
                  Select Seats
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
