
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Ticket,
  CalendarDays,
  Armchair,
  IndianRupee,
  Loader2,
  AlertCircle,
  MapPin,
} from 'lucide-react';
import api from '../services/api';

export default function MyBookings() {
  const [bookings, setBookings] = useState([]);
  const [events, setEvents] = useState({});
  const [seatNumbers, setSeatNumbers] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;

    const fetchData = async () => {
      try {
        setLoading(true);
        setError('');

        // Fetch bookings and events
        const [bookingResponse, eventResponse] = await Promise.all([
          api.get('/bookings/my'),
          api.get('/events'),
        ]);

        if (cancelled) return;

        const bookingList = bookingResponse.data.bookings || [];
        const eventList = eventResponse.data.events || [];

        setBookings(bookingList);

        // Create event lookup map
        const eventMap = {};

        eventList.forEach((event) => {
          eventMap[event._id] = event;
        });

        setEvents(eventMap);

        // Get unique event IDs from bookings
        const eventIds = [
          ...new Set(bookingList.map((booking) => booking.eventId)),
        ];

        // Fetch seats for each event
        const seatResponses = await Promise.all(
          eventIds.map((eventId) =>
            api.get(`/seats/event/${eventId}`)
          )
        );

        if (cancelled) return;

        // Create seat ID -> seat number lookup map
        const seatMap = {};

        seatResponses.forEach((response) => {
          const seats = response.data.seats || [];

          seats.forEach((seat) => {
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

  const getStatusStyle = (status) => {
    switch (status) {
      case 'CONFIRMED':
        return 'bg-emerald-500/10 text-emerald-400';

      case 'PENDING':
        return 'bg-amber-500/10 text-amber-400';

      case 'PAYMENT_FAILED':
      case 'CANCELLED':
        return 'bg-red-500/10 text-red-400';

      default:
        return 'bg-slate-500/10 text-slate-400';
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-slate-300">
        <Loader2 className="mr-3 animate-spin" />
        Loading your bookings...
      </div>
    );
  }

  return (
    <section className="mx-auto min-h-[70vh] max-w-5xl px-5 py-16">

      {/* Page Header */}
      <h1 className="text-3xl font-bold text-white">
        My Bookings
      </h1>

      <p className="mt-3 text-slate-400">
        Manage your event reservations.
      </p>

      {/* Error Message */}
      {error && (
        <div className="mt-8 flex items-center gap-3 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-red-400">
          <AlertCircle size={20} />
          {error}
        </div>
      )}

      {/* Empty State */}
      {!error && bookings.length === 0 && (
        <div className="mt-8 rounded-2xl border border-white/10 bg-white/3 p-10 text-center">
          <Ticket
            size={40}
            className="mx-auto text-violet-400"
          />

          <h2 className="mt-4 text-xl font-semibold text-white">
            No bookings yet
          </h2>

          <p className="mt-2 text-slate-400">
            Your reservations will appear here.
          </p>

          <Link
            to="/events"
            className="mt-6 inline-block rounded-xl bg-violet-600 px-5 py-3 font-semibold text-white hover:bg-violet-500"
          >
            Explore Events
          </Link>
        </div>
      )}

      {/* Booking Cards */}
      <div className="mt-8 space-y-5">
        {bookings.map((booking) => {
          const event = events[booking.eventId];

          const readableSeats = (booking.seatIds || []).map(
            (id) => seatNumbers[id] || 'Seat unavailable'
          );

          return (
            <div
              key={booking._id}
              className="rounded-2xl border border-white/10 bg-white/3 p-6"
            >

              {/* Event Title and Status */}
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-slate-500">
                    Event
                  </p>

                  <h2 className="mt-1 text-xl font-bold text-white">
                    {event?.title || 'Event details unavailable'}
                  </h2>
                </div>

                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${getStatusStyle(
                    booking.status
                  )}`}
                >
                  {booking.status}
                </span>
              </div>

              {/* Booking Information */}
              <div className="mt-6 grid gap-6 sm:grid-cols-2">

                {/* Venue */}
                <div className="flex items-center gap-3">
                  <MapPin className="shrink-0 text-violet-400" />

                  <div>
                    <p className="text-xs text-slate-500">
                      Venue
                    </p>

                    <p className="text-sm text-white">
                      {event?.venue || 'Unavailable'}
                    </p>

                    <p className="text-xs text-slate-400">
                      {event?.city || ''}
                    </p>
                  </div>
                </div>

                {/* Event Date */}
                <div className="flex items-center gap-3">
                  <CalendarDays className="shrink-0 text-violet-400" />

                  <div>
                    <p className="text-xs text-slate-500">
                      Event Date
                    </p>

                    <p className="text-sm text-white">
                      {event?.date
                        ? new Date(event.date).toLocaleDateString('en-IN')
                        : 'Unavailable'}
                    </p>
                  </div>
                </div>

                {/* Seats */}
                <div className="flex items-center gap-3">
                  <Armchair className="shrink-0 text-violet-400" />

                  <div className="min-w-0">
                    <p className="text-xs text-slate-500">
                      Selected Seats
                    </p>

                    <p className="wrap-break-word text-sm text-white">
                      {readableSeats.length
                        ? readableSeats.join(', ')
                        : 'Unavailable'}
                    </p>
                  </div>
                </div>

                {/* Amount */}
                <div className="flex items-center gap-3">
                  <IndianRupee className="shrink-0 text-violet-400" />

                  <div>
                    <p className="text-xs text-slate-500">
                      Total Amount
                    </p>

                    <p className="text-sm font-semibold text-white">
                      ₹{Number(booking.totalAmount).toLocaleString('en-IN')}
                    </p>
                  </div>
                </div>

              </div>

              {/* Booking Footer */}
              <div className="mt-6 border-t border-white/10 pt-4">

                <p className="break-all text-xs text-slate-500">
                  Booking ID: {booking._id}
                </p>

                <p className="mt-2 text-xs text-slate-500">
                  Booked on:{' '}
                  {booking.createdAt
                    ? new Date(booking.createdAt).toLocaleDateString('en-IN')
                    : 'Unavailable'}
                </p>

              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
