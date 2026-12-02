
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
} from 'lucide-react';
import api from '../services/api';

export default function Checkout() {
  const location = useLocation();
  const navigate = useNavigate();

  const { eventId, seatIds, selectedSeats } = location.state || {};

  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!eventId || !seatIds?.length) {
      setLoading(false);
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
  const totalAmount = ticketPrice * (seatIds?.length || 0);

  const handleCheckout = async () => {
    if (!event || !seatIds?.length || processing) return;

    setProcessing(true);
    setError('');

    try {
      // 1. Create booking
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

      // 2. Wait for asynchronous payment processing
      for (let attempt = 0; attempt < 30; attempt++) {
        await new Promise(resolve => setTimeout(resolve, 2000));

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

      // Payment is still being processed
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
      <div className="flex min-h-[60vh] items-center justify-center text-slate-300">
        <Loader2 className="mr-3 animate-spin" />
        Loading checkout...
      </div>
    );
  }

  if (!eventId || !seatIds?.length) {
    return (
      <section className="mx-auto max-w-2xl px-5 py-20 text-center">
        <AlertCircle size={40} className="mx-auto text-amber-400" />
        <h1 className="mt-4 text-2xl font-bold text-white">
          No booking details found
        </h1>
        <p className="mt-2 text-slate-400">
          Please select an event and seats first.
        </p>
        <Link
          to="/events"
          className="mt-6 inline-block rounded-xl bg-violet-600 px-6 py-3 text-white"
        >
          Explore Events
        </Link>
      </section>
    );
  }

  return (
    <section className="mx-auto min-h-[70vh] max-w-2xl px-5 py-16">
      <h1 className="text-3xl font-bold text-white">Checkout</h1>
      <p className="mt-3 text-slate-400">
        Review your booking before continuing.
      </p>

      <div className="mt-8 rounded-2xl border border-white/10 bg-white/3 p-8">
        <CreditCard size={32} className="text-violet-400" />

        <h2 className="mt-4 text-xl font-semibold text-white">
          {event?.title}
        </h2>

        <div className="mt-5 space-y-4 text-sm text-slate-300">
          <div className="flex items-center gap-3">
            <MapPin size={18} className="text-violet-400" />
            {event?.venue}, {event?.city}
          </div>

          <div className="flex items-center gap-3">
            <CalendarDays size={18} className="text-violet-400" />
            {event?.date
              ? new Date(event.date).toLocaleDateString()
              : 'Date unavailable'}
          </div>

          <div className="flex items-center gap-3">
            <Armchair size={18} className="text-violet-400" />
            Seats: {selectedSeats?.join(', ') || seatIds.length}
          </div>
        </div>

        <div className="my-6 border-t border-white/10" />

        <div className="space-y-3 text-sm">
          <div className="flex justify-between text-slate-400">
            <span>Ticket price</span>
            <span>₹{ticketPrice.toLocaleString('en-IN')}</span>
          </div>

          <div className="flex justify-between text-slate-400">
            <span>Number of seats</span>
            <span>{seatIds.length}</span>
          </div>

          <div className="flex justify-between border-t border-white/10 pt-4 text-lg font-bold text-white">
            <span>Total Amount</span>
            <span>₹{totalAmount.toLocaleString('en-IN')}</span>
          </div>
        </div>

        {error && (
          <div className="mt-5 rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400">
            {error}
          </div>
        )}

        <div className="mt-6 flex items-center gap-2 text-sm text-emerald-400">
          <ShieldCheck size={18} />
          Secure checkout
        </div>

        <button
          type="button"
          onClick={handleCheckout}
          disabled={processing || !event || ticketPrice < 0}
          className="mt-7 flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 p-3 font-semibold text-white hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {processing ? (
            <>
              <Loader2 size={18} className="animate-spin" />
              Processing Booking...
            </>
          ) : (
            `Confirm Booking · ₹${totalAmount.toLocaleString('en-IN')}`
          )}
        </button>

        <Link
          to="/events"
          className="mt-4 block text-center text-sm text-slate-400 hover:text-white"
        >
          Cancel and return to events
        </Link>
      </div>
    </section>
  );
}
