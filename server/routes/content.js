import express from "express";
import { ContentSlot, defaults } from "../models/ContentSlot.js";

const router = express.Router();
const VALID_TYPES = ["services", "pricing", "faq", "planTemplates"];

router.get("/:type", async (req, res) => {
  const { type } = req.params;
  if (!VALID_TYPES.includes(type)) {
    return res.status(400).json({ ok: false, error: "Invalid content type" });
  }

  try {
    if (!ContentSlot?.db || ContentSlot.db.readyState !== 1) {
      const data = defaults[type] || [];
      const key = type === "services" ? "services" : type === "pricing" ? "plans" : type === "faq" ? "faqItems" : "templates";
      return res.json({ ok: true, [key]: data });
    }

    let doc = await ContentSlot.findOne({ type });
    if (!doc || !Array.isArray(doc.data)) {
      const data = defaults[type] || [];
      const key = type === "services" ? "services" : type === "pricing" ? "plans" : type === "faq" ? "faqItems" : "templates";
      return res.json({ ok: true, [key]: data });
    }

    const key = type === "services" ? "services" : type === "pricing" ? "plans" : type === "faq" ? "faqItems" : "templates";
    return res.json({ ok: true, [key]: doc.data });
  } catch (err) {
    return res.status(500).json({ ok: false, error: "Failed to load content" });
  }
});

export default router;
