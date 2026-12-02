import { Router, Request, Response } from "express";
import { insertOne, findAll, updateOne, deleteOne } from "../lib/db";
import { requirePermission } from "../middleware/authGuard";
import { getSessionUser } from "../lib/auth";
import type { Guarantee, ApiResponse } from "../lib/types";

const router = Router();

// GET /api/guarantees — Public or Admin (?all=true)
router.get("/", async (req: Request, res: Response) => {
  try {
    const includeAll = req.query.all === "true";
    const items = await findAll<Guarantee>("guarantees");

    if (includeAll) {
      const user = await getSessionUser(req);
      if (user) {
        const sorted = items.sort((a, b) => (a.order ?? 1) - (b.order ?? 1));
        return res.json({ success: true, data: sorted } as ApiResponse<Guarantee[]>);
      }
    }

    const active = items
      .filter((s) => s.active !== false)
      .sort((a, b) => (a.order ?? 1) - (b.order ?? 1));

    return res.json({ success: true, data: active } as ApiResponse<Guarantee[]>);
  } catch {
    return res.status(500).json({ success: false, error: "Internal server error" } as ApiResponse);
  }
});

// POST /api/guarantees — Protected
router.post("/", requirePermission(["guarantees", "about", "settings"]), async (req: Request, res: Response) => {
  try {
    const { title, description, badge, bg, accent, image, hasShield, order, active } = req.body;

    if (!title?.trim() || !description?.trim() || !badge?.trim()) {
      return res.status(400).json({ success: false, error: "title, description and badge required" } as ApiResponse);
    }

    const doc = await insertOne<Guarantee>("guarantees", {
      title: title.trim(),
      description: description.trim(),
      badge: badge.trim(),
      bg: bg?.trim() || "bg-construction-navy",
      accent: accent?.trim() || "text-blue-200",
      hasShield: !!hasShield,
      image: image?.trim() || "",
      order: Number(order) || 1,
      active: active === undefined ? true : Boolean(active),
    });

    return res.status(201).json({ success: true, data: doc } as ApiResponse<Guarantee>);
  } catch {
    return res.status(500).json({ success: false, error: "Internal server error" } as ApiResponse);
  }
});

// PATCH /api/guarantees — Protected
router.patch("/", requirePermission(["guarantees", "about", "settings"]), async (req: Request, res: Response) => {
  try {
    const { id, title, description, badge, bg, accent, image, hasShield, order, active } = req.body;
    if (!id) return res.status(400).json({ success: false, error: "id required" } as ApiResponse);

    const updates: Partial<Guarantee> = {};
    if (typeof title === "string") {
      if (!title.trim()) return res.status(400).json({ success: false, error: "title cannot be empty" } as ApiResponse);
      updates.title = title.trim();
    }
    if (typeof description === "string") {
      if (!description.trim()) return res.status(400).json({ success: false, error: "description cannot be empty" } as ApiResponse);
      updates.description = description.trim();
    }
    if (typeof badge === "string") {
      if (!badge.trim()) return res.status(400).json({ success: false, error: "badge cannot be empty" } as ApiResponse);
      updates.badge = badge.trim();
    }
    if (typeof bg === "string") updates.bg = bg.trim() || "bg-construction-navy";
    if (typeof accent === "string") updates.accent = accent.trim() || "text-blue-200";
    if (typeof image === "string") updates.image = image.trim();
    if (hasShield !== undefined) updates.hasShield = Boolean(hasShield);
    if (order !== undefined) updates.order = Math.max(1, Number(order) || 1);
    if (active !== undefined) updates.active = Boolean(active);

    const updated = await updateOne<Guarantee>("guarantees", id, updates);
    if (!updated) return res.status(404).json({ success: false, error: "Guarantee not found" } as ApiResponse);

    return res.json({ success: true, data: updated } as ApiResponse<Guarantee>);
  } catch {
    return res.status(500).json({ success: false, error: "Internal server error" } as ApiResponse);
  }
});

// DELETE /api/guarantees — Protected
router.delete("/", requirePermission(["guarantees", "about", "settings"]), async (req: Request, res: Response) => {
  try {
    const { id } = req.body;
    if (!id) return res.status(400).json({ success: false, error: "id required" } as ApiResponse);

    const deleted = await deleteOne("guarantees", id);
    if (!deleted) return res.status(404).json({ success: false, error: "Guarantee not found" } as ApiResponse);

    return res.json({ success: true, message: "Guarantee deleted" } as ApiResponse);
  } catch {
    return res.status(500).json({ success: false, error: "Internal server error" } as ApiResponse);
  }
});

export default router;
