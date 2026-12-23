import React, { useState, useEffect, useCallback } from 'react';
import { X, Phone, Key, AlertCircle, RotateCw, Copy, Check, ExternalLink } from 'lucide-react';
import { sendOTP, verifyOTP, startWhatsAppLogin, pollWhatsAppLoginStatus } from '../api/auth';
import type { UserProfile, WhatsAppLoginStartResponse } from '../api/auth';

const WhatsAppLogo: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <circle cx="16" cy="16" r="16" fill="#25D366" />
    <path
      fill="#FFFFFF"
      d="M23.5 18.8c-.4-.2-2.2-1.1-2.5-1.2-.3-.1-.6-.2-.8.2-.2.4-.9 1.2-1.1 1.4-.2.2-.4.3-.8.1-.4-.2-1.5-.6-2.9-1.8-1.1-.9-1.8-2.1-2-2.5-.2-.4 0-.6.2-.8.2-.2.4-.4.5-.6.2-.2.2-.4.3-.6.1-.2 0-.5-.1-.7-.1-.2-.8-2-1.1-2.7-.3-.7-.6-.6-.8-.6h-.7c-.2 0-.6.1-.9.4-.3.4-1.2 1.2-1.2 2.9s1.3 3.4 1.4 3.6c.2.2 2.5 3.8 6 5.3.8.4 1.5.6 2 .8.8.3 1.6.2 2.2.1.7-.1 2.2-.9 2.5-1.8.3-.9.3-1.6.2-1.8-.1-.2-.3-.3-.7-.5z"
    />
  </svg>
);

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (token: string, user: UserProfile) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose, onSuccess }) => {
  const [step, setStep] = useState<'wa_tap' | 'wa_waiting' | 'input' | 'otp'>('wa_tap');

  // 1-Tap WhatsApp Login state
  const [waSession, setWaSession] = useState<WhatsAppLoginStartResponse | null>(null);
  const [waSecondsLeft, setWaSecondsLeft] = useState<number>(300);
  const [waExpired, setWaExpired] = useState<boolean>(false);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);

  // Legacy OTP fields
  const [phone, setPhone] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [waNotice, setWaNotice] = useState<string | null>(null);
  const [devOtp, setDevOtp] = useState<string | null>(null);

  // 2-Minute Timer state (120 seconds)
  const [timerSeconds, setTimerSeconds] = useState<number>(120);
  const [isTimerExpired, setIsTimerExpired] = useState<boolean>(false);
  const [timerKey, setTimerKey] = useState<number>(0);

  const handleClose = useCallback(() => {
    onClose();
    setStep('wa_tap');
    setWaSession(null);
    setWaSecondsLeft(300);
    setWaExpired(false);
    setCopiedCode(false);
    setErrorMsg(null);
    setSuccessMsg(null);
    setWaNotice(null);
    setDevOtp(null);
    setOtpCode('');
  }, [onClose]);

  // Pre-fetch 1-Tap session when modal opens so clicking Continue launches WhatsApp synchronously
  useEffect(() => {
    if (!isOpen || step !== 'wa_tap' || waSession) return;
    let active = true;
    startWhatsAppLogin()
      .then((res) => {
        if (active) {
          setWaSession(res);
          setWaSecondsLeft(res.expires_in || 300);
          setWaExpired(false);
        }
      })
      .catch(() => {
        // Fallback: clicking Continue with WhatsApp will fetch on demand
      });
    return () => {
      active = false;
    };
  }, [isOpen, step, waSession]);

  // 1-Tap WhatsApp countdown & polling effect
  useEffect(() => {
    if (!isOpen || step !== 'wa_waiting' || !waSession || waExpired) return;

    const countdown = setInterval(() => {
      setWaSecondsLeft((prev) => {
        if (prev <= 1) {
          setWaExpired(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    let inFlight = false;
    let finished = false;
    const checkStatusOnce = async () => {
      if (inFlight || finished) return;
      inFlight = true;
      try {
        const res = await pollWhatsAppLoginStatus(waSession.session_id);
        if (res.status === 'verified' && res.token && res.user) {
          finished = true;
          onSuccess(res.token, res.user);
          handleClose();
        } else if (res.status === 'expired' || res.status === 'invalid' || res.status === 'consumed') {
          finished = true;
          setWaExpired(true);
          setErrorMsg('Session expired. Please start a fresh WhatsApp login.');
        }
      } catch {
        // Ignore transient network hiccups while polling
      } finally {
        inFlight = false;
      }
    };

    const poller = setInterval(checkStatusOnce, 1500);
    const handleResumeCheck = () => {
      if (document.visibilityState === 'visible') {
        checkStatusOnce();
      }
    };
    window.addEventListener('focus', checkStatusOnce);
    document.addEventListener('visibilitychange', handleResumeCheck);

    return () => {
      clearInterval(countdown);
      clearInterval(poller);
      window.removeEventListener('focus', checkStatusOnce);
      document.removeEventListener('visibilitychange', handleResumeCheck);
    };
  }, [isOpen, step, waSession, waExpired, onSuccess, handleClose]);

  // 2-Minute OTP Countdown Timer Effect
  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | null = null;
    if (isOpen && step === 'otp') {
      setTimerSeconds(120);
      setIsTimerExpired(false);

      interval = setInterval(() => {
        setTimerSeconds((prev) => {
          if (prev <= 1) {
            if (interval) clearInterval(interval);
            setIsTimerExpired(true);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      setTimerSeconds(120);
      setIsTimerExpired(false);
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isOpen, step, timerKey]);

  const formatTimer = (secs: number) => {
    const minutes = Math.floor(secs / 60);
    const seconds = secs % 60;
    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  };

  const getWhatsAppAppUrl = (session: WhatsAppLoginStartResponse) => {
    const prefill = `Verify BanaoKuch3D Login Code: ${session.code}`;
    return `whatsapp://send?phone=${encodeURIComponent(session.business_number)}&text=${encodeURIComponent(prefill)}`;
  };

  const launchWhatsAppWithoutBlankTab = (session: WhatsAppLoginStartResponse) => {
    window.location.href = getWhatsAppAppUrl(session);
  };

  const handleStartWhatsAppTap = async () => {
    if (loading) return;
    setErrorMsg(null);
    setCopiedCode(false);

    if (waSession && !waExpired) {
      setWaSecondsLeft(waSession.expires_in || 300);
      setStep('wa_waiting');
      launchWhatsAppWithoutBlankTab(waSession);
      return;
    }

    setLoading(true);
    try {
      const res = await startWhatsAppLogin();
      setWaSession(res);
      setWaSecondsLeft(res.expires_in || 300);
      setWaExpired(false);
      setStep('wa_waiting');
      launchWhatsAppWithoutBlankTab(res);
    } catch (err: any) {
      setErrorMsg(err.message || 'Could not start WhatsApp verification. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyCode = async () => {
    if (!waSession) return;
    try {
      await navigator.clipboard.writeText(`Verify BanaoKuch3D Login Code: ${waSession.code}`);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  const handleResendOTP = async () => {
    if (loading) return;
    setLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    setOtpCode('');
    try {
      const res = await sendOTP(`+91${phone}`);
      setDevOtp(res.dev_otp || null);
      setTimerKey((k) => k + 1);
      setSuccessMsg(
        res.dev_otp
          ? 'New Dev OTP generated and shown below!'
          : 'New 6-digit OTP code sent to your WhatsApp!'
      );
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to resend WhatsApp OTP.');
    } finally {
      setLoading(false);
    }
  };

  // Step 1: Request OTP
  const handleSendOTP = async (e: React.FormEvent) => {
    e.preventDefault();
    if (phone.length !== 10) {
      setErrorMsg('Please enter a valid 10-digit mobile number.');
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    setWaNotice(null);
    setDevOtp(null);
    try {
      const res = await sendOTP(`+91${phone}`);
      setDevOtp(res.dev_otp || null);
      setStep('otp');
      setTimerKey((k) => k + 1);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to send WhatsApp verification code.');
    } finally {
      setLoading(false);
    }
  };

  // Step 2: Validate OTP & Authenticate
  const handleVerifyOTP = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isTimerExpired) {
      setErrorMsg('Verification code has expired. Please click "Resend OTP" to get a new code.');
      return;
    }
    if (!otpCode.trim()) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const response = await verifyOTP(`+91${phone}`, otpCode.trim());
      onSuccess(response.token, response.user);
      handleClose();
    } catch (err: any) {
      setErrorMsg(err.message || 'Verification failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 select-none">
      {/* Backdrop */}
      <div 
        onClick={handleClose}
        className="absolute inset-0 bg-black/40 backdrop-blur-xs animate-in fade-in duration-200"
      />

      {/* Auth Modal Box */}
      <div className="relative bg-white w-full max-w-sm rounded-3xl p-6 shadow-2xl flex flex-col gap-4 animate-in slide-in-from-bottom duration-300">
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
          <div className="flex items-center gap-2 text-left">
            <WhatsAppLogo className="w-5 h-5 shrink-0" />
            <h3 className="text-sm font-black uppercase tracking-wider text-gray-900">
              {step === 'otp' ? 'Verify OTP' : 'Login with WhatsApp'}
            </h3>
          </div>
          <button 
            onClick={handleClose}
            className="p-1.5 rounded-full hover:bg-gray-100 text-gray-400 hover:text-gray-900 transition-colors cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* 1-Tap WhatsApp Login: Start */}
        {step === 'wa_tap' ? (
          <div className="flex flex-col gap-3.5 text-left">
            <p className="text-xs text-gray-600 font-medium leading-relaxed">
              Sign in instantly in 1 tap using your WhatsApp account — no password or waiting for SMS/OTP.
            </p>

            {errorMsg && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-xl text-[11px] font-semibold flex items-start gap-2 animate-in fade-in">
                <AlertCircle size={14} className="shrink-0 mt-0.5 text-red-500" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleStartWhatsAppTap}
              disabled={loading}
              className="w-full py-3 bg-[#041E42] hover:bg-[#082a56] disabled:bg-gray-300 disabled:text-gray-500 text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer shadow-sm"
            >
              <WhatsAppLogo className="w-4 h-4 shrink-0" />
              <span>{loading ? 'Preparing WhatsApp Link...' : 'Continue with WhatsApp'}</span>
            </button>

            <div className="flex items-center justify-between pt-1 border-t border-gray-100">
              <span className="text-[10px] text-gray-400 font-medium">Instant auto-verification</span>
              <button
                type="button"
                onClick={() => {
                  setStep('input');
                  setErrorMsg(null);
                }}
                className="text-[11px] font-bold text-[#041E42] hover:underline cursor-pointer"
              >
                Use 6-digit OTP instead
              </button>
            </div>
          </div>
        ) : step === 'wa_waiting' && waSession ? (
          <div className="flex flex-col gap-3 text-left">
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className={`w-2 h-2 rounded-full ${waExpired ? 'bg-red-500' : 'bg-emerald-500 animate-pulse'}`} />
                <span className="text-xs font-bold text-emerald-950">
                  {waExpired ? 'Verification expired' : 'Tap Send in WhatsApp'}
                </span>
              </div>
              <span className="font-mono text-[11px] font-bold text-emerald-800">
                {formatTimer(waSecondsLeft)}
              </span>
            </div>

            <p className="text-[11px] text-gray-600 leading-relaxed">
              Send the pre-filled message to our official WhatsApp (+{waSession.business_number}). This page logs you in automatically within 2 seconds.
            </p>

            {errorMsg && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-xl text-[11px] font-semibold flex items-start gap-2">
                <AlertCircle size={14} className="shrink-0 mt-0.5 text-red-500" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5 flex items-center justify-between gap-2">
              <div>
                <div className="text-[10px] uppercase font-bold text-gray-400">Verification Code</div>
                <div className="font-mono text-sm font-black tracking-wider text-gray-900">{waSession.code}</div>
              </div>
              <button
                type="button"
                onClick={handleCopyCode}
                className="px-2.5 py-1.5 rounded-lg bg-white border border-gray-200 hover:bg-gray-100 text-[11px] font-bold text-gray-700 inline-flex items-center gap-1 cursor-pointer"
              >
                {copiedCode ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                <span>{copiedCode ? 'Copied' : 'Copy'}</span>
              </button>
            </div>

            {!waExpired ? (
              <div className="flex flex-col gap-2">
                <a
                  href={getWhatsAppAppUrl(waSession)}
                  className="w-full py-3 bg-[#25D366] hover:bg-[#1fb958] text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 shadow-sm"
                >
                  <WhatsAppLogo className="w-4 h-4 shrink-0" />
                  <span>Open WhatsApp</span>
                </a>
                <a
                  href={waSession.wa_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] font-semibold text-gray-500 hover:text-gray-800 inline-flex items-center justify-center gap-1"
                >
                  <span>Or use WhatsApp Web in browser</span>
                  <ExternalLink size={11} />
                </a>
              </div>
            ) : (
              <button
                type="button"
                onClick={async () => {
                  setWaSession(null);
                  setWaExpired(false);
                  setLoading(true);
                  try {
                    const fresh = await startWhatsAppLogin();
                    setWaSession(fresh);
                    setWaSecondsLeft(fresh.expires_in || 300);
                    launchWhatsAppWithoutBlankTab(fresh);
                  } catch (err: any) {
                    setErrorMsg(err.message || 'Could not restart WhatsApp verification.');
                  } finally {
                    setLoading(false);
                  }
                }}
                disabled={loading}
                className="w-full py-3 bg-[#041E42] hover:bg-[#082a56] text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCw size={13} className={loading ? 'animate-spin' : ''} />
                <span>Try Again</span>
              </button>
            )}

            <div className="flex items-center justify-between pt-1 border-t border-gray-100">
              <button
                type="button"
                onClick={() => {
                  setStep('wa_tap');
                  setWaSession(null);
                  setErrorMsg(null);
                }}
                className="text-[11px] font-bold text-gray-500 hover:text-gray-900 cursor-pointer"
              >
                ← Back
              </button>
              <button
                type="button"
                onClick={() => {
                  setStep('input');
                  setWaSession(null);
                  setErrorMsg(null);
                }}
                className="text-[11px] font-bold text-[#041E42] hover:underline cursor-pointer"
              >
                Use 6-digit OTP instead
              </button>
            </div>
          </div>
        ) : step === 'input' ? (
          <div className="flex flex-col gap-3.5">
            <p className="text-xs text-gray-500 font-medium text-left">
              Enter your 10-digit WhatsApp number to receive a 6-digit login code.
            </p>
            {waNotice && (
              <p className="text-[10px] text-amber-800 bg-amber-50 p-2 rounded-lg font-semibold border border-amber-200 text-left">
                {waNotice}
              </p>
            )}

            {/* Error Callout */}
            {errorMsg && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-xl text-[11px] font-semibold flex items-start gap-2 animate-in fade-in">
                <AlertCircle size={14} className="shrink-0 mt-0.5 text-red-500" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleSendOTP} className="flex flex-col gap-3.5 text-left">
              <div className="flex flex-col gap-1">
                <label className="text-[10px] uppercase font-bold text-gray-500">Mobile Number</label>
                <div className="relative flex items-center">
                  <Phone size={13} className="absolute left-3 text-gray-400" />
                  <span className="absolute left-8 text-xs font-bold text-gray-700 select-none">+91</span>
                  <input 
                    type="tel" 
                    required 
                    autoFocus
                    maxLength={10}
                    pattern="[0-9]{10}"
                    value={phone}
                    onChange={(e) => {
                      const cleanVal = e.target.value.replace(/[^0-9]/g, '');
                      setPhone(cleanVal);
                    }}
                    placeholder="9876543210"
                    className="w-full bg-white border border-gray-200 text-xs font-semibold pl-16 pr-3 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#041E42]/20 focus:border-[#041E42]"
                  />
                </div>
              </div>

              <button 
                type="submit"
                disabled={loading || phone.length !== 10}
                className="w-full py-3 bg-[#041E42] hover:bg-[#082a56] disabled:bg-gray-300 disabled:text-gray-500 disabled:cursor-not-allowed text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer shadow-sm"
              >
                <WhatsAppLogo className="w-4 h-4 shrink-0" />
                <span>{loading ? 'Sending OTP...' : 'Send WhatsApp OTP'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setStep('wa_tap');
                  setErrorMsg(null);
                }}
                className="text-[11px] font-bold text-gray-500 hover:text-[#041E42] text-center cursor-pointer pt-1"
              >
                ← Back to 1-Tap WhatsApp Login
              </button>
            </form>
          </div>
        ) : (
          /* Step 2: Minimal OTP Verification */
          <div className="flex flex-col gap-3 text-left">
            <div className="flex items-center justify-between text-xs bg-emerald-50/70 border border-emerald-200/80 rounded-xl px-3 py-2">
              <span className="text-emerald-900 font-semibold">
                Sent to <strong className="font-bold">+91 {phone}</strong>
              </span>
              <button
                type="button"
                onClick={() => {
                  setStep('input');
                  setErrorMsg(null);
                  setSuccessMsg(null);
                  setWaNotice(null);
                  setDevOtp(null);
                  setOtpCode('');
                }}
                className="text-[11px] font-bold text-[#041E42] hover:underline cursor-pointer"
              >
                Change
              </button>
            </div>

            {devOtp && (
              <div className="bg-amber-50 border border-amber-300 rounded-xl px-3 py-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold uppercase text-amber-800">Dev OTP:</span>
                  <span className="font-mono text-sm font-black tracking-widest text-amber-950">{devOtp}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setOtpCode(devOtp)}
                  className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-[10px] font-bold cursor-pointer"
                >
                  Auto-Fill
                </button>
              </div>
            )}

            {successMsg && (
              <p className="text-[11px] font-semibold text-emerald-700">{successMsg}</p>
            )}

            {errorMsg && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-xl text-[11px] font-semibold flex items-start gap-2">
                <AlertCircle size={14} className="shrink-0 mt-0.5 text-red-500" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleVerifyOTP} className="flex flex-col gap-3 text-left">
              <div className="relative">
                <Key size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input 
                  type="text" 
                  inputMode="numeric"
                  autoFocus
                  required 
                  maxLength={6}
                  disabled={isTimerExpired || loading}
                  value={otpCode}
                  onChange={(e) => {
                    const clean = e.target.value.replace(/[^0-9]/g, '').slice(0, 6);
                    setOtpCode(clean);
                  }}
                  placeholder={isTimerExpired ? "OTP EXPIRED" : "Enter 6-digit OTP"}
                  className={`w-full text-sm font-black tracking-[0.35em] text-center pl-10 pr-3 py-2.5 rounded-xl transition-all focus:outline-none ${
                    isTimerExpired 
                      ? 'bg-gray-100 border border-red-200 text-gray-400 cursor-not-allowed' 
                      : 'bg-white border border-gray-300 text-gray-900 focus:border-[#041E42] focus:ring-2 focus:ring-[#041E42]/15'
                  }`}
                />
              </div>

              <div className="flex items-center justify-between text-[11px] text-gray-500">
                <span>{isTimerExpired ? 'Code expired' : "Didn't receive code?"}</span>
                {!isTimerExpired ? (
                  <span className="font-mono font-semibold text-gray-600">
                    Resend in {formatTimer(timerSeconds)}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={handleResendOTP}
                    disabled={loading}
                    className="font-bold text-[#041E42] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCw size={11} className={loading ? 'animate-spin' : ''} />
                    <span>Resend OTP</span>
                  </button>
                )}
              </div>

              <button 
                type="submit"
                disabled={loading || isTimerExpired || otpCode.length !== 6}
                className="w-full py-3 bg-[#041E42] hover:bg-[#082a56] disabled:bg-gray-300 disabled:text-gray-500 disabled:cursor-not-allowed text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer shadow-sm"
              >
                {loading ? 'Verifying...' : isTimerExpired ? 'OTP Expired' : 'Verify & Login'}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
