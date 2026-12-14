import { Database, Lock, Server, ShieldCheck, TrainFront, Workflow } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function About() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="rounded-3xl bg-[#102D46] p-8 text-white sm:p-10">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-[#7CC4FA]">
          <TrainFront className="h-3.5 w-3.5" />
          Academic Project Overview
        </span>
        <h1 className="mt-3 text-3xl font-extrabold sm:text-4xl">About RailBook</h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-200 sm:text-base">
          RailBook is a full-stack Railway Ticket Booking & Reservation System developed as a
          Diploma in Computer Science & Engineering academic project. It demonstrates real-world
          database design, role-based access control, atomic seat reservation, and client-side PDF
          ticketing.
        </p>
      </div>

      <div className="mt-8 grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2.5 text-[#102D46]">
            <Database className="h-5 w-5 text-[#2878B5]" />
            <h2 className="text-lg font-bold">Relational Database Architecture</h2>
          </div>
          <p className="mt-2.5 text-sm leading-relaxed text-[#5C6F84]">
            Built on Supabase PostgreSQL with 9 normalized tables: <code className="font-mono text-xs text-[#142536]">profiles</code>,{' '}
            <code className="font-mono text-xs text-[#142536]">stations</code>,{' '}
            <code className="font-mono text-xs text-[#142536]">trains</code>,{' '}
            <code className="font-mono text-xs text-[#142536]">train_stops</code>,{' '}
            <code className="font-mono text-xs text-[#142536]">train_schedules</code>,{' '}
            <code className="font-mono text-xs text-[#142536]">seat_inventory</code>,{' '}
            <code className="font-mono text-xs text-[#142536]">bookings</code>,{' '}
            <code className="font-mono text-xs text-[#142536]">passengers</code>, and{' '}
            <code className="font-mono text-xs text-[#142536]">payments</code>.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2.5 text-[#102D46]">
            <Lock className="h-5 w-5 text-[#16A36A]" />
            <h2 className="text-lg font-bold">Concurrency & Booking Integrity</h2>
          </div>
          <p className="mt-2.5 text-sm leading-relaxed text-[#5C6F84]">
            Critical reservation steps execute inside PostgreSQL <code className="font-mono text-xs text-[#142536]">PL/pgSQL</code>{' '}
            functions using <code className="font-mono text-xs text-[#142536]">SELECT ... FOR UPDATE</code> row locking.
            Seat inventory is verified and decremented atomically only when simulated payment succeeds.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2.5 text-[#102D46]">
            <ShieldCheck className="h-5 w-5 text-[#2878B5]" />
            <h2 className="text-lg font-bold">Row Level Security (RLS)</h2>
          </div>
          <p className="mt-2.5 text-sm leading-relaxed text-[#5C6F84]">
            Every table enforces PostgreSQL Row Level Security. Passengers can view only their own
            profiles, bookings, passenger manifests, and payment records, while administrative
            operations verify <code className="font-mono text-xs text-[#142536]">private.is_admin()</code>.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2.5 text-[#102D46]">
            <Workflow className="h-5 w-5 text-[#E9A23B]" />
            <h2 className="text-lg font-bold">Educational Simulation</h2>
          </div>
          <p className="mt-2.5 text-sm leading-relaxed text-[#5C6F84]">
            RailBook is strictly an educational demonstration platform and is not affiliated with
            Indian Railways or IRCTC. No real financial credentials are collected during checkout.
          </p>
        </div>
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex items-center gap-3">
          <Server className="h-6 w-6 text-[#2878B5]" />
          <div>
            <p className="text-sm font-bold text-[#142536]">Ready to test the reservation flow?</p>
            <p className="text-xs text-[#5C6F84]">
              Search trains, select a class, and generate a real PNR & PDF e-ticket.
            </p>
          </div>
        </div>
        <Link
          to="/search"
          className="rounded-xl bg-[#2878B5] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#1D4E75]"
        >
          Search Trains Now
        </Link>
      </div>
    </div>
  );
}
