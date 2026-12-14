import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Info,
  KeyRound,
  Lock,
  LogIn,
  Mail,
  Smartphone,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Logo from '../components/Logo';

export default function Login() {
  const { signIn } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [mode, setMode] = useState('email'); // 'email' | 'phone'

  // Email & Password state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);

  // Simulated Phone & OTP state
  const [phone, setPhone] = useState('9876543210');
  const [otpSent, setOtpSent] = useState(false);
  const [generatedOtp, setGeneratedOtp] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [resendTimer, setResendTimer] = useState(0);
  const [otpNotice, setOtpNotice] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const redirectState = location.state?.from;

  useEffect(() => {
    if (resendTimer <= 0) return;
    const t = setTimeout(() => setResendTimer((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendTimer]);

  const navigateAfterLogin = (profile) => {
    if (redirectState?.pathname) {
      navigate(redirectState.pathname + (redirectState.search || ''), {
        state: redirectState.state,
        replace: true,
      });
    } else if (profile?.role === 'admin') {
      navigate('/admin', { replace: true });
    } else {
      navigate('/dashboard', { replace: true });
    }
  };

  const handleEmailSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!email.trim() || !password) {
      setError('Please enter both your email address and password.');
      return;
    }

    setSubmitting(true);
    try {
      const { profile } = await signIn({ email, password });
      toast.success('Signed in successfully.');
      navigateAfterLogin(profile);
    } catch (err) {
      setError(err.message || 'Invalid email or password.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendDemoOtp = () => {
    setError('');
    setOtpNotice('');
    const digits = phone.replace(/\D/g, '').slice(-10);
    if (digits.length !== 10) {
      setError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    const code = String(Math.floor(100000 + Math.random() * 900000));
    setGeneratedOtp(code);
    setOtpSent(true);
    setOtpInput('');
    setResendTimer(30);
    setOtpNotice(`Simulated SMS OTP for +91 ${digits}: ${code}`);
    toast.info(`Demo OTP generated: ${code}`);
  };

  const handleVerifyDemoOtp = async (e) => {
    e.preventDefault();
    setError('');

    if (!otpSent) {
      setError('Please request a demo OTP first.');
      return;
    }
    if (otpInput.trim() !== generatedOtp) {
      setError('Invalid OTP code. Check the simulated OTP shown above.');
      return;
    }

    const digits = phone.replace(/\D/g, '').slice(-10);
    if (digits === '9876543210') {
      setSubmitting(true);
      try {
        const { profile } = await signIn({
          email: 'railbook.passenger.demo@gmail.com',
          password: 'Passenger@123',
        });
        toast.success('Demo OTP verified! Signed in as Aarav Sharma.');
        navigateAfterLogin(profile);
      } catch (err) {
        setError(err.message || 'Could not sign into demo passenger account.');
      } finally {
        setSubmitting(false);
      }
    } else {
      toast.success('Demo OTP verified! Please register or sign in with Email to save bookings.');
      setOtpNotice(
        `OTP verified for +91 ${digits} (UI simulation). To persist bookings in PostgreSQL, log in with Email & Password or test demo number 9876543210.`
      );
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-14rem)] max-w-7xl items-center justify-center px-4 py-12 sm:px-6">
      <div className="w-full max-w-md rounded-2xl border border-[#DCE5F0] bg-white p-6 shadow-sm sm:p-8">
        <div className="text-center">
          <div className="inline-flex justify-center">
            <Logo size="sm" />
          </div>
          <h1 className="font-display mt-4 text-2xl font-extrabold text-[#142536]">
            Welcome Back
          </h1>
          <p className="mt-1 text-sm text-[#5C6F84]">
            Log in to your RailBook account to book or manage tickets.
          </p>
        </div>

        {/* Auth Mode Switcher */}
        <div className="mt-6 grid grid-cols-2 gap-1.5 rounded-xl bg-[#F4F7FB] p-1">
          <button
            type="button"
            onClick={() => {
              setMode('email');
              setError('');
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-colors ${
              mode === 'email'
                ? 'bg-[#102D46] text-white shadow-sm'
                : 'text-[#5C6F84] hover:text-[#142536]'
            }`}
          >
            <Mail className="h-3.5 w-3.5" />
            Email &amp; Password
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('phone');
              setError('');
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-colors ${
              mode === 'phone'
                ? 'bg-[#102D46] text-white shadow-sm'
                : 'text-[#5C6F84] hover:text-[#142536]'
            }`}
          >
            <Smartphone className="h-3.5 w-3.5" />
            Phone &amp; OTP (Demo)
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-5 flex items-start gap-2.5 rounded-xl border border-[#DC2626]/30 bg-red-50 p-3.5 text-sm text-[#DC2626]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {mode === 'email' ? (
          <form onSubmit={handleEmailSubmit} noValidate className="mt-6 space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-xs font-semibold text-[#142536]">
                Email Address
              </label>
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5C6F84]" />
                <input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-[#DCE5F0] bg-[#F4F7FB]/60 py-2.5 pl-10 pr-4 text-sm text-[#142536] focus:border-[#2878B5] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-semibold text-[#142536]"
              >
                Password
              </label>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5C6F84]" />
                <input
                  id="login-password"
                  type={showPass ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-xl border border-[#DCE5F0] bg-[#F4F7FB]/60 py-2.5 pl-10 pr-10 text-sm text-[#142536] focus:border-[#2878B5] focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((p) => !p)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5C6F84] hover:text-[#142536]"
                  aria-label={showPass ? 'Hide password' : 'Show password'}
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#102D46] py-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#1D4E75] disabled:opacity-60"
            >
              <LogIn className="h-4 w-4" />
              {submitting ? 'Signing In...' : 'Log In'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyDemoOtp} noValidate className="mt-5 space-y-4">
            <div className="flex items-start gap-2.5 rounded-xl border border-[#2878B5]/25 bg-[#EFF6FF] p-3 text-xs text-[#102D46]">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#2878B5]" />
              <p>
                <strong>Simulated Phone OTP (Academic Demo):</strong> Live SMS requires a paid
                gateway (Twilio/MSG91). Use demo number{' '}
                <span className="font-mono-code font-bold">9876543210</span> to test OTP login into
                the Demo Passenger account.
              </p>
            </div>

            <div>
              <label htmlFor="login-phone" className="block text-xs font-semibold text-[#142536]">
                Mobile Number (India +91)
              </label>
              <div className="mt-1.5 flex gap-2">
                <div className="flex items-center rounded-xl border border-[#DCE5F0] bg-[#F4F7FB] px-3 text-xs font-bold text-[#102D46]">
                  +91
                </div>
                <input
                  id="login-phone"
                  type="tel"
                  maxLength={10}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                  placeholder="9876543210"
                  className="font-mono-code flex-1 rounded-xl border border-[#DCE5F0] bg-[#F4F7FB]/60 px-3.5 py-2.5 text-sm text-[#142536] focus:border-[#2878B5] focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  disabled={resendTimer > 0}
                  onClick={handleSendDemoOtp}
                  className="shrink-0 rounded-xl bg-[#2878B5] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#1D4E75] disabled:opacity-50"
                >
                  {resendTimer > 0 ? `${resendTimer}s` : otpSent ? 'Resend' : 'Send OTP'}
                </button>
              </div>
            </div>

            {otpNotice && (
              <div className="flex items-start gap-2 rounded-xl border border-[#16A36A]/30 bg-emerald-50 p-3 text-xs font-semibold text-[#15803D]">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{otpNotice}</span>
              </div>
            )}

            {otpSent && (
              <div>
                <label htmlFor="login-otp" className="block text-xs font-semibold text-[#142536]">
                  Enter 6-Digit Demo OTP
                </label>
                <div className="relative mt-1.5">
                  <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5C6F84]" />
                  <input
                    id="login-otp"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={otpInput}
                    onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ''))}
                    placeholder="6-digit OTP"
                    className="font-mono-code w-full rounded-xl border border-[#DCE5F0] bg-[#F4F7FB]/60 py-2.5 pl-10 pr-4 text-sm tracking-widest text-[#142536] focus:border-[#2878B5] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={!otpSent || submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#102D46] py-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#1D4E75] disabled:opacity-50"
            >
              <LogIn className="h-4 w-4" />
              {submitting ? 'Verifying OTP...' : 'Verify OTP & Log In'}
            </button>
          </form>
        )}

        <p className="mt-6 text-center text-sm text-[#5C6F84]">
          New to RailBook?{' '}
          <Link to="/register" className="font-semibold text-[#2878B5] hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
