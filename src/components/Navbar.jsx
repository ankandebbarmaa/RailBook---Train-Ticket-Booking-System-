import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  HelpCircle,
  Home,
  Info,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Search,
  Shield,
  Ticket,
  UserPlus,
  X,
} from 'lucide-react';
import Logo from './Logo';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function SidebarNav() {
  const { isAuthenticated, isAdmin, profile, user, signOut } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const displayName =
    profile?.full_name || user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Guest';

  const handleLogout = async () => {
    try {
      setMobileOpen(false);
      await signOut();
      toast.success('Signed out successfully.');
      navigate('/');
    } catch (err) {
      toast.error(err.message || 'Could not sign out.');
    }
  };

  const linkClass = ({ isActive }) =>
    `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
      isActive
        ? 'bg-[#EFF6FF] text-[#1557CC] font-semibold'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;

  const NavContent = ({ onItemClick }) => (
    <div className="flex h-full flex-col justify-between">
      <div>
        <div className="px-4 py-5">
          <Link to="/" onClick={onItemClick} className="inline-block">
            <Logo />
          </Link>
        </div>

        <nav className="space-y-1 px-3" aria-label="Main navigation">
          <NavLink to="/" end onClick={onItemClick} className={linkClass}>
            <Home className="h-4 w-4 shrink-0" />
            <span>Home</span>
          </NavLink>
          <NavLink to="/search" onClick={onItemClick} className={linkClass}>
            <Search className="h-4 w-4 shrink-0" />
            <span>Search Trains</span>
          </NavLink>
          <NavLink to="/my-bookings" onClick={onItemClick} className={linkClass}>
            <Ticket className="h-4 w-4 shrink-0" />
            <span>My Bookings</span>
          </NavLink>
          <NavLink to="/dashboard" onClick={onItemClick} className={linkClass}>
            <LayoutDashboard className="h-4 w-4 shrink-0" />
            <span>Dashboard</span>
          </NavLink>
          <NavLink to="/about" onClick={onItemClick} className={linkClass}>
            <Info className="h-4 w-4 shrink-0" />
            <span>About</span>
          </NavLink>
          {isAdmin && (
            <NavLink to="/admin" onClick={onItemClick} className={linkClass}>
              <Shield className="h-4 w-4 shrink-0 text-[#1557CC]" />
              <span>Admin Panel</span>
            </NavLink>
          )}
        </nav>
      </div>

      {/* Bottom Support & Profile Card (TrainFast Style) */}
      <div className="space-y-3 border-t border-slate-200 p-3">
        <div className="space-y-1">
          <NavLink to="/help" onClick={onItemClick} className={linkClass}>
            <HelpCircle className="h-4 w-4 shrink-0" />
            <span>Help &amp; Support</span>
          </NavLink>
        </div>

        {isAuthenticated ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1557CC] text-sm font-bold text-white">
                {displayName.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-slate-900">{displayName}</p>
                <p className="truncate text-[11px] text-slate-500">
                  {isAdmin ? 'Administrator' : 'Passenger Account'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white py-1.5 text-xs font-semibold text-[#DC2626] hover:bg-red-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <Link
              to="/login"
              onClick={onItemClick}
              className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <LogIn className="h-3.5 w-3.5" />
              Log in
            </Link>
            <Link
              to="/register"
              onClick={onItemClick}
              className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#1557CC] py-2 text-xs font-semibold text-white hover:bg-[#0F3A8A]"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Register
            </Link>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Left Sidebar */}
      <aside className="no-print hidden w-64 shrink-0 border-r border-slate-200 bg-white lg:sticky lg:top-0 lg:block lg:h-screen">
        <NavContent onItemClick={() => {}} />
      </aside>

      {/* Mobile Header Bar */}
      <header className="no-print sticky top-0 z-40 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 lg:hidden">
        <Link to="/" onClick={() => setMobileOpen(false)}>
          <Logo size="sm" />
        </Link>

        <div className="flex items-center gap-2">
          {!isAuthenticated ? (
            <Link
              to="/login"
              className="rounded-lg bg-[#1557CC] px-3 py-1.5 text-xs font-semibold text-white"
            >
              Log in
            </Link>
          ) : (
            <Link
              to="/dashboard"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-[#1557CC] text-xs font-bold text-white"
            >
              {displayName.charAt(0).toUpperCase()}
            </Link>
          )}
          <button
            type="button"
            onClick={() => setMobileOpen((p) => !p)}
            aria-label="Toggle menu"
            className="rounded-lg p-1.5 text-slate-700 hover:bg-slate-100"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 h-full w-64 bg-white shadow-2xl">
            <NavContent onItemClick={() => setMobileOpen(false)} />
          </div>
        </div>
      )}
    </>
  );
}
