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
} from "lucide-react";
import { detectLiveFace, preloadFaceDetector, LivenessSession, type FaceCheckResult } from "@/lib/faceDetector";

interface GeoData {
  latitude: number;
  longitude: number;
  accuracy: number;
  placeName: string;
  address: string;
  city: string;
  state: string;
  country: string;
}

interface GPSMapCameraModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  mode?: "ATTENDANCE" | "DESTINATION";
  initialType?: "CHECK_IN" | "CHECK_OUT";
  nextStopNumber?: number;
  portal?: "admin" | "staff";
}

export default function GPSMapCameraModal({
  isOpen,
  onClose,
  onSuccess,
  mode = "ATTENDANCE",
  initialType = "CHECK_IN",
  nextStopNumber = 1,
  portal = "admin",
}: GPSMapCameraModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const watchIdRef = useRef<number | null>(null);
  const bestAccuracyRef = useRef<number>(Infinity);

  const isDestinationMode = mode === "DESTINATION";
  const [checkType, setCheckType] = useState<"CHECK_IN" | "CHECK_OUT">(initialType);
  const [destinationName, setDestinationName] = useState("");
  const [contactPerson, setContactPerson] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [workDone, setWorkDone] = useState("");
  const [purpose, setPurpose] = useState(
    isDestinationMode ? "CLIENT_MEETING" : initialType === "CHECK_OUT" ? "SHIFT_END" : "SHIFT_START"
  );
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    if (mode === "DESTINATION") {
      setPurpose("CLIENT_MEETING");
    } else {
      setCheckType(initialType);
      setPurpose(initialType === "CHECK_OUT" ? "SHIFT_END" : "SHIFT_START");
    }
  }, [isOpen, initialType, mode]);

  const [facingMode, setFacingMode] = useState<"user" | "environment">("user");
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraLoading, setCameraLoading] = useState(false);
  const [cameraError, setCameraError] = useState("");

  const [gpsStatus, setGpsStatus] = useState<"loading" | "ready" | "error">("loading");
  const [gpsError, setGpsError] = useState("");
  const [geoData, setGeoData] = useState<GeoData | null>(null);

  const [capturedPhoto, setCapturedPhoto] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [liveTimeIst, setLiveTimeIst] = useState<string>("");
  const livenessRef = useRef<LivenessSession>(new LivenessSession());
  const [faceCheck, setFaceCheck] = useState<FaceCheckResult>({
    status: "loading",
    message: "Loading face scanner...",
    confidence: 0,
    blinkDetected: false,
  });

  useEffect(() => {
    if (!isOpen || isDestinationMode || !cameraActive || capturedPhoto) {
      return;
    }
    let cancelled = false;
    livenessRef.current.reset();
    setFaceCheck({ status: "loading", message: "Scanning face...", confidence: 0, blinkDetected: false });
    preloadFaceDetector().catch(() => {});

    const interval = setInterval(async () => {
      if (cancelled || !videoRef.current) return;
      const result = await detectLiveFace(videoRef.current, performance.now(), livenessRef.current);
      if (!cancelled) {
        setFaceCheck(result);
      }
    }, 150);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [isOpen, isDestinationMode, cameraActive, capturedPhoto]);

  useEffect(() => {
    if (!isOpen) return;
    const updateClock = () => {
      setLiveTimeIst(
        new Date().toLocaleString("en-IN", {
          timeZone: "Asia/Kolkata",
          day: "2-digit",
          month: "short",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: true,
        }) + " IST"
      );
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, [isOpen]);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  const startCamera = useCallback(
    async (facing: "user" | "environment" = facingMode) => {
      setCameraError("");
      setCameraLoading(true);
      stopCamera();

      if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        setCameraLoading(false);
        setCameraError("Live camera API is only available over HTTPS or localhost.");
        return;
      }

      let mediaStream: MediaStream | null = null;
      try {
        mediaStream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: facing },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
      } catch (primaryErr: any) {
        // Fallback to basic video: true if facingMode/resolution constraints are not supported by webcam
        if (primaryErr?.name === "OverconstrainedError" || primaryErr?.name === "ConstraintNotSatisfiedError") {
          try {
            mediaStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
          } catch (fallbackErr: any) {
            setCameraLoading(false);
            setCameraError(
              `Camera error (${fallbackErr?.name || "AccessFailed"}): ${fallbackErr?.message || "Please allow camera permission in browser."}`
            );
            return;
          }
        } else {
          setCameraLoading(false);
          const errName = primaryErr?.name || "CameraError";
          if (errName === "NotAllowedError" || errName === "PermissionDeniedError") {
            setCameraError("Camera permission blocked. Click the lock/site-settings icon in your browser address bar, allow Camera, and click Retry Camera.");
          } else if (errName === "NotFoundError" || errName === "DevicesNotFoundError") {
            setCameraError("No camera device detected on this system.");
          } else if (errName === "NotReadableError" || errName === "TrackStartError") {
            setCameraError("Camera is currently in use by another application (Zoom/Meet/Camera app). Close it and click Retry Camera.");
          } else {
            setCameraError(`Unable to start live camera (${errName}): ${primaryErr?.message || "Check browser permissions."}`);
          }
          return;
        }
      }

      streamRef.current = mediaStream;
      if (videoRef.current && mediaStream) {
        const video = videoRef.current;
        video.srcObject = mediaStream;
        video.setAttribute("playsinline", "true");
        video.muted = true;
        try {
          await video.play();
        } catch {
          // Will play on loadedmetadata
        }
      }
      setCameraActive(true);
      setCameraLoading(false);
    },
    [facingMode, stopCamera]
  );

  const stopGpsWatch = useCallback(() => {
    if (watchIdRef.current !== null && typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  }, []);

  const fetchLocation = useCallback(() => {
    stopGpsWatch();
    bestAccuracyRef.current = Infinity;
    setGpsStatus("loading");
    setGpsError("");

    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGpsStatus("error");
      setGpsError("Geolocation is not supported by this browser.");
      return;
    }

    const updateWithPosition = async (pos: GeolocationPosition) => {
      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;
      const acc = Math.round(pos.coords.accuracy || 10);

      // Accept first reading immediately, then only update if accuracy improves or is already <= 15m
      if (acc > bestAccuracyRef.current && acc > 15 && bestAccuracyRef.current !== Infinity) {
        return;
      }
      bestAccuracyRef.current = acc;

      let placeName = "";
      let address = `${lat.toFixed(6)}°, ${lng.toFixed(6)}°`;
      let city = "";
      let state = "";
      let country = "India";

      try {
        const proxyResp = await fetch(`/api/work/reverse-geocode?lat=${lat}&lon=${lng}`, {
          headers: portal === "staff" ? { "x-work-portal": "staff" } : {},
          credentials: "include",
        });
        if (proxyResp.ok) {
          const proxyJson = await proxyResp.json();
          if (proxyJson?.success) {
            placeName = proxyJson.placeName || "";
            if (proxyJson.address) address = proxyJson.address;
            city = proxyJson.city || "";
            state = proxyJson.state || "";
            country = proxyJson.country || "India";
          }
        }
      } catch {
        // Fallback to direct geocoders below
      }

      if (!city && address === `${lat.toFixed(6)}°, ${lng.toFixed(6)}°`) {
        try {
          const resp = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1&namedetails=1`
          );
          if (resp.ok) {
            const data = await resp.json();
            const addr = data?.address || {};
            placeName =
              data?.name ||
              addr.shop ||
              addr.amenity ||
              addr.office ||
              addr.building ||
              addr.commercial ||
              addr.industrial ||
              addr.hospital ||
              addr.school ||
              addr.mall ||
              "";
            if (data?.display_name) {
              address =
                placeName && !data.display_name.startsWith(placeName)
                  ? `${placeName} — ${data.display_name}`
                  : data.display_name;
            }
            city = addr.city || addr.town || addr.village || addr.county || "";
            state = addr.state || "";
            country = addr.country || "India";
          }
        } catch {
          // Nominatim failed; fallback below
        }
      }

      // Fallback reverse geocode (CORS-friendly BigDataCloud) if Nominatim returned no street/city name
      if (!city && address === `${lat.toFixed(6)}°, ${lng.toFixed(6)}°`) {
        try {
          const bdcResp = await fetch(
            `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=en`
          );
          if (bdcResp.ok) {
            const bdc = await bdcResp.json();
            const parts = [
              bdc.locality,
              bdc.city && bdc.city !== bdc.locality ? bdc.city : "",
              bdc.principalSubdivision,
              bdc.countryName,
            ].filter(Boolean);
            if (parts.length > 0) {
              placeName = bdc.locality || bdc.city || "";
              address = parts.join(", ");
              city = bdc.city || bdc.locality || "";
              state = bdc.principalSubdivision || "";
              country = bdc.countryName || "India";
            }
          }
        } catch {
          // Keep coordinates if both reverse geocoders fail
        }
      }

      setGeoData({ latitude: lat, longitude: lng, accuracy: acc, placeName, address, city, state, country });
      setGpsStatus("ready");

      // Stop watching once we achieve ultra-high precision (<= 5m)
      if (acc <= 5) {
        stopGpsWatch();
      }
    };

    // Continuous watchPosition keeps refining accuracy from 70m -> 15m -> 5m while user prepares photo
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        updateWithPosition(pos);
      },
      (err) => {
        if (bestAccuracyRef.current !== Infinity) return; // Already have a fix
        setGpsStatus("error");
        if (err.code === err.PERMISSION_DENIED) {
          setGpsError("Location permission denied. Allow Location access in browser site settings and click Retry GPS.");
        } else if (err.code === err.TIMEOUT) {
          setGpsError("GPS signal timed out. Click Retry GPS to fetch live coordinates.");
        } else {
          setGpsError("Unable to fetch live GPS coordinates. Ensure location services are ON and click Retry GPS.");
        }
      },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 }
    );
  }, [stopGpsWatch]);

  useEffect(() => {
    if (isOpen) {
      setCheckType(initialType);
      setPurpose(isDestinationMode ? "CLIENT_MEETING" : initialType === "CHECK_OUT" ? "SHIFT_END" : "CLIENT_VISIT");
      setCapturedPhoto(null);
      setSubmitError("");
      fetchLocation();
      const initialFacing = isDestinationMode ? "environment" : "user";
      setFacingMode(initialFacing);
      startCamera(initialFacing);
    } else {
      stopCamera();
      stopGpsWatch();
    }
    return () => {
      stopCamera();
      stopGpsWatch();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  if (!isOpen) return null;

  const toggleCamera = () => {
    const next = facingMode === "user" ? "environment" : "user";
    setFacingMode(next);
    startCamera(next);
  };

  const handleCapture = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !geoData) return;
    if (!isDestinationMode && faceCheck.status !== "verified") return;

    const w = video.videoWidth || 1280;
    const h = video.videoHeight || 720;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, w, h);

    if (!isDestinationMode && faceCheck.status === "verified") {
      const badgeText = `FACE + BLINK VERIFIED ✓`;
      ctx.font = `bold ${Math.max(13, Math.round(w * 0.015))}px monospace`;
      const badgeWidth = ctx.measureText(badgeText).width + 24;
      ctx.fillStyle = "rgba(16, 185, 129, 0.92)";
      ctx.fillRect(w - badgeWidth - 16, 16, badgeWidth, 34);
      ctx.fillStyle = "#ffffff";
      ctx.fillText(badgeText, w - badgeWidth - 4, 38);
    }

    // Draw Live GPS Watermark Overlay
    const barHeight = Math.max(96, Math.round(h * 0.16));
    ctx.fillStyle = "rgba(15, 23, 42, 0.84)";
    ctx.fillRect(0, h - barHeight, w, barHeight);

    ctx.fillStyle = "#38bdf8";
    ctx.font = `bold ${Math.max(16, Math.round(w * 0.018))}px monospace`;
    const tag = isDestinationMode
      ? `SITE VISIT STOP #${nextStopNumber} · ${destinationName || "FIELD SITE"}`
      : `LIVE ATTENDANCE ${checkType} · HINDUSTAN PROJECTS`;
    ctx.fillText(tag, 20, h - barHeight + 28);

    ctx.fillStyle = "#ffffff";
    ctx.font = `${Math.max(13, Math.round(w * 0.014))}px sans-serif`;
    ctx.fillText(
      `GPS: ${geoData.latitude.toFixed(6)}°, ${geoData.longitude.toFixed(6)}° (±${geoData.accuracy}m)`,
      20,
      h - barHeight + 54
    );
    const istStamp =
      new Date().toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
      }) + " IST";
    ctx.fillText(
      `${geoData.address.slice(0, 56)} | ${istStamp}`,
      20,
      h - barHeight + 78
    );

    const dataUrl = canvas.toDataURL("image/jpeg", 0.78);
    setCapturedPhoto(dataUrl);
    stopCamera();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!geoData || gpsStatus !== "ready") {
      setSubmitError("Live GPS coordinates are required. Please allow Location access and click Retry GPS.");
      return;
    }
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
            faceVerified: faceCheck.status === "verified",
            blinkVerified: faceCheck.blinkDetected,
            faceConfidence: faceCheck.confidence,
          };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(portal === "staff" ? { "x-work-portal": "staff" } : {}),
        },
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
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white rounded-t-3xl sm:rounded-3xl max-w-2xl w-full max-h-[94dvh] sm:max-h-[92dvh] overflow-y-auto shadow-2xl border border-slate-200 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:p-6 space-y-4">
        <div className="flex items-start sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div className="w-10 h-10 sm:w-9 sm:h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
              <Camera className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-black text-slate-900 leading-snug">
                {isDestinationMode ? `Live Site Visit (Stop #${nextStopNumber})` : "Live GPS Camera Check-In / Out"}
              </h2>
              <p className="text-[11px] text-slate-500">
                Live camera + GPS watermark · <span className="font-mono font-bold text-slate-700">{liveTimeIst || "Syncing IST..."}</span>
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close camera modal" className="w-10 h-10 flex items-center justify-center rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer shrink-0">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Live GPS Status Banner */}
        <div
          className={`rounded-2xl border p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 text-xs ${
            gpsStatus === "error"
              ? "bg-red-50 border-red-200"
              : gpsStatus === "ready"
              ? "bg-emerald-50/70 border-emerald-200"
              : "bg-slate-50 border-slate-200"
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <MapPin
              className={`w-4 h-4 shrink-0 ${
                gpsStatus === "error" ? "text-red-600" : gpsStatus === "ready" ? "text-emerald-600" : "text-blue-600"
              }`}
            />
            <div className="min-w-0">
              {gpsStatus === "loading" ? (
                <p className="font-bold text-slate-700">Fetching live GPS coordinates...</p>
              ) : gpsStatus === "error" ? (
                <p className="font-bold text-red-700">{gpsError}</p>
              ) : geoData ? (
                <>
                  <p className="font-bold text-slate-800 truncate">
                    {geoData.placeName ? `📍 ${geoData.placeName} — ` : ""}
                    {geoData.address}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 mt-0.5">
                    <span className="text-[10px] font-mono text-emerald-700">
                      LIVE GPS: {geoData.latitude.toFixed(6)}°, {geoData.longitude.toFixed(6)}°
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9px] font-bold font-mono ${
                        geoData.accuracy <= 15
                          ? "bg-emerald-100 text-emerald-800"
                          : geoData.accuracy <= 50
                          ? "bg-blue-100 text-blue-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      ±{geoData.accuracy}m{" "}
                      {geoData.accuracy <= 10
                        ? "(5m–10m EXACT GPS)"
                        : geoData.accuracy <= 30
                        ? "(HIGH ACCURACY · Refining...)"
                        : "(COARSE/WIFI · Refining... Use Mobile GPS for 5m)"}
                    </span>
                  </div>
                </>
              ) : null}
            </div>
          </div>
          <button
            type="button"
            onClick={fetchLocation}
            className="h-9 inline-flex items-center justify-center gap-1.5 px-3 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 shrink-0 cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${gpsStatus === "loading" ? "animate-spin" : ""}`} />
            <span>Retry GPS</span>
          </button>
        </div>

        {/* Live Camera / Captured Preview */}
        <div
          className={`rounded-2xl overflow-hidden bg-slate-950 relative flex items-center justify-center mx-auto ${
            isDestinationMode
              ? "aspect-video w-full"
              : "aspect-[3/4] sm:aspect-[4/3] max-h-[48dvh] sm:max-h-[54vh] w-full max-w-[300px] sm:max-w-full"
          }`}
        >
          {capturedPhoto ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={capturedPhoto} alt="Captured GPS Proof" className="w-full h-full object-cover" />
          ) : cameraError ? (
            <div className="p-6 text-center text-xs text-red-300 space-y-3 max-w-md">
              <AlertCircle className="w-7 h-7 mx-auto text-red-400" />
              <p>{cameraError}</p>
              <button
                type="button"
                onClick={() => startCamera(facingMode)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry Camera</span>
              </button>
            </div>
          ) : (
            <>
              <video
                ref={videoRef}
                playsInline
                muted
                autoPlay
                className={`w-full h-full object-cover ${!isDestinationMode ? "-scale-x-100" : ""}`}
              />
              {!isDestinationMode && !cameraLoading && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="absolute top-2.5 inset-x-3 flex justify-center">
                    <div
                      className={`px-3 py-1 rounded-full text-[11px] font-bold shadow-md flex items-center gap-1.5 backdrop-blur-xs max-w-full text-center ${
                        faceCheck.status === "verified"
                          ? "bg-emerald-600/90 text-white"
                          : faceCheck.status === "no_face" ||
                            faceCheck.status === "multi_face" ||
                            faceCheck.status === "error"
                          ? "bg-rose-600/90 text-white"
                          : "bg-amber-500/90 text-slate-950"
                      }`}
                    >
                      {faceCheck.status === "verified" ? (
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span className="whitespace-normal leading-tight text-center">{faceCheck.message}</span>
                      {faceCheck.status === "error" && (
                        <button
                          type="button"
                          onClick={() => {
                            livenessRef.current.reset();
                            setFaceCheck({ status: "loading", message: "Retrying scanner...", confidence: 0, blinkDetected: false });
                            preloadFaceDetector().catch(() => {});
                          }}
                          className="pointer-events-auto ml-1 underline text-white shrink-0 cursor-pointer"
                        >
                          Retry
                        </button>
                      )}
                    </div>
                  </div>
                  <div
                    className={`w-[58%] h-[68%] max-w-[210px] max-h-[270px] rounded-[50%] border-[3px] transition-all duration-200 ${
                      faceCheck.status === "verified"
                        ? "border-emerald-400 shadow-[0_0_24px_rgba(52,211,153,0.6)]"
                        : faceCheck.status === "no_face" ||
                          faceCheck.status === "multi_face" ||
                          faceCheck.status === "error"
                        ? "border-rose-500/90 border-dashed"
                        : "border-amber-400/90 border-dashed"
                    }`}
                  />
                </div>
              )}
              {cameraLoading && (
                <div className="absolute inset-0 bg-slate-950/70 flex items-center justify-center text-xs text-slate-200 font-bold">
                  Starting live camera...
                </div>
              )}
            </>
          )}
          <canvas ref={canvasRef} className="hidden" />
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          {capturedPhoto ? (
              <button
                type="button"
                onClick={() => {
                  setCapturedPhoto(null);
                  livenessRef.current.reset();
                  setFaceCheck({ status: "loading", message: "Scanning face...", confidence: 0, blinkDetected: false });
                  const initialFacing = isDestinationMode ? "environment" : "user";
                  setFacingMode(initialFacing);
                  startCamera(initialFacing);
                }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Retake Live Photo</span>
            </button>
          ) : (
            <>
              {isDestinationMode ? (
                <button
                  type="button"
                  onClick={toggleCamera}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer"
                >
                  <FlipHorizontal className="w-3.5 h-3.5" />
                  <span>Flip Camera</span>
                </button>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-50 text-indigo-800 border border-indigo-200 text-[11px] font-bold">
                  Front Camera Only · Live Selfie
                </span>
              )}
              <button
                type="button"
                disabled={!cameraActive || gpsStatus !== "ready" || (!isDestinationMode && faceCheck.status !== "verified")}
                onClick={handleCapture}
                title={
                  gpsStatus !== "ready"
                    ? "Waiting for live GPS lock"
                    : !isDestinationMode && faceCheck.status !== "verified"
                    ? faceCheck.message
                    : "Capture live GPS photo"
                }
                className={`h-11 sm:h-10 inline-flex items-center justify-center gap-1.5 px-5 rounded-xl text-white text-xs font-bold disabled:opacity-50 cursor-pointer transition-colors whitespace-nowrap ${
                  !isDestinationMode && faceCheck.status === "verified"
                    ? "bg-emerald-600 hover:bg-emerald-700"
                    : "bg-blue-600 hover:bg-blue-700"
                }`}
              >
                <Camera className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {gpsStatus !== "ready"
                    ? "Waiting for GPS..."
                    : !isDestinationMode && faceCheck.status === "blink_required"
                    ? "Blink Eyes to Unlock..."
                    : !isDestinationMode && faceCheck.status !== "verified"
                    ? "Align Face Inside Oval..."
                    : !isDestinationMode
                    ? "Liveness Verified ✓ · Capture"
                    : "Capture Live GPS Photo"}
                </span>
              </button>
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
                    onClick={() => {
                      setCheckType("CHECK_IN");
                      setPurpose("SHIFT_START");
                    }}
                    className={`h-11 sm:h-10 rounded-xl border font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                      checkType === "CHECK_IN" ? "bg-emerald-50 border-emerald-300 text-emerald-800" : "bg-slate-50 border-slate-200 text-slate-600"
                    }`}
                  >
                    <LogIn className="w-3.5 h-3.5 shrink-0" /> Check-In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCheckType("CHECK_OUT");
                      setPurpose("SHIFT_END");
                    }}
                    className={`h-11 sm:h-10 rounded-xl border font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                      checkType === "CHECK_OUT" ? "bg-amber-50 border-amber-300 text-amber-800" : "bg-slate-50 border-slate-200 text-slate-600"
                    }`}
                  >
                    <LogOut className="w-3.5 h-3.5 shrink-0" /> Check-Out
                  </button>
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">
                  {checkType === "CHECK_IN" ? "Check-In Mode" : "Check-Out Mode"}
                </label>
                <select
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs"
                >
                  {checkType === "CHECK_IN" ? (
                    <>
                      <option value="SHIFT_START">Shift Start (Office / Work In)</option>
                      <option value="RE_ENTRY">Re-Entry / 2nd Session In</option>
                      <option value="FIELD_START">Field Duty Start (Direct Site)</option>
                    </>
                  ) : (
                    <>
                      <option value="SHIFT_END">Shift End (Office / Work Out)</option>
                      <option value="TEMP_OUT">Temporary Out / Break</option>
                      <option value="FIELD_END">Field Duty End</option>
                    </>
                  )}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Notes (Optional)</label>
                <input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional attendance / shift remark..."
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
              disabled={submitting || !capturedPhoto || gpsStatus !== "ready"}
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
