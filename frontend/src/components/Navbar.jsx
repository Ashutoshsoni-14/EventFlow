import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Ticket,
  Menu,
  X,
  LogOut,
  LayoutDashboard,
  Compass,
  ShieldCheck,
} from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  const isAdmin = user?.role === 'ADMIN';

  const navClass = ({ isActive }) =>
    `relative py-1 text-sm font-medium transition-colors ${
      isActive
        ? 'text-white after:absolute after:bottom-0 after:left-0 after:h-0.5 after:w-full after:rounded-full after:bg-gradient-to-r after:from-violet-400 after:to-rose-400'
        : 'text-slate-300 hover:text-white'
    }`;

  const handleLogout = () => {
    logout();
    setOpen(false);
    navigate('/login');
  };

  const initials = (user?.name || user?.email || 'U')
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-[#080b14]/85 backdrop-blur-xl">
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-5 py-3.5 lg:px-8">
        <Link
          to="/"
          className="flex items-center gap-2.5 text-xl font-bold tracking-tight text-white"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-rose-500 shadow-lg shadow-violet-600/25">
            <Ticket size={19} className="text-white" />
          </span>
          <span>
            Event<span className="bg-gradient-to-r from-violet-400 to-rose-400 bg-clip-text text-transparent">Flow</span>
          </span>
        </Link>

        {/* Desktop Navigation */}
        <div className="hidden items-center gap-7 md:flex">
          <NavLink to="/" className={navClass}>
            Home
          </NavLink>
          <NavLink to="/events" className={navClass}>
            <span className="inline-flex items-center gap-1.5">
              <Compass size={15} />
              Explore Events
            </span>
          </NavLink>

          {isAuthenticated && (
            <NavLink to="/my-bookings" className={navClass}>
              My Bookings
            </NavLink>
          )}

          {isAdmin && (
            <NavLink
              to="/admin"
              className={({ isActive }) =>
                `inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                  isActive
                    ? 'border-violet-400/50 bg-violet-500/20 text-violet-200'
                    : 'border-violet-500/30 bg-violet-500/10 text-violet-300 hover:border-violet-400/50 hover:bg-violet-500/20'
                }`
              }
            >
              <LayoutDashboard size={14} />
              Admin Console
            </NavLink>
          )}
        </div>

        {/* Desktop Authentication */}
        <div className="hidden items-center gap-3 md:flex">
          {isAuthenticated ? (
            <>
              <div className="flex items-center gap-2.5 rounded-full border border-white/10 bg-white/5 py-1 pl-1.5 pr-3">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-rose-500 text-xs font-bold text-white">
                  {initials}
                </span>
                <span className="max-w-[140px] truncate text-xs font-medium text-slate-200">
                  {user?.name || user?.email || 'Account'}
                </span>
                {isAdmin && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                    <ShieldCheck size={10} />
                    ADMIN
                  </span>
                )}
              </div>
              <button
                onClick={handleLogout}
                className="flex items-center gap-1.5 rounded-xl border border-white/10 px-3.5 py-2 text-xs font-medium text-slate-300 transition hover:border-white/20 hover:bg-white/5 hover:text-white"
              >
                <LogOut size={15} />
                Logout
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="rounded-xl px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-white/5 hover:text-white"
              >
                Log in
              </Link>
              <Link
                to="/register"
                className="rounded-xl bg-gradient-to-r from-violet-600 to-rose-500 px-5 py-2 text-sm font-semibold text-white shadow-lg shadow-violet-600/20 transition hover:brightness-110"
              >
                Get Started
              </Link>
            </>
          )}
        </div>

        {/* Mobile Menu Button */}
        <button
          className="rounded-lg border border-white/10 p-2 text-slate-200 transition hover:bg-white/5 md:hidden"
          onClick={() => setOpen(!open)}
          aria-label="Toggle navigation"
        >
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </nav>

      {/* Mobile Navigation */}
      {open && (
        <div className="flex flex-col gap-3 border-t border-white/10 bg-[#0b101d] px-5 py-5 md:hidden">
          {isAuthenticated && (
            <div className="mb-2 flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 p-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-rose-500 text-sm font-bold text-white">
                {initials}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-white">
                  {user?.name || 'User'}
                </p>
                <p className="truncate text-xs text-slate-400">{user?.email}</p>
              </div>
              {isAdmin && (
                <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-amber-300">
                  ADMIN
                </span>
              )}
            </div>
          )}

          <Link
            onClick={() => setOpen(false)}
            to="/"
            className="rounded-xl px-3 py-2 text-sm font-medium text-slate-200 hover:bg-white/5"
          >
            Home
          </Link>
          <Link
            onClick={() => setOpen(false)}
            to="/events"
            className="rounded-xl px-3 py-2 text-sm font-medium text-slate-200 hover:bg-white/5"
          >
            Explore Events
          </Link>

          {isAuthenticated && (
            <Link
              onClick={() => setOpen(false)}
              to="/my-bookings"
              className="rounded-xl px-3 py-2 text-sm font-medium text-slate-200 hover:bg-white/5"
            >
              My Bookings
            </Link>
          )}

          {isAdmin && (
            <Link
              onClick={() => setOpen(false)}
              to="/admin"
              className="flex items-center gap-2 rounded-xl bg-violet-500/10 px-3 py-2 text-sm font-semibold text-violet-300"
            >
              <LayoutDashboard size={16} />
              Admin Console
            </Link>
          )}

          <div className="mt-2 border-t border-white/10 pt-3">
            {isAuthenticated ? (
              <button
                onClick={handleLogout}
                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium text-rose-300 hover:bg-rose-500/10"
              >
                <LogOut size={16} />
                Logout
              </button>
            ) : (
              <div className="flex flex-col gap-2">
                <Link
                  onClick={() => setOpen(false)}
                  to="/login"
                  className="rounded-xl border border-white/10 px-4 py-2.5 text-center text-sm font-medium text-slate-200"
                >
                  Log in
                </Link>
                <Link
                  onClick={() => setOpen(false)}
                  to="/register"
                  className="rounded-xl bg-gradient-to-r from-violet-600 to-rose-500 px-4 py-2.5 text-center text-sm font-semibold text-white"
                >
                  Get Started
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
