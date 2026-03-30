import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { clientRequired } from "../middleware/auth.js";
import { Subscription } from "../models/Subscription.js";
import { ServiceRequest } from "../models/ServiceRequest.js";
import { Payment } from "../models/Payment.js";
import { notificationService } from "../services/notifications.js";
import emailService from "../services/emailService.js";
import PDFDocument from "pdfkit";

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

const formatCurrency = (value, currency = "SZL") => {
  const num = Number(value) || 0;
  return `${num.toFixed(2)} ${currency}`;
};

const renderPaymentPdf = ({ payment, res, client }) => {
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

  doc.font("Helvetica-Bold").fontSize(14).text("Payment Receipt", 0, headerTop, { align: "right" });
  doc.font("Helvetica").fontSize(10);
  doc.text(`Invoice: ${invoiceNumber}`, 0, headerTop + 20, { align: "right" });
  doc.text(`Date: ${paidAt.toDateString()}`, { align: "right" });
  doc.text(`Status: ${String(payment.status || "paid").toUpperCase()}`, { align: "right" });

  doc.y = headerTop + 70;
  doc.moveTo(50, doc.y).lineTo(545, doc.y).stroke();
  doc.moveDown();

  doc.font("Helvetica-Bold").fontSize(11).text("Bill To");
  doc.font("Helvetica").fontSize(11);
  doc.text(payment.clientName || client?.name || payment.clientEmail || client?.email || "Client");
  if (payment.clientEmail || client?.email) doc.text(payment.clientEmail || client?.email);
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

router.get("/subscriptions", clientRequired, async (req, res) => {
  if (!Subscription?.db || Subscription.db.readyState !== 1) {
    return res.status(503).json({ ok: false, error: "Database not connected" });
  }

  const email = String(req.user?.email || "").toLowerCase();
  const userId = req.user?.id;

  const query = email
    ? { $or: [{ clientId: userId }, { clientEmail: email }] }
    : { clientId: userId };

  const subscriptions = await Subscription.find(query).sort({ createdAt: -1 });
  return res.json({ ok: true, subscriptions });
});

// Get all service requests for the authenticated client
router.get("/service-requests", clientRequired, async (req, res) => {
  try {
    const clientId = req.user.id;
    
    const serviceRequests = await ServiceRequest.find({ clientId })
      .sort({ createdAt: -1 })
      .limit(50);
    
    res.json({ 
      ok: true, 
      serviceRequests 
    });
  } catch (err) {
    console.error("Error fetching service requests:", err);
    res.status(500).json({ 
      ok: false, 
      error: "Failed to fetch service requests" 
    });
  }
});

// Create a new service request
router.post("/service-requests", clientRequired, async (req, res) => {
  try {
    const clientId = req.user.id;
    const { 
      type, 
      priority, 
      subject, 
      description, 
      location, 
      preferredDate, 
      preferredTime 
    } = req.body;

    if (!subject || !description) {
      return res.status(400).json({ 
        ok: false, 
        error: "Subject and description are required" 
      });
    }

    const serviceRequest = await ServiceRequest.create({
      clientId,
      type: type || "maintenance",
      priority: priority || "normal",
      subject,
      description,
      location,
      preferredDate: preferredDate ? new Date(preferredDate) : null,
      preferredTime,
      status: "pending"
    });

    // Send email notification to admin
    setTimeout(() => {
      emailService.sendServiceRequestNotification({
        clientName: req.user.name || req.user.email,
        clientEmail: req.user.email,
        type: serviceRequest.type,
        priority: serviceRequest.priority,
        subject: serviceRequest.subject,
        description: serviceRequest.description,
        preferredDate: serviceRequest.preferredDate,
        location: serviceRequest.location
      }).catch((err) => console.error("Failed to send service request email:", err));
    }, 100);

    // Send SMS notification to admin
    const adminPhone = process.env.ADMIN_PHONE;
    if (adminPhone) {
      setTimeout(() => {
        smsService.sendServiceRequestSMS(adminPhone, {
          subject: serviceRequest.subject,
          type: serviceRequest.type,
          priority: serviceRequest.priority,
          description: serviceRequest.description
        }).catch((err) => console.error("Failed to send service request SMS:", err));
      }, 150);
    }

    // Notify admins of new service request in dashboard
    setTimeout(() => {
      try {
        notificationService.notifyServiceRequest({
          _id: serviceRequest._id,
          subject: serviceRequest.subject,
          type: serviceRequest.type,
          priority: serviceRequest.priority,
          clientName: req.user.name || req.user.email
        });
      } catch (notifyErr) {
        console.error("Failed to send WebSocket notification:", notifyErr);
      }
    }, 200);

    res.json({ 
      ok: true, 
      serviceRequest 
    });
  } catch (err) {
    console.error("Error creating service request:", err);
    res.status(500).json({ 
      ok: false, 
      error: "Failed to create service request" 
    });
  }
});

// Get payment history for the authenticated client
router.get("/payments", clientRequired, async (req, res) => {
  try {
    if (!Payment?.db || Payment.db.readyState !== 1) {
      return res.status(503).json({ ok: false, error: "Database not connected" });
    }

    const clientId = req.user.id;
    const clientEmail = String(req.user.email || "").toLowerCase();

    const query = clientEmail
      ? { $or: [{ clientId }, { clientEmail }] }
      : { clientId };

    const payments = await Payment.find(query)
      .populate("subscriptionId", "planName")
      .sort({ paidAt: -1, createdAt: -1 })
      .limit(200);

    const normalized = payments.map((payment) => {
      const subscriptionPlanName = payment.subscriptionId?.planName;
      const subscriptionId = payment.subscriptionId?._id || payment.subscriptionId;
      return {
        ...payment.toObject(),
        subscriptionId,
        subscriptionPlanName
      };
    });

    res.json({
      ok: true,
      payments: normalized
    });
  } catch (err) {
    console.error("Error fetching payments:", err);
    res.status(500).json({ 
      ok: false, 
      error: "Failed to fetch payments" 
    });
  }
});

// Get receipt for a specific payment
router.get("/payments/:id/receipt", clientRequired, async (req, res) => {
  try {
    const { id } = req.params;
    const clientId = req.user.id;
    const clientEmail = String(req.user.email || "").toLowerCase();

    const query = clientEmail
      ? { _id: id, $or: [{ clientId }, { clientEmail }] }
      : { _id: id, clientId };

    const payment = await Payment.findOne(query).populate("subscriptionId", "planName");
    if (!payment) {
      return res.status(404).json({ ok: false, error: "Payment not found" });
    }

    res.json({
      ok: true,
      payment: {
        ...payment.toObject(),
        subscriptionId: payment.subscriptionId?._id || payment.subscriptionId,
        subscriptionPlanName: payment.subscriptionId?.planName
      }
    });
  } catch (err) {
    console.error("Error fetching receipt:", err);
    res.status(500).json({ 
      ok: false, 
      error: "Failed to fetch receipt" 
    });
  }
});

router.get("/payments/:id/receipt/pdf", clientRequired, async (req, res) => {
  try {
    const { id } = req.params;
    const clientId = req.user.id;
    const clientEmail = String(req.user.email || "").toLowerCase();

    const query = clientEmail
      ? { _id: id, $or: [{ clientId }, { clientEmail }] }
      : { _id: id, clientId };

    const payment = await Payment.findOne(query).populate("subscriptionId", "planName");
    if (!payment) {
      return res.status(404).json({ ok: false, error: "Payment not found" });
    }

    renderPaymentPdf({ payment, res, client: req.user });
  } catch (err) {
    console.error("Error generating receipt PDF:", err);
    res.status(500).json({ ok: false, error: "Failed to generate receipt PDF" });
  }
});

export default router;
