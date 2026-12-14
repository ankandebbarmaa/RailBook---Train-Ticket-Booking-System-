import { Link } from 'react-router-dom';
import { HelpCircle, Shield, FileText, ArrowRight } from 'lucide-react';

export function HelpPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-center gap-2.5">
          <HelpCircle className="h-6 w-6 text-[#2878B5]" />
          <h1 className="text-2xl font-extrabold text-[#142536]">Help & Support</h1>
        </div>
        <p className="mt-2 text-sm text-[#5C6F84]">
          Quick guide for passengers and academic evaluators using the RailBook reservation platform.
        </p>

        <div className="mt-6 space-y-5 text-sm leading-relaxed text-[#142536]">
          <div>
            <h2 className="font-bold">1. Searching Trains & Checking Seats</h2>
            <p className="mt-1 text-[#5C6F84]">
              Select your origin and destination stations, pick today or an upcoming journey date,
              and choose passenger count (1–6). Results show live seat availability and segment fares.
            </p>
          </div>
          <div>
            <h2 className="font-bold">2. Simulated Payments & Retries</h2>
            <p className="mt-1 text-[#5C6F84]">
              During checkout, choose UPI, Debit Card, Credit Card, or Net Banking. You can test
              both simulated success and failure outcomes. Failed payments can be retried from the
              payment screen or from My Bookings.
            </p>
          </div>
          <div>
            <h2 className="font-bold">3. Cancellations & Simulated Refunds</h2>
            <p className="mt-1 text-[#5C6F84]">
              Upcoming confirmed bookings can be cancelled in My Bookings. Seat inventory is
              automatically restored and payment status updates to Refunded (Simulated).
            </p>
          </div>
        </div>

        <div className="mt-8 border-t border-slate-100 pt-5">
          <Link
            to="/search"
            className="inline-flex items-center gap-2 rounded-xl bg-[#102D46] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#1D4E75]"
          >
            Go to Train Search
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}

export function PrivacyPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-center gap-2.5">
          <Shield className="h-6 w-6 text-[#16A36A]" />
          <h1 className="text-2xl font-extrabold text-[#142536]">Privacy Policy</h1>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-[#5C6F84]">
          RailBook is an educational Diploma CSE demonstration application. User accounts are
          managed securely through Supabase Authentication, and passwords are never stored in
          plain text. Simulated payment screens do not collect or store real card numbers, CVVs,
          UPI PINs, or banking passwords. QR codes generated on tickets contain only booking
          verification identifiers.
        </p>
      </div>
    </div>
  );
}

export function TermsPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-center gap-2.5">
          <FileText className="h-6 w-6 text-[#2878B5]" />
          <h1 className="text-2xl font-extrabold text-[#142536]">Terms & Conditions</h1>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-[#5C6F84]">
          All train numbers, routes, schedules, fares, and generated PNR numbers on RailBook are
          fictional demonstration records created solely for academic learning and viva
          presentations. RailBook is not affiliated with Indian Railways or IRCTC, and tickets
          generated here are not valid for actual rail travel.
        </p>
      </div>
    </div>
  );
}
