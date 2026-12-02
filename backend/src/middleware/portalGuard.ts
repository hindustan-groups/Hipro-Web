import { Request, Response, NextFunction } from "express";
import { getPortalControlStatus, type PortalKey } from "../services/hqSettingsService";

/**
 * Blocks requests to a portal's public or admin endpoints when Master HQ
 * has disabled that portal's Web or Admin Console switch.
 */
export function requirePortalEnabled(portal: PortalKey, target: "web" | "admin" = "web") {
  return async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const status = await getPortalControlStatus(portal);
      const isEnabled = target === "admin" ? status.adminEnabled : status.webEnabled;
      if (!isEnabled) {
        return res.status(503).json({
          success: false,
          maintenance: true,
          portal,
          target,
          error: status.notice || "This portal is temporarily offline by Master HQ.",
        });
      }
      return next();
    } catch {
      // Fail open if settings store is temporarily unreachable
      return next();
    }
  };
}
