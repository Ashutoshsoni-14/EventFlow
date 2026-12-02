import { Link } from 'react-router-dom';
import { CalendarDays, MapPin, Clock, ArrowRight, Ticket } from 'lucide-react';

const CATEGORY_GRADIENTS = {
  Music: 'from-rose-600/35 via-fuchsia-600/20 to-slate-900',
  Technology: 'from-violet-600/35 via-indigo-600/20 to-slate-900',
  'Arts & Culture': 'from-amber-500/35 via-orange-600/20 to-slate-900',
  Comedy: 'from-emerald-500/35 via-teal-600/20 to-slate-900',
  Sports: 'from-sky-500/35 via-blue-600/20 to-slate-900',
  General: 'from-violet-600/30 via-slate-800/40 to-slate-900',
};

export default function EventCard({ event }) {
  const eventId = event._id || event.id;
  const isCancelled = event.status === 'CANCELLED';
  const category = event.category || 'General';
  const gradient = CATEGORY_GRADIENTS[category] || CATEGORY_GRADIENTS.General;

  const formatDate = (date) => {
    if (!date) return 'TBA';
    const parsed = new Date(date);
    if (Number.isNaN(parsed.getTime())) return date;
    return parsed.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0d1220] transition duration-300 hover:-translate-y-1.5 hover:border-violet-400/40 hover:shadow-2xl hover:shadow-violet-950/40">
      {/* Visual Poster Header */}
      <div className={`relative h-36 bg-gradient-to-br ${gradient} p-5`}>
        <div className="flex items-start justify-between gap-2">
          <span className="rounded-full border border-white/15 bg-black/40 px-3 py-1 text-xs font-medium text-slate-200 backdrop-blur-md">
            {category}
          </span>

          {isCancelled ? (
            <span className="rounded-full border border-red-400/30 bg-red-500/20 px-3 py-1 text-xs font-semibold text-red-300 backdrop-blur-md">
              Cancelled
            </span>
          ) : (
            <span className="rounded-full border border-emerald-400/25 bg-black/45 px-3 py-1 text-xs font-bold text-emerald-300 backdrop-blur-md">
              ₹{Number(event.ticketPrice || 0).toLocaleString('en-IN')}
            </span>
          )}
        </div>

        <div className="mt-6 flex items-center gap-2 text-xs font-medium text-slate-200/90">
          <CalendarDays size={14} className="text-violet-300" />
          <span>{formatDate(event.date)}</span>
          {event.startTime && (
            <>
              <span className="text-slate-500">•</span>
              <Clock size={14} className="text-violet-300" />
              <span>{event.startTime}</span>
            </>
          )}
        </div>
      </div>

      {/* Card Body */}
      <div className="flex flex-1 flex-col p-5">
        <h2 className="line-clamp-1 text-lg font-bold text-white transition-colors group-hover:text-violet-300">
          {event.title || 'Untitled event'}
        </h2>

        <p className="mt-2 line-clamp-2 flex-1 text-sm leading-relaxed text-slate-400">
          {event.description || 'Discover more about this experience.'}
        </p>

        <div className="mt-4 space-y-2 border-t border-white/10 pt-4 text-xs text-slate-300">
          <div className="flex items-center gap-2">
            <MapPin size={14} className="shrink-0 text-rose-400" />
            <span className="truncate">
              {[event.venue, event.city].filter(Boolean).join(', ') ||
                'Venue to be announced'}
            </span>
          </div>

          <div className="flex items-center gap-2 text-slate-400">
            <Ticket size={14} className="shrink-0 text-violet-400" />
            <span>{event.totalSeats ?? 0} total seats</span>
          </div>
        </div>

        {eventId ? (
          <Link
            to={`/events/${eventId}`}
            className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600/90 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-500"
          >
            {isCancelled ? 'View Details' : 'Book Tickets'}
            <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
          </Link>
        ) : (
          <p className="mt-5 text-sm text-slate-500">Event details unavailable</p>
        )}
      </div>
    </article>
  );
}
