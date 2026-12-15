"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Lock, Mail, Eye, EyeOff, Loader2, ShieldCheck, AlertCircle, MapPin, ClipboardCheck, FileCheck2, ArrowLeft } from "lucide-react";
import Link from "next/link";
import PwaInstallButton from "@/components/pwa/PwaInstallButton";

function StaffLoginInner() {
  const searchParams = useSearchParams();
  const prefillEmail = searchParams.get("email") || "";
  const hasLegacyInvite = Boolean(searchParams.get("invite"));

  const [email, setEmail] = useState(prefillEmail);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [statusMsg, setStatusMsg] = useState(
    hasLegacyInvite ? "For your security, please enter your official email and password to sign in." : ""
  );

  // 2FA state
  const [requires2FA, setRequires2FA] = useState(false);
  const [tempToken, setTempToken] = useState("");
  const [totpCode, setTotpCode] = useState("");

  useEffect(() => {
    if (prefillEmail && !email) {
      setEmail(prefillEmail);
    }
  }, [prefillEmail, email]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/auth/staff-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const json = await res.json();

      if (!res.ok || !json.success) {
        setError(json.error || "Invalid email or password");
        setLoading(false);
        return;
      }

      window.location.href = "/staff";
    } catch {
      setError("Network error while signing in.");
      setLoading(false);
    }
  };

  const handleVerify2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login/verify-2fa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ tempToken, code: totpCode.trim() }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error || "Invalid authenticator code");
        setLoading(false);
        return;
      }
      window.location.href = "/admin/work";
    } catch {
      setError("Network error during 2FA verification.");
      setLoading(false);
    }
  };

  return (
    <main className="min-h-dvh bg-slate-50 flex flex-col items-center justify-center p-4 sm:p-6 relative overflow-hidden">
      {/* Subtle Ambient Background */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-32 -left-32 w-80 h-80 rounded-full bg-indigo-500/10 blur-3xl" />
        <div className="absolute -bottom-32 -right-32 w-96 h-96 rounded-full bg-blue-500/10 blur-3xl" />
      </div>

      <div className="relative z-10 w-full max-w-md space-y-4">
        <div className="flex items-center justify-between px-1">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Website</span>
          </Link>
          <PwaInstallButton label="Install Staff App" compact />
        </div>

        <div className="bg-white rounded-3xl shadow-xl border border-slate-200/90 overflow-hidden">
          {/* Branded App Header */}
          <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 px-6 py-7 text-white text-center relative">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-white p-2 border-2 border-indigo-400/40 flex items-center justify-center shadow-lg mb-3.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo.jpg"
                alt="Hindustan Projects Logo"
                className="w-full h-full object-contain"
              />
            </div>
            <span className="inline-flex items-center px-3 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-widest bg-indigo-500/20 text-indigo-200 border border-indigo-400/30 font-mono">
              Hindustan Projects · Staff App
            </span>
            <h1 className="text-xl font-black tracking-tight mt-2">
              {requires2FA ? "2-Step Verification" : "Employee Sign In"}
            </h1>
            <p className="text-[11px] text-indigo-200/90 mt-1">
              WorkSphere Tasks · GPS Attendance · Daily SOP · Payslips
            </p>
          </div>

          <div className="p-6 sm:p-7 space-y-5">
            {statusMsg && (
              <div className="p-3.5 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs font-bold flex items-center gap-2.5">
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                <span>{statusMsg}</span>
              </div>
            )}

            {error && (
              <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {!requires2FA ? (
              <form onSubmit={handleLogin} className="space-y-4 text-xs">
                <div>
                  <label className="block font-bold text-slate-600 uppercase tracking-wider mb-1.5 text-[10px]">
                    Official Email *
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                      <Mail className="w-4 h-4 text-slate-400" />
                    </div>
                    <input
                      required
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@hindustanprojects.in"
                      className="w-full h-11 pl-10 pr-3.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-semibold focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-600 uppercase tracking-wider mb-1.5 text-[10px]">
                    Password *
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                      <Lock className="w-4 h-4 text-slate-400" />
                    </div>
                    <input
                      required
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full h-11 pl-10 pr-11 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-mono focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-11 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:scale-[0.99] text-white font-bold uppercase tracking-wider transition-all shadow-sm disabled:opacity-50 inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                  <span>{loading ? "Signing In..." : "Sign In to Staff Portal"}</span>
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerify2FA} className="space-y-4 text-xs">
                <div>
                  <label className="block font-bold text-slate-600 uppercase tracking-wider mb-1.5 text-[10px]">
                    Google Authenticator 6-Digit Code
                  </label>
                  <input
                    required
                    type="text"
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value)}
                    placeholder="123456"
                    className="w-full h-12 px-4 bg-slate-50 border border-slate-200 rounded-xl text-center text-lg font-mono tracking-widest text-slate-900 focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-11 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold uppercase tracking-wider cursor-pointer"
                >
                  {loading ? "Verifying..." : "Verify & Enter Workspace"}
                </button>
              </form>
            )}

            {/* Quick Feature Pills */}
            <div className="pt-4 border-t border-slate-100 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-slate-50 p-2">
                <MapPin className="w-3.5 h-3.5 text-emerald-600 mx-auto mb-1" />
                <p className="text-[10px] font-bold text-slate-700">GPS Check-In</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-2">
                <ClipboardCheck className="w-3.5 h-3.5 text-indigo-600 mx-auto mb-1" />
                <p className="text-[10px] font-bold text-slate-700">Tasks &amp; SOP</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-2">
                <FileCheck2 className="w-3.5 h-3.5 text-amber-600 mx-auto mb-1" />
                <p className="text-[10px] font-bold text-slate-700">KYC &amp; Pay</p>
              </div>
            </div>

            <p className="text-[11px] text-center text-slate-500">
              Password bhool gaye? <strong className="text-slate-700">HR / Master Admin</strong> se reset karwayein.
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}

export default function StaffLoginPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-slate-900 flex items-center justify-center">
          <Loader2 className="w-7 h-7 animate-spin text-white" />
        </main>
      }
    >
      <StaffLoginInner />
    </Suspense>
  );
}
