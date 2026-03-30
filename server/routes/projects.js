import express from "express";
import multer from "multer";
import path from "path";
import { fileURLToPath } from "url";
import { Project } from "../models/Project.js";
import { adminRequired } from "../middleware/auth.js";

const router = express.Router();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.resolve(__dirname, "..", "uploads"));
  },
  filename: (req, file, cb) => {
    const safeName = `${Date.now()}-${file.originalname.replace(/[^a-zA-Z0-9._-]/g, "")}`;
    cb(null, safeName);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }
});

router.get("/", async (req, res) => {
  try {
    if (!Project?.db || Project.db.readyState !== 1) {
      return res.json({ ok: true, projects: [], page: 1, total: 0, totalPages: 0 });
    }

    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(parseInt(req.query.limit, 10) || 24, 100);

    const query = { $or: [{ deletedAt: null }, { deletedAt: { $exists: false } }] };
    if (req.query.featured === "true") {
      query.featured = true;
    }
    if (req.query.service) {
      query.services = req.query.service;
    }

    const total = await Project.countDocuments(query);
    const projects = await Project.find(query)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit);

    return res.json({
      ok: true,
      projects,
      page,
      total,
      totalPages: Math.ceil(total / limit)
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: "Server error" });
  }
});

router.post("/", adminRequired, upload.single("image"), async (req, res) => {
  const { title, location, summary, services, metrics, imageUrl, featured, outcome } = req.body || {};

  if (!title || !summary) {
    return res.status(400).json({ ok: false, error: "Title and summary are required" });
  }

  try {
    if (!Project?.db || Project.db.readyState !== 1) {
      return res.status(503).json({ ok: false, error: "Database not connected" });
    }

    const parsedServices = typeof services === "string" ? services.split(",").map((s) => s.trim()).filter(Boolean) : services || [];
    const parsedMetrics = typeof metrics === "string" ? metrics.split(",").map((s) => s.trim()).filter(Boolean) : metrics || [];

    const storedImage = req.file ? `/uploads/${req.file.filename}` : null;

    const project = await Project.create({
      title,
      location,
      summary,
      services: parsedServices,
      metrics: parsedMetrics,
      imageUrl: storedImage || imageUrl,
      featured: String(featured) === "true" || featured === true,
      outcome
    });
    console.log("Project created", {
      id: project._id.toString(),
      title: project.title,
      featured: project.featured,
      services: project.services
    });
    return res.json({ ok: true, project });
  } catch (err) {
    return res.status(500).json({ ok: false, error: "Server error" });
  }
});

router.put("/:id", adminRequired, upload.single("image"), async (req, res) => {
  try {
    if (!Project?.db || Project.db.readyState !== 1) {
      return res.status(503).json({ ok: false, error: "Database not connected" });
    }

    const updates = { ...req.body };
    if (typeof updates.services === "string") {
      updates.services = updates.services.split(",").map((s) => s.trim()).filter(Boolean);
    }
    if (typeof updates.metrics === "string") {
      updates.metrics = updates.metrics.split(",").map((s) => s.trim()).filter(Boolean);
    }

    if (req.file) {
      updates.imageUrl = `/uploads/${req.file.filename}`;
    }

    if (typeof updates.featured !== "undefined") {
      updates.featured = String(updates.featured) === "true" || updates.featured === true;
    }

    const project = await Project.findByIdAndUpdate(req.params.id, updates, { new: true });
    return res.json({ ok: true, project });
  } catch (err) {
    return res.status(500).json({ ok: false, error: "Server error" });
  }
});

router.delete("/:id", adminRequired, async (req, res) => {
  try {
    if (!Project?.db || Project.db.readyState !== 1) {
      return res.status(503).json({ ok: false, error: "Database not connected" });
    }
    const project = await Project.findByIdAndUpdate(
      req.params.id,
      { $set: { deletedAt: new Date() } },
      { new: true }
    );
    if (!project) {
      return res.status(404).json({ ok: false, error: "Project not found" });
    }
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ ok: false, error: "Server error" });
  }
});

router.post("/:id/restore", adminRequired, async (req, res) => {
  try {
    if (!Project?.db || Project.db.readyState !== 1) {
      return res.status(503).json({ ok: false, error: "Database not connected" });
    }
    const project = await Project.findByIdAndUpdate(
      req.params.id,
      { $set: { deletedAt: null } },
      { new: true }
    );
    if (!project) {
      return res.status(404).json({ ok: false, error: "Project not found" });
    }
    return res.json({ ok: true, project });
  } catch (err) {
    return res.status(500).json({ ok: false, error: "Server error" });
  }
});

export default router;
