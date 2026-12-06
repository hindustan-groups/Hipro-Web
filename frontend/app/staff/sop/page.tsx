"use client";

import { useEffect, useState, useCallback } from "react";
import { ClipboardCheck, Clock, CheckSquare, Square, Loader2, Send } from "lucide-react";

const STAFF_HEADERS = { "x-work-portal": "staff" };

export default function StaffSopPage() {
  const [loading, setLoading] = useState(true);
  const [disabled, setDisabled] = useState(false);
  const [sops, setSops] = useState<any[]>([]);
  const [currentTime, setCurrentTime] = useState("");
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean[]>>({});
  const [remarksMap, setRemarksMap] = useState<Record<string, string>>({});
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const loadSops = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/work/sop/daily", {
        credentials: "include",
        cache: "no-store",
        headers: STAFF_HEADERS,
      });
      const json = await res.json();
      if (json?.success) {
        setDisabled(Boolean(json.disabled));
        setCurrentTime(json.currentTimeIst || "");
        const list = json.sops || [];
        setSops(list);
        const nextChecked: Record<string, boolean[]> = {};
        const nextRemarks: Record<string, string> = {};
        for (const s of list) {
          nextChecked[s.templateId] = s.submission?.completedItems?.length
            ? s.submission.completedItems
            : (s.items || []).map(() => false);
          nextRemarks[s.templateId] = s.submission?.remarks || "";
        }
        setCheckedMap(nextChecked);
        setRemarksMap(nextRemarks);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSops();
  }, [loadSops]);

  const toggleItem = (templateId: string, idx: number) => {
    setCheckedMap((prev) => {
      const arr = [...(prev[templateId] || [])];
      arr[idx] = !arr[idx];
      return { ...prev, [templateId]: arr };
    });
  };

  const handleSubmit = async (templateId: string) => {
    setSubmittingId(templateId);
    setToast(null);
    try {
      const res = await fetch("/api/work/sop/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...STAFF_HEADERS },
        credentials: "include",
        body: JSON.stringify({
          templateId,
          completedItems: checkedMap[templateId] || [],
          remarks: remarksMap[templateId] || "",
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setToast(json.message || "Daily SOP submitted!");
        loadSops();
      }
    } finally {
      setSubmittingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-white border border-slate-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
            <ClipboardCheck className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-black text-slate-900">My Daily SOP Checklists</h1>
            <p className="text-xs text-slate-500">
              Complete &amp; submit your daily SOP before the fixed cut-off time. {currentTime ? `Current IST: ${currentTime}` : ""}
            </p>
          </div>
        </div>
      </div>

      {toast && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 text-xs font-bold flex items-center justify-between">
          <span>{toast}</span>
          <button type="button" onClick={() => setToast(null)} className="cursor-pointer">✕</button>
        </div>
      )}

      {loading ? (
        <div className="py-14 text-center"><Loader2 className="w-7 h-7 animate-spin text-indigo-600 mx-auto" /></div>
      ) : disabled ? (
        <div className="rounded-3xl bg-white border border-slate-200 p-10 text-center text-xs text-slate-500">
          Daily SOP module is currently turned OFF by Master Admin.
        </div>
      ) : sops.length === 0 ? (
        <div className="rounded-3xl bg-white border border-slate-200 p-10 text-center text-xs text-slate-500">
          No Daily SOP checklists are assigned to your department/role yet.
        </div>
      ) : (
        <div className="space-y-4">
          {sops.map((s) => {
            const checked = checkedMap[s.templateId] || [];
            const doneCount = checked.filter(Boolean).length;
            return (
              <div key={s.templateId} className="rounded-3xl bg-white border border-slate-200 p-5 space-y-4 shadow-2xs">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                  <div>
                    <h2 className="text-sm font-black text-slate-900">{s.title}</h2>
                    {s.description && <p className="text-xs text-slate-500 mt-0.5">{s.description}</p>}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-indigo-50 text-indigo-800 border border-indigo-200 text-[11px] font-mono font-bold">
                      <Clock className="w-3.5 h-3.5" /> Last Time: {s.cutoffTime}
                    </span>
                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-black border ${
                      s.status === "ON_TIME"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : s.status === "LATE"
                        ? "bg-amber-50 text-amber-800 border-amber-200"
                        : s.status === "MISSED"
                        ? "bg-red-50 text-red-700 border-red-200"
                        : "bg-blue-50 text-blue-700 border-blue-200"
                    }`}>
                      {s.status}
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  {(s.items || []).map((item: string, idx: number) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => toggleItem(s.templateId, idx)}
                      className="w-full flex items-center gap-3 p-3 rounded-2xl border border-slate-200 hover:bg-slate-50 text-left text-xs cursor-pointer"
                    >
                      {checked[idx] ? (
                        <CheckSquare className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : (
                        <Square className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                      <span className={checked[idx] ? "line-through text-slate-400 font-medium" : "text-slate-800 font-bold"}>
                        {item}
                      </span>
                    </button>
                  ))}
                </div>

                <div className="flex flex-col sm:flex-row gap-2 pt-2">
                  <input
                    value={remarksMap[s.templateId] || ""}
                    onChange={(e) => setRemarksMap((prev) => ({ ...prev, [s.templateId]: e.target.value }))}
                    placeholder="Daily summary / remarks (optional)..."
                    className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs outline-none"
                  />
                  <button
                    type="button"
                    disabled={submittingId === s.templateId}
                    onClick={() => handleSubmit(s.templateId)}
                    className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>
                      {submittingId === s.templateId
                        ? "Submitting..."
                        : s.submission
                        ? `Update SOP (${doneCount}/${(s.items || []).length})`
                        : `Submit Daily SOP (${doneCount}/${(s.items || []).length})`}
                    </span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
