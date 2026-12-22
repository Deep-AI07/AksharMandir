import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { api } from '../../services/api';
import { BrandLogo } from '../../components/common/BrandLogo';
import {
  Mail,
  Phone,
  Lock,
  KeyRound,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  ShieldCheck,
} from 'lucide-react';

export const ForgotPasswordPage: React.FC = () => {
  const { brandConfig, showToast } = useApp();
  const navigate = useNavigate();

  const [channel, setChannel] = useState<'EMAIL' | 'PHONE'>('EMAIL');
  const [identifier, setIdentifier] = useState('');
  const [step, setStep] = useState<'REQUEST' | 'VERIFY'>('REQUEST');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  const handleSendCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    const trimmed = identifier.trim();
    if (!trimmed) {
      setErrorMsg(
        channel === 'EMAIL'
          ? 'Please enter your registered email address.'
          : 'Please enter your verified mobile number.'
      );
      return;
    }

    try {
      setLoading(true);
      const res = await api.auth.forgotPasswordSendCode(channel, trimmed);
      setInfoMsg(res.message || 'Verification code sent.');
      setStep('VERIFY');
      showToast(res.message || 'Verification code sent.', 'success');
    } catch (err: any) {
      setErrorMsg(err.message || 'Unable to send verification code.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!/^\d{6}$/.test(code.trim())) {
      setErrorMsg('Please enter the 6-digit verification code.');
      return;
    }

    if (newPassword.length < 6) {
      setErrorMsg('New password must be at least 6 characters.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    try {
      setLoading(true);
      const res = await api.auth.forgotPasswordReset({
        channel,
        identifier: identifier.trim(),
        code: code.trim(),
        newPassword,
      });
      showToast(res.message || 'Password reset successfully! Please sign in.', 'success');
      navigate('/login', { replace: true });
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to reset password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[75vh] flex items-center justify-center px-4 py-12">
      <div className="max-w-md w-full bg-white p-8 rounded-3xl border border-[#eae5e2] shadow-xl space-y-6">
        <div className="flex items-center justify-between pb-3 border-b border-[#eae5e2]">
          <Link to="/login" className="text-xs font-semibold text-gray-500 hover:text-[#570000] flex items-center gap-1.5 transition-colors">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Sign In</span>
          </Link>
          <Link to="/" className="text-xs font-semibold text-gray-500 hover:text-[#570000] transition-colors">
            Home →
          </Link>
        </div>

        <div className="text-center space-y-2">
          <BrandLogo config={brandConfig} variant="compact" align="center" />
          <h1 className="text-2xl font-serif font-bold text-[#1f1c1b] pt-2">Reset Your Password</h1>
          <p className="text-xs text-gray-500">
            Receive a 6-digit verification code via your email or your verified mobile number.
          </p>
        </div>

        {/* Channel Switcher */}
        <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[#fbf9f8] border border-[#eae5e2] text-xs font-bold">
          <button
            type="button"
            disabled={step === 'VERIFY'}
            onClick={() => {
              setChannel('EMAIL');
              setIdentifier('');
              setErrorMsg('');
            }}
            className={`py-2.5 rounded-xl flex items-center justify-center gap-1.5 transition-all ${
              channel === 'EMAIL'
                ? 'bg-[#570000] text-[#fdcc87] shadow-xs'
                : 'text-gray-600 hover:text-[#570000]'
            } disabled:opacity-60`}
          >
            <Mail className="w-3.5 h-3.5" />
            <span>Email</span>
          </button>

          <button
            type="button"
            disabled={step === 'VERIFY'}
            onClick={() => {
              setChannel('PHONE');
              setIdentifier('');
              setErrorMsg('');
            }}
            className={`py-2.5 rounded-xl flex items-center justify-center gap-1.5 transition-all ${
              channel === 'PHONE'
                ? 'bg-[#570000] text-[#fdcc87] shadow-xs'
                : 'text-gray-600 hover:text-[#570000]'
            } disabled:opacity-60`}
          >
            <Phone className="w-3.5 h-3.5" />
            <span>Verified Mobile</span>
          </button>
        </div>

        {channel === 'PHONE' && step === 'REQUEST' && (
          <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-[11px] text-amber-800 flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
            <span>
              SMS codes are only sent if your mobile number is already verified in <strong>My Account → Profile Settings</strong>.
            </span>
          </div>
        )}

        {errorMsg && (
          <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {infoMsg && (
          <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{infoMsg}</span>
          </div>
        )}

        {step === 'REQUEST' ? (
          <form onSubmit={handleSendCode} className="space-y-4">
            <div>
              <label className="text-xs uppercase font-bold text-gray-500 block mb-1">
                {channel === 'EMAIL' ? 'Registered Email Address' : 'Verified Mobile Number'}
              </label>
              <div className="relative">
                {channel === 'EMAIL' ? (
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                ) : (
                  <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                )}
                <input
                  type={channel === 'EMAIL' ? 'email' : 'tel'}
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder={channel === 'EMAIL' ? 'name@example.com' : '+91 98765 43210'}
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#fbf9f8] border border-[#eae5e2] text-xs font-semibold focus:outline-hidden focus:border-[#570000]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 rounded-xl bg-[#570000] text-white hover:bg-[#800000] text-xs font-bold shadow-lg shadow-[#570000]/20 flex items-center justify-center gap-2 transition-all disabled:opacity-50"
            >
              <span>{loading ? 'Sending Verification Code...' : 'Send Verification Code'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        ) : (
          <form onSubmit={handleResetPassword} className="space-y-4 text-xs">
            <div>
              <label className="uppercase font-bold text-gray-500 block mb-1">6-Digit Verification Code</label>
              <div className="relative">
                <KeyRound className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="Enter 6-digit code"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#fbf9f8] border border-[#eae5e2] font-mono tracking-widest text-sm font-bold focus:outline-hidden focus:border-[#570000]"
                />
              </div>
            </div>

            <div>
              <label className="uppercase font-bold text-gray-500 block mb-1">New Password</label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-[#fbf9f8] border border-[#eae5e2] font-semibold focus:outline-hidden focus:border-[#570000]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(prev => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="uppercase font-bold text-gray-500 block mb-1">Confirm New Password</label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#fbf9f8] border border-[#eae5e2] font-semibold focus:outline-hidden focus:border-[#570000]"
                />
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setStep('REQUEST');
                  setCode('');
                  setErrorMsg('');
                }}
                className="px-4 py-3 rounded-xl border border-[#eae5e2] text-gray-600 font-bold hover:border-[#570000]"
              >
                Change
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 py-3 rounded-xl bg-[#570000] text-white hover:bg-[#800000] font-bold shadow-lg shadow-[#570000]/20 flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <span>{loading ? 'Resetting Password...' : 'Reset Password'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
