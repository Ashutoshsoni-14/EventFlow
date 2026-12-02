import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Ticket,
  CalendarDays,
  Armchair,
  IndianRupee,
  AlertCircle,
  MapPin,
  QrCode,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react';
import api from '../services/api';

export default function MyBookings() {
  const [bookings, setBookings] = useState([]);
  const [events, setEvents] = useState({});
  const [seatNumbers, setSeatNumbers] = useState({});
  const [filter, setFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;

    const fetchData = async () => {
      try {
        setLoading(true);
        setError('');

        const [bookingResponse, eventResponse] = await Promise.all([
          api.get('/bookings/my'),
          api.get('/events'),
        ]);

        if (cancelled) return;

        const bookingList = bookingResponse.data.bookings || [];
        const eventList = eventResponse.data.events || [];

        setBookings(bookingList);

        const eventMap = {};
        eventList.forEach((event) => {
          eventMap[event._id] = event;
        });
        setEvents(eventMap);

        const eventIds = [...new Set(bookingList.map((b) => b.eventId))];

        const seatResponses = await Promise.all(
          eventIds.map((eventId) =>
            api
              .get(`/seats/event/${eventId}`)
              .catch(() => ({ data: { seats: [] } }))
          )
        );

        if (cancelled) return;

        const seatMap = {};
        seatResponses.forEach((response) => {
          (response.data.seats || []).forEach((seat) => {
            seatMap[seat._id] = seat.seatNumber;
          });
        });

        setSeatNumbers(seatMap);
      } catch (err) {
        if (!cancelled) {
          setError(
            err.response?.data?.message ||
              'Unable to load your bookings. Please try again.'
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchData();

    return () => {
      cancelled = true;
    };
  }, []);

  const filteredBookings = useMemo(() => {
    if (filter === 'ALL') return bookings;
    if (filter === 'FAILED') {
      return bookings.filter((b) =>
        ['PAYMENT_FAILED', 'CANCELLED'].includes(b.status)
      );
    }
    return bookings.filter((b) => b.status === filter);
  }, [bookings, filter]);

  const getStatusStyle = (status) => {
    switch (status) {
      case 'CONFIRMED':
        return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300';
      case 'PENDING':
        return 'border-amber-500/30 bg-amber-500/10 text-amber-300';
      case 'PAYMENT_FAILED':
      case 'CANCELLED':
        return 'border-red-500/30 bg-red-500/10 text-red-300';
      default:
        return 'border-slate-500/30 bg-slate-500/10 text-slate-300';
    }
  };

  if (loading) {
    return (
      <section className="mx-auto max-w-5xl px-5 py-14">
        <div className="h-9 w-48 animate-pulse rounded bg-white/10" />
        <div className="mt-8 space-y-5">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-48 animate-pulse rounded-2xl border border-white/10 bg-white/5"
            />
          ))}
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto min-h-[75vh] max-w-5xl px-5 py-12 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-violet-400">
            Tickets &amp; History
          </p>
          <h1 className="mt-2 text-3xl font-bold text-white">My Bookings</h1>
          <p className="mt-1 text-sm text-slate-400">
            Access your QR passes and track reservation statuses.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { key: 'ALL', label: 'All' },
            { key: 'CONFIRMED', label: 'Confirmed' },
            { key: 'PENDING', label: 'Pending' },
            { key: 'FAILED', label: 'Failed' },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setFilter(tab.key)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                filter === tab.key
                  ? 'bg-violet-600 text-white'
                  : 'border border-white/10 bg-white/5 text-slate-300 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="mt-8 flex items-center gap-3 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-300">
          <AlertCircle size={19} />
          {error}
        </div>
      )}

      {!error && filteredBookings.length === 0 && (
        <div className="mt-8 rounded-2xl border border-white/10 bg-[#0d1220] p-12 text-center">
          <Ticket size={40} className="mx-auto text-violet-400" />
          <h2 className="mt-4 text-xl font-semibold text-white">
            {bookings.length === 0
              ? 'No bookings yet'
              : 'No bookings match this filter'}
          </h2>
          <p className="mt-2 text-sm text-slate-400">
            {bookings.length === 0
              ? 'Your event tickets and reservations will appear here.'
              : 'Try switching to "All" to view your other bookings.'}
          </p>
          <Link
            to="/events"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white hover:bg-violet-500"
          >
            Explore Events <ArrowRight size={16} />
          </Link>
        </div>
      )}

      <div className="mt-8 space-y-5">
        {filteredBookings.map((booking) => {
          const event = events[booking.eventId];
          const readableSeats = (booking.seatIds || []).map(
            (id) => seatNumbers[id] || id
          );

          return (
            <div
              key={booking._id}
              className="rounded-2xl border border-white/10 bg-[#0d1220] p-6 transition hover:border-white/20"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-slate-500">Event</p>
                  <h2 className="mt-1 text-xl font-bold text-white">
                    {event?.title || 'Event details unavailable'}
                  </h2>
                </div>

                <div className="flex items-center gap-2">
                  {booking.ticketUsed && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1 text-xs font-semibold text-sky-300">
                      <CheckCircle2 size={12} />
                      Checked In
                    </span>
                  )}
                  <span
                    className={`rounded-full border px-3 py-1 text-xs font-semibold ${getStatusStyle(
                      booking.status
                    )}`}
                  >
                    {booking.status}
                  </span>
                </div>
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="flex items-start gap-2.5">
                  <MapPin size={17} className="mt-0.5 shrink-0 text-rose-400" />
                  <div>
                    <p className="text-xs text-slate-500">Venue</p>
                    <p className="text-sm text-white">
                      {event?.venue || 'Unavailable'}
                    </p>
                    <p className="text-xs text-slate-400">{event?.city || ''}</p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <CalendarDays
                    size={17}
                    className="mt-0.5 shrink-0 text-violet-400"
                  />
                  <div>
                    <p className="text-xs text-slate-500">Event Date</p>
                    <p className="text-sm text-white">
                      {event?.date
                        ? new Date(event.date).toLocaleDateString('en-IN')
                        : 'Unavailable'}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <Armchair
                    size={17}
                    className="mt-0.5 shrink-0 text-violet-400"
                  />
                  <div className="min-w-0">
                    <p className="text-xs text-slate-500">Seats</p>
                    <p className="break-words text-sm font-medium text-white">
                      {readableSeats.length
                        ? readableSeats.join(', ')
                        : 'Unavailable'}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <IndianRupee
                    size={17}
                    className="mt-0.5 shrink-0 text-emerald-400"
                  />
                  <div>
                    <p className="text-xs text-slate-500">Total Amount</p>
                    <p className="text-sm font-semibold text-white">
                      ₹{Number(booking.totalAmount).toLocaleString('en-IN')}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
                <div className="text-xs text-slate-500">
                  <span className="font-mono">ID: {booking._id}</span>
                  {booking.createdAt && (
                    <span className="ml-3">
                      • Booked{' '}
                      {new Date(booking.createdAt).toLocaleDateString('en-IN')}
                    </span>
                  )}
                </div>

                <Link
                  to={`/booking-result/${booking._id}`}
                  className="inline-flex items-center gap-2 rounded-xl border border-violet-500/30 bg-violet-500/10 px-4 py-2 text-xs font-semibold text-violet-200 transition hover:bg-violet-500/20"
                >
                  <QrCode size={15} />
                  {booking.status === 'CONFIRMED'
                    ? 'View Ticket & QR'
                    : 'View Status'}
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
