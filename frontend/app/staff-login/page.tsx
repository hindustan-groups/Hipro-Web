"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Lock, Mail, Eye, EyeOff, Loader2, ShieldCheck, Briefcase, AlertCircle } from "lucide-react";

function StaffLoginInner() {
  const searchParams = useSearchParams();
  const inviteToken = searchParams.get("invite");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(Boolean(inviteToken));
  const [error, setError] = useState("");
  const [statusMsg, setStatusMsg] = useState(inviteToken ? "Activating your Staff Workspace..." : "");

  // 2FA state
  const [requires2FA, setRequires2FA] = useState(false);
  const [tempToken, setTempToken] = useState("");
  const [totpCode, setTotpCode] = useState("");

  useEffect(() => {
    if (!inviteToken) return;
    let cancelled = false;

    const activateWithToken = async () => {
      try {
        const res = await fetch("/api/auth/staff-invite-login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ token: inviteToken }),
        });
        const json = await res.json();
        if (cancelled) return;

        if (res.ok && json.success) {
          setStatusMsg("Account activated! Opening your Staff Dashboard...");
          window.location.href = "/admin/work";
          return;
        }
        setError(json.error || "Invite link expired. Please sign in with your email and password.");
      } catch {
        if (!cancelled) {
          setError("Unable to verify invite link. Please sign in with your email and password.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
          setStatusMsg("");
        }
      }
    };

    activateWithToken();
    return () => {
      cancelled = true;
    };
  }, [inviteToken]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/auth/login", {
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

      if (json.requires2FA) {
        setRequires2FA(true);
        setTempToken(json.tempToken);
        setLoading(false);
        return;
      }

      window.location.href = json.role === "admin" ? "/admin" : "/admin/work";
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
    <main className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-3xl shadow-2xl border border-slate-200 p-7 md:p-9 space-y-6">
        <div className="text-center space-y-2">
          <div className="w-14 h-14 rounded-2xl bg-indigo-600 text-white flex items-center justify-center mx-auto shadow-md">
            <Briefcase className="w-7 h-7" />
          </div>
          <span className="inline-flex items-center px-3 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-indigo-50 text-indigo-700 border border-indigo-200 font-mono">
            Hindustan Projects · Staff Portal
          </span>
          <h1 className="text-xl font-black text-slate-900">Employee &amp; Staff Sign In</h1>
          <p className="text-xs text-slate-500">
            Access your WorkSphere Tasks, Projects, Field GPS Check-Ins &amp; Assigned Portals.
          </p>
        </div>

        {statusMsg && (
          <div className="p-4 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs font-bold flex items-center gap-2.5">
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
              <label className="block font-bold text-slate-600 uppercase tracking-wider mb-1 text-[11px]">
                Official Email *
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@hindustanprojects.in"
                  className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-semibold focus:bg-white focus:ring-2 focus:ring-indigo-500/20 outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-600 uppercase tracking-wider mb-1 text-[11px]">
                Password *
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  required
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-mono focus:bg-white focus:ring-2 focus:ring-indigo-500/20 outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-3 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold uppercase tracking-wider transition-all shadow-sm disabled:opacity-50 inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
              <span>{loading ? "Signing In..." : "Sign In to Staff Portal"}</span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerify2FA} className="space-y-4 text-xs">
            <div>
              <label className="block font-bold text-slate-600 uppercase tracking-wider mb-1 text-[11px]">
                Google Authenticator 6-Digit Code
              </label>
              <input
                required
                type="text"
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value)}
                placeholder="123456"
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-center text-lg font-mono tracking-widest text-slate-900 outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold uppercase tracking-wider cursor-pointer"
            >
              {loading ? "Verifying..." : "Verify & Enter Workspace"}
            </button>
          </form>
        )}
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
