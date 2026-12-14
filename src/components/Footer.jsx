import { Link } from 'react-router-dom';
import Logo from './Logo';

export default function Footer() {
  return (
    <footer className="no-print border-t border-slate-200 bg-white text-slate-600">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid gap-6 md:grid-cols-4">
          <div className="space-y-2.5">
            <Logo size="sm" />
            <p className="text-xs leading-relaxed text-slate-500">
              RailBook is a Diploma in CSE academic demonstration railway reservation platform built
              with React, Tailwind CSS &amp; Supabase PostgreSQL.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
              Quick Links
            </h3>
            <ul className="mt-2.5 space-y-1.5 text-xs">
              <li>
                <Link to="/" className="hover:text-[#1557CC]">Home</Link>
              </li>
              <li>
                <Link to="/search" className="hover:text-[#1557CC]">Search Trains</Link>
              </li>
              <li>
                <Link to="/my-bookings" className="hover:text-[#1557CC]">My Bookings</Link>
              </li>
              <li>
                <Link to="/dashboard" className="hover:text-[#1557CC]">Dashboard</Link>
              </li>
              <li>
                <Link to="/about" className="hover:text-[#1557CC]">About Project</Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
              Support &amp; Legal
            </h3>
            <ul className="mt-2.5 space-y-1.5 text-xs">
              <li>
                <Link to="/help" className="hover:text-[#1557CC]">Help &amp; Support</Link>
              </li>
              <li>
                <Link to="/privacy" className="hover:text-[#1557CC]">Privacy Policy</Link>
              </li>
              <li>
                <Link to="/terms" className="hover:text-[#1557CC]">Terms &amp; Conditions</Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-[#1557CC]">Passenger Login</Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
              Academic Contact
            </h3>
            <p className="mt-2.5 text-xs text-slate-500">
              Dept. of Computer Science &amp; Engineering
              <br />
              support@railbook-demo.edu.in
              <br />
              +91 1800-000-0000 (Demo)
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-col justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-500 sm:flex-row sm:items-center">
          <p>
            <strong className="text-slate-700">Disclaimer:</strong> RailBook is an educational
            project and is not affiliated with Indian Railways or IRCTC.
          </p>
          <p className="shrink-0">© {new Date().getFullYear()} RailBook Demo</p>
        </div>
      </div>
    </footer>
  );
}
