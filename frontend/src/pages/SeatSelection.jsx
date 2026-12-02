import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Armchair,
  RefreshCw,
  Loader2,
  Ticket,
  CheckCircle2,
  Clock,
  IndianRupee,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function SeatSelection() {
  const { eventId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [event, setEvent] = useState(null);
  const [seats, setSeats] = useState([]);
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [lockExpiresAt, setLockExpiresAt] = useState(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [loading, setLoading] = useState(true);
  const [lockingSeat, setLockingSeat] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const loadSeatsData = useCallback(async () => {
    const [seatRes, eventRes] = await Promise.all([
      api.get(`/seats/event/${eventId}`),
      api.get(`/events/${eventId}`).catch(() => null),
    ]);

    const loadedSeats = seatRes.data.seats || [];
    const now = Date.now();
    const myLocked = loadedSeats.filter(
      (s) =>
        s.status === 'LOCKED' &&
        s.lockedBy === user?.id &&
        s.lockedUntil &&
        new Date(s.lockedUntil).getTime() > now
    );

    const earliest =
      myLocked.length > 0
        ? Math.min(...myLocked.map((s) => new Date(s.lockedUntil).getTime()))
        : null;

    return {
      loadedSeats,
      loadedEvent: eventRes?.data?.event || null,
      myLocked,
      earliest,
    };
  }, [eventId, user?.id]);

  const fetchSeats = useCallback(async () => {
    try {
      setLoading(true);
      setError('');

      const { loadedSeats, loadedEvent, myLocked, earliest } =
        await loadSeatsData();
      setSeats(loadedSeats);
      if (loadedEvent) setEvent(loadedEvent);
      setSelectedSeats(myLocked);
      setLockExpiresAt(earliest);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load seats.');
    } finally {
      setLoading(false);
    }
  }, [loadSeatsData]);

  useEffect(() => {
    let cancelled = false;
    loadSeatsData()
      .then(({ loadedSeats, loadedEvent, myLocked, earliest }) => {
        if (cancelled) return;
        setSeats(loadedSeats);
        if (loadedEvent) setEvent(loadedEvent);
        setSelectedSeats(myLocked);
        setLockExpiresAt(earliest);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.response?.data?.message || 'Unable to load seats.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [loadSeatsData]);

  // Live lock countdown timer
  useEffect(() => {
    if (!lockExpiresAt || selectedSeats.length === 0) {
      return;
    }

    const updateTimer = () => {
      const remaining = Math.max(
        0,
        Math.floor((lockExpiresAt - Date.now()) / 1000)
      );
      setSecondsLeft(remaining);
      if (remaining === 0) {
        fetchSeats();
      }
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [lockExpiresAt, selectedSeats.length, fetchSeats]);

  const handleSeatClick = async (seat) => {
    if (lockingSeat || submitting) return;

    const isSelected = selectedSeats.some((item) => item._id === seat._id);

    setLockingSeat(seat._id);
    setError('');

    try {
      if (isSelected) {
        await api.delete(`/seats/${seat._id}/lock`);

        const nextSelected = selectedSeats.filter(
          (item) => item._id !== seat._id
        );
        setSelectedSeats(nextSelected);

        setSeats((previous) =>
          previous.map((item) =>
            item._id === seat._id
              ? { ...item, status: 'AVAILABLE', lockedBy: null, lockedUntil: null }
              : item
          )
        );

        if (nextSelected.length === 0) {
          setLockExpiresAt(null);
        }
      } else {
        if (seat.status !== 'AVAILABLE') return;

        const res = await api.post(`/seats/${seat._id}/lock`);
        const lockedUntil = res.data?.lockedUntil;

        const updatedSeat = {
          ...seat,
          status: 'LOCKED',
          lockedBy: user?.id,
          lockedUntil,
        };

        setSeats((previous) =>
          previous.map((item) => (item._id === seat._id ? updatedSeat : item))
        );

        setSelectedSeats((previous) => [...previous, updatedSeat]);
        if (lockedUntil) {
          const expiresMs = new Date(lockedUntil).getTime();
          setLockExpiresAt((prev) => (prev ? Math.min(prev, expiresMs) : expiresMs));
        }
      }
    } catch (err) {
      setError(
        err.response?.data?.message || 'Unable to update seat selection.'
      );
      await fetchSeats();
    } finally {
      setLockingSeat(null);
    }
  };

  const handleContinue = async () => {
    if (selectedSeats.length === 0) {
      setError('Please select at least one seat.');
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      const seatIds = selectedSeats.map((seat) => seat._id);

      await api.post('/seats/verify', { seatIds, eventId });

      navigate('/checkout', {
        state: {
          eventId,
          seatIds,
          selectedSeats: selectedSeats.map((seat) => seat.seatNumber),
          lockExpiresAt,
        },
      });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          'Seat verification failed. Please try again.'
      );

      await fetchSeats();
    } finally {
      setSubmitting(false);
    }
  };

  const getSeatStyle = (seat) => {
    if (selectedSeats.some((item) => item._id === seat._id)) {
      return 'border-violet-400 bg-violet-600 text-white shadow-lg shadow-violet-500/30 scale-105';
    }

    if (seat.status === 'BOOKED') {
      return 'cursor-not-allowed border-red-500/20 bg-red-500/10 text-red-400/70 opacity-45';
    }

    if (seat.status === 'LOCKED') {
      return 'cursor-not-allowed border-amber-500/25 bg-amber-500/10 text-amber-400';
    }

    return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:border-emerald-400 hover:bg-emerald-500/25';
  };

  // Chunk seats into rows of 10 for a clean theater layout
  const seatRows = useMemo(() => {
    const rows = [];
    const perRow = 10;
    for (let i = 0; i < seats.length; i += perRow) {
      rows.push(seats.slice(i, i + perRow));
    }
    return rows;
  }, [seats]);

  const availableCount = seats.filter((seat) => seat.status === 'AVAILABLE').length;
  const ticketPrice = Number(event?.ticketPrice || 0);
  const estimatedTotal = ticketPrice * selectedSeats.length;

  const formatTimer = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <section className="mx-auto min-h-[75vh] max-w-6xl px-5 py-10 lg:px-8">
      <Link
        to={`/events/${eventId}`}
        className="inline-flex items-center gap-2 text-sm font-medium text-slate-400 transition hover:text-white"
      >
        <ArrowLeft size={17} />
        Back to event
      </Link>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-violet-400">
            {event?.title || 'Event Booking'}
          </p>
          <h1 className="mt-1.5 text-3xl font-bold text-white">
            Select Your Seats
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Tap available seats to lock them for 5 minutes while you check out.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {selectedSeats.length > 0 && secondsLeft > 0 && (
            <div className="inline-flex items-center gap-2 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3.5 py-2 text-xs font-semibold text-amber-300">
              <Clock size={15} />
              Lock expires in {formatTimer(secondsLeft)}
            </div>
          )}

          <button
            onClick={fetchSeats}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-medium text-white transition hover:bg-white/10 disabled:opacity-50"
          >
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="mt-6 rounded-xl border border-red-400/25 bg-red-500/10 p-4 text-sm text-red-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="mt-10 space-y-4 rounded-2xl border border-white/10 bg-[#0d1220] p-8">
          <div className="mx-auto h-10 w-64 animate-pulse rounded-full bg-white/10" />
          <div className="grid grid-cols-5 gap-3 sm:grid-cols-10">
            {Array.from({ length: 30 }).map((_, idx) => (
              <div
                key={idx}
                className="h-12 animate-pulse rounded-xl bg-white/5"
              />
            ))}
          </div>
        </div>
      ) : seats.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-white/10 bg-[#0d1220] p-12 text-center">
          <Ticket className="mx-auto text-violet-400" size={38} />
          <h2 className="mt-4 text-xl font-semibold text-white">
            No seats generated
          </h2>
          <p className="mt-2 text-sm text-slate-400">
            Seats have not been created for this event yet.
          </p>
        </div>
      ) : (
        <>
          <div className="mt-8 rounded-3xl border border-white/10 bg-[#0d1220] p-5 sm:p-8">
            {/* Screen / Stage */}
            <div className="mb-10 flex justify-center">
              <div className="w-full max-w-lg rounded-t-[60%] border-t-4 border-violet-400 bg-gradient-to-b from-violet-500/10 to-transparent py-4 text-center text-xs font-bold tracking-[0.45em] text-violet-300 shadow-[0_-12px_35px_-12px_rgba(139,92,246,0.5)]">
                SCREEN / STAGE
              </div>
            </div>

            {/* Seat Map */}
            <div className="overflow-x-auto pb-2">
              <div className="mx-auto flex min-w-max flex-col items-center gap-3">
                {seatRows.map((row, rowIndex) => (
                  <div key={rowIndex} className="flex items-center gap-2.5 sm:gap-3">
                    <span className="w-8 text-right text-[11px] font-semibold text-slate-500">
                      R{rowIndex + 1}
                    </span>
                    <div className="flex gap-2 sm:gap-2.5">
                      {row.map((seat) => (
                        <button
                          key={seat._id}
                          title={`${seat.seatNumber} (${seat.status})`}
                          disabled={
                            (seat.status !== 'AVAILABLE' &&
                              !selectedSeats.some(
                                (item) => item._id === seat._id
                              )) ||
                            Boolean(lockingSeat) ||
                            submitting
                          }
                          onClick={() => handleSeatClick(seat)}
                          className={`flex h-11 w-11 flex-col items-center justify-center rounded-xl border transition duration-150 sm:h-12 sm:w-12 ${getSeatStyle(
                            seat
                          )}`}
                        >
                          {lockingSeat === seat._id ? (
                            <Loader2 size={16} className="animate-spin" />
                          ) : (
                            <>
                              <Armchair size={16} />
                              <span className="mt-0.5 text-[9px] font-bold">
                                {seat.seatNumber}
                              </span>
                            </>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Legend */}
            <div className="mt-10 flex flex-wrap justify-center gap-6 border-t border-white/10 pt-6 text-xs text-slate-300">
              <div className="flex items-center gap-2">
                <span className="h-3.5 w-3.5 rounded border border-emerald-500/40 bg-emerald-500/20" />
                Available ({availableCount})
              </div>
              <div className="flex items-center gap-2">
                <span className="h-3.5 w-3.5 rounded bg-violet-600" />
                Selected by you
              </div>
              <div className="flex items-center gap-2">
                <span className="h-3.5 w-3.5 rounded border border-amber-500/40 bg-amber-500/20" />
                Locked
              </div>
              <div className="flex items-center gap-2">
                <span className="h-3.5 w-3.5 rounded border border-red-500/40 bg-red-500/20 opacity-60" />
                Booked
              </div>
            </div>
          </div>

          {/* Sticky Booking Summary */}
          <div className="mt-6 rounded-2xl border border-white/10 bg-[#0d1220] p-6">
            <div className="flex flex-wrap items-center justify-between gap-5">
              <div>
                <h2 className="text-base font-semibold text-white">
                  Booking Summary
                </h2>
                <p className="mt-1 text-sm text-slate-400">
                  {selectedSeats.length} seat(s) selected
                  {event && (
                    <span className="ml-2 inline-flex items-center font-semibold text-emerald-400">
                      • <IndianRupee size={14} className="ml-1" />
                      {estimatedTotal.toLocaleString('en-IN')}
                    </span>
                  )}
                </p>

                {selectedSeats.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {selectedSeats.map((seat) => (
                      <span
                        key={seat._id}
                        className="rounded-lg border border-violet-500/30 bg-violet-500/15 px-3 py-1 text-xs font-semibold text-violet-200"
                      >
                        {seat.seatNumber}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <button
                onClick={handleContinue}
                disabled={
                  selectedSeats.length === 0 ||
                  submitting ||
                  Boolean(lockingSeat)
                }
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-rose-500 px-7 py-3.5 text-sm font-semibold text-white shadow-lg shadow-violet-600/25 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {submitting ? (
                  <Loader2 size={18} className="animate-spin" />
                ) : (
                  <CheckCircle2 size={18} />
                )}
                {submitting ? 'Verifying Seats...' : 'Continue to Checkout'}
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
