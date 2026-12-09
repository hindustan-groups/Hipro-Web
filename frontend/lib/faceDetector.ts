"use client";

export type FaceCheckStatus =
  | "loading"
  | "no_face"
  | "multi_face"
  | "too_small"
  | "off_center"
  | "verified"
  | "error";

export interface FaceCheckResult {
  status: FaceCheckStatus;
  message: string;
  confidence: number;
}

let detectorPromise: Promise<any> | null = null;

async function getFaceDetector() {
  if (detectorPromise) return detectorPromise;

  detectorPromise = (async () => {
    const { FilesetResolver, FaceDetector } = await import("@mediapipe/tasks-vision");
    const vision = await FilesetResolver.forVisionTasks(
      "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm"
    );
    const modelAssetPath =
      "https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite";

    try {
      return await FaceDetector.createFromOptions(vision, {
        baseOptions: { modelAssetPath, delegate: "GPU" },
        runningMode: "VIDEO",
        minDetectionConfidence: 0.7,
      });
    } catch {
      return await FaceDetector.createFromOptions(vision, {
        baseOptions: { modelAssetPath, delegate: "CPU" },
        runningMode: "VIDEO",
        minDetectionConfidence: 0.7,
      });
    }
  })().catch((err) => {
    detectorPromise = null;
    throw err;
  });

  return detectorPromise;
}

export async function preloadFaceDetector(): Promise<boolean> {
  try {
    await getFaceDetector();
    return true;
  } catch {
    return false;
  }
}

export async function detectLiveFace(
  video: HTMLVideoElement,
  timestampMs: number
): Promise<FaceCheckResult> {
  if (!video || video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
    return { status: "loading", message: "Starting camera...", confidence: 0 };
  }

  try {
    const detector = await getFaceDetector();
    const result = detector.detectForVideo(video, timestampMs);
    const detections = result?.detections || [];

    if (detections.length === 0) {
      return {
        status: "no_face",
        message: "Face not detected — look straight into the oval",
        confidence: 0,
      };
    }

    if (detections.length > 1) {
      return {
        status: "multi_face",
        message: "Multiple faces detected — only 1 person allowed",
        confidence: 0,
      };
    }

    const det = detections[0];
    const score = Math.round(((det.categories?.[0]?.score ?? 0.85) as number) * 100);
    const box = det.boundingBox;
    if (!box) {
      return { status: "no_face", message: "Hold steady inside the frame", confidence: 0 };
    }

    const widthRatio = box.width / video.videoWidth;
    const centerX = (box.originX + box.width / 2) / video.videoWidth;
    const centerY = (box.originY + box.height / 2) / video.videoHeight;

    if (widthRatio < 0.16) {
      return {
        status: "too_small",
        message: "Move slightly closer to the camera",
        confidence: score,
      };
    }

    if (centerX < 0.22 || centerX > 0.78 || centerY < 0.15 || centerY > 0.85) {
      return {
        status: "off_center",
        message: "Center your full face inside the oval",
        confidence: score,
      };
    }

    return {
      status: "verified",
      message: `Face Verified ✓ (${score}%) — Ready to Capture`,
      confidence: score,
    };
  } catch {
    return {
      status: "error",
      message: "Face scanner loading error — check internet & retry",
      confidence: 0,
    };
  }
}
