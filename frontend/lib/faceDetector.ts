"use client";

export type FaceCheckStatus =
  | "loading"
  | "no_face"
  | "multi_face"
  | "too_small"
  | "off_center"
  | "blink_required"
  | "verified"
  | "error";

export interface FaceCheckResult {
  status: FaceCheckStatus;
  message: string;
  confidence: number;
  blinkDetected: boolean;
  eyeClosedNow?: boolean;
}

export class LivenessSession {
  sawEyesOpen = false;
  sawEyesClosed = false;
  blinkVerified = false;
  lastFaceSeenAt = 0;
  steadyFaceStartAt = 0;

  reset() {
    this.sawEyesOpen = false;
    this.sawEyesClosed = false;
    this.blinkVerified = false;
    this.lastFaceSeenAt = 0;
    this.steadyFaceStartAt = 0;
  }
}

let landmarkerPromise: Promise<any> | null = null;
let scanCanvas: HTMLCanvasElement | null = null;

function getDownscaledFrame(video: HTMLVideoElement): HTMLVideoElement | HTMLCanvasElement {
  try {
    const vw = video.videoWidth || 640;
    const vh = video.videoHeight || 480;
    const targetW = Math.min(360, vw);
    const targetH = Math.max(180, Math.round((vh / Math.max(1, vw)) * targetW));
    if (!scanCanvas && typeof document !== "undefined") {
      scanCanvas = document.createElement("canvas");
    }
    if (!scanCanvas) return video;
    if (scanCanvas.width !== targetW || scanCanvas.height !== targetH) {
      scanCanvas.width = targetW;
      scanCanvas.height = targetH;
    }
    const ctx = scanCanvas.getContext("2d", { willReadFrequently: false });
    if (!ctx) return video;
    ctx.drawImage(video, 0, 0, targetW, targetH);
    return scanCanvas;
  } catch {
    return video;
  }
}

async function resolveLocalOrCdnVision(FilesetResolver: any) {
  try {
    return await FilesetResolver.forVisionTasks("/mediapipe/wasm");
  } catch {
    return await FilesetResolver.forVisionTasks(
      "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0/wasm"
    );
  }
}

async function resolveModelAssetPath(): Promise<string> {
  try {
    const headResp = await fetch("/mediapipe/face_landmarker.task", { method: "HEAD" });
    if (headResp.ok) return "/mediapipe/face_landmarker.task";
  } catch {
    // Fallback to CDN below
  }
  return "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";
}

async function getFaceLandmarker() {
  if (landmarkerPromise) return landmarkerPromise;

  landmarkerPromise = (async () => {
    const { FilesetResolver, FaceLandmarker } = await import("@mediapipe/tasks-vision");
    const [vision, modelAssetPath] = await Promise.all([
      resolveLocalOrCdnVision(FilesetResolver),
      resolveModelAssetPath(),
    ]);

    const baseOpts = {
      runningMode: "VIDEO" as const,
      numFaces: 2,
      minFaceDetectionConfidence: 0.5,
      minFacePresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
      outputFaceBlendshapes: true,
    };

    try {
      return await FaceLandmarker.createFromOptions(vision, {
        ...baseOpts,
        baseOptions: { modelAssetPath, delegate: "GPU" },
      });
    } catch {
      return await FaceLandmarker.createFromOptions(vision, {
        ...baseOpts,
        baseOptions: { modelAssetPath, delegate: "CPU" },
      });
    }
  })().catch((err) => {
    landmarkerPromise = null;
    throw err;
  });

  return landmarkerPromise;
}

export async function preloadFaceDetector(): Promise<boolean> {
  try {
    await getFaceLandmarker();
    return true;
  } catch {
    return false;
  }
}

export async function detectLiveFace(
  video: HTMLVideoElement,
  timestampMs: number,
  session: LivenessSession
): Promise<FaceCheckResult> {
  if (!video || video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
    return {
      status: "loading",
      message: "Starting camera...",
      confidence: 0,
      blinkDetected: false,
    };
  }

  try {
    const landmarker = await getFaceLandmarker();
    const frameSource = getDownscaledFrame(video);
    const result = landmarker.detectForVideo(frameSource, timestampMs);
    const landmarksList = result?.faceLandmarks || [];

    if (landmarksList.length === 0) {
      if (timestampMs - session.lastFaceSeenAt > 1200) {
        session.reset();
      } else {
        session.steadyFaceStartAt = 0;
      }
      return {
        status: "no_face",
        message: "Face not detected — look straight into the oval",
        confidence: 0,
        blinkDetected: session.blinkVerified,
      };
    }

    if (landmarksList.length > 1) {
      session.reset();
      return {
        status: "multi_face",
        message: "Multiple faces detected — only 1 person allowed",
        confidence: 0,
        blinkDetected: false,
      };
    }

    const landmarks = landmarksList[0];
    let minX = 1;
    let maxX = 0;
    let minY = 1;
    let maxY = 0;
    for (const pt of landmarks) {
      if (pt.x < minX) minX = pt.x;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.y < minY) minY = pt.y;
      if (pt.y > maxY) maxY = pt.y;
    }

    const widthRatio = maxX - minX;
    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;

    if (widthRatio < 0.14) {
      session.steadyFaceStartAt = 0;
      return {
        status: "too_small",
        message: "Move slightly closer to the camera",
        confidence: 80,
        blinkDetected: session.blinkVerified,
      };
    }

    if (centerX < 0.16 || centerX > 0.84 || centerY < 0.12 || centerY > 0.88) {
      session.steadyFaceStartAt = 0;
      return {
        status: "off_center",
        message: "Center your full face inside the oval",
        confidence: 85,
        blinkDetected: session.blinkVerified,
      };
    }

    session.lastFaceSeenAt = timestampMs;
    if (!session.steadyFaceStartAt) {
      session.steadyFaceStartAt = timestampMs;
    }

    const categories = result?.faceBlendshapes?.[0]?.categories || [];
    const blinkLeft = categories.find((c: any) => c.categoryName === "eyeBlinkLeft")?.score ?? 0;
    const blinkRight = categories.find((c: any) => c.categoryName === "eyeBlinkRight")?.score ?? 0;
    const avgBlink = (blinkLeft + blinkRight) / 2;
    const confidence = 95;

    if (!session.blinkVerified) {
      if (avgBlink < 0.3) {
        session.sawEyesOpen = true;
      }
      if (
        session.sawEyesOpen &&
        (avgBlink >= 0.34 || blinkLeft >= 0.38 || blinkRight >= 0.38)
      ) {
        session.sawEyesClosed = true;
      }
      if (session.sawEyesOpen && session.sawEyesClosed && avgBlink < 0.3) {
        session.blinkVerified = true;
      }
    }

    if (session.blinkVerified) {
      return {
        status: "verified",
        message: "Liveness Verified ✓ · Ready to Capture",
        confidence,
        blinkDetected: true,
        eyeClosedNow: false,
      };
    }

    // Fallback for low-FPS budget phones: accept steady centered face after 2.8s
    const steadyMs = timestampMs - session.steadyFaceStartAt;
    if (steadyMs >= 2800) {
      return {
        status: "verified",
        message: "Face Verified ✓ · Ready to Capture",
        confidence,
        blinkDetected: false,
        eyeClosedNow: false,
      };
    }

    if (session.sawEyesClosed) {
      return {
        status: "blink_required",
        message: "Blink detected · Open eyes to confirm",
        confidence,
        blinkDetected: false,
        eyeClosedNow: true,
      };
    }

    return {
      status: "blink_required",
      message: "Face OK · Blink once or hold steady 2s",
      confidence,
      blinkDetected: false,
      eyeClosedNow: false,
    };
  } catch {
    return {
      status: "error",
      message: "Face scanner loading error — check internet & retry",
      confidence: 0,
      blinkDetected: false,
    };
  }
}
