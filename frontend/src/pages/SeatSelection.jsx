import { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import {
  ArrowLeft,
  Armchair,
  RefreshCw,
  Loader2,
  Ticket,
  Lock,
  CheckCircle2,
} from "lucide-react";
import api from "../services/api";

export default function SeatSelection() {
  const { eventId } = useParams();
  const navigate = useNavigate();

  const [seats, setSeats] = useState([]);
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [lockingSeat, setLockingSeat] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const fetchSeats = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get(`/seats/event/${eventId}`);
      setSeats(response.data.seats || []);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load seats.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSeats();
  }, [eventId]);

  const handleSeatClick = async (seat) => {
    if (lockingSeat || submitting) return;

    const isSelected = selectedSeats.some((item) => item._id === seat._id);

    setLockingSeat(seat._id);
    setError("");

    try {
      if (isSelected) {
        await api.delete(`/seats/${seat._id}/lock`);

        setSelectedSeats((previous) =>
          previous.filter((item) => item._id !== seat._id),
        );

        setSeats((previous) =>
          previous.map((item) =>
            item._id === seat._id ? { ...item, status: "AVAILABLE" } : item,
          ),
        );
      } else {
        if (seat.status !== "AVAILABLE") return;

        await api.post(`/seats/${seat._id}/lock`);

        setSeats((previous) =>
          previous.map((item) =>
            item._id === seat._id ? { ...item, status: "LOCKED" } : item,
          ),
        );

        setSelectedSeats((previous) => [...previous, seat]);
      }
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to update seat selection.",
      );
      await fetchSeats();
    } finally {
      setLockingSeat(null);
    }
  };

  const handleContinue = async () => {
    if (selectedSeats.length === 0) {
      setError("Please select at least one seat.");
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      const seatIds = selectedSeats.map((seat) => seat._id);

      await api.post("/seats/verify", { seatIds });

      navigate("/checkout", {
        state: {
          eventId,
          seatIds,
          selectedSeats: selectedSeats.map((seat) => seat.seatNumber),
        },
      });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Seat verification failed. Please try again.",
      );

      fetchSeats();
      setSelectedSeats([]);
    } finally {
      setSubmitting(false);
    }
  };

  const getSeatStyle = (seat) => {
    if (selectedSeats.some((item) => item._id === seat._id)) {
      return "border-violet-400 bg-violet-600 text-white shadow-lg shadow-violet-500/20";
    }

    if (seat.status === "BOOKED") {
      return "cursor-not-allowed border-red-500/20 bg-red-500/10 text-red-400 opacity-50";
    }

    if (seat.status === "LOCKED") {
      return "cursor-not-allowed border-amber-500/20 bg-amber-500/10 text-amber-400";
    }

    return "border-emerald-500/30 bg-emerald-500/10 text-emerald-400 hover:border-emerald-400 hover:bg-emerald-500/20";
  };

  const availableCount = seats.filter(
    (seat) => seat.status === "AVAILABLE",
  ).length;

  return (
    <section className="mx-auto min-h-[70vh] max-w-6xl px-5 py-12">
      <Link
        to={`/events/${eventId}`}
        className="inline-flex items-center gap-2 text-slate-400 hover:text-white"
      >
        <ArrowLeft size={18} />
        Back to event
      </Link>

      <div className="mt-7 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm font-semibold tracking-widest text-violet-400">
            EVENT BOOKING
          </p>

          <h1 className="mt-2 text-3xl font-bold text-white">
            Select Your Seats
          </h1>

          <p className="mt-2 text-slate-400">Choose your preferred seats.</p>
        </div>

        <button
          onClick={fetchSeats}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-4 py-2 text-sm text-white hover:bg-white/5 disabled:opacity-50"
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="mt-6 rounded-xl border border-red-400/20 bg-red-400/5 p-4 text-sm text-red-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="mt-12 flex justify-center py-20">
          <Loader2 className="animate-spin text-violet-400" size={32} />
        </div>
      ) : seats.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-white/10 p-10 text-center">
          <Ticket className="mx-auto text-violet-400" size={36} />
          <h2 className="mt-4 text-xl font-semibold text-white">
            No seats generated
          </h2>
          <p className="mt-2 text-slate-400">
            Seats have not been created for this event yet.
          </p>
        </div>
      ) : (
        <>
          <div className="mt-10 rounded-2xl border border-white/10 bg-white/3 p-5 sm:p-8">
            <div className="mb-10 flex justify-center">
              <div className="w-full max-w-md rounded-t-[50%] border-t-4 border-violet-400 py-5 text-center text-sm font-bold tracking-[0.5em] text-violet-300 shadow-[0_-10px_30px_-15px_rgba(139,92,246,0.5)]">
                SCREEN / STAGE
              </div>
            </div>

            <div className="flex flex-wrap justify-center gap-3 sm:gap-4">
              {seats.map((seat) => (
                <button
                  key={seat._id}
                  title={`${seat.seatNumber} - ${seat.status}`}
                  disabled={
                    (seat.status !== "AVAILABLE" &&
                      !selectedSeats.some((item) => item._id === seat._id)) ||
                    Boolean(lockingSeat) ||
                    submitting
                  }
                  onClick={() => handleSeatClick(seat)}
                  className={`flex h-12 w-12 flex-col items-center justify-center rounded-xl border transition duration-200 ${getSeatStyle(seat)}`}
                >
                  {lockingSeat === seat._id ? (
                    <Loader2 size={18} className="animate-spin" />
                  ) : (
                    <>
                      <Armchair size={17} />
                      <span className="mt-0.5 text-[9px] font-bold">
                        {seat.seatNumber}
                      </span>
                    </>
                  )}
                </button>
              ))}
            </div>

            <div className="mt-10 flex flex-wrap justify-center gap-5 border-t border-white/10 pt-6 text-xs text-slate-300">
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded bg-emerald-500" />
                Available
              </div>

              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded bg-violet-500" />
                Selected by you
              </div>

              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded bg-amber-500" />
                Locked
              </div>

              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded bg-red-500" />
                Booked
              </div>
            </div>
          </div>

          <div className="mt-6 rounded-2xl border border-white/10 bg-white/3 p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-white">
                  Booking Summary
                </h2>

                <p className="mt-2 text-sm text-slate-400">
                  {selectedSeats.length} seat(s) selected
                </p>

                <p className="mt-1 text-xs text-slate-500">
                  {availableCount} seats currently available
                </p>

                <div className="mt-3 flex flex-wrap gap-2">
                  {selectedSeats.map((seat) => (
                    <span
                      key={seat._id}
                      className="rounded-lg bg-violet-500/15 px-3 py-1 text-sm text-violet-300"
                    >
                      {seat.seatNumber}
                    </span>
                  ))}
                </div>
              </div>

              <button
                onClick={handleContinue}
                disabled={
                  selectedSeats.length === 0 ||
                  submitting ||
                  Boolean(lockingSeat)
                }
                className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-6 py-3 font-semibold text-white transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {submitting ? (
                  <Loader2 size={18} className="animate-spin" />
                ) : (
                  <CheckCircle2 size={18} />
                )}

                {submitting ? "Verifying..." : "Continue to Booking"}
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
