import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  User,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Logo from '../components/Logo';

export default function Register() {
  const { signUp } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
  });
  const [showPass, setShowPass] = useState(false);

  // Optional Simulated Phone OTP Verification
  const [demoOtpCode, setDemoOtpCode] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [phoneVerified, setPhoneVerified] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleSendDemoOtp = () => {
    setError('');
    const digitsOnly = form.phone.replace(/\D/g, '');
    if (digitsOnly.length < 10 || digitsOnly.length > 15) {
      setError('Enter a valid 10-digit phone number first to request Demo OTP.');
      return;
    }
    const code = String(Math.floor(100000 + Math.random() * 900000));
    setDemoOtpCode(code);
    setOtpInput('');
    setPhoneVerified(false);
    toast.info(`Simulated SMS OTP: ${code}`);
  };

  const handleVerifyDemoOtp = () => {
    if (otpInput.trim() === demoOtpCode && demoOtpCode) {
      setPhoneVerified(true);
      setError('');
      toast.success('Phone number verified (Demo OTP).');
    } else {
      setError('OTP does not match the simulated code.');
    }
  };

  const validate = () => {
    if (form.fullName.trim().length < 2) {
      return 'Full name must be at least 2 characters.';
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(form.email.trim())) {
      return 'Please enter a valid email address.';
    }
    const digitsOnly = form.phone.replace(/\D/g, '');
    if (digitsOnly.length < 10 || digitsOnly.length > 15) {
      return 'Please enter a valid 10 to 15 digit phone number.';
    }
    if (form.password.length < 8) {
      return 'Password must be at least 8 characters long.';
    }
    if (!/[A-Za-z]/.test(form.password) || !/[0-9]/.test(form.password)) {
      return 'Password must include at least one letter and one number.';
    }
    if (form.password !== form.confirmPassword) {
      return 'Passwords do not match.';
    }
    return '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmitting(true);
    try {
      const data = await signUp({
        fullName: form.fullName,
        email: form.email,
        phone: form.phone,
        password: form.password,
      });

      if (data?.session) {
        toast.success('Account created! Welcome to RailBook.');
        navigate('/dashboard');
      } else {
        setSuccessMsg(
          'Registration successful! Please check your email inbox to confirm your account before logging in.'
        );
        toast.success('Registration successful! Check your email to verify.');
      }
    } catch (err) {
      setError(err.message || 'Unable to register. Please try again.');
    } finally {
      setSubmitting(false);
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
            Create Your Account
          </h1>
          <p className="mt-1 text-sm text-[#5C6F84]">
            Register to book tickets, download PDF slips, and manage trips.
          </p>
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

        {successMsg && (
          <div
            role="status"
            className="mt-5 flex items-start gap-2.5 rounded-xl border border-[#16A36A]/30 bg-emerald-50 p-3.5 text-sm text-[#15803D]"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-medium">{successMsg}</p>
              <Link to="/login" className="mt-1 inline-block font-bold underline">
                Go to Login
              </Link>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
          <div>
            <label htmlFor="reg-name" className="block text-xs font-semibold text-[#142536]">
              Full Name
            </label>
            <div className="relative mt-1.5">
              <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5C6F84]" />
              <input
                id="reg-name"
                type="text"
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                placeholder="e.g. Aarav Sharma"
                className="w-full rounded-xl border border-[#DCE5F0] bg-[#F4F7FB]/60 py-2.5 pl-10 pr-4 text-sm text-[#142536] focus:border-[#2878B5] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="reg-email" className="block text-xs font-semibold text-[#142536]">
              Email Address
            </label>
            <div className="relative mt-1.5">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5C6F84]" />
              <input
                id="reg-email"
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-[#DCE5F0] bg-[#F4F7FB]/60 py-2.5 pl-10 pr-4 text-sm text-[#142536] focus:border-[#2878B5] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="reg-phone" className="block text-xs font-semibold text-[#142536]">
                Phone Number
              </label>
              {phoneVerified && (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#15803D]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Verified (Demo OTP)
                </span>
              )}
            </div>
            <div className="mt-1.5 flex gap-2">
              <div className="relative flex-1">
                <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5C6F84]" />
                <input
                  id="reg-phone"
                  type="tel"
                  required
                  value={form.phone}
                  onChange={(e) => {
                    setForm({ ...form, phone: e.target.value });
                    setPhoneVerified(false);
                  }}
                  placeholder="+91 9876543210"
                  className="w-full rounded-xl border border-[#DCE5F0] bg-[#F4F7FB]/60 py-2.5 pl-10 pr-3 text-sm text-[#142536] focus:border-[#2878B5] focus:bg-white focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={handleSendDemoOtp}
                className="shrink-0 rounded-xl border border-[#DCE5F0] bg-[#EFF6FF] px-3 py-2 text-xs font-bold text-[#1D4E75] hover:bg-[#DBEAFE]"
              >
                {demoOtpCode ? 'Resend OTP' : 'Demo OTP'}
              </button>
            </div>

            {demoOtpCode && !phoneVerified && (
              <div className="mt-2.5 space-y-2 rounded-xl border border-[#2878B5]/25 bg-[#EFF6FF] p-3">
                <p className="text-[11px] font-semibold text-[#102D46]">
                  Simulated SMS OTP: <span className="font-mono-code font-bold">{demoOtpCode}</span>
                </p>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#5C6F84]" />
                    <input
                      type="text"
                      maxLength={6}
                      value={otpInput}
                      onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ''))}
                      placeholder="Enter 6-digit OTP"
                      className="font-mono-code w-full rounded-lg border border-[#DCE5F0] bg-white py-1.5 pl-8 pr-3 text-xs focus:border-[#2878B5] focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleVerifyDemoOtp}
                    className="rounded-lg bg-[#2878B5] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#1D4E75]"
                  >
                    Verify
                  </button>
                </div>
              </div>
            )}
          </div>

          <div>
            <label htmlFor="reg-password" className="block text-xs font-semibold text-[#142536]">
              Password
            </label>
            <div className="relative mt-1.5">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5C6F84]" />
              <input
                id="reg-password"
                type={showPass ? 'text' : 'password'}
                required
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="Min 8 chars, letters & numbers"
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

          <div>
            <label htmlFor="reg-confirm" className="block text-xs font-semibold text-[#142536]">
              Confirm Password
            </label>
            <div className="relative mt-1.5">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5C6F84]" />
              <input
                id="reg-confirm"
                type={showPass ? 'text' : 'password'}
                required
                value={form.confirmPassword}
                onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                placeholder="Re-enter your password"
                className="w-full rounded-xl border border-[#DCE5F0] bg-[#F4F7FB]/60 py-2.5 pl-10 pr-4 text-sm text-[#142536] focus:border-[#2878B5] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#2878B5] py-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#1D4E75] disabled:opacity-60"
          >
            <UserPlus className="h-4 w-4" />
            {submitting ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-[#5C6F84]">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-[#2878B5] hover:underline">
            Log in here
          </Link>
        </p>
      </div>
    </div>
  );
}
