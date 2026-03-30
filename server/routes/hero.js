import express from "express";
import { Project } from "../models/Project.js";
import { Lead } from "../models/Lead.js";

const router = express.Router();

router.get("/", async (req, res) => {
  try {
    const connected = Boolean(Project?.db && Project.db.readyState === 1);

    if (!connected) {
      return res.json({
        ok: true,
        connected: false,
        metrics: {
          projectsTotal: 0,
          projectsFeatured: 0,
          openLeads: 0,
          totalLeads: 0
        }
      });
    }

    const since = new Date();
    since.setDate(since.getDate() - 30);

    const baseQuery = { $or: [{ deletedAt: null }, { deletedAt: { $exists: false } }] };
    const dateQuery = { createdAt: { $gte: since } };

    const [projectsTotal, projectsFeatured, openLeads, totalLeads] = await Promise.all([
      Project.countDocuments({ ...baseQuery, ...dateQuery }),
      Project.countDocuments({ ...baseQuery, ...dateQuery, featured: true }),
      Lead.countDocuments({ status: { $in: ["new", "in_progress"] }, ...dateQuery }),
      Lead.countDocuments({ ...dateQuery })
    ]);

    return res.json({
      ok: true,
      connected: true,
      metrics: {
        projectsTotal,
        projectsFeatured,
        openLeads,
        totalLeads
      }
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: "Failed to load hero metrics" });
  }
});

export default router;
