import express from "express";
import fs from "fs";
import path from "path";
import mongoose from "mongoose";
import PDFDocument from "pdfkit";
import { fileURLToPath } from "url";
import jwt from "jsonwebtoken";
import { Lead } from "../models/Lead.js";
import { Project } from "../models/Project.js";
import { Admin, ADMIN_ROLES } from "../models/Admin.js";
import { ClientUser } from "../models/ClientUser.js";
import { Subscription } from "../models/Subscription.js";
import { AuditLog } from "../models/AuditLog.js";
import { ContentSlot, defaults } from "../models/ContentSlot.js";
import { Payment } from "../models/Payment.js";
import { adminRequired, adminRolesRequired } from "../middleware/auth.js";
import { hashPassword, verifyPassword } from "../utils/passwords.js";
import { analyticsLimiter, authLimiter } from "../middleware/rateLimit.js";
import { validateLoginPayload, validateAdminPassword } from "../utils/validators.js";
import { clearAuthCookies, ensureCsrfCookie, setAuthCookies } from "../utils/authCookies.js";
import emailService from "../services/emailService.js";
import { notificationService } from "../services/notifications.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const resolveLogoPath = () => {
  const candidates = ["logo.png", "logo.jpg", "logo.jpeg"];
  for (const filename of candidates) {
    const fullPath = path.join(__dirname, "..", "uploads", filename);
    if (fs.existsSync(fullPath)) return fullPath;
  }
  return null;
};

const router = express.Router();

const issueToken = (admin) => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    console.warn("JWT_SECRET is not set. Using a development fallback secret. Do NOT use this in production.");
  }
  return jwt.sign(
    { id: admin._id, email: admin.email, role: "admin", adminRole: admin.role || "super" },
    secret || "dev-secret",
    { expiresIn: "12h" }
  );
};

const escapeRegExp = (value = "") => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const buildSearchRegex = (value) => {
  const trimmed = String(value || "").trim();
  if (!trimmed) return null;
  return new RegExp(escapeRegExp(trimmed), "i");
};

const nodeEnv = process.env.NODE_ENV || "development";

const getMinimumTermMonths = (value, fallback = 24) => {
  const parsed = Number(value);
  if (Number.isFinite(parsed) && parsed > 0) return parsed;
  return fallback;
};

const CLIENT_TYPES = new Set(["school", "home", "company", "ngo", "other"]);

const normalizeClientType = (value) => {
  const cleaned = String(value || "").trim().toLowerCase();
  return CLIENT_TYPES.has(cleaned) ? cleaned : "home";
};

const normalizeExternalId = (value) => {
  const cleaned = String(value || "").trim();
  return cleaned ? cleaned : null;
};

const normalizeCoveredStudents = (value) => {
  if (!value) return [];
  const entries = Array.isArray(value)
    ? value
    : String(value)
      .split("|")
      .map((item) => item.trim())
      .filter(Boolean);

  const normalized = entries
    .map((entry) => {
      if (!entry) return null;
      if (typeof entry === "string") {
        return { name: entry };
      }
      if (typeof entry === "object") {
        const name = String(entry.name || "").trim();
        const grade = String(entry.grade || "").trim();
        const studentId = String(entry.studentId || "").trim();
        if (!name) return null;
        return { name, grade: grade || undefined, studentId: studentId || undefined };
      }
      return null;
    })
    .filter(Boolean);

  return normalized;
};

const getContractStart = (subscription, updates = {}) => {
  if (updates.startDate) return new Date(updates.startDate);
  if (subscription?.startDate) return new Date(subscription.startDate);
  if (subscription?.createdAt) return new Date(subscription.createdAt);
  return null;
};

const getLockInEnd = (startDate, minimumTermMonths) => {
  if (!startDate || Number.isNaN(startDate.getTime())) return null;
  const end = new Date(startDate);
  end.setMonth(end.getMonth() + minimumTermMonths);
  return end;
};

const isCancellationStatus = (status) => {
  const value = String(status || "").toLowerCase();
  return ["canceled", "cancelled", "terminated", "ended", "inactive"].includes(value);
};

const normalizeTimeZone = (value) => {
  const tz = String(value || "UTC").trim();
  if (!tz) return "UTC";
  try {
    Intl.DateTimeFormat("en-US", { timeZone: tz });
    return tz;
  } catch (err) {
    return "UTC";
  }
};

const formatCurrency = (value, currency = "SZL") => {
  const num = Number(value) || 0;
  return `${num.toFixed(2)} ${currency}`;
};

const renderPaymentPdf = ({ payment, res, title = "Payment Receipt" }) => {
  const invoiceNumber = payment.invoiceNumber || `INV-${String(payment._id).slice(-8).toUpperCase()}`;
  const paidAt = payment.paidAt || payment.createdAt || new Date();
  const gross = Number(payment.amount) || 0;
  const fuelDeduction = Math.max(Number(payment.fuelDeduction) || 0, 0);
  const net = gross - fuelDeduction;
  const currency = payment.currency || "SZL";

  const companyName = process.env.COMPANY_NAME || "Mars Technology Link";
  const companyAddress = process.env.COMPANY_ADDRESS || "";
  const companyEmail = process.env.COMPANY_EMAIL || "";
  const companyPhone = process.env.COMPANY_PHONE || "";

  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `inline; filename=${invoiceNumber}.pdf`);

  const doc = new PDFDocument({ size: "A4", margin: 50 });
  doc.pipe(res);

  const headerTop = 40;
  const logoPath = resolveLogoPath();
  let headerX = 50;
  if (logoPath) {
    doc.image(logoPath, headerX, headerTop, { width: 70 });
    headerX += 85;
  }

  doc.font("Helvetica-Bold").fontSize(20).text(companyName, headerX, headerTop);
  doc.font("Helvetica").fontSize(10);
  if (companyAddress) doc.text(companyAddress, headerX, headerTop + 24);
  const contactLine = [companyEmail, companyPhone].filter(Boolean).join(" | ");
  if (contactLine) doc.text(contactLine, headerX, headerTop + 38);

  doc.font("Helvetica-Bold").fontSize(14).text(title, 0, headerTop, { align: "right" });
  doc.font("Helvetica").fontSize(10);
  doc.text(`Invoice: ${invoiceNumber}`, 0, headerTop + 20, { align: "right" });
  doc.text(`Date: ${paidAt.toDateString()}`, { align: "right" });
  doc.text(`Status: ${String(payment.status || "paid").toUpperCase()}`, { align: "right" });

  doc.y = headerTop + 70;
  doc.moveTo(50, doc.y).lineTo(545, doc.y).stroke();
  doc.moveDown();

  doc.font("Helvetica-Bold").fontSize(11).text("Bill To");
  doc.font("Helvetica").fontSize(11);
  doc.text(payment.clientName || payment.clientEmail || "Client");
  if (payment.clientEmail) doc.text(payment.clientEmail);
  if (payment.subscriptionId?.planName) doc.text(`Plan: ${payment.subscriptionId.planName}`);

  doc.moveDown();
  const tableTop = doc.y;
  doc.font("Helvetica-Bold").fontSize(11).text("Description", 50, tableTop);
  doc.text("Amount", 400, tableTop, { width: 140, align: "right" });
  doc.moveTo(50, tableTop + 15).lineTo(545, tableTop + 15).stroke();

  let rowY = tableTop + 25;
  const addRow = (label, amount, bold = false) => {
    doc.font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(11).text(label, 50, rowY);
    doc.text(amount, 400, rowY, { width: 140, align: "right" });
    rowY += 18;
  };

  addRow(payment.description || "Subscription payment", formatCurrency(gross, currency));
  if (fuelDeduction > 0) {
    addRow("Fuel deduction", `-${formatCurrency(fuelDeduction, currency)}`);
  }
  addRow("Total", formatCurrency(net, currency), true);

  doc.moveDown(2);
  if (payment.periodStart && payment.periodEnd) {
    doc.text(`Billing period: ${payment.periodStart.toDateString()} - ${payment.periodEnd.toDateString()}`);
  }
  if (payment.method) doc.text(`Method: ${payment.method}`);
  if (payment.reference) doc.text(`Reference: ${payment.reference}`);
  if (payment.notes) doc.text(`Notes: ${payment.notes}`);

  doc.moveDown(3);
  doc.moveTo(50, doc.y).lineTo(250, doc.y).stroke();
  doc.font("Helvetica").fontSize(10).text("Authorized signature", 50, doc.y + 6);

  doc.fontSize(9).text(`Generated on ${new Date().toLocaleString()}`, 0, 760, { align: "center" });

  doc.end();
};

const parseAnalyticsRange = (range, tz) => {
  const value = String(range || "30d").trim().toLowerCase();
  const now = new Date();
  const utcNow = new Date(Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
    now.getUTCHours(),
    now.getUTCMinutes(),
    now.getUTCSeconds(),
    now.getUTCMilliseconds()
  ));
  const start = new Date(utcNow);
  let unit = "day";
  switch (value) {
    case "7d":
      start.setUTCDate(start.getUTCDate() - 7);
      unit = "day";
      break;
    case "30d":
      start.setUTCDate(start.getUTCDate() - 30);
      unit = "day";
      break;
    case "90d":
      start.setUTCDate(start.getUTCDate() - 90);
      unit = "week";
      break;
    case "1y":
      start.setUTCFullYear(start.getUTCFullYear() - 1);
      unit = "month";
      break;
    default:
      start.setUTCDate(start.getUTCDate() - 30);
      unit = "day";
      break;
  }
  start.setUTCHours(0, 0, 0, 0);
  return { start, range: value, unit, timezone: normalizeTimeZone(tz) };
};

const ANALYTICS_CACHE_TTL_MS = 2 * 60 * 1000;
const ANALYTICS_CACHE_TTL_SEC = Math.ceil(ANALYTICS_CACHE_TTL_MS / 1000);
const analyticsCache = new Map();
let redisClient = null;
let redisReady = false;

const getRedisClient = async () => {
  if (redisReady) return redisClient;
  redisReady = true;
  const url = process.env.REDIS_URL;
  if (!url) return null;
  try {
    const { createClient } = await import("redis");
    redisClient = createClient({ url });
    redisClient.on("error", (err) => console.warn("Redis error:", err?.message || err));
    await redisClient.connect();
    return redisClient;
  } catch (err) {
    console.warn("Redis unavailable, falling back to in-memory cache.", err?.message || err);
    redisClient = null;
    return null;
  }
};

const getCachedAnalytics = async (key) => {
  const redis = await getRedisClient();
  if (redis) {
    const raw = await redis.get(key);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch (err) {
      return null;
    }
  }
  const entry = analyticsCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    analyticsCache.delete(key);
    return null;
  }
  return entry.payload;
};

const setCachedAnalytics = async (key, payload) => {
  const redis = await getRedisClient();
  if (redis) {
    await redis.setEx(key, ANALYTICS_CACHE_TTL_SEC, JSON.stringify(payload));
    return;
  }
  analyticsCache.set(key, {
    expiresAt: Date.now() + ANALYTICS_CACHE_TTL_MS,
    payload
  });
};

const clearAnalyticsCache = async () => {
  const redis = await getRedisClient();
  if (redis) {
    const keys = await redis.keys("analytics:*");
    if (keys.length > 0) {
      await redis.del(keys);
    }
    return;
  }
  analyticsCache.clear();
};

const PAYMENT_STATUSES = new Set(["paid", "pending", "failed", "refunded"]);

const normalizePaymentStatus = (value) => {
  const normalized = String(value || "").trim().toLowerCase();
  return PAYMENT_STATUSES.has(normalized) ? normalized : "paid";
};

const parseOptionalDate = (value) => {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date;
};

const toObjectId = (value) => {
  if (!value) return null;
  if (value instanceof mongoose.Types.ObjectId) return value;
  try {
    return new mongoose.Types.ObjectId(value);
  } catch (err) {
    return null;
  }
};

const recalcSubscriptionPayments = async (subscriptionId) => {
  const id = toObjectId(subscriptionId);
  if (!id) return;
  const totals = await Payment.aggregate([
    { $match: { subscriptionId: id, status: "paid", paidAt: { $ne: null } } },
    {
      $group: {
        _id: "$subscriptionId",
        totalPaid: { $sum: "$amount" },
        lastPaymentDate: { $max: "$paidAt" }
      }
    }
  ]);
  if (totals.length === 0) {
    await Subscription.findByIdAndUpdate(id, { $set: { totalPaid: 0, lastPaymentDate: null } });
    return;
  }
  await Subscription.findByIdAndUpdate(id, {
    $set: {
      totalPaid: totals[0].totalPaid || 0,
      lastPaymentDate: totals[0].lastPaymentDate || null
    }
  });
};

const generateInvoiceNumber = async () => {
  const now = new Date();
  const dateKey = now.toISOString().slice(0, 10).replace(/-/g, "");
  const prefix = `INV-${dateKey}-`;
  const count = await Payment.countDocuments({ invoiceNumber: { $regex: `^${prefix}` } });
  const sequence = String(count + 1).padStart(4, "0");
  return `${prefix}${sequence}`;
};

const checkTerminationLock = ({ status, startDate, minimumTermMonths }) => {
  if (!isCancellationStatus(status)) return null;
  if (!startDate) return null;
  const lockEnd = getLockInEnd(startDate, minimumTermMonths);
  if (!lockEnd) return null;
  if (new Date() >= lockEnd) return null;
  const dateLabel = lockEnd.toISOString().slice(0, 10);
  return `Contract is locked until ${dateLabel}`;
};

const logAudit = async ({ actorId, actorEmail, action, entityType, entityId, changes }) => {
  try {
    await AuditLog.create({
      actorId,
      actorEmail,
      action,
      entityType,
      entityId,
      changes
    });
  } catch (err) {
    console.warn("Audit log failed", err?.message || err);
  }
};

router.post("/login", authLimiter, async (req, res) => {
  const validation = validateLoginPayload(req.body);
  if (!validation.ok) {
    return res.status(400).json({ ok: false, error: "Validation failed", details: validation.errors });
  }

  const { email, password } = req.body || {};

  if (!Admin?.db || Admin.db.readyState !== 1) {
    return res.status(503).json({ ok: false, error: "Database not connected" });
  }

  const admin = await Admin.findOne({ email: email.toLowerCase() });
  if (!admin) {
    console.warn("Admin login failed: unknown email", { email: email.toLowerCase() });
    return res.status(401).json({ ok: false, error: "Invalid credentials" });
  }

  const ok = await verifyPassword(password, admin.passwordHash);
  if (!ok) {
    console.warn("Admin login failed: invalid password", { email: email.toLowerCase(), id: admin._id.toString() });
    return res.status(401).json({ ok: false, error: "Invalid credentials" });
  }

  const token = issueToken(admin);
  setAuthCookies(res, {
    token,
    authCookieName: "mtl_admin",
    csrfCookieName: "mtl_admin_csrf",
    nodeEnv
  });
  console.log("Admin login success", { email: admin.email, id: admin._id.toString() });
  return res.json({
    ok: true,
    admin: { id: admin._id, name: admin.name || "", email: admin.email, role: admin.role || "super" }
  });
});

const isBootstrapAllowed = () => {
  if (process.env.ALLOW_BOOTSTRAP === "true") return true;
  return Boolean(process.env.BOOTSTRAP_TOKEN);
};

router.get("/bootstrap/status", (req, res) => {
  return res.json({ ok: true, allowBootstrap: isBootstrapAllowed() });
});

router.post("/bootstrap", authLimiter, async (req, res) => {
  if (!isBootstrapAllowed()) {
    return res.status(403).json({ ok: false, error: "Bootstrap is disabled on this environment" });
  }

  const { token, name, email, password } = req.body || {};
  const bootstrapToken = process.env.BOOTSTRAP_TOKEN || "";
  const allowBootstrap = process.env.ALLOW_BOOTSTRAP === "true";

  if (!allowBootstrap && (!bootstrapToken || token !== bootstrapToken)) {
    console.warn("Bootstrap attempt with invalid token");
    return res.status(401).json({ ok: false, error: "Unauthorized" });
  }

  if (!Admin?.db || Admin.db.readyState !== 1) {
    return res.status(503).json({ ok: false, error: "Database not connected" });
  }

  if (!email || !password) {
    return res.status(400).json({ ok: false, error: "Missing fields" });
  }

  const pwValidation = validateAdminPassword(password);
  if (!pwValidation.ok) {
    return res.status(400).json({ ok: false, error: "Weak password", details: pwValidation.errors });
  }

  const existing = await Admin.findOne({ email: email.toLowerCase() });
  if (existing) {
    return res.status(409).json({ ok: false, error: "Admin already exists" });
  }

  const passwordHash = await hashPassword(password);
  const admin = await Admin.create({ name, email: email.toLowerCase(), passwordHash, role: "super" });
  console.log("Admin bootstrap created", { id: admin._id.toString(), email: admin.email });
  return res.json({ ok: true, admin: { id: admin._id, email: admin.email, role: admin.role } });
});

router.post("/users", adminRolesRequired(["super"]), async (req, res) => {
  const { name, email, password, role } = req.body || {};

  if (!Admin?.db || Admin.db.readyState !== 1) {
    return res.status(503).json({ ok: false, error: "Database not connected" });
  }

  if (!email || !password) {
    return res.status(400).json({ ok: false, error: "Missing fields" });
  }

  const pwValidation = validateAdminPassword(password);
  if (!pwValidation.ok) {
    return res.status(400).json({ ok: false, error: "Weak password", details: pwValidation.errors });
  }

  const existing = await Admin.findOne({ email: email.toLowerCase() });
  if (existing) {
    return res.status(409).json({ ok: false, error: "Admin already exists" });
  }

  const normalizedRole = ADMIN_ROLES.includes(role) ? role : "operations";
  const passwordHash = await hashPassword(password);
  const admin = await Admin.create({ name, email: email.toLowerCase(), passwordHash, role: normalizedRole });
  return res.json({ ok: true, admin: { id: admin._id, email: admin.email, role: admin.role } });
});

router.get("/users", adminRolesRequired(["super"]), async (req, res) => {
  try {
    if (!Admin?.db || Admin.db.readyState !== 1) {
      return res.status(503).json({ ok: false, error: "Database not connected" });
    }
    const admins = await Admin.find({})
      .select("name email role createdAt")
      .sort({ createdAt: -1 });
    return res.json({ ok: true, admins });
  } catch (err) {
    return res.status(500).json({ ok: false, error: "Failed to load admins" });
  }
});

router.patch("/users/:id/role", adminRolesRequired(["super"]), async (req, res) => {
  try {
    if (!Admin?.db || Admin.db.readyState !== 1) {
      return res.status(503).json({ ok: false, error: "Database not connected" });
    }

    const nextRole = String(req.body?.role || "").trim();
    if (!ADMIN_ROLES.includes(nextRole)) {
      return res.status(400).json({ ok: false, error: "Invalid role" });
    }

    const admin = await Admin.findById(req.params.id);
    if (!admin) {
      return res.status(404).json({ ok: false, error: "Admin not found" });
    }

    if (admin.role === "super" && nextRole !== "super") {
      const superCount = await Admin.countDocuments({ role: "super" });
      if (superCount <= 1) {
        return res.status(400).json({ ok: false, error: "At least one super admin is required" });
      }
    }

    admin.role = nextRole;
    await admin.save();

    await logAudit({
      actorId: req.user?.id,
      actorEmail: req.user?.email,
      action: "admin.role.update",
      entityType: "admin",
      entityId: admin._id,
      changes: { role: nextRole }
    });

    return res.json({
      ok: true,
      admin: { id: admin._id, name: admin.name, email: admin.email, role: admin.role }
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: "Failed to update role" });
  }
});

router.get("/me", adminRequired, async (req, res) => {
  try {
    if (!Admin?.db || Admin.db.readyState !== 1) {
      return res.status(503).json({ ok: false, error: "Database not connected" });
    }
    const admin = await Admin.findById(req.user?.id).select("name email createdAt role");
    if (!admin) {
      return res.status(404).json({ ok: false, error: "Admin not found" });
    }
    ensureCsrfCookie(req, res, { csrfCookieName: "mtl_admin_csrf", nodeEnv });
    return res.json({
      ok: true,
      admin: {
        id: admin._id,
        name: admin.name,
        email: admin.email,
        createdAt: admin.createdAt,
        role: admin.role || "super"
      }
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: "Server error" });
  }
});

router.get("/leads", adminRolesRequired(["super", "operations"]), async (req, res) => {
  try {
    if (!Lead?.db || Lead.db.readyState !== 1) {
      return res.json({ ok: true, leads: [], page: 1, total: 0, totalPages: 0 });
    }

    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(parseInt(req.query.limit, 10) || 100, 500);

    const query = {};
    if (req.query.status) {
      query.status = req.query.status;
    }
    if (req.query.type) {
      query.type = req.query.type;
    }

    const total = await Lead.countDocuments(query);
    const leads = await Lead.find(query)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit);

    return res.json({
      ok: true,
      leads,
      page,
      total,
      totalPages: Math.ceil(total / limit)
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: "Server error" });
  }
});

// Update lead status / type / notes / seen
router.patch("/leads/:id", adminRolesRequired(["super", "operations"]), async (req, res) => {
  const { status, type, notes, seen } = req.body || {};

  const updates = {};

  if (status !== undefined) {
    if (!["new", "in_progress", "closed"].includes(status)) {
      return res.status(400).json({ ok: false, error: "Invalid status value" });
    }
    updates.status = status;
  }

  if (type !== undefined) {
    if (!["sales", "support"].includes(type)) {
      return res.status(400).json({ ok: false, error: "Invalid type value" });
    }
    updates.type = type;
  }

  if (notes !== undefined) {
    if (notes !== null && typeof notes !== "string") {
      return res.status(400).json({ ok: false, error: "Notes must be a string or null" });
    }
    updates.notes = notes;
  }

  if (seen !== undefined) {
    if (typeof seen !== "boolean") {
      return res.status(400).json({ ok: false, error: "Seen must be a boolean" });
    }
    updates.seen = seen;
  }

  if (Object.keys(updates).length === 0) {
    return res.status(400).json({ ok: false, error: "No valid fields to update" });
  }

  try {
    if (!Lead?.db || Lead.db.readyState !== 1) {
      return res.status(503).json({ ok: false, error: "Database not connected" });
    }

    const lead = await Lead.findByIdAndUpdate(req.params.id, updates, { new: true });
    if (!lead) {
      return res.status(404).json({ ok: false, error: "Lead not found" });
    }

    console.log("Lead updated", {
      id: lead._id.toString(),
      status: lead.status,
      type: lead.type,
      hasNotes: Boolean(lead.notes)
    });
    return res.json({ ok: true, lead });
  } catch (err) {
    return res.status(500).json({ ok: false, error: "Server error" });
  }
});

// Test email configuration
router.get("/test-email", adminRequired, async (req, res) => {
  try {
    const result = await emailService.sendAdminReply(
      process.env.ADMIN_EMAIL || 'marstechnologylink@gmail.com',
      'Test Email from Admin Dashboard',
      'This is a test email to verify Gmail configuration is working.'
    );
    return res.json({ ok: true, emailSent: result });
  } catch (err) {
    console.error("Error sending test email:", err);
    return res.status(500).json({ ok: false, error: err.message });
  }
});

// Admin email reply to a lead
router.post("/leads/:id/reply", adminRolesRequired(["super", "operations"]), async (req, res) => {
  const { subject, message } = req.body || {};
  if (!subject || !message) {
    return res.status(400).json({ ok: false, error: "Subject and message are required" });
  }

  try {
    if (!Lead?.db || Lead.db.readyState !== 1) {
      return res.status(503).json({ ok: false, error: "Database not connected" });
    }

    const lead = await Lead.findById(req.params.id);
    if (!lead) {
      return res.status(404).json({ ok: false, error: "Lead not found" });
    }

    if (!lead.email) {
      return res.status(400).json({ ok: false, error: "Lead has no email address" });
    }

    const emailSent = await emailService.sendAdminReply(lead.email, subject, message);
    // Continue even if email fails, but log it
    if (!emailSent) {
      console.warn("Email delivery failed but continuing with lead update");
    }

    const updatedLead = await Lead.findByIdAndUpdate(lead._id, { status: "in_progress", seen: true }, { new: true });
    
    try {
      notificationService.notifyNewLead({
        _id: updatedLead._id,
        name: updatedLead.name,
        email: updatedLead.email,
        status: updatedLead.status,
        type: updatedLead.type
      });
    } catch (notifyErr) {
      console.error("Failed to send WebSocket notification:", notifyErr);
    }

    return res.json({ ok: true, emailSent: true, leadId: lead._id });
  } catch (err) {
    console.error("Error replying to lead", err);
    return res.status(500).json({ ok: false, error: "Failed to send reply" });
  }
});

const CONTENT_TYPES = ["services", "pricing", "faq", "planTemplates"];

router.get("/content/:type", adminRequired, async (req, res) => {
  const { type } = req.params;
  if (!CONTENT_TYPES.includes(type)) {
    return res.status(400).json({ ok: false, error: "Invalid content type" });
  }
  try {
    if (!ContentSlot?.db || ContentSlot.db.readyState !== 1) {
      const data = defaults[type] || [];
      const key = type === "services"
        ? "services"
        : type === "pricing"
          ? "plans"
          : type === "faq"
            ? "faqItems"
            : "templates";
      return res.json({ ok: true, [key]: data });
    }
    const doc = await ContentSlot.findOne({ type });
    const data = doc && Array.isArray(doc.data) ? doc.data : defaults[type] || [];
    const key = type === "services"
      ? "services"
      : type === "pricing"
        ? "plans"
        : type === "faq"
          ? "faqItems"
          : "templates";
    const history = Array.isArray(doc?.history)
      ? doc.history
          .slice()
          .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
          .map((entry, index) => ({
            id: index,
            createdAt: entry.createdAt,
            data: entry.data
          }))
      : [];
    return res.json({ ok: true, [key]: data, history });
  } catch (err) {
    return res.status(500).json({ ok: false, error: "Failed to load content" });
  }
});

router.put("/content/:type", adminRequired, async (req, res) => {
  const { type } = req.params;
  if (!CONTENT_TYPES.includes(type)) {
    return res.status(400).json({ ok: false, error: "Invalid content type" });
  }
  const body = req.body || {};
  const data =
    type === "services"
      ? body.services
      : type === "pricing"
        ? body.plans
        : type === "faq"
          ? body.faqItems
          : body.templates;
  if (!Array.isArray(data)) {
    return res.status(400).json({ ok: false, error: "Expected an array in request body" });
  }
  // Basic validation / normalization per content type
  let normalized;
  if (type === "services") {
    normalized = data.map((item) => {
      const slug = String(item.slug || "").trim();
      const title = String(item.title || "").trim();
      const tag = String(item.tag || "").trim();
      const summary = String(item.summary || "").trim();
      const iconKey = String(item.iconKey || "").trim() || "cctv";
      if (!slug || !title) {
        throw Object.assign(new Error("Service entries must have slug and title"), { status: 400 });
      }
      const highlights = Array.isArray(item.highlights)
        ? item.highlights
        : String(item.highlights || "")
            .split("\n")
            .map((s) => s.trim())
            .filter(Boolean);
      return { slug, iconKey, title, tag, summary, highlights };
    });
  } else if (type === "pricing") {
    normalized = data.map((item) => {
      const id = String(item.id || "").trim();
      const name = String(item.name || "").trim();
      const description = String(item.description || "").trim();
      const price = String(item.price || "").trim();
      const period = String(item.period || "").trim();
      const cta = String(item.cta || "").trim() || "Get started";
      if (!id || !name) {
        throw Object.assign(new Error("Pricing entries must have id and name"), { status: 400 });
      }
      const features = Array.isArray(item.features)
        ? item.features
        : String(item.features || "")
            .split("\n")
            .map((s) => s.trim())
            .filter(Boolean);
      return { id, name, description, price, period, features, cta, highlighted: Boolean(item.highlighted) };
    });
  } else if (type === "faq") {
    // faq
    normalized = data.map((item) => {
      const id = String(item.id || "").trim();
      const question = String(item.question || "").trim();
      const answer = String(item.answer || "").trim();
      if (!id || !question || !answer) {
        throw Object.assign(new Error("FAQ entries must have id, question, and answer"), { status: 400 });
      }
      return { id, question, answer };
    });
  } else {
    // plan templates
    const seen = new Set();
    normalized = data.map((item) => {
      const rawKey = item.key || item.clientType || item.type;
      if (!rawKey) {
        throw Object.assign(new Error("Plan templates must include a client type key"), { status: 400 });
      }
      const key = normalizeClientType(rawKey);
      if (seen.has(key)) {
        throw Object.assign(new Error(`Duplicate plan template key: ${key}`), { status: 400 });
      }
      seen.add(key);
      const label = String(item.label || "").trim() || key;
      const planName = String(item.planName || "").trim();
      if (!planName) {
        throw Object.assign(new Error("Plan templates must include a planName"), { status: 400 });
      }
      const services = Array.isArray(item.services)
        ? item.services
        : String(item.services || "")
            .split("\n")
            .map((s) => s.trim())
            .filter(Boolean);
      return {
        key,
        label,
        planName,
        services,
        amount: Math.max(Number(item.amount) || 0, 0),
        interval: String(item.interval || "month").trim() || "month",
        minimumTermMonths: getMinimumTermMonths(item.minimumTermMonths),
        currency: String(item.currency || "SZL").trim() || "SZL",
        tagline: String(item.tagline || "").trim()
      };
    });
  }
  try {
    if (!ContentSlot?.db || ContentSlot.db.readyState !== 1) {
      return res.status(503).json({ ok: false, error: "Database not connected" });
    }

    const existing = await ContentSlot.findOne({ type });

    let history = Array.isArray(existing?.history) ? existing.history.slice() : [];
    if (existing && Array.isArray(existing.data) && existing.data.length) {
      history.unshift({
        data: existing.data,
        createdAt: new Date()
      });
      if (history.length > 10) {
        history = history.slice(0, 10);
      }
    }

    const doc = await ContentSlot.findOneAndUpdate(
      { type },
      { $set: { data: normalized, history } },
      { new: true, upsert: true }
    );
    const key =
      type === "services"
        ? "services"
        : type === "pricing"
          ? "plans"
          : type === "faq"
            ? "faqItems"
            : "templates";
    return res.json({ ok: true, [key]: doc.data, history });
  } catch (err) {
    const status = err.status && Number.isInteger(err.status) ? err.status : 500;
    return res.status(status).json({ ok: false, error: status === 500 ? "Failed to save content" : err.message });
  }
});

router.post("/logout", adminRequired, async (req, res) => {
  clearAuthCookies(res, {
    authCookieName: "mtl_admin",
    csrfCookieName: "mtl_admin_csrf",
    nodeEnv
  });
  console.log("Admin logout", { id: req.user?.id, email: req.user?.email });
  return res.json({ ok: true });
});

router.get("/projects", adminRolesRequired(["super"]), async (req, res) => {
  try {
    if (!Project?.db || Project.db.readyState !== 1) {
      return res.json({ ok: true, projects: [] });
    }
    const projects = await Project.find({}).sort({ updatedAt: -1 });
    return res.json({ ok: true, projects });
  } catch (err) {
    return res.status(500).json({ ok: false, error: "Failed to load projects" });
  }
});

router.get("/subscriptions", adminRolesRequired(["super", "finance"]), async (req, res) => {
  try {
    if (!Subscription?.db || Subscription.db.readyState !== 1) {
      return res.status(503).json({ ok: false, error: "Database not connected" });
    }

    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(parseInt(req.query.limit, 10) || 20, 100);
    const search = buildSearchRegex(req.query.search);

    const query = search
      ? {
        $or: [
          { clientEmail: search },
          { clientName: search },
          { externalId: search },
          { planName: search },
          { serviceAddress: search }
        ]
      }
      : {};

    const total = await Subscription.countDocuments(query);
    const subscriptions = await Subscription.find(query)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit);

    return res.json({
      ok: true,
      subscriptions,
      page,
      total,
      totalPages: Math.ceil(total / limit)
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: "Failed to load subscriptions" });
  }
});

router.post("/subscriptions", adminRolesRequired(["super", "finance"]), async (req, res) => {
  try {
    if (!Subscription?.db || Subscription.db.readyState !== 1) {
      return res.status(503).json({ ok: false, error: "Database not connected" });
    }

    const {
      clientName,
      clientEmail,
      externalId,
      planName,
      clientType,
      status,
      amount,
      fuelDeduction,
      totalPaid,
      lastPaymentDate,
      minimumTermMonths,
      currency,
      interval,
      nextBillingDate,
      startDate,
      serviceAddress,
      coveredStudents,
      services
    } = req.body || {};

    if (!clientEmail || !planName) {
      return res.status(400).json({ ok: false, error: "Client email and plan name are required" });
    }

    const normalizedEmail = String(clientEmail).toLowerCase();
    const client = await ClientUser.findOne({ email: normalizedEmail }).select("_id clientType");
    const resolvedClientType = clientType ? normalizeClientType(clientType) : (client?.clientType || "home");

    const minTermMonths = getMinimumTermMonths(minimumTermMonths);
    const contractStart = startDate ? new Date(startDate) : new Date();
    const lockMessage = checkTerminationLock({
      status,
      startDate: contractStart,
      minimumTermMonths: minTermMonths
    });
    if (lockMessage) {
      return res.status(400).json({ ok: false, error: lockMessage });
    }

    const subscription = await Subscription.create({
      clientId: client?._id,
      clientEmail: normalizedEmail,
      clientName,
      externalId: normalizeExternalId(externalId),
      planName,
      clientType: resolvedClientType,
      status: status || "active",
      amount: Math.max(Number(amount) || 0, 0),
      fuelDeduction: Math.max(Number(fuelDeduction) || 0, 0),
      totalPaid: Math.max(Number(totalPaid) || 0, 0),
      lastPaymentDate: lastPaymentDate || null,
      minimumTermMonths: minTermMonths,
      currency: currency || "SZL",
      interval: interval || "month",
      nextBillingDate: nextBillingDate || null,
      startDate: startDate || null,
      serviceAddress,
      coveredStudents: normalizeCoveredStudents(coveredStudents),
      services: Array.isArray(services) ? services : []
    });

    await logAudit({
      actorId: req.user?.id,
      actorEmail: req.user?.email,
      action: "subscription.create",
      entityType: "subscription",
      entityId: subscription._id,
      changes: { created: subscription.toObject() }
    });

    return res.json({ ok: true, subscription });
  } catch (err) {
    return res.status(500).json({ ok: false, error: "Failed to create subscription" });
  }
});

router.put("/subscriptions/:id", adminRolesRequired(["super", "finance"]), async (req, res) => {
  try {
    if (!Subscription?.db || Subscription.db.readyState !== 1) {
      return res.status(503).json({ ok: false, error: "Database not connected" });
    }

    const subscription = await Subscription.findById(req.params.id);
    if (!subscription) {
      return res.status(404).json({ ok: false, error: "Subscription not found" });
    }

    const updates = { ...req.body };
    if (updates.clientEmail) {
      const normalizedEmail = String(updates.clientEmail).toLowerCase();
      updates.clientEmail = normalizedEmail;
      const client = await ClientUser.findOne({ email: normalizedEmail }).select("_id");
      updates.clientId = client?._id;
    }
    if (updates.amount !== undefined) {
      updates.amount = Math.max(Number(updates.amount) || 0, 0);
    }
    if (updates.fuelDeduction !== undefined) {
      updates.fuelDeduction = Math.max(Number(updates.fuelDeduction) || 0, 0);
    }
    if (updates.totalPaid !== undefined) {
      updates.totalPaid = Math.max(Number(updates.totalPaid) || 0, 0);
    }
    if (updates.lastPaymentDate !== undefined) {
      updates.lastPaymentDate = updates.lastPaymentDate || null;
    }
    if (updates.clientType !== undefined) {
      updates.clientType = normalizeClientType(updates.clientType);
    }
    if (updates.externalId !== undefined) {
      updates.externalId = normalizeExternalId(updates.externalId);
    }
    if (updates.coveredStudents !== undefined) {
      updates.coveredStudents = normalizeCoveredStudents(updates.coveredStudents);
    }
    if (updates.minimumTermMonths !== undefined) {
      updates.minimumTermMonths = getMinimumTermMonths(updates.minimumTermMonths, subscription.minimumTermMonths);
    }

    const contractStart = getContractStart(subscription, updates);
    const minimumTerm = getMinimumTermMonths(
      updates.minimumTermMonths,
      subscription.minimumTermMonths || 24
    );
    const lockMessage = checkTerminationLock({
      status: updates.status,
      startDate: contractStart,
      minimumTermMonths: minimumTerm
    });
    if (lockMessage) {
      return res.status(400).json({ ok: false, error: lockMessage });
    }

    const before = subscription.toObject();
    Object.entries(updates).forEach(([key, value]) => {
      if (value !== undefined) {
        subscription[key] = value;
      }
    });

    const saved = await subscription.save();

    const changes = {};
    Object.keys(updates).forEach((key) => {
      const fromValue = before[key];
      const toValue = saved[key];
      if (JSON.stringify(fromValue) !== JSON.stringify(toValue)) {
        changes[key] = { from: fromValue, to: toValue };
      }
    });

    if (Object.keys(changes).length > 0) {
      await logAudit({
        actorId: req.user?.id,
        actorEmail: req.user?.email,
        action: "subscription.update",
        entityType: "subscription",
        entityId: saved._id,
        changes
      });
    }

    return res.json({ ok: true, subscription: saved });
  } catch (err) {
    return res.status(500).json({ ok: false, error: "Failed to update subscription" });
  }
});

router.delete("/subscriptions/:id", adminRolesRequired(["super", "finance"]), async (req, res) => {
  try {
    if (!Subscription?.db || Subscription.db.readyState !== 1) {
      return res.status(503).json({ ok: false, error: "Database not connected" });
    }
    const subscription = await Subscription.findByIdAndDelete(req.params.id);
    if (!subscription) {
      return res.status(404).json({ ok: false, error: "Subscription not found" });
    }
    await logAudit({
      actorId: req.user?.id,
      actorEmail: req.user?.email,
      action: "subscription.delete",
      entityType: "subscription",
      entityId: subscription._id,
      changes: { deleted: subscription.toObject() }
    });
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ ok: false, error: "Failed to delete subscription" });
  }
});

router.post("/subscriptions/import", adminRolesRequired(["super", "finance"]), async (req, res) => {
  try {
    if (!Subscription?.db || Subscription.db.readyState !== 1) {
      return res.status(503).json({ ok: false, error: "Database not connected" });
    }

    let records = req.body?.records;
    if (typeof records === "string") {
      try {
        records = JSON.parse(records);
      } catch (err) {
        return res.status(400).json({ ok: false, error: "Invalid JSON payload" });
      }
    }

    if (!Array.isArray(records)) {
      return res.status(400).json({ ok: false, error: "Records must be a JSON array" });
    }

    const normalized = records
      .filter(Boolean)
      .map((record) => ({
        clientName: record.clientName,
        clientEmail: record.clientEmail,
        externalId: normalizeExternalId(record.externalId),
        planName: record.planName,
        clientType: record.clientType ? normalizeClientType(record.clientType) : null,
        status: record.status || "active",
        amount: Math.max(Number(record.amount) || 0, 0),
        fuelDeduction: Math.max(Number(record.fuelDeduction) || 0, 0),
        totalPaid: Math.max(Number(record.totalPaid) || 0, 0),
        lastPaymentDate: record.lastPaymentDate || null,
        minimumTermMonths: getMinimumTermMonths(record.minimumTermMonths),
        currency: record.currency || "SZL",
        interval: record.interval || "month",
        nextBillingDate: record.nextBillingDate || null,
        startDate: record.startDate || null,
        serviceAddress: record.serviceAddress,
        coveredStudents: normalizeCoveredStudents(record.coveredStudents || record.students),
        services: Array.isArray(record.services) ? record.services : []
      }));

    const skipped = [];
    const valid = normalized.filter((record, index) => {
      if (!record.clientEmail || !record.planName) {
        skipped.push({ index, reason: "Missing clientEmail or planName" });
        return false;
      }
      return true;
    });

    const emails = Array.from(
      new Set(valid.map((record) => String(record.clientEmail).toLowerCase()))
    );
    const clients = await ClientUser.find({ email: { $in: emails } }).select("_id email clientType");
    const clientMap = new Map(clients.map((client) => [client.email, client._id]));
    const clientTypeMap = new Map(clients.map((client) => [client.email, client.clientType]));

    const prepared = valid.map((record) => ({
      ...record,
      clientEmail: String(record.clientEmail).toLowerCase(),
      clientId: clientMap.get(String(record.clientEmail).toLowerCase()),
      clientType: normalizeClientType(
        record.clientType || clientTypeMap.get(String(record.clientEmail).toLowerCase()) || "home"
      )
    }));

    let inserted = 0;
    let updated = 0;
    let failed = 0;

    for (let index = 0; index < prepared.length; index += 1) {
      const record = prepared[index];
      const matchQuery = record.externalId
        ? { externalId: record.externalId }
        : {
          clientEmail: record.clientEmail,
          planName: record.planName,
          serviceAddress: record.serviceAddress || null
        };

      try {
        const existing = await Subscription.findOne(matchQuery);
        const contractStart = getContractStart(existing, record);
        const minimumTerm = getMinimumTermMonths(
          record.minimumTermMonths,
          existing?.minimumTermMonths || 24
        );
        const lockMessage = checkTerminationLock({
          status: record.status,
          startDate: contractStart,
          minimumTermMonths: minimumTerm
        });
        if (lockMessage) {
          skipped.push({ index, reason: lockMessage });
          continue;
        }

        if (existing) {
          Object.entries(record).forEach(([key, value]) => {
            if (value !== undefined) existing[key] = value;
          });
          await existing.save();
          updated += 1;
        } else {
          await Subscription.create(record);
          inserted += 1;
        }
      } catch (err) {
        failed += 1;
      }
    }

    return res.json({
      ok: true,
      inserted,
      updated,
      failed,
      skipped: skipped.length,
      skippedDetails: skipped
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: "Failed to import subscriptions" });
  }
});

router.get("/payments", adminRolesRequired(["super", "finance"]), async (req, res) => {
  try {
    if (!Payment?.db || Payment.db.readyState !== 1) {
      return res.status(503).json({ ok: false, error: "Database not connected" });
    }

    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(parseInt(req.query.limit, 10) || 20, 100);
    const search = buildSearchRegex(req.query.search);
    const statusRaw = String(req.query.status || "").trim().toLowerCase();

    const query = {};
    if (statusRaw && statusRaw !== "all") {
      query.status = normalizePaymentStatus(statusRaw);
    }
    if (search) {
      query.$or = [
        { clientEmail: search },
        { clientName: search },
        { reference: search },
        { method: search }
      ];
    }

    const total = await Payment.countDocuments(query);
    const payments = await Payment.find(query)
      .sort({ paidAt: -1, createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit);

    return res.json({
      ok: true,
      payments,
      page,
      total,
      totalPages: Math.ceil(total / limit)
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: "Failed to load payments" });
  }
});

router.get("/payments/:id/pdf", adminRolesRequired(["super", "finance"]), async (req, res) => {
  try {
    if (!Payment?.db || Payment.db.readyState !== 1) {
      return res.status(503).json({ ok: false, error: "Database not connected" });
    }

    const payment = await Payment.findById(req.params.id).populate("subscriptionId", "planName");
    if (!payment) {
      return res.status(404).json({ ok: false, error: "Payment not found" });
    }

    renderPaymentPdf({ payment, res, title: "Payment Invoice" });
  } catch (err) {
    return res.status(500).json({ ok: false, error: "Failed to generate payment PDF" });
  }
});

router.post("/payments", adminRolesRequired(["super", "finance"]), async (req, res) => {
  try {
    if (!Payment?.db || Payment.db.readyState !== 1) {
      return res.status(503).json({ ok: false, error: "Database not connected" });
    }

    const body = req.body || {};
    const amount = Number(body.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ ok: false, error: "Amount must be greater than 0" });
    }

    const status = normalizePaymentStatus(body.status);
    let paidAt = parseOptionalDate(body.paidAt);
    if (status === "paid" && !paidAt) paidAt = new Date();
    const fuelDeduction = Math.max(Number(body.fuelDeduction) || 0, 0);

    let invoiceNumber = body.invoiceNumber ? String(body.invoiceNumber).trim() : "";
    if (invoiceNumber) {
      const existing = await Payment.findOne({ invoiceNumber }).select("_id");
      if (existing) {
        return res.status(409).json({ ok: false, error: "Invoice number already exists" });
      }
    } else {
      invoiceNumber = await generateInvoiceNumber();
    }

    let subscription = null;
    if (body.subscriptionId) {
      subscription = await Subscription.findById(body.subscriptionId).select("clientId clientEmail clientName");
    }

    const hasClientIdentity = Boolean(body.clientId || body.clientEmail || subscription?.clientEmail);
    if (!hasClientIdentity) {
      return res.status(400).json({
        ok: false,
        error: "Provide a subscription or client email so the client can see this payment."
      });
    }

    const payment = await Payment.create({
      subscriptionId: body.subscriptionId || undefined,
      clientId: body.clientId || subscription?.clientId,
      clientEmail: body.clientEmail || subscription?.clientEmail,
      clientName: body.clientName || subscription?.clientName,
      invoiceNumber,
      amount,
      fuelDeduction,
      currency: body.currency || "SZL",
      status,
      paidAt,
      periodStart: parseOptionalDate(body.periodStart),
      periodEnd: parseOptionalDate(body.periodEnd),
      method: body.method || undefined,
      reference: body.reference || undefined,
      description: body.description || undefined,
      notes: body.notes || undefined
    });

    if (payment.subscriptionId) {
      await recalcSubscriptionPayments(payment.subscriptionId);
    }
    await clearAnalyticsCache();

    await logAudit({
      actorId: req.user?.id,
      actorEmail: req.user?.email,
      action: "payment.create",
      entityType: "payment",
      entityId: payment._id,
      changes: { created: payment.toObject() }
    });

    return res.json({ ok: true, payment });
  } catch (err) {
    return res.status(500).json({ ok: false, error: "Failed to create payment" });
  }
});

router.post("/payments/import", adminRolesRequired(["super", "finance"]), async (req, res) => {
  try {
    if (!Payment?.db || Payment.db.readyState !== 1) {
      return res.status(503).json({ ok: false, error: "Database not connected" });
    }

    let records = req.body?.records;
    if (typeof records === "string") {
      try {
        records = JSON.parse(records);
      } catch (err) {
        return res.status(400).json({ ok: false, error: "Invalid JSON payload" });
      }
    }

    if (!Array.isArray(records)) {
      return res.status(400).json({ ok: false, error: "Records must be a JSON array" });
    }

    let inserted = 0;
    let failed = 0;
    let skipped = 0;
    const skippedDetails = [];
    const touchedSubscriptions = new Set();

    for (let index = 0; index < records.length; index += 1) {
      const record = records[index] || {};
      try {
        const amount = Number(record.amount);
        if (!Number.isFinite(amount) || amount <= 0) {
          skipped += 1;
          skippedDetails.push({ index, reason: "Invalid amount" });
          continue;
        }

        let invoiceNumber = record.invoiceNumber ? String(record.invoiceNumber).trim() : "";
        if (invoiceNumber) {
          const existing = await Payment.findOne({ invoiceNumber }).select("_id");
          if (existing) {
            skipped += 1;
            skippedDetails.push({ index, reason: "Invoice number already exists" });
            continue;
          }
        } else {
          invoiceNumber = await generateInvoiceNumber();
        }

        const status = normalizePaymentStatus(record.status);
        let paidAt = parseOptionalDate(record.paidAt);
        if (status === "paid" && !paidAt) paidAt = new Date();
        const fuelDeduction = Math.max(Number(record.fuelDeduction) || 0, 0);

        let subscription = null;
        if (record.subscriptionId) {
          subscription = await Subscription.findById(record.subscriptionId).select("clientId clientEmail clientName");
        }

        const hasClientIdentity = Boolean(record.clientId || record.clientEmail || subscription?.clientEmail);
        if (!hasClientIdentity) {
          skipped += 1;
          skippedDetails.push({ index, reason: "Missing client identifier" });
          continue;
        }

        const payment = await Payment.create({
          subscriptionId: record.subscriptionId || undefined,
          clientId: record.clientId || subscription?.clientId,
          clientEmail: record.clientEmail || subscription?.clientEmail,
          clientName: record.clientName || subscription?.clientName,
          invoiceNumber,
          amount,
          fuelDeduction,
          currency: record.currency || "SZL",
          status,
          paidAt,
          periodStart: parseOptionalDate(record.periodStart),
          periodEnd: parseOptionalDate(record.periodEnd),
          method: record.method || undefined,
          reference: record.reference || undefined,
          description: record.description || undefined,
          notes: record.notes || undefined
        });

        if (payment.subscriptionId) {
          touchedSubscriptions.add(String(payment.subscriptionId));
        }
        inserted += 1;
      } catch (err) {
        failed += 1;
      }
    }

    for (const subId of touchedSubscriptions) {
      await recalcSubscriptionPayments(subId);
    }
    if (touchedSubscriptions.size > 0) {
      await clearAnalyticsCache();
    }

    return res.json({
      ok: true,
      inserted,
      failed,
      skipped,
      skippedDetails
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: "Failed to import payments" });
  }
});

router.put("/payments/:id", adminRolesRequired(["super", "finance"]), async (req, res) => {
  try {
    if (!Payment?.db || Payment.db.readyState !== 1) {
      return res.status(503).json({ ok: false, error: "Database not connected" });
    }

    const payment = await Payment.findById(req.params.id);
    if (!payment) {
      return res.status(404).json({ ok: false, error: "Payment not found" });
    }

    const updates = {};
    if (req.body.amount !== undefined) {
      const amount = Number(req.body.amount);
      if (!Number.isFinite(amount) || amount <= 0) {
        return res.status(400).json({ ok: false, error: "Amount must be greater than 0" });
      }
      updates.amount = amount;
    }
    if (req.body.fuelDeduction !== undefined) {
      updates.fuelDeduction = Math.max(Number(req.body.fuelDeduction) || 0, 0);
    }
    if (req.body.currency !== undefined) updates.currency = req.body.currency || "SZL";
    if (req.body.status !== undefined) updates.status = normalizePaymentStatus(req.body.status);
    if (req.body.paidAt !== undefined) updates.paidAt = parseOptionalDate(req.body.paidAt);
    if (req.body.periodStart !== undefined) updates.periodStart = parseOptionalDate(req.body.periodStart);
    if (req.body.periodEnd !== undefined) updates.periodEnd = parseOptionalDate(req.body.periodEnd);
    if (req.body.method !== undefined) updates.method = req.body.method || undefined;
    if (req.body.reference !== undefined) updates.reference = req.body.reference || undefined;
    if (req.body.description !== undefined) updates.description = req.body.description || undefined;
    if (req.body.notes !== undefined) updates.notes = req.body.notes || undefined;
    if (req.body.clientEmail !== undefined) updates.clientEmail = req.body.clientEmail || undefined;
    if (req.body.clientName !== undefined) updates.clientName = req.body.clientName || undefined;
    if (req.body.clientId !== undefined) updates.clientId = req.body.clientId || undefined;
    if (req.body.subscriptionId !== undefined) {
      updates.subscriptionId = req.body.subscriptionId || undefined;
    }
    if (req.body.invoiceNumber !== undefined) {
      const invoiceNumber = String(req.body.invoiceNumber || "").trim();
      if (invoiceNumber) {
        const existing = await Payment.findOne({ invoiceNumber, _id: { $ne: payment._id } }).select("_id");
        if (existing) {
          return res.status(409).json({ ok: false, error: "Invoice number already exists" });
        }
        updates.invoiceNumber = invoiceNumber;
      }
    }
    if (updates.status === "paid" && updates.paidAt === undefined && !payment.paidAt) {
      updates.paidAt = new Date();
    }

    const before = payment.toObject();
    Object.entries(updates).forEach(([key, value]) => {
      payment[key] = value;
    });

    const saved = await payment.save();

    const changes = {};
    Object.keys(updates).forEach((key) => {
      if (JSON.stringify(before[key]) !== JSON.stringify(saved[key])) {
        changes[key] = { from: before[key], to: saved[key] };
      }
    });

    const affected = new Set();
    if (before.subscriptionId) affected.add(String(before.subscriptionId));
    if (saved.subscriptionId) affected.add(String(saved.subscriptionId));
    for (const subId of affected) {
      await recalcSubscriptionPayments(subId);
    }
    if (affected.size > 0) {
      await clearAnalyticsCache();
    }

    if (Object.keys(changes).length > 0) {
      await logAudit({
        actorId: req.user?.id,
        actorEmail: req.user?.email,
        action: "payment.update",
        entityType: "payment",
        entityId: saved._id,
        changes
      });
    }

    return res.json({ ok: true, payment: saved });
  } catch (err) {
    return res.status(500).json({ ok: false, error: "Failed to update payment" });
  }
});

router.delete("/payments/:id", adminRolesRequired(["super", "finance"]), async (req, res) => {
  try {
    if (!Payment?.db || Payment.db.readyState !== 1) {
      return res.status(503).json({ ok: false, error: "Database not connected" });
    }

    const payment = await Payment.findByIdAndDelete(req.params.id);
    if (!payment) {
      return res.status(404).json({ ok: false, error: "Payment not found" });
    }

    if (payment.subscriptionId) {
      await recalcSubscriptionPayments(payment.subscriptionId);
    }
    await clearAnalyticsCache();

    await logAudit({
      actorId: req.user?.id,
      actorEmail: req.user?.email,
      action: "payment.delete",
      entityType: "payment",
      entityId: payment._id,
      changes: { deleted: payment.toObject() }
    });

    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ ok: false, error: "Failed to delete payment" });
  }
});

router.get("/clients", adminRolesRequired(["super", "operations", "finance"]), async (req, res) => {
  try {
    if (!ClientUser?.db || ClientUser.db.readyState !== 1) {
      return res.status(503).json({ ok: false, error: "Database not connected" });
    }

    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(parseInt(req.query.limit, 10) || 20, 100);
    const search = buildSearchRegex(req.query.search);
    const query = search
      ? { $or: [{ email: search }, { name: search }] }
      : {};

    const total = await ClientUser.countDocuments(query);
    const clients = await ClientUser.find(query)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .select("name email clientType createdAt emailVerified");

    return res.json({
      ok: true,
      clients,
      page,
      total,
      totalPages: Math.ceil(total / limit)
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: "Failed to load clients" });
  }
});

router.put("/clients/:id", adminRolesRequired(["super", "operations"]), async (req, res) => {
  try {
    if (!ClientUser?.db || ClientUser.db.readyState !== 1) {
      return res.status(503).json({ ok: false, error: "Database not connected" });
    }

    const { emailVerified, clientType } = req.body || {};
    if (emailVerified !== undefined && typeof emailVerified !== "boolean") {
      return res.status(400).json({ ok: false, error: "emailVerified must be a boolean" });
    }

    const updates = {};
    if (emailVerified !== undefined) {
      updates.emailVerified = emailVerified;
    }
    if (clientType !== undefined) {
      updates.clientType = normalizeClientType(clientType);
    }

    const client = await ClientUser.findByIdAndUpdate(req.params.id, updates, { new: true });
    if (!client) {
      return res.status(404).json({ ok: false, error: "Client not found" });
    }
    return res.json({ ok: true, client });
  } catch (err) {
    return res.status(500).json({ ok: false, error: "Failed to update client" });
  }
});

router.get("/activity", adminRequired, async (req, res) => {
  try {
    if (!Lead?.db || Lead.db.readyState !== 1 || !Project?.db || Project.db.readyState !== 1) {
      return res.json({
        ok: true,
        leads: [],
        projects: []
      });
    }

    const leads = await Lead.find({})
      .sort({ createdAt: -1 })
      .limit(5)
      .select("name email service type status segment createdAt");

    const projects = await Project.find({ $or: [{ deletedAt: null }, { deletedAt: { $exists: false } }] })
      .sort({ createdAt: -1 })
      .limit(5)
      .select("title location featured services createdAt");

    return res.json({
      ok: true,
      leads,
      projects
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: "Failed to load activity" });
  }
});

router.get("/analytics", adminRolesRequired(["super", "finance"]), analyticsLimiter, async (req, res) => {
  try {
    if (
      !Lead?.db ||
      Lead.db.readyState !== 1 ||
      !Subscription?.db ||
      Subscription.db.readyState !== 1 ||
      !Payment?.db ||
      Payment.db.readyState !== 1
    ) {
      return res.status(503).json({ ok: false, error: "Database not connected" });
    }

    const { start, range, unit, timezone } = parseAnalyticsRange(req.query.range, req.query.tz);
    const cacheKey = `analytics:${range}:${timezone}`;
    const cached = await getCachedAnalytics(cacheKey);
    if (cached) {
      return res.json(cached);
    }

    const since = { $gte: start };
    const paidMatch = { status: "paid", paidAt: since };
    const convertedStatuses = ["closed", "converted"];

    const [
      leadSeries,
      subscriptionSeries,
      revenueSeries,
      totals,
      mrrAggregate,
      recentLeads,
      recentSubscriptions,
      recentPayments
    ] = await Promise.all([
      Lead.aggregate([
        { $match: { createdAt: since } },
        {
          $group: {
            _id: { $dateTrunc: { date: "$createdAt", unit, timezone } },
            total: { $sum: 1 },
            new: { $sum: { $cond: [{ $eq: ["$status", "new"] }, 1, 0] } },
            converted: {
              $sum: { $cond: [{ $in: ["$status", convertedStatuses] }, 1, 0] }
            }
          }
        },
        { $sort: { _id: 1 } }
      ]),
      Subscription.aggregate([
        { $match: { createdAt: since } },
        {
          $group: {
            _id: { $dateTrunc: { date: "$createdAt", unit, timezone } },
            total: { $sum: 1 },
            active: { $sum: { $cond: [{ $eq: ["$status", "active"] }, 1, 0] } }
          }
        },
        { $sort: { _id: 1 } }
      ]),
      Payment.aggregate([
        { $match: paidMatch },
        {
          $group: {
            _id: { $dateTrunc: { date: "$paidAt", unit, timezone } },
            amount: { $sum: "$amount" },
            netAmount: {
              $sum: {
                $subtract: ["$amount", { $ifNull: ["$fuelDeduction", 0] }]
              }
            },
            payments: { $sum: 1 }
          }
        },
        { $sort: { _id: 1 } }
      ]),
      Promise.all([
        Lead.countDocuments({ createdAt: since }),
        Lead.countDocuments({ createdAt: since, status: "new" }),
        Lead.countDocuments({ createdAt: since, status: { $in: convertedStatuses } }),
        Subscription.countDocuments({ createdAt: since }),
        Subscription.countDocuments({ status: "active" }),
        Payment.aggregate([
          { $match: paidMatch },
          {
            $group: {
              _id: null,
              amount: { $sum: "$amount" },
              netAmount: {
                $sum: {
                  $subtract: ["$amount", { $ifNull: ["$fuelDeduction", 0] }]
                }
              }
            }
          }
        ])
      ]),
      Subscription.aggregate([
        { $match: { status: "active" } },
        { $group: { _id: null, amount: { $sum: "$amount" } } }
      ]),
      Lead.find({ createdAt: since })
        .select("name email status createdAt")
        .sort({ createdAt: -1 })
        .limit(5),
      Subscription.find({ createdAt: since })
        .select("planName status amount createdAt")
        .sort({ createdAt: -1 })
        .limit(5),
      Payment.find({ paidAt: since })
        .select("amount currency status paidAt clientName clientEmail")
        .sort({ paidAt: -1, createdAt: -1 })
        .limit(5)
    ]);

    const [
      totalLeads,
      newLeads,
      convertedLeads,
      totalSubscriptions,
      activeSubscriptions,
      revenueTotals
    ] = totals;

    const totalRevenue = Number(revenueTotals?.[0]?.amount || 0);
    const netRevenue = Number(revenueTotals?.[0]?.netAmount || 0);
    const monthlyRecurringRevenue = Number(mrrAggregate?.[0]?.amount || 0);
    const averageRevenuePerUser = activeSubscriptions > 0 ? monthlyRecurringRevenue / activeSubscriptions : 0;
    const leadConversionRate = totalLeads > 0 ? (convertedLeads / totalLeads) * 100 : 0;

    const payload = {
      ok: true,
      range,
      startDate: start.toISOString(),
      timezone,
      bucket: unit,
      series: {
        leads: leadSeries.map((item) => ({
          date: item._id,
          total: item.total || 0,
          new: item.new || 0,
          converted: item.converted || 0
        })),
        subscriptions: subscriptionSeries.map((item) => ({
          date: item._id,
          total: item.total || 0,
          active: item.active || 0
        })),
        revenue: revenueSeries.map((item) => ({
          date: item._id,
          amount: item.amount || 0,
          netAmount: item.netAmount || 0,
          payments: item.payments || 0
        }))
      },
      metrics: {
        totalLeads,
        newLeads,
        convertedLeads,
        leadConversionRate,
        totalSubscriptions,
        activeSubscriptions,
        monthlyRecurringRevenue,
        totalRevenue,
        netRevenue,
        averageRevenuePerUser
      },
      recent: {
        leads: recentLeads,
        subscriptions: recentSubscriptions,
        payments: recentPayments
      }
    };

    await setCachedAnalytics(cacheKey, payload);

    await logAudit({
      actorId: req.user?.id,
      actorEmail: req.user?.email,
      action: "analytics.view",
      entityType: "analytics",
      entityId: `${range}:${timezone}`,
      changes: { range, timezone, bucket: unit }
    });

    return res.json(payload);
  } catch (err) {
    console.error("Analytics failure", err);
    return res.status(500).json({ ok: false, error: "Failed to load analytics" });
  }
});

export default router;
