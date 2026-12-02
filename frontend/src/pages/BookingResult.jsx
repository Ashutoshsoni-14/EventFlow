
import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  CheckCircle2,
  XCircle,
  Clock3,
  ArrowRight,
  Loader2,
  Ticket,
  MapPin,
  CalendarDays,
  Armchair,
  Download,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import api from '../services/api';

export default function BookingResult() {
  const { bookingId } = useParams();

  const [booking, setBooking] = useState(null);
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    let timeoutId;

    const fetchBooking = async () => {
      try {
        const response = await api.get(`/bookings/${bookingId}`);

        if (cancelled) return;

        const currentBooking = response.data.booking;
        setBooking(currentBooking);
        setLoading(false);

        if (currentBooking.status === 'PENDING') {
          timeoutId = setTimeout(fetchBooking, 2000);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err.response?.data?.message ||
            'Unable to fetch booking details.'
          );
          setLoading(false);
        }
      }
    };

    fetchBooking();

    return () => {
      cancelled = true;
      clearTimeout(timeoutId);
    };
  }, [bookingId]);

  useEffect(() => {
    if (!booking?.eventId) return;

    let cancelled = false;

    api.get(`/events/${booking.eventId}`)
      .then(response => {
        if (!cancelled) {
          setEvent(response.data.event);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [booking?.eventId]);

  const downloadTicket = async () => {
    if (!booking || booking.status !== 'CONFIRMED') return;

    try {
      setDownloading(true);

      // QR code contains the unique booking ID
      const qrData = JSON.stringify({
        bookingId: booking._id,
        eventId: booking.eventId,
      });

      const qrImage = await QRCode.toDataURL(qrData, {
        width: 300,
        margin: 2,
        errorCorrectionLevel: 'H',
      });

      const pdf = new jsPDF();

      // Header
      pdf.setFillColor(25, 20, 50);
      pdf.rect(0, 0, 210, 38, 'F');

      pdf.setTextColor(255, 255, 255);
      pdf.setFontSize(24);
      pdf.setFont('helvetica', 'bold');
      pdf.text('EVENTFLOW', 20, 20);

      pdf.setFontSize(10);
      pdf.setFont('helvetica', 'normal');
      pdf.text('YOUR EVENT TICKET', 20, 29);

      // Confirmation
      pdf.setTextColor(20, 150, 90);
      pdf.setFontSize(15);
      pdf.setFont('helvetica', 'bold');
      pdf.text('BOOKING CONFIRMED', 20, 55);

      // Event details
      pdf.setTextColor(35, 35, 45);
      pdf.setFontSize(19);
      pdf.text(event?.title || 'Event', 20, 70);

      pdf.setFontSize(11);
      pdf.setFont('helvetica', 'normal');

      const venue = `${event?.venue || 'Unavailable'}, ${event?.city || ''}`;
      pdf.text(`Venue: ${venue}`, 20, 83);

      const eventDate = event?.date
        ? new Date(event.date).toLocaleDateString('en-IN')
        : 'Unavailable';

      pdf.text(`Date: ${eventDate}`, 20, 93);
      pdf.text(`Time: ${event?.startTime || 'Unavailable'}`, 20, 103);

      // Booking information
      pdf.setDrawColor(220, 220, 230);
      pdf.line(20, 113, 190, 113);

      pdf.setFont('helvetica', 'bold');
      pdf.text('BOOKING DETAILS', 20, 125);

      pdf.setFont('helvetica', 'normal');
      pdf.text(`Booking ID: ${booking._id}`, 20, 137);
      pdf.text(`Seats: ${(booking.seatIds || []).join(', ')}`, 20, 147);
      pdf.text(
        `Total Amount: Rs. ${Number(booking.totalAmount).toLocaleString('en-IN')}`,
        20,
        157
      );

      pdf.text(`Status: ${booking.status}`, 20, 167);

      // QR Code
      pdf.addImage(qrImage, 'PNG', 137, 180, 45, 45);

      pdf.setFontSize(9);
      pdf.text('Scan QR code for ticket verification', 105, 233, {
        maxWidth: 90,
        align: 'center',
      });

      // Footer
      pdf.setDrawColor(220, 220, 230);
      pdf.line(20, 245, 190, 245);

      pdf.setFontSize(9);
      pdf.setTextColor(110, 110, 120);
      pdf.text(
        'Thank you for booking with EventFlow!',
        105,
        257,
        { align: 'center' }
      );

      pdf.save(`EventFlow-Ticket-${booking._id}.pdf`);

    } catch (err) {
      console.error('Ticket generation error:', err);
      setError('Unable to generate ticket. Please try again.');
    } finally {
      setDownloading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center text-slate-300">
        <Loader2 className="mr-3 animate-spin" />
        Loading booking status...
      </div>
    );
  }

  if (error && !booking) {
    return (
      <section className="mx-auto max-w-2xl px-5 py-20 text-center">
        <XCircle size={45} className="mx-auto text-red-400" />
        <h1 className="mt-5 text-2xl font-bold text-white">
          Unable to load booking
        </h1>
        <p className="mt-3 text-slate-400">{error}</p>
        <Link to="/my-bookings" className="mt-6 inline-block rounded-xl bg-violet-600 px-5 py-3 text-white">
          My Bookings
        </Link>
      </section>
    );
  }

  const confirmed = booking?.status === 'CONFIRMED';
  const failed = ['PAYMENT_FAILED', 'CANCELLED'].includes(booking?.status);
  const pending = booking?.status === 'PENDING';

  return (
    <section className="mx-auto min-h-[70vh] max-w-2xl px-5 py-16">
      <div className="rounded-2xl border border-white/10 bg-white/3 p-8 text-center">

        {confirmed ? (
          <CheckCircle2 size={55} className="mx-auto text-emerald-400" />
        ) : failed ? (
          <XCircle size={55} className="mx-auto text-red-400" />
        ) : (
          <Clock3 size={55} className="mx-auto text-amber-400" />
        )}

        <h1 className="mt-5 text-3xl font-bold text-white">
          {confirmed
            ? 'Booking Confirmed!'
            : failed
              ? 'Payment Failed'
              : 'Payment Processing'}
        </h1>

        <p className="mt-3 text-slate-400">
          {confirmed
            ? 'Your tickets have been successfully booked.'
            : failed
              ? 'Your payment could not be completed.'
              : 'Your booking is being processed.'}
        </p>

        <div className="mt-8 rounded-xl border border-white/10 p-5 text-left">
          <h2 className="mb-5 font-semibold text-white">
            Booking Details
          </h2>

          <div className="space-y-4 text-sm">

            <div className="flex justify-between gap-4">
              <span className="text-slate-400">Event</span>
              <span className="text-right text-white">
                {event?.title || 'Event'}
              </span>
            </div>

            <div className="flex justify-between gap-4">
              <span className="text-slate-400">Venue</span>
              <span className="text-right text-white">
                {event?.venue || 'Unavailable'}
              </span>
            </div>

            <div className="flex justify-between gap-4">
              <span className="text-slate-400">Event Date</span>
              <span className="text-right text-white">
                {event?.date
                  ? new Date(event.date).toLocaleDateString('en-IN')
                  : 'Unavailable'}
              </span>
            </div>

            <div className="flex justify-between gap-4">
              <span className="text-slate-400">Seats</span>
              <span className="text-right text-white">
                {booking.seatIds?.length || 0}
              </span>
            </div>

            <div className="flex justify-between gap-4">
              <span className="text-slate-400">Total Amount</span>
              <span className="text-right text-white">
                ₹{Number(booking.totalAmount).toLocaleString('en-IN')}
              </span>
            </div>

            <div className="flex justify-between gap-4">
              <span className="text-slate-400">Status</span>
              <span className={confirmed ? 'text-emerald-400' : failed ? 'text-red-400' : 'text-amber-400'}>
                {booking.status}
              </span>
            </div>

            <div className="flex justify-between gap-4">
              <span className="text-slate-400">Booking ID</span>
              <span className="break-all text-right text-white">
                {booking._id}
              </span>
            </div>
          </div>
        </div>

        {pending && (
          <p className="mt-5 flex items-center justify-center gap-2 text-sm text-amber-400">
            <Loader2 size={16} className="animate-spin" />
            Waiting for payment confirmation...
          </p>
        )}

        {error && (
          <p className="mt-4 text-sm text-red-400">{error}</p>
        )}

        {confirmed && (
          <button
            onClick={downloadTicket}
            disabled={downloading}
            className="mt-7 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 p-3 font-semibold text-white hover:bg-emerald-500 disabled:opacity-60"
          >
            {downloading ? (
              <>
                <Loader2 size={18} className="animate-spin" />
                Generating Ticket...
              </>
            ) : (
              <>
                <Download size={19} />
                Download PDF Ticket
              </>
            )}
          </button>
        )}

        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Link
            to="/my-bookings"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3 font-semibold text-white hover:bg-violet-500"
          >
            <Ticket size={18} />
            My Bookings
            <ArrowRight size={17} />
          </Link>

          <Link
            to="/events"
            className="rounded-xl border border-white/10 px-5 py-3 text-slate-300 hover:bg-white/5"
          >
            Explore Events
          </Link>
        </div>
      </div>
    </section>
  );
}
