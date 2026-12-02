import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  CalendarDays,
  RefreshCw,
  Search,
  MapPin,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import api from '../services/api';
import EventCard from '../components/EventCard';

export default function Events() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState(() => searchParams.get('q') || '');
  const [selectedCity, setSelectedCity] = useState(
    () => searchParams.get('city') || 'ALL'
  );
  const [selectedCategory, setSelectedCategory] = useState(
    () => searchParams.get('category') || 'ALL'
  );
  const [sortBy, setSortBy] = useState('DATE_ASC');

  const fetchEvents = async () => {
    try {
      setLoading(true);
      setError('');

      const response = await api.get('/events');
      const data = response.data;
      const eventList = Array.isArray(data)
        ? data
        : data.events ?? data.data ?? [];

      if (!Array.isArray(eventList)) {
        throw new Error('Unexpected response from event service.');
      }

      setEvents(eventList);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          'Unable to load events. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    api
      .get('/events')
      .then((response) => {
        if (cancelled) return;
        const data = response.data;
        const eventList = Array.isArray(data)
          ? data
          : data.events ?? data.data ?? [];
        if (!Array.isArray(eventList)) {
          throw new Error('Unexpected response from event service.');
        }
        setEvents(eventList);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err.response?.data?.message ||
              err.message ||
              'Unable to load events. Please try again.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const cities = useMemo(() => {
    const unique = new Set(
      events.map((e) => e.city?.trim()).filter(Boolean)
    );
    return ['ALL', ...Array.from(unique).sort()];
  }, [events]);

  const categories = useMemo(() => {
    const base = ['Music', 'Technology', 'Arts & Culture', 'Comedy', 'Sports', 'General'];
    const fromEvents = events.map((e) => e.category?.trim()).filter(Boolean);
    return ['ALL', ...Array.from(new Set([...base, ...fromEvents]))];
  }, [events]);

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();

    const list = events.filter((event) => {
      if (selectedCity !== 'ALL' && event.city?.trim() !== selectedCity) {
        return false;
      }

      const eventCategory = event.category?.trim() || 'General';
      if (selectedCategory !== 'ALL' && eventCategory !== selectedCategory) {
        return false;
      }

      if (q) {
        const haystack = [
          event.title,
          event.description,
          event.venue,
          event.city,
          event.category,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();

        if (!haystack.includes(q)) return false;
      }

      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'PRICE_ASC') {
        return Number(a.ticketPrice || 0) - Number(b.ticketPrice || 0);
      }
      if (sortBy === 'PRICE_DESC') {
        return Number(b.ticketPrice || 0) - Number(a.ticketPrice || 0);
      }
      return new Date(a.date || 0) - new Date(b.date || 0);
    });
  }, [events, search, selectedCity, selectedCategory, sortBy]);

  const clearFilters = () => {
    setSearch('');
    setSelectedCity('ALL');
    setSelectedCategory('ALL');
    setSortBy('DATE_ASC');
    setSearchParams({});
  };

  const hasActiveFilters =
    search.trim() !== '' ||
    selectedCity !== 'ALL' ||
    selectedCategory !== 'ALL';

  return (
    <section className="mx-auto min-h-[75vh] max-w-7xl px-5 py-12 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-violet-400">
            Discover
          </p>
          <h1 className="mt-2 text-3xl font-bold text-white sm:text-4xl">
            Explore Events
          </h1>
          <p className="mt-2 text-sm text-slate-400 sm:text-base">
            Find concerts, tech summits, and live experiences near you.
          </p>
        </div>

        <button
          onClick={fetchEvents}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-medium text-slate-200 transition hover:bg-white/10 disabled:opacity-50"
        >
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      {/* Search & Filter Controls */}
      <div className="mt-8 space-y-4 rounded-2xl border border-white/10 bg-[#0d1220] p-4 sm:p-5">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-6">
            <Search
              size={17}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by title, venue, city, or keyword..."
              className="w-full rounded-xl border border-white/10 bg-[#080b14] py-2.5 pl-10 pr-4 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-violet-500"
            />
          </div>

          <div className="relative md:col-span-3">
            <MapPin
              size={16}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <select
              value={selectedCity}
              onChange={(e) => setSelectedCity(e.target.value)}
              aria-label="Filter by city"
              className="w-full appearance-none rounded-xl border border-white/10 bg-[#080b14] py-2.5 pl-10 pr-4 text-sm text-white outline-none focus:border-violet-500"
            >
              {cities.map((city) => (
                <option key={city} value={city}>
                  {city === 'ALL' ? 'All Cities' : city}
                </option>
              ))}
            </select>
          </div>

          <div className="relative md:col-span-3">
            <SlidersHorizontal
              size={16}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort events"
              className="w-full appearance-none rounded-xl border border-white/10 bg-[#080b14] py-2.5 pl-10 pr-4 text-sm text-white outline-none focus:border-violet-500"
            >
              <option value="DATE_ASC">Soonest First</option>
              <option value="PRICE_ASC">Price: Low to High</option>
              <option value="PRICE_DESC">Price: High to Low</option>
            </select>
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {categories.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                  active
                    ? 'bg-violet-600 text-white shadow-sm shadow-violet-600/30'
                    : 'border border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/20 hover:text-white'
                }`}
              >
                {cat === 'ALL' ? 'All Categories' : cat}
              </button>
            );
          })}

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="ml-auto inline-flex items-center gap-1 rounded-full border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-500/20"
            >
              <X size={13} />
              Clear filters
            </button>
          )}
        </div>
      </div>

      {/* Results */}
      {loading ? (
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((item) => (
            <div
              key={item}
              className="h-80 animate-pulse rounded-2xl border border-white/10 bg-white/5"
            />
          ))}
        </div>
      ) : error ? (
        <div className="mt-10 rounded-2xl border border-red-400/20 bg-red-400/5 p-8">
          <h2 className="text-xl font-semibold text-white">
            Could not load events
          </h2>
          <p className="mt-2 text-sm text-red-300">{error}</p>
          <button
            onClick={fetchEvents}
            className="mt-5 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-violet-500"
          >
            Try again
          </button>
        </div>
      ) : filteredEvents.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-white/10 bg-white/3 p-12 text-center">
          <CalendarDays size={38} className="mx-auto text-violet-400" />
          <h2 className="mt-4 text-xl font-semibold text-white">
            {hasActiveFilters ? 'No matching events found' : 'No events available yet'}
          </h2>
          <p className="mt-2 text-sm text-slate-400">
            {hasActiveFilters
              ? 'Try adjusting your search or clearing the active filters.'
              : 'Check back later for upcoming events.'}
          </p>
          {hasActiveFilters && (
            <button
              onClick={clearFilters}
              className="mt-5 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-500"
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : (
        <>
          <p className="mt-6 text-xs font-medium text-slate-400">
            Showing {filteredEvents.length} of {events.length} event(s)
          </p>
          <div className="mt-4 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredEvents.map((event) => (
              <EventCard key={event._id || event.id} event={event} />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
