"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  Camera,
  MapPin,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  X,
  RotateCcw,
  FlipHorizontal,
  LogIn,
  LogOut,
  Building2,
  User,
  Phone,
  FileText,
  Upload,
} from "lucide-react";

interface GPSMapCameraModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  mode?: "ATTENDANCE" | "DESTINATION";
  initialType?: "CHECK_IN" | "CHECK_OUT";
  nextStopNumber?: number;
}

export default function GPSMapCameraModal({
  isOpen,
  onClose,
  onSuccess,
  mode = "ATTENDANCE",
  initialType = "CHECK_IN",
  nextStopNumber = 1,
}: GPSMapCameraModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const isDestinationMode = mode === "DESTINATION";
  const [checkType, setCheckType] = useState<"CHECK_IN" | "CHECK_OUT">(initialType);
  const [destinationName, setDestinationName] = useState("");
  const [contactPerson, setContactPerson] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [workDone, setWorkDone] = useState("");
  const [purpose, setPurpose] = useState(isDestinationMode ? "CLIENT_MEETING" : "CLIENT_VISIT");
  const [notes, setNotes] = useState("");

  const [facingMode, setFacingMode] = useState<"user" | "environment">("user");
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [locationLoading, setLocationLoading] = useState(true);
  const [geoData, setGeoData] = useState({
    latitude: 25.351463,
    longitude: 74.632922,
    accuracy: 15,
    address: "Bhilwara, Rajasthan, India",
    city: "Bhilwara",
    state: "Rajasthan",
    country: "India",
  });

  const [capturedPhoto, setCapturedPhoto] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  const startCamera = useCallback(
    async (facing: "user" | "environment" = facingMode) => {
      setCameraError("");
      stopCamera();
      try {
        const mediaStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
        streamRef.current = mediaStream;
        if (videoRef.current) {
          videoRef.current.srcObject = mediaStream;
          await videoRef.current.play().catch(() => {});
        }
        setCameraActive(true);
      } catch {
        setCameraError("Unable to access camera. Allow camera permission in browser settings.");
      }
    },
    [facingMode, stopCamera]
  );

  const fetchLocation = useCallback(() => {
    setLocationLoading(true);
    if (!navigator.geolocation) {
      setLocationLoading(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const acc = Math.round(pos.coords.accuracy || 10);
        let address = `${lat.toFixed(5)}°, ${lng.toFixed(5)}°`;
        let city = "";
        let state = "";
        let country = "India";

        try {
          const resp = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`
          );
          if (resp.ok) {
            const data = await resp.json();
            if (data?.display_name) address = data.display_name;
            city = data?.address?.city || data?.address?.town || data?.address?.village || "";
            state = data?.address?.state || "";
            country = data?.address?.country || "India";
          }
        } catch {
          // fallback to coordinates
        }

        setGeoData({ latitude: lat, longitude: lng, accuracy: acc, address, city, state, country });
        setLocationLoading(false);
      },
      () => {
        setLocationLoading(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }, []);

  useEffect(() => {
    if (isOpen) {
      setCheckType(initialType);
      setPurpose(isDestinationMode ? "CLIENT_MEETING" : initialType === "CHECK_OUT" ? "SHIFT_END" : "CLIENT_VISIT");
      setCapturedPhoto(null);
      setSubmitError("");
      fetchLocation();
      startCamera(facingMode);
    } else {
      stopCamera();
    }
    return () => stopCamera();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  if (!isOpen) return null;

  const toggleCamera = () => {
    const next = facingMode === "user" ? "environment" : "user";
    setFacingMode(next);
    startCamera(next);
  };

  const stampGpsWatermark = (source: CanvasImageSource, w: number, h: number): string | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    ctx.drawImage(source, 0, 0, w, h);

    // Draw GPS Watermark Overlay
    const barHeight = Math.max(96, Math.round(h * 0.16));
    ctx.fillStyle = "rgba(15, 23, 42, 0.82)";
    ctx.fillRect(0, h - barHeight, w, barHeight);

    ctx.fillStyle = "#38bdf8";
    ctx.font = `bold ${Math.max(16, Math.round(w * 0.018))}px monospace`;
    const tag = isDestinationMode
      ? `SITE VISIT STOP #${nextStopNumber} · ${destinationName || "FIELD SITE"}`
      : `FIELD ${checkType} · HINDUSTAN PROJECTS`;
    ctx.fillText(tag, 20, h - barHeight + 28);

    ctx.fillStyle = "#ffffff";
    ctx.font = `${Math.max(13, Math.round(w * 0.014))}px sans-serif`;
    ctx.fillText(
      `GPS: ${geoData.latitude.toFixed(6)}°, ${geoData.longitude.toFixed(6)}° (±${geoData.accuracy}m)`,
      20,
      h - barHeight + 54
    );
    ctx.fillText(
      `${geoData.address.slice(0, 78)} | ${new Date().toLocaleString("en-IN")}`,
      20,
      h - barHeight + 78
    );

    return canvas.toDataURL("image/jpeg", 0.78);
  };

  const handleCapture = () => {
    const video = videoRef.current;
    if (!video) return;
    const w = video.videoWidth || 1280;
    const h = video.videoHeight || 720;
    const dataUrl = stampGpsWatermark(video, w, h);
    if (dataUrl) {
      setCapturedPhoto(dataUrl);
      stopCamera();
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = 1280;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const dataUrl = stampGpsWatermark(img, w, h);
        if (dataUrl) {
          setCapturedPhoto(dataUrl);
          setCameraError("");
          stopCamera();
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!capturedPhoto) {
      setSubmitError("Please capture a live GPS verification photo first.");
      return;
    }
    if (isDestinationMode && (!destinationName.trim() || !workDone.trim())) {
      setSubmitError("Destination name and work summary are required.");
      return;
    }

    setSubmitting(true);
    setSubmitError("");
    try {
      const endpoint = isDestinationMode ? "/api/work/site-visits" : "/api/work/field-checkins";
      const payload = isDestinationMode
        ? {
            destinationName: destinationName.trim(),
            contactPerson: contactPerson.trim(),
            contactPhone: contactPhone.trim(),
            purpose,
            workDone: workDone.trim(),
            photo: capturedPhoto,
            latitude: geoData.latitude,
            longitude: geoData.longitude,
            accuracy: geoData.accuracy,
            address: geoData.address,
            city: geoData.city,
            state: geoData.state,
          }
        : {
            type: checkType,
            purpose,
            notes: notes.trim(),
            photo: capturedPhoto,
            latitude: geoData.latitude,
            longitude: geoData.longitude,
            accuracy: geoData.accuracy,
            address: geoData.address,
            city: geoData.city,
            state: geoData.state,
            country: geoData.country,
          };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        onSuccess();
        onClose();
      } else {
        setSubmitError(json.error || "Failed to save field record");
      }
    } catch {
      setSubmitError("Network error while uploading GPS record");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-slate-200 p-6 space-y-5">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center">
              <Camera className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-black text-slate-900">
                {isDestinationMode ? `Log Site Visit (Stop #${nextStopNumber})` : "GPS Map Camera Check-In / Out"}
              </h2>
              <p className="text-[11px] text-slate-500">Live camera + GPS watermark verification</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-xl hover:bg-slate-100 text-slate-500 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* GPS Status Banner */}
        <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <MapPin className="w-4 h-4 text-blue-600 shrink-0" />
            <div className="min-w-0">
              <p className="font-bold text-slate-800 truncate">{geoData.address}</p>
              <p className="text-[10px] font-mono text-slate-500">
                {geoData.latitude.toFixed(5)}°, {geoData.longitude.toFixed(5)}° (±{geoData.accuracy}m)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={fetchLocation}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[11px] font-bold text-slate-700 shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-3 h-3 ${locationLoading ? "animate-spin" : ""}`} />
            <span>GPS</span>
          </button>
        </div>

        {/* Camera / Captured Preview */}
        <div className="rounded-2xl overflow-hidden bg-slate-950 relative aspect-video flex items-center justify-center">
          {capturedPhoto ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={capturedPhoto} alt="Captured GPS Proof" className="w-full h-full object-cover" />
          ) : cameraError ? (
            <div className="p-6 text-center text-xs text-red-300 space-y-3">
              <AlertCircle className="w-7 h-7 mx-auto text-red-400" />
              <p>{cameraError}</p>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => startCamera(facingMode)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white font-bold cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Retry Camera</span>
                </button>
                <label className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload / Take Photo</span>
                  <input type="file" accept="image/*" capture="environment" onChange={handleFileUpload} className="hidden" />
                </label>
              </div>
            </div>
          ) : (
            <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
          )}
          <canvas ref={canvasRef} className="hidden" />
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          {capturedPhoto ? (
            <button
              type="button"
              onClick={() => {
                setCapturedPhoto(null);
                startCamera(facingMode);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Retake Photo</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={toggleCamera}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer"
              >
                <FlipHorizontal className="w-3.5 h-3.5" />
                <span>Flip Camera</span>
              </button>
              <button
                type="button"
                disabled={!cameraActive}
                onClick={handleCapture}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Capture GPS Photo</span>
              </button>
              <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>Upload Photo</span>
                <input type="file" accept="image/*" capture="environment" onChange={handleFileUpload} className="hidden" />
              </label>
            </>
          )}
        </div>

        {/* Form Fields */}
        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          {!isDestinationMode ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Check Type</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setCheckType("CHECK_IN")}
                    className={`py-2 rounded-xl border font-bold inline-flex items-center justify-center gap-1 cursor-pointer ${
                      checkType === "CHECK_IN" ? "bg-emerald-50 border-emerald-300 text-emerald-800" : "bg-slate-50 border-slate-200 text-slate-600"
                    }`}
                  >
                    <LogIn className="w-3.5 h-3.5" /> Check-In
                  </button>
                  <button
                    type="button"
                    onClick={() => setCheckType("CHECK_OUT")}
                    className={`py-2 rounded-xl border font-bold inline-flex items-center justify-center gap-1 cursor-pointer ${
                      checkType === "CHECK_OUT" ? "bg-amber-50 border-amber-300 text-amber-800" : "bg-slate-50 border-slate-200 text-slate-600"
                    }`}
                  >
                    <LogOut className="w-3.5 h-3.5" /> Check-Out
                  </button>
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Purpose</label>
                <select
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold"
                >
                  <option value="CLIENT_VISIT">Client Visit</option>
                  <option value="SITE_INSPECTION">Site Inspection</option>
                  <option value="MAINTENANCE">Maintenance / Repair</option>
                  <option value="DELIVERY">Material Delivery</option>
                  <option value="SHIFT_START">Shift Start</option>
                  <option value="SHIFT_END">Shift End</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Notes (Optional)</label>
                <input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Site remarks or activity note..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
                />
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Site / Destination Name *</label>
                <div className="relative">
                  <Building2 className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    required
                    value={destinationName}
                    onChange={(e) => setDestinationName(e.target.value)}
                    placeholder="e.g. Udaipur Hospital Waterproofing Site"
                    className="w-full pl-8 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Contact Person</label>
                <div className="relative">
                  <User className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    value={contactPerson}
                    onChange={(e) => setContactPerson(e.target.value)}
                    placeholder="Client / Site Supervisor"
                    className="w-full pl-8 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Contact Phone</label>
                <div className="relative">
                  <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full pl-8 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Visit Purpose</label>
                <select
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold"
                >
                  <option value="CLIENT_MEETING">Client Meeting</option>
                  <option value="SITE_INSPECTION">Site Inspection</option>
                  <option value="SITE_SURVEY">Site Survey / BOQ</option>
                  <option value="MAINTENANCE">Maintenance</option>
                  <option value="DELIVERY">Delivery</option>
                  <option value="PAYMENT_COLLECTION">Payment Collection</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Work Summary / Notes *</label>
                <div className="relative">
                  <FileText className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <textarea
                    required
                    rows={2}
                    value={workDone}
                    onChange={(e) => setWorkDone(e.target.value)}
                    placeholder="Describe inspection, measurements, or client discussion..."
                    className="w-full pl-8 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>
            </div>
          )}

          {submitError && (
            <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 font-bold text-xs">
              {submitError}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-600 cursor-pointer">
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !capturedPhoto}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold disabled:opacity-50 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{submitting ? "Saving..." : isDestinationMode ? "Save Site Visit" : `Submit ${checkType}`}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
