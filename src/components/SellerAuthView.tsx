import React, { useState } from 'react';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { SellerBrand, SellerProfile } from '../types';
import {
  signInSeller,
  signUpCustomer,
  signUpSeller,
} from '../services/sellerService';
import {
  generateSlugBase,
  normalizeIndianPhone,
  normalizeInstagramInput,
} from '../utils/validation';

interface SellerAuthViewProps {
  onAuthenticated: (profile: SellerProfile | null, brand: SellerBrand | null) => void;
}

type AuthMode = 'login' | 'customer-signup' | 'seller-signup';

export const SellerAuthView: React.FC<SellerAuthViewProps> = ({
  onAuthenticated,
}) => {
  const [mode, setMode] = useState<AuthMode>('login');

  // Login state (works for normal users, admins, and sellers)
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Normal User Sign Up state
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPassword, setCustomerPassword] = useState('');

  // Seller Sign Up state
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [brandName, setBrandName] = useState('');
  const [city, setCity] = useState('Kochi, Kerala');
  const [instagramHandle, setInstagramHandle] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [description, setDescription] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmationEmail, setConfirmationEmail] = useState<string | null>(null);

  const previewSlug = generateSlugBase(brandName || 'your-label');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!loginEmail.trim() || !loginPassword) {
      setErrorMsg('Please enter your email and password.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await signInSeller(loginEmail, loginPassword);
      onAuthenticated(res.profile, res.brand);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to sign in. Please check your credentials.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCustomerSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!customerName.trim()) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail.trim())) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (customerPassword.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await signUpCustomer({
        fullName: customerName.trim(),
        email: customerEmail.trim(),
        password: customerPassword,
      });

      if (result.requiresEmailConfirmation) {
        setConfirmationEmail(result.email);
      } else {
        onAuthenticated(result.profile, result.brand);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to create your account.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSellerSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!fullName.trim()) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }
    if (brandName.trim().length < 2) {
      setErrorMsg('Please enter your brand or studio name.');
      return;
    }
    if (!city.trim()) {
      setErrorMsg('Please enter your studio city (e.g., Kochi, Kerala).');
      return;
    }

    const instaCheck = normalizeInstagramInput(instagramHandle);
    if (!instaCheck.valid) {
      setErrorMsg(instaCheck.error ?? 'Invalid Instagram handle.');
      return;
    }

    const phoneCheck = normalizeIndianPhone(whatsappNumber);
    if (!phoneCheck.valid) {
      setErrorMsg(phoneCheck.error ?? 'Invalid 10-digit Indian WhatsApp number.');
      return;
    }

    if (description.trim().length < 20) {
      setErrorMsg('Please share a short brand description (at least 20 characters).');
      return;
    }

    setSubmitting(true);
    try {
      const result = await signUpSeller({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
        brandName: brandName.trim(),
        city: city.trim(),
        instagramUrl: instaCheck.url,
        whatsappNumber: phoneCheck.formatted,
        description: description.trim(),
      });

      if (result.requiresEmailConfirmation) {
        setConfirmationEmail(result.email);
      } else {
        onAuthenticated(result.profile, result.brand);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to complete seller registration.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmationEmail) {
    return (
      <div className="max-w-lg mx-auto border border-[#E5E2DC] bg-[#FAF9F6] p-6 sm:p-10">
        <div className="flex items-center gap-3 mb-4 text-[#1A1A1A]">
          <CheckCircle2 className="w-5 h-5 shrink-0" strokeWidth={1.5} />
          <h2 className="font-serif text-2xl font-normal">
            Confirm Your Email
          </h2>
        </div>
        <p className="text-[14px] leading-relaxed text-[#5C5852] mb-6">
          We sent a verification link to <strong className="text-[#1A1A1A]">{confirmationEmail}</strong>.
          Once confirmed, sign in below to access your Zopzo account.
        </p>
        <button
          type="button"
          onClick={() => {
            setLoginEmail(confirmationEmail);
            setConfirmationEmail(null);
            setMode('login');
          }}
          className="min-h-[44px] px-6 py-2.5 bg-[#1A1A1A] text-[#FAF9F6] text-[13px] font-medium hover:bg-[#333333] transition-colors"
        >
          Proceed to Sign In
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto">
      <div className="border border-[#E5E2DC] bg-[#FAF9F6] p-6 sm:p-10">
        {/* Header */}
        <div className="mb-7">
          <p className="text-[12px] tracking-[0.14em] uppercase text-[#5C5852] mb-2">
            {mode === 'seller-signup'
              ? 'Independent Studios & Artisans'
              : 'Zopzo Account Access'}
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-normal text-[#1A1A1A] mb-2">
            {mode === 'login'
              ? 'Sign In to Zopzo'
              : mode === 'customer-signup'
                ? 'Create User Account'
                : 'Sell on Zopzo'}
          </h1>
          <p className="text-[14px] leading-relaxed text-[#5C5852]">
            {mode === 'login'
              ? 'Sign in with your user, admin, or independent brand account.'
              : mode === 'customer-signup'
                ? 'Create a standard account on Zopzo with just your name and email.'
                : 'Onboard your independent Indian fashion label, manage small-batch inventory, and publish your curated storefront.'}
          </p>
        </div>

        {/* Mode Tabs */}
        <div className="grid grid-cols-3 border border-[#E5E2DC] bg-[#F3F0EA]/60 p-1 mb-7">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setErrorMsg(null);
            }}
            className={`min-h-[42px] px-2 text-[12px] sm:text-[13px] font-medium transition-colors whitespace-nowrap ${
              mode === 'login'
                ? 'bg-[#1A1A1A] text-[#FAF9F6]'
                : 'text-[#5C5852] hover:text-[#1A1A1A]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('customer-signup');
              setErrorMsg(null);
            }}
            className={`min-h-[42px] px-2 text-[12px] sm:text-[13px] font-medium transition-colors whitespace-nowrap ${
              mode === 'customer-signup'
                ? 'bg-[#1A1A1A] text-[#FAF9F6]'
                : 'text-[#5C5852] hover:text-[#1A1A1A]'
            }`}
          >
            User Sign Up
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('seller-signup');
              setErrorMsg(null);
            }}
            className={`min-h-[42px] px-2 text-[12px] sm:text-[13px] font-medium transition-colors whitespace-nowrap ${
              mode === 'seller-signup'
                ? 'bg-[#1A1A1A] text-[#FAF9F6]'
                : 'text-[#5C5852] hover:text-[#1A1A1A]'
            }`}
          >
            Brand Sign Up
          </button>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mb-6 border border-[#8C6239] bg-[#F3F0EA] px-4 py-3 text-[13px] text-[#1A1A1A]"
          >
            {errorMsg}
          </div>
        )}

        {mode === 'login' ? (
          <form onSubmit={handleLogin} className="space-y-5" noValidate>
            <div>
              <label
                htmlFor="account-login-email"
                className="block text-[12px] font-medium uppercase tracking-[0.08em] text-[#5C5852] mb-1.5"
              >
                Email
              </label>
              <input
                id="account-login-email"
                type="email"
                required
                autoComplete="email"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full min-h-[44px] px-3.5 bg-[#FAF9F6] border border-[#E5E2DC] focus:border-[#1A1A1A] focus:outline-none text-sm text-[#1A1A1A]"
              />
            </div>

            <div>
              <label
                htmlFor="account-login-password"
                className="block text-[12px] font-medium uppercase tracking-[0.08em] text-[#5C5852] mb-1.5"
              >
                Password
              </label>
              <input
                id="account-login-password"
                type="password"
                required
                autoComplete="current-password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full min-h-[44px] px-3.5 bg-[#FAF9F6] border border-[#E5E2DC] focus:border-[#1A1A1A] focus:outline-none text-sm text-[#1A1A1A]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[48px] px-6 py-3 bg-[#1A1A1A] text-[#FAF9F6] text-[13px] font-medium tracking-[0.04em] hover:bg-[#333333] transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <span>{submitting ? 'Signing In...' : 'Sign In'}</span>
              {!submitting && <ArrowRight className="w-4 h-4" strokeWidth={1.5} />}
            </button>
          </form>
        ) : mode === 'customer-signup' ? (
          <form onSubmit={handleCustomerSignUp} className="space-y-5" noValidate>
            <div>
              <label
                htmlFor="customer-signup-name"
                className="block text-[12px] font-medium uppercase tracking-[0.08em] text-[#5C5852] mb-1.5"
              >
                Full Name *
              </label>
              <input
                id="customer-signup-name"
                type="text"
                required
                autoComplete="name"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Your full name"
                className="w-full min-h-[44px] px-3.5 bg-[#FAF9F6] border border-[#E5E2DC] focus:border-[#1A1A1A] focus:outline-none text-sm text-[#1A1A1A]"
              />
            </div>

            <div>
              <label
                htmlFor="customer-signup-email"
                className="block text-[12px] font-medium uppercase tracking-[0.08em] text-[#5C5852] mb-1.5"
              >
                Email *
              </label>
              <input
                id="customer-signup-email"
                type="email"
                required
                autoComplete="email"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full min-h-[44px] px-3.5 bg-[#FAF9F6] border border-[#E5E2DC] focus:border-[#1A1A1A] focus:outline-none text-sm text-[#1A1A1A]"
              />
            </div>

            <div>
              <label
                htmlFor="customer-signup-password"
                className="block text-[12px] font-medium uppercase tracking-[0.08em] text-[#5C5852] mb-1.5"
              >
                Password *
              </label>
              <input
                id="customer-signup-password"
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                value={customerPassword}
                onChange={(e) => setCustomerPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full min-h-[44px] px-3.5 bg-[#FAF9F6] border border-[#E5E2DC] focus:border-[#1A1A1A] focus:outline-none text-sm text-[#1A1A1A]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[48px] px-6 py-3 bg-[#1A1A1A] text-[#FAF9F6] text-[13px] font-medium tracking-[0.04em] hover:bg-[#333333] transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <span>{submitting ? 'Creating Account...' : 'Create Account'}</span>
              {!submitting && <ArrowRight className="w-4 h-4" strokeWidth={1.5} />}
            </button>
          </form>
        ) : (
          <form onSubmit={handleSellerSignUp} className="space-y-5" noValidate>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="signup-fullname"
                  className="block text-[12px] font-medium uppercase tracking-[0.08em] text-[#5C5852] mb-1.5"
                >
                  Full Name *
                </label>
                <input
                  id="signup-fullname"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Ananya Menon"
                  className="w-full min-h-[44px] px-3.5 bg-[#FAF9F6] border border-[#E5E2DC] focus:border-[#1A1A1A] focus:outline-none text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="signup-email"
                  className="block text-[12px] font-medium uppercase tracking-[0.08em] text-[#5C5852] mb-1.5"
                >
                  Email *
                </label>
                <input
                  id="signup-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="studio@koraandloom.in"
                  className="w-full min-h-[44px] px-3.5 bg-[#FAF9F6] border border-[#E5E2DC] focus:border-[#1A1A1A] focus:outline-none text-sm"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="signup-password"
                className="block text-[12px] font-medium uppercase tracking-[0.08em] text-[#5C5852] mb-1.5"
              >
                Password *
              </label>
              <input
                id="signup-password"
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full min-h-[44px] px-3.5 bg-[#FAF9F6] border border-[#E5E2DC] focus:border-[#1A1A1A] focus:outline-none text-sm"
              />
            </div>

            <div className="pt-3 border-t border-[#E5E2DC] space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="signup-brandname"
                    className="block text-[12px] font-medium uppercase tracking-[0.08em] text-[#5C5852] mb-1.5"
                  >
                    Brand Name *
                  </label>
                  <input
                    id="signup-brandname"
                    type="text"
                    required
                    value={brandName}
                    onChange={(e) => setBrandName(e.target.value)}
                    placeholder="Kora & Loom"
                    className="w-full min-h-[44px] px-3.5 bg-[#FAF9F6] border border-[#E5E2DC] focus:border-[#1A1A1A] focus:outline-none text-sm"
                  />
                  <span className="mt-1 block text-[11px] text-[#5C5852] truncate">
                    Storefront URL: /?brand={previewSlug}
                  </span>
                </div>

                <div>
                  <label
                    htmlFor="signup-city"
                    className="block text-[12px] font-medium uppercase tracking-[0.08em] text-[#5C5852] mb-1.5"
                  >
                    City / Origin *
                  </label>
                  <input
                    id="signup-city"
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Kochi, Kerala"
                    className="w-full min-h-[44px] px-3.5 bg-[#FAF9F6] border border-[#E5E2DC] focus:border-[#1A1A1A] focus:outline-none text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="signup-instagram"
                    className="block text-[12px] font-medium uppercase tracking-[0.08em] text-[#5C5852] mb-1.5"
                  >
                    Instagram Handle
                  </label>
                  <input
                    id="signup-instagram"
                    type="text"
                    value={instagramHandle}
                    onChange={(e) => setInstagramHandle(e.target.value)}
                    placeholder="@koraandloom"
                    className="w-full min-h-[44px] px-3.5 bg-[#FAF9F6] border border-[#E5E2DC] focus:border-[#1A1A1A] focus:outline-none text-sm"
                  />
                </div>

                <div>
                  <label
                    htmlFor="signup-whatsapp"
                    className="block text-[12px] font-medium uppercase tracking-[0.08em] text-[#5C5852] mb-1.5"
                  >
                    WhatsApp Number (India) *
                  </label>
                  <input
                    id="signup-whatsapp"
                    type="tel"
                    required
                    value={whatsappNumber}
                    onChange={(e) => setWhatsappNumber(e.target.value)}
                    placeholder="9847012345"
                    className="w-full min-h-[44px] px-3.5 bg-[#FAF9F6] border border-[#E5E2DC] focus:border-[#1A1A1A] focus:outline-none text-sm tabular-nums"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="signup-description"
                    className="block text-[12px] font-medium uppercase tracking-[0.08em] text-[#5C5852]"
                  >
                    Short Brand Description *
                  </label>
                  <span className="text-[11px] text-[#5C5852] tabular-nums">
                    {description.length}/400
                  </span>
                </div>
                <textarea
                  id="signup-description"
                  rows={3}
                  maxLength={400}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe your textiles, regional craft roots, and design philosophy..."
                  className="w-full p-3.5 bg-[#FAF9F6] border border-[#E5E2DC] focus:border-[#1A1A1A] focus:outline-none text-sm leading-relaxed"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[48px] px-6 py-3 bg-[#1A1A1A] text-[#FAF9F6] text-[13px] font-medium tracking-[0.04em] hover:bg-[#333333] transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <span>
                {submitting ? 'Creating Studio Profile...' : 'Submit Brand Application'}
              </span>
              {!submitting && <ArrowRight className="w-4 h-4" strokeWidth={1.5} />}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
