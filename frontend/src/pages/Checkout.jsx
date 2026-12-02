import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  CreditCard,
  ShieldCheck,
  CalendarDays,
  MapPin,
  Armchair,
  Loader2,
  AlertCircle,
  Clock,
  ArrowLeft,
} from 'lucide-react';
import api from '../services/api';

export default function Checkout() {
  const location = useLocation();
  const navigate = useNavigate();

  const { eventId, seatIds, selectedSeats, lockExpiresAt } = location.state || {};

  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(Boolean(eventId && seatIds?.length));
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(0);

  useEffect(() => {
    if (!lockExpiresAt) return;
    const update = () => {
      setSecondsLeft(
        Math.max(0, Math.floor((lockExpiresAt - Date.now()) / 1000))
      );
    };
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [lockExpiresAt]);

  useEffect(() => {
    if (!eventId || !seatIds?.length) {
      return;
    }

    let cancelled = false;

    const fetchEvent = async () => {
      try {
        const response = await api.get(`/events/${eventId}`);

        if (!cancelled) {
          setEvent(response.data.event);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err.response?.data?.message || 'Unable to load event details.'
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchEvent();

    return () => {
      cancelled = true;
    };
  }, [eventId, seatIds?.length]);

  const ticketPrice = Number(event?.ticketPrice || 0);
  const totalAmount =
    Math.round(ticketPrice * (seatIds?.length || 0) * 100) / 100;

  const handleCheckout = async () => {
    if (!event || !seatIds?.length || processing) return;

    setProcessing(true);
    setError('');

    try {
      const response = await api.post('/bookings', {
        eventId,
        seatIds,
        totalAmount,
      });

      const booking = response.data.booking;
      const bookingId = booking._id || booking.id;

      if (!bookingId) {
        throw new Error('Booking ID was not returned by the server.');
      }

      // Poll for asynchronous RabbitMQ payment result
      for (let attempt = 0; attempt < 25; attempt++) {
        await new Promise((resolve) => setTimeout(resolve, 1500));

        const statusResponse = await api.get(`/bookings/${bookingId}`);
        const updatedBooking = statusResponse.data.booking;

        if (
          updatedBooking.status === 'CONFIRMED' ||
          updatedBooking.status === 'PAYMENT_FAILED' ||
          updatedBooking.status === 'CANCELLED'
        ) {
          navigate(`/booking-result/${bookingId}`, {
            state: { booking: updatedBooking },
          });
          return;
        }
      }

      navigate(`/booking-result/${bookingId}`, {
        state: { booking: { ...booking, status: 'PENDING' } },
      });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          'Unable to process your booking. Please try again.'
      );
    } finally {
      setProcessing(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[65vh] items-center justify-center text-slate-300">
        <Loader2 className="mr-3 animate-spin text-violet-400" />
        Loading checkout...
      </div>
    );
  }

  if (!eventId || !seatIds?.length) {
    return (
      <section className="mx-auto max-w-2xl px-5 py-20 text-center">
        <AlertCircle size={42} className="mx-auto text-amber-400" />
        <h1 className="mt-4 text-2xl font-bold text-white">
          No booking details found
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          Please select an event and seats first.
        </p>
        <Link
          to="/events"
          className="mt-6 inline-block rounded-xl bg-violet-600 px-6 py-3 text-sm font-semibold text-white hover:bg-violet-500"
        >
          Explore Events
        </Link>
      </section>
    );
  }

  const timerDisplay = `${String(Math.floor(secondsLeft / 60)).padStart(
    2,
    '0'
  )}:${String(secondsLeft % 60).padStart(2, '0')}`;

  return (
    <section className="mx-auto min-h-[75vh] max-w-2xl px-5 py-12">
      <Link
        to={`/seats/${eventId}`}
        className="inline-flex items-center gap-2 text-sm font-medium text-slate-400 transition hover:text-white"
      >
        <ArrowLeft size={17} />
        Back to seat selection
      </Link>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold text-white">Checkout</h1>
          <p className="mt-1 text-sm text-slate-400">
            Review your order and confirm payment.
          </p>
        </div>

        {lockExpiresAt && (
          <div
            className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold ${
              secondsLeft > 0
                ? 'border-amber-400/30 bg-amber-500/10 text-amber-300'
                : 'border-red-400/30 bg-red-500/10 text-red-300'
            }`}
          >
            <Clock size={14} />
            {secondsLeft > 0 ? `Hold: ${timerDisplay}` : 'Seat hold expired'}
          </div>
        )}
      </div>

      <div className="mt-7 rounded-3xl border border-white/10 bg-[#0d1220] p-6 sm:p-8">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-500/15 text-violet-400">
            <CreditCard size={22} />
          </div>
          <div>
            <p className="text-xs uppercase tracking-wider text-slate-400">
              Order Summary
            </p>
            <h2 className="text-lg font-bold text-white">{event?.title}</h2>
          </div>
        </div>

        <div className="mt-6 space-y-3.5 rounded-2xl border border-white/10 bg-[#080b14] p-4 text-sm text-slate-300">
          <div className="flex items-center gap-3">
            <MapPin size={16} className="shrink-0 text-rose-400" />
            <span>
              {event?.venue}, {event?.city}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <CalendarDays size={16} className="shrink-0 text-violet-400" />
            <span>
              {event?.date
                ? new Date(event.date).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })
                : 'Date unavailable'}
              {event?.startTime ? ` • ${event.startTime}` : ''}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <Armchair size={16} className="shrink-0 text-emerald-400" />
            <span>
              Seats:{' '}
              <strong className="text-white">
                {selectedSeats?.join(', ') || `${seatIds.length} seat(s)`}
              </strong>
            </span>
          </div>
        </div>

        <div className="mt-6 space-y-3 text-sm">
          <div className="flex justify-between text-slate-400">
            <span>Ticket price</span>
            <span>₹{ticketPrice.toLocaleString('en-IN')}</span>
          </div>

          <div className="flex justify-between text-slate-400">
            <span>Quantity</span>
            <span>{seatIds.length} seat(s)</span>
          </div>

          <div className="flex justify-between border-t border-white/10 pt-4 text-lg font-bold text-white">
            <span>Total Payable</span>
            <span className="text-emerald-400">
              ₹{totalAmount.toLocaleString('en-IN')}
            </span>
          </div>
        </div>

        {error && (
          <div className="mt-5 rounded-xl border border-red-500/25 bg-red-500/10 p-3.5 text-sm text-red-300">
            {error}
          </div>
        )}

        <div className="mt-6 flex items-center gap-2 text-xs text-emerald-400">
          <ShieldCheck size={16} />
          Server-verified pricing &amp; asynchronous RabbitMQ payment processing
        </div>

        <button
          type="button"
          onClick={handleCheckout}
          disabled={processing || !event || ticketPrice < 0}
          className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-rose-500 py-3.5 text-sm font-semibold text-white shadow-lg shadow-violet-600/25 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {processing ? (
            <>
              <Loader2 size={18} className="animate-spin" />
              Processing Payment...
            </>
          ) : (
            `Pay & Confirm · ₹${totalAmount.toLocaleString('en-IN')}`
          )}
        </button>

        <Link
          to="/events"
          className="mt-4 block text-center text-xs text-slate-400 hover:text-white"
        >
          Cancel and return to events
        </Link>
      </div>
    </section>
  );
}
