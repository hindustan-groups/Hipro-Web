"use client";

import { useEffect } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[Admin Error]", error);
  }, [error]);

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] px-4 text-center">
      <div className="w-16 h-16 rounded-2xl bg-red-50 border border-red-200 flex items-center justify-center mb-6">
        <AlertTriangle className="w-8 h-8 text-red-600" />
      </div>
      <h2 className="text-2xl font-bold text-slate-900 mb-2">Something went wrong</h2>
      <p className="text-slate-600 text-sm mb-3 max-w-md">
        An error occurred in the admin panel. The user-facing site is unaffected.
      </p>
      {error?.message && (
        <code className="text-xs bg-red-50 border border-red-200 text-red-700 px-4 py-2 rounded-xl mb-6 max-w-full sm:max-w-md block break-words">
          {error.message}
        </code>
      )}
      <button
        onClick={reset}
        className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold px-6 py-2.5 rounded-xl text-sm transition-colors cursor-pointer"
      >
        <RefreshCw className="w-4 h-4 shrink-0" />
        <span>Try Again</span>
      </button>
    </div>
  );
}
