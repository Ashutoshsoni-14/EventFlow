import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  Ticket,
  Music,
  Code,
  Palette,
  Laugh,
  Trophy,
  Search,
  ShieldCheck,
  Zap,
  QrCode,
  Sparkles,
} from 'lucide-react';
import api from '../services/api';
import EventCard from '../components/EventCard';

const CATEGORIES = [
  {
    title: 'Music',
    description: 'Concerts, DJ nights, and live acoustic sessions.',
    icon: Music,
    accent: 'text-rose-400 bg-rose-500/10 border-rose-500/20',
  },
  {
    title: 'Technology',
    description: 'Summits, hackathons, and developer conferences.',
    icon: Code,
    accent: 'text-violet-400 bg-violet-500/10 border-violet-500/20',
  },
  {
    title: 'Arts & Culture',
    description: 'Exhibitions, theatre showcases, and festivals.',
    icon: Palette,
    accent: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
  },
  {
    title: 'Comedy',
    description: 'Stand-up specials and improv comedy nights.',
    icon: Laugh,
    accent: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
  },
  {
    title: 'Sports',
    description: 'Live matches, marathons, and esports arenas.',
    icon: Trophy,
    accent: 'text-sky-400 bg-sky-500/10 border-sky-500/20',
  },
];

export default function Home() {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [featuredEvents, setFeaturedEvents] = useState([]);
  const [loadingEvents, setLoadingEvents] = useState(true);

  useEffect(() => {
    let cancelled = false;

    api
      .get('/events')
      .then((res) => {
        if (cancelled) return;
        const list = res.data?.events || [];
        const active = list.filter((ev) => ev.status !== 'CANCELLED');
        setFeaturedEvents((active.length ? active : list).slice(0, 3));
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingEvents(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    navigate(trimmed ? `/events?q=${encodeURIComponent(trimmed)}` : '/events');
  };

  return (
    <div className="min-h-screen bg-[#080b14] text-white">
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-white/10">
        <div className="pointer-events-none absolute -top-32 left-1/2 h-[460px] w-[720px] -translate-x-1/2 rounded-full bg-gradient-to-tr from-violet-600/25 via-fuchsia-500/15 to-rose-500/20 blur-3xl" />

        <div className="relative mx-auto max-w-7xl px-5 py-16 md:py-24 lg:px-8">
          <div className="max-w-3xl">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-violet-500/30 bg-violet-500/10 px-4 py-1.5 text-xs font-medium text-violet-300 sm:text-sm">
              <Sparkles size={15} />
              Live concerts, conferences &amp; unforgettable experiences
            </div>

            <h1 className="text-4xl font-extrabold leading-[1.1] tracking-tight sm:text-6xl lg:text-7xl">
              Moments worth
              <span className="block bg-gradient-to-r from-violet-400 via-fuchsia-400 to-rose-400 bg-clip-text text-transparent">
                showing up for.
              </span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-7 text-slate-300 sm:text-lg">
              Discover curated events across cities, lock your favorite seats in
              real time, and get instant QR tickets ready for entry.
            </p>

            {/* Quick Search Bar */}
            <form
              onSubmit={handleSearch}
              className="mt-8 flex max-w-xl flex-col gap-3 sm:flex-row"
            >
              <div className="relative flex-1">
                <Search
                  size={18}
                  className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search events, artists, venues, or cities..."
                  className="w-full rounded-xl border border-white/15 bg-[#0e1424] py-3.5 pl-11 pr-4 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-violet-500"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-rose-500 px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-violet-600/25 transition hover:brightness-110"
              >
                Find Events
                <ArrowRight size={16} />
              </button>
            </form>

            <div className="mt-7 flex flex-wrap items-center gap-4">
              <Link
                to="/events"
                className="inline-flex items-center gap-2 text-sm font-semibold text-violet-300 transition hover:text-white"
              >
                Browse all upcoming events <ArrowRight size={16} />
              </Link>
              <span className="text-slate-600">•</span>
              <Link
                to="/register"
                className="text-sm font-medium text-slate-400 transition hover:text-white"
              >
                Create free account
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Events Section */}
      <section className="mx-auto max-w-7xl px-5 py-14 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-violet-400">
              Now Booking
            </p>
            <h2 className="mt-1.5 text-2xl font-bold text-white sm:text-3xl">
              Upcoming Highlights
            </h2>
          </div>
          <Link
            to="/events"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-violet-300 hover:text-white"
          >
            View all <ArrowRight size={15} />
          </Link>
        </div>

        {loadingEvents ? (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="h-80 animate-pulse rounded-2xl border border-white/10 bg-white/5"
              />
            ))}
          </div>
        ) : featuredEvents.length > 0 ? (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {featuredEvents.map((event) => (
              <EventCard key={event._id || event.id} event={event} />
            ))}
          </div>
        ) : (
          <div className="mt-8 rounded-2xl border border-white/10 bg-white/3 p-8 text-center">
            <CalendarDays size={32} className="mx-auto text-violet-400" />
            <p className="mt-3 text-sm text-slate-400">
              No upcoming events published yet. Check back soon!
            </p>
          </div>
        )}
      </section>

      {/* Browse by Category */}
      <section className="mx-auto max-w-7xl px-5 py-8 lg:px-8">
        <p className="text-xs font-semibold uppercase tracking-widest text-rose-400">
          Categories
        </p>
        <h2 className="mt-1.5 text-2xl font-bold text-white sm:text-3xl">
          Browse by Interest
        </h2>

        <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            return (
              <Link
                key={cat.title}
                to={`/events?category=${encodeURIComponent(cat.title)}`}
                className="group rounded-2xl border border-white/10 bg-[#0d1220] p-5 transition hover:-translate-y-1 hover:border-violet-500/40"
              >
                <div
                  className={`inline-flex h-11 w-11 items-center justify-center rounded-xl border ${cat.accent}`}
                >
                  <Icon size={22} />
                </div>
                <h3 className="mt-4 text-base font-semibold text-white group-hover:text-violet-300">
                  {cat.title}
                </h3>
                <p className="mt-1.5 text-xs leading-5 text-slate-400">
                  {cat.description}
                </p>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Platform Guarantees */}
      <section className="mx-auto max-w-7xl px-5 py-14 lg:px-8">
        <div className="grid gap-5 rounded-2xl border border-white/10 bg-white/[0.02] p-6 sm:grid-cols-3 sm:p-8">
          <div className="flex items-start gap-4">
            <div className="rounded-xl bg-violet-500/10 p-3 text-violet-400">
              <Zap size={22} />
            </div>
            <div>
              <h3 className="font-semibold text-white">Real-Time Seat Locks</h3>
              <p className="mt-1 text-xs leading-5 text-slate-400">
                5-minute Redis-backed seat holds ensure nobody snatches your
                seats during checkout.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-4">
            <div className="rounded-xl bg-emerald-500/10 p-3 text-emerald-400">
              <QrCode size={22} />
            </div>
            <div>
              <h3 className="font-semibold text-white">Instant QR Passes</h3>
              <p className="mt-1 text-xs leading-5 text-slate-400">
                Downloadable PDF tickets with unique encrypted QR codes verified
                at the venue gate.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-4">
            <div className="rounded-xl bg-rose-500/10 p-3 text-rose-400">
              <ShieldCheck size={22} />
            </div>
            <div>
              <h3 className="font-semibold text-white">Verified &amp; Secure</h3>
              <p className="mt-1 text-xs leading-5 text-slate-400">
                Server-validated pricing and atomic ticket verification protect
                every booking.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-8 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Ticket size={15} />
          <span>EventFlow Microservices Ticketing Platform</span>
        </div>
      </section>
    </div>
  );
}
