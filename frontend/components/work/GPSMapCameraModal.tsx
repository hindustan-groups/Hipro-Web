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

interface NearbyPlaceItem {
  name: string;
  category?: string;
  distanceMeters?: number;
  address?: string;
}

interface BranchMatchInfo {
  id: string;
  name: string;
  city?: string;
  distanceMeters: number;
  radiusMeters: number;
}

interface GeoData {
  latitude: number;
  longitude: number;
  accuracy: number;
  placeName: string;
  address: string;
  city: string;
  state: string;
  country: string;
  source?: string;
  matchedBranch?: BranchMatchInfo | null;
  matchedSite?: BranchMatchInfo | null;
  nearestBranch?: BranchMatchInfo | null;
  nearbyPlaces?: NearbyPlaceItem[];
}

function approxMetersApart(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

interface TodayStatusInfo {
  hasCheckedIn?: boolean;
  hasCheckedOut?: boolean;
  isCheckedInNow?: boolean;
  firstCheckIn?: { timeLabel?: string } | null;
  lastCheckOut?: { timeLabel?: string } | null;
  nextSuggestedAction?: string;
}

interface GPSMapCameraModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  mode?: "ATTENDANCE" | "DESTINATION";
  initialType?: "CHECK_IN" | "CHECK_OUT";
  nextStopNumber?: number;
  portal?: "admin" | "staff";
  todayStatus?: TodayStatusInfo | null;
}

export default function GPSMapCameraModal({
  isOpen,
  onClose,
  onSuccess,
  mode = "ATTENDANCE",
  initialType = "CHECK_IN",
  nextStopNumber = 1,
  portal = "admin",
  todayStatus: todayStatusProp = null,
}: GPSMapCameraModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const watchIdRef = useRef<number | null>(null);
  const bestAccuracyRef = useRef<number>(Infinity);
  const watchStartedAtRef = useRef<number>(0);
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const geoSeqRef = useRef<number>(0);
  const lastGeocodedCoordsRef = useRef<{ lat: number; lng: number } | null>(null);
  const lastResolvedGeoRef = useRef<GeoData | null>(null);
  const detectingRef = useRef<boolean>(false);

  const isDestinationMode = mode === "DESTINATION";
  const [checkType, setCheckType] = useState<"CHECK_IN" | "CHECK_OUT">(initialType);
  const [todayStatus, setTodayStatus] = useState<TodayStatusInfo | null>(todayStatusProp);
  const [showMoreOptions, setShowMoreOptions] = useState(false);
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
    setTodayStatus(todayStatusProp);
    setShowMoreOptions(false);
    if (mode === "DESTINATION") {
      setPurpose("CLIENT_MEETING");
    } else {
      const canOut = Boolean(todayStatusProp ? todayStatusProp.hasCheckedIn && todayStatusProp.isCheckedInNow : true);
      const nextType = initialType === "CHECK_OUT" && !canOut ? "CHECK_IN" : initialType;
      setCheckType(nextType);
      setPurpose(nextType === "CHECK_OUT" ? "SHIFT_END" : "SHIFT_START");
    }
  }, [isOpen, initialType, mode, todayStatusProp]);

  const [facingMode, setFacingMode] = useState<"user" | "environment">("user");
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraLoading, setCameraLoading] = useState(false);
  const [cameraError, setCameraError] = useState("");

  const [gpsStatus, setGpsStatus] = useState<"loading" | "ready" | "error">("loading");
  const [gpsSettlingHint, setGpsSettlingHint] = useState<string>("");
  const [gpsError, setGpsError] = useState("");
  const [geoData, setGeoData] = useState<GeoData | null>(null);
  const [strictGpsRule, setStrictGpsRule] = useState<{ enabled: boolean; maxMeters: number }>({
    enabled: false,
    maxMeters: 150,
  });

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
    detectingRef.current = false;
    livenessRef.current.reset();
    setFaceCheck({ status: "loading", message: "Scanning face...", confidence: 0, blinkDetected: false });
    preloadFaceDetector().catch(() => {});

    const interval = setInterval(async () => {
      if (cancelled || detectingRef.current || !videoRef.current) return;
      detectingRef.current = true;
      try {
        const result = await detectLiveFace(videoRef.current, performance.now(), livenessRef.current);
        if (!cancelled) {
          setFaceCheck(result);
        }
      } finally {
        detectingRef.current = false;
      }
    }, 120);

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
    if (settleTimerRef.current) {
      clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
  }, []);

  const fetchLocation = useCallback(() => {
    stopGpsWatch();
    bestAccuracyRef.current = Infinity;
    watchStartedAtRef.current = Date.now();
    lastGeocodedCoordsRef.current = null;
    lastResolvedGeoRef.current = null;
    geoSeqRef.current += 1;
    setGpsStatus("loading");
    setGpsSettlingHint("");
    setGpsError("");

    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGpsStatus("error");
      setGpsError("Geolocation is not supported by this browser.");
      return;
    }

    const updateWithPosition = async (pos: GeolocationPosition) => {
      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;
      const rawAcc = pos.coords.accuracy;
      const acc =
        typeof rawAcc === "number" && Number.isFinite(rawAcc) && rawAcc > 0
          ? Math.round(rawAcc)
          : 999;

      const prevBest = bestAccuracyRef.current;
      const elapsedMs = Date.now() - watchStartedAtRef.current;

      // Never allow worse accuracy readings to overwrite a higher-precision GPS lock
      if (prevBest !== Infinity && acc > prevBest && !(acc <= 20 && prevBest <= 20 && elapsedMs > 5000)) {
        return;
      }
      bestAccuracyRef.current = acc;

      const lastCoords = lastGeocodedCoordsRef.current;
      const movedMeters = lastCoords
        ? approxMetersApart(lastCoords.lat, lastCoords.lng, lat, lng)
        : Infinity;

      // 1. Immediately publish live coordinates & unlock Capture (within 1.5s settle max) so reverse-geocode never stalls the camera
      const prevGeo = lastResolvedGeoRef.current;
      const immediateGeo: GeoData =
        prevGeo && movedMeters < 150 && prevGeo.address
          ? {
              ...prevGeo,
              latitude: lat,
              longitude: lng,
              accuracy: acc,
            }
          : {
              latitude: lat,
              longitude: lng,
              accuracy: acc,
              placeName: prevGeo?.placeName || "",
              address: `${lat.toFixed(6)}°, ${lng.toFixed(6)}°`,
              city: prevGeo?.city || "",
              state: prevGeo?.state || "",
              country: prevGeo?.country || "India",
              source: "COORDINATES",
              matchedBranch: null,
              matchedSite: null,
              nearestBranch: null,
              nearbyPlaces: [],
            };

      setGeoData(immediateGeo);

      const isGoodLock = acc <= 100 || elapsedMs >= 1500;
      if (isGoodLock) {
        if (settleTimerRef.current) {
          clearTimeout(settleTimerRef.current);
          settleTimerRef.current = null;
        }
        setGpsSettlingHint("");
        setGpsStatus("ready");
      } else {
        setGpsSettlingHint(`Signal ±${acc}m — refining GPS...`);
        if (!settleTimerRef.current) {
          settleTimerRef.current = setTimeout(() => {
            settleTimerRef.current = null;
            setGpsSettlingHint("");
            setGpsStatus((curr) => (curr === "loading" ? "ready" : curr));
          }, 1500);
        }
      }

      // 2. Only re-query reverse-geocode when moved >= 45m or not yet resolved
      if (prevGeo && movedMeters < 45 && prevGeo.source && prevGeo.source !== "COORDINATES") {
        if (acc <= 10) stopGpsWatch();
        return;
      }

      const seq = ++geoSeqRef.current;
      let placeName = "";
      let address = `${lat.toFixed(6)}°, ${lng.toFixed(6)}°`;
      let city = "";
      let state = "";
      let country = "India";
      let source = "COORDINATES";
      let matchedBranch: BranchMatchInfo | null = null;
      let matchedSite: BranchMatchInfo | null = null;
      let nearestBranch: BranchMatchInfo | null = null;
      let nearbyPlaces: NearbyPlaceItem[] = [];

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
            source = proxyJson.source || "COORDINATES";
            matchedBranch = proxyJson.matchedBranch || null;
            matchedSite = proxyJson.matchedSite || null;
            nearestBranch = proxyJson.nearestBranch || null;
            nearbyPlaces = Array.isArray(proxyJson.nearbyPlaces) ? proxyJson.nearbyPlaces : [];
          }
        }
      } catch {
        // Fallback directly to BigDataCloud only if backend proxy is unreachable
      }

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
              source = "BIGDATACLOUD";
            }
          }
        } catch {
          // Keep coordinates if fallback fails
        }
      }

      if (seq !== geoSeqRef.current) return;
      lastGeocodedCoordsRef.current = { lat, lng };
      const resolved: GeoData = {
        latitude: lat,
        longitude: lng,
        accuracy: bestAccuracyRef.current < Infinity ? Math.min(acc, bestAccuracyRef.current) : acc,
        placeName,
        address,
        city,
        state,
        country,
        source,
        matchedBranch,
        matchedSite,
        nearestBranch,
        nearbyPlaces,
      };
      lastResolvedGeoRef.current = resolved;
      if (isDestinationMode && matchedSite?.name) {
        setDestinationName((prev) => (prev.trim() ? prev : matchedSite.name));
      }
      setGeoData((curr) =>
        curr
          ? {
              ...resolved,
              latitude: curr.latitude,
              longitude: curr.longitude,
              accuracy: curr.accuracy,
            }
          : resolved
      );

      // Stop watching once ultra-high precision (<= 10m) and place info resolved
      if (acc <= 10 && resolved.address !== `${lat.toFixed(6)}°, ${lng.toFixed(6)}°`) {
        stopGpsWatch();
      }
    };

    // Accept recent <=10s fix immediately so camera unlocks quickly, while watchPosition keeps refining to exact GPS
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        void updateWithPosition(pos);
      },
      (err) => {
        if (bestAccuracyRef.current !== Infinity) return;
        setGpsStatus("error");
        setGpsSettlingHint("");
        if (err.code === err.PERMISSION_DENIED) {
          setGpsError("Location permission denied. Allow Location access in browser site settings and click Retry GPS.");
        } else if (err.code === err.TIMEOUT) {
          setGpsError("GPS signal timed out. Move near a window or outdoors and click Retry GPS.");
        } else {
          setGpsError("Unable to fetch live GPS coordinates. Turn ON Device Location (High Accuracy) and click Retry GPS.");
        }
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 10000 }
    );
  }, [portal, stopGpsWatch]);

  useEffect(() => {
    if (isOpen) {
      setCheckType(initialType);
      setPurpose(isDestinationMode ? "CLIENT_MEETING" : initialType === "CHECK_OUT" ? "SHIFT_END" : "SHIFT_START");
      setCapturedPhoto(null);
      setSubmitError("");
      fetch("/api/work/org-config", {
        headers: portal === "staff" ? { "x-work-portal": "staff" } : {},
        credentials: "include",
      })
        .then((r) => r.json())
        .then((json) => {
          if (json?.success && json.workFeatureControls) {
            setStrictGpsRule({
              enabled: Boolean(json.workFeatureControls.strictGpsAccuracy),
              maxMeters: Number(json.workFeatureControls.maxGpsAccuracyMeters) || 150,
            });
          }
        })
        .catch(() => {});
      if (!isDestinationMode) {
        fetch("/api/work/attendance/today-status", {
          headers: portal === "staff" ? { "x-work-portal": "staff" } : {},
          credentials: "include",
        })
          .then((r) => r.json())
          .then((json) => {
            if (json?.success) {
              setTodayStatus(json);
              const canOut = Boolean(json.hasCheckedIn && json.isCheckedInNow);
              if (initialType === "CHECK_OUT" && !canOut) {
                setCheckType("CHECK_IN");
                setPurpose("SHIFT_START");
              } else if (json.hasCheckedIn && json.isCheckedInNow && initialType === "CHECK_IN") {
                // Keep CHECK_IN available for Site Visit mode, or let user tap Check-Out
              }
            }
          })
          .catch(() => {});
      }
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

  const strictGpsBlocked = Boolean(
    portal === "staff" &&
      strictGpsRule.enabled &&
      geoData &&
      geoData.accuracy > strictGpsRule.maxMeters
  );

  const selectNearbyPoi = (place: NearbyPlaceItem) => {
    if (!geoData) return;
    const baseClean = geoData.address.replace(/^[^—]+—\s*/, "");
    const nextAddr = place.address
      ? `${place.name} — ${place.address}`
      : baseClean && !baseClean.toLowerCase().includes(place.name.toLowerCase())
      ? `${place.name} — ${baseClean}`
      : place.name;
    setGeoData({
      ...geoData,
      placeName: place.name,
      address: nextAddr,
    });
    if (isDestinationMode && !destinationName.trim()) {
      setDestinationName(place.name);
    }
  };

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
      const badgeText = faceCheck.blinkDetected ? `FACE + BLINK VERIFIED ✓` : `FACE VERIFIED ✓`;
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
    const primaryLine = geoData.placeName
      ? `${geoData.placeName} · ${geoData.city || "India"}`
      : geoData.address;
    ctx.fillText(
      `${primaryLine.slice(0, 74)} | ${istStamp}`,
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
    if (strictGpsBlocked) {
      setSubmitError(
        `Strict GPS Mode Active: Precision is ±${geoData.accuracy}m (max allowed ±${strictGpsRule.maxMeters}m). Move near a window or outdoors and tap Retry GPS.`
      );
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
          className={`rounded-2xl border p-3 space-y-2.5 text-xs ${
            gpsStatus === "error" || strictGpsBlocked
              ? "bg-red-50 border-red-200"
              : geoData?.matchedBranch || geoData?.matchedSite
              ? "bg-emerald-50/90 border-emerald-300"
              : gpsStatus === "ready"
              ? "bg-emerald-50/60 border-emerald-200"
              : "bg-slate-50 border-slate-200"
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
            <div className="flex items-start gap-2 min-w-0">
              <MapPin
                className={`w-4 h-4 shrink-0 mt-0.5 ${
                  gpsStatus === "error" || strictGpsBlocked
                    ? "text-red-600"
                    : gpsStatus === "ready"
                    ? "text-emerald-600"
                    : "text-blue-600"
                }`}
              />
              <div className="min-w-0 space-y-1">
                {gpsStatus === "loading" ? (
                  <>
                    <p className="font-bold text-slate-700">
                      {gpsSettlingHint || "Fetching high-accuracy GPS coordinates..."}
                    </p>
                    {geoData && (
                      <p className="text-[11px] text-slate-500 truncate">
                        {geoData.placeName || geoData.address}
                      </p>
                    )}
                  </>
                ) : gpsStatus === "error" ? (
                  <p className="font-bold text-red-700">{gpsError}</p>
                ) : geoData ? (
                  <>
                    <p className="font-bold text-slate-900 leading-snug line-clamp-2">
                      {geoData.placeName &&
                      !geoData.address.toLowerCase().startsWith(geoData.placeName.toLowerCase())
                        ? `📍 ${geoData.placeName} — ${geoData.address}`
                        : `📍 ${geoData.address}`}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {geoData.matchedBranch && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-600 text-white font-mono">
                          🏢 Verified Office · {geoData.matchedBranch.distanceMeters}m
                        </span>
                      )}
                      {geoData.matchedSite && !geoData.matchedBranch && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-indigo-600 text-white font-mono">
                          🏗️ Verified Site · {geoData.matchedSite.distanceMeters}m
                        </span>
                      )}
                      {geoData.source === "GOOGLE_MAPS" && !geoData.matchedBranch && !geoData.matchedSite && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-600 text-white">
                          Google Business
                        </span>
                      )}
                      <span className="text-[10px] font-mono text-emerald-700">
                        {geoData.latitude.toFixed(6)}°, {geoData.longitude.toFixed(6)}°
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-bold font-mono ${
                          geoData.accuracy <= 20
                            ? "bg-emerald-100 text-emerald-800"
                            : geoData.accuracy <= 80
                            ? "bg-blue-100 text-blue-800"
                            : geoData.accuracy <= 150
                            ? "bg-amber-100 text-amber-800"
                            : "bg-red-100 text-red-800"
                        }`}
                      >
                        ±{geoData.accuracy}m{" "}
                        {geoData.accuracy <= 20
                          ? "(EXACT GPS)"
                          : geoData.accuracy <= 80
                          ? "(HIGH ACCURACY)"
                          : geoData.accuracy <= 150
                          ? "(MODERATE · Step near window)"
                          : "(LOW / WI-FI IP · Location may be far!)"}
                      </span>
                    </div>
                    {!geoData.matchedBranch && geoData.nearestBranch && (
                      <p className="text-[10px] text-slate-500 font-mono">
                        Nearest Office: {geoData.nearestBranch.name} ({geoData.nearestBranch.distanceMeters}m away)
                      </p>
                    )}
                    {strictGpsBlocked && (
                      <p className="text-[11px] font-bold text-red-700">
                        Strict GPS Mode ON: Accuracy ±{geoData.accuracy}m exceeds ±{strictGpsRule.maxMeters}m limit. Move outdoors / enable Mobile High-Accuracy Location and tap Retry GPS.
                      </p>
                    )}
                  </>
                ) : null}
              </div>
            </div>
            <button
              type="button"
              onClick={fetchLocation}
              className="h-9 inline-flex items-center justify-center gap-1.5 px-3 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 shrink-0 cursor-pointer whitespace-nowrap self-start sm:self-center"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${gpsStatus === "loading" ? "animate-spin" : ""}`} />
              <span>Retry GPS</span>
            </button>
          </div>

          {/* Nearby Businesses / Verified Places Chips */}
          {gpsStatus === "ready" && geoData?.nearbyPlaces && geoData.nearbyPlaces.length > 0 && (
            <div className="pt-2 border-t border-slate-200/70 flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mr-0.5">
                Nearby:
              </span>
              {geoData.nearbyPlaces.slice(0, 5).map((p, idx) => {
                const isActive = geoData.placeName?.toLowerCase() === p.name.toLowerCase();
                return (
                  <button
                    key={`${p.name}-${idx}`}
                    type="button"
                    onClick={() => selectNearbyPoi(p)}
                    className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition-colors cursor-pointer ${
                      isActive
                        ? "bg-slate-900 text-white border-slate-900"
                        : "bg-white text-slate-700 border-slate-200 hover:border-blue-400"
                    }`}
                  >
                    {p.name}
                    {typeof p.distanceMeters === "number" ? ` · ${p.distanceMeters}m` : ""}
                  </button>
                );
              })}
            </div>
          )}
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
                disabled={!cameraActive || gpsStatus !== "ready" || strictGpsBlocked || (!isDestinationMode && faceCheck.status !== "verified")}
                onClick={handleCapture}
                title={
                  gpsStatus !== "ready"
                    ? "Waiting for live GPS lock"
                    : strictGpsBlocked
                    ? `GPS precision ±${geoData?.accuracy}m exceeds ±${strictGpsRule.maxMeters}m limit`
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
            <div className="space-y-2.5">
              {/* Today's sequence status strip */}
              {todayStatus && (
                <div
                  className={`px-3 py-2 rounded-xl border text-[11px] font-semibold flex flex-wrap items-center justify-between gap-1.5 ${
                    !todayStatus.hasCheckedIn
                      ? "bg-blue-50/70 border-blue-200 text-blue-800"
                      : todayStatus.isCheckedInNow
                      ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                      : "bg-slate-100 border-slate-200 text-slate-700"
                  }`}
                >
                  <span>
                    {!todayStatus.hasCheckedIn
                      ? "Aaj abhi Check-In nahi hua — pehle Check-In karein"
                      : todayStatus.isCheckedInNow
                      ? `Checked-In (${todayStatus.firstCheckIn?.timeLabel || "Active"}) · Shift khatam hone par Check-Out karein`
                      : `Shift Complete (In: ${todayStatus.firstCheckIn?.timeLabel || "-"} · Out: ${todayStatus.lastCheckOut?.timeLabel || "-"})`}
                  </span>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-bold text-slate-600 uppercase text-[10px]">
                    Select Action
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowMoreOptions((prev) => !prev)}
                    className="text-[11px] font-bold text-indigo-600 hover:underline cursor-pointer"
                  >
                    {showMoreOptions ? "Hide Options" : "More Options (Mode & Notes)"}
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCheckType("CHECK_IN");
                      setPurpose(todayStatus?.hasCheckedOut ? "RE_ENTRY" : todayStatus?.isCheckedInNow ? "SITE_VISIT" : "SHIFT_START");
                    }}
                    className={`h-11 sm:h-10 rounded-xl border font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                      checkType === "CHECK_IN"
                        ? "bg-emerald-50 border-emerald-300 text-emerald-800"
                        : "bg-slate-50 border-slate-200 text-slate-600"
                    }`}
                  >
                    <LogIn className="w-3.5 h-3.5 shrink-0" />
                    <span>{todayStatus?.isCheckedInNow ? "Site Visit In" : "Check-In"}</span>
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(todayStatus && (!todayStatus.hasCheckedIn || !todayStatus.isCheckedInNow))}
                    title={
                      todayStatus && !todayStatus.hasCheckedIn
                        ? "Pehle Check-In karein, tab Check-Out unlock hoga"
                        : todayStatus && !todayStatus.isCheckedInNow
                        ? "Already checked out"
                        : "Mark shift Check-Out"
                    }
                    onClick={() => {
                      setCheckType("CHECK_OUT");
                      setPurpose("SHIFT_END");
                    }}
                    className={`h-11 sm:h-10 rounded-xl border font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                      checkType === "CHECK_OUT"
                        ? "bg-amber-50 border-amber-300 text-amber-800 cursor-pointer"
                        : "bg-slate-50 border-slate-200 text-slate-600 cursor-pointer"
                    } disabled:opacity-45 disabled:cursor-not-allowed`}
                  >
                    <LogOut className="w-3.5 h-3.5 shrink-0" /> Check-Out
                  </button>
                </div>
              </div>

              {showMoreOptions && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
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
                          <option value="SITE_VISIT">Site / Client Visit In</option>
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
                  <div>
                    <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Notes (Optional)</label>
                    <input
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Optional attendance / shift remark..."
                      className="w-full min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
                    />
                  </div>
                </div>
              )}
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
              disabled={submitting || !capturedPhoto || gpsStatus !== "ready" || strictGpsBlocked}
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
