import express from "express";
import multer from "multer";
import path from "path";
import { fileURLToPath } from "url";
import { Lead } from "../models/Lead.js";
import { contactLimiter } from "../middleware/rateLimit.js";
import { validateContactPayload } from "../utils/validators.js";
import emailService from "../services/emailService.js";
import smsService from "../services/smsService.js";
import { notificationService } from "../services/notifications.js";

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
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = [
      "application/pdf",
      "image/png",
      "image/jpeg",
      "image/webp"
    ];
    if (!allowed.includes(file.mimetype)) {
      return cb(new Error("Unsupported file type"));
    }
    return cb(null, true);
  }
});

router.post("/", contactLimiter, upload.single("attachment"), async (req, res) => {
  const validation = validateContactPayload(req.body);
  if (!validation.ok) {
    return res.status(400).json({ ok: false, error: "Validation failed", details: validation.errors });
  }

  // type: "sales" (default) or "support" — Help & FAQ page uses /contact?type=support
  const {
    name,
    email,
    phone,
    service,
    location,
    timeline,
    budget,
    message,
    preferredContactTime,
    segment,
    type,
    category,
    issueType,
    priority,
    incidentStarted,
    reference,
    topic
  } = req.body || {};
  const attachmentUrl = req.file ? `/uploads/${req.file.filename}` : null;

  try {
    if (Lead && Lead.db && Lead.db.readyState === 1) {
      const lead = await Lead.create({
        name,
        email,
        phone,
        service,
        location,
        timeline,
        budget,
        message,
        preferredContactTime,
        segment,
        type,
        category,
        issueType,
        priority,
        incidentStarted,
        reference,
        topic,
        attachmentUrl
      });
      console.log("Lead stored", {
        id: lead._id.toString(),
        type: lead.type,
        segment: lead.segment || null,
        service: lead.service
      });

      // Send email notification to admin
      setTimeout(() => {
        emailService.sendNewLeadNotification({
          name,
          email,
          phone,
          service,
          type,
          message
        }).catch(err => console.error('Failed to send lead email:', err));
      }, 100);

      // Send SMS notification to admin
      const adminPhone = process.env.ADMIN_PHONE;
      if (adminPhone) {
        setTimeout(() => {
          smsService.sendNewLeadSMS(adminPhone, {
            name,
            email,
            phone,
            service,
            type,
            message
          }).catch(err => console.error('Failed to send lead SMS to admin:', err));
        }, 150);
      }

      // Send in-app notification to admin dashboard clients
      setTimeout(() => {
        try {
          notificationService.notifyNewLead({
            _id: lead._id,
            name: lead.name,
            email: lead.email,
            status: lead.status,
            type: lead.type
          });
        } catch (err) {
          console.error('Failed to send WebSocket notification:', err);
        }
      }, 200);

      // Send SMS if phone number provided (optional)
      if (phone) {
        setTimeout(() => {
          smsService.sendAppointmentReminder(phone, {
            serviceType: service || 'General Service',
            appointmentTime: new Date()
          }).catch(err => console.error('Failed to send lead SMS:', err));
        }, 300);
      }

      return res.json({ ok: true, id: lead._id });
    }

    console.log("Lead received (no DB):", {
      name,
      email,
      phone,
      service,
      location,
      timeline,
      budget,
      message,
      preferredContactTime,
      segment,
      type,
      category,
      issueType,
      priority,
      incidentStarted,
      reference,
      topic,
      attachmentUrl
    });
    return res.json({ ok: true });
  } catch (err) {
    console.error("Lead create failed:", err.message);
    return res.status(500).json({ ok: false, error: "Server error." });
  }
});

export default router;
