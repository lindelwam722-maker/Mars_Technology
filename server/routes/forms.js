import express from "express";
import PDFDocument from "pdfkit";

const router = express.Router();

router.get("/service-request.pdf", (req, res) => {
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", "attachment; filename=\"MTL-service-request-form.pdf\"");

  const doc = new PDFDocument({ size: "A4", margin: 50 });
  doc.pipe(res);

  // Simple brand mark (text logo)
  doc.save();
  doc.circle(62, 62, 22).fill("#dc2626");
  doc.fillColor("#ffffff").fontSize(10).font("Helvetica-Bold").text("MTL", 52, 57, { width: 20, align: "center" });
  doc.restore();

  // Company details
  doc.fillColor("#0f172a").fontSize(14).font("Helvetica-Bold").text("Mars Technology Link (Pty)", 100, 46);
  doc.fontSize(9).font("Helvetica").text("CCTV • Wi-Fi • Access Control • Solar", 100, 64);
  doc.text("Manzini • Mbabane • Piggs Peak", 100, 78);
  doc.text("marstechnologylink@gmail.com | +268 76 414 390", 100, 92);

  doc.moveDown(2);
  doc.fontSize(18).font("Helvetica-Bold").text("Service Request Form", { align: "left" });
  doc.fontSize(10).font("Helvetica").text("Complete this form and submit it to request a site visit and quotation.");

  const startY = 160;
  const lineGap = 26;
  let y = startY;

  const field = (label, width = 500) => {
    doc.fontSize(10).fillColor("#0f172a").text(label, 50, y);
    doc.moveTo(50, y + 16).lineTo(50 + width, y + 16).strokeColor("#cbd5f5").stroke();
    y += lineGap;
  };

  field("Full name");
  field("Company / School / Estate");
  field("Email address");
  field("Phone number");
  field("Site location");
  field("Service required (CCTV / Wi-Fi / Access / Solar)");
  field("Site type (School / Business / Home)");
  field("Timeline (Urgent / 30 days / 1-3 months / Later)");
  field("Budget range");
  field("Preferred contact time");

  doc.fontSize(10).fillColor("#0f172a").text("Project notes / requirements", 50, y);
  doc.rect(50, y + 16, 500, 80).strokeColor("#cbd5f5").stroke();
  y += 110;

  field("Requested by (name & signature)");
  field("Date");

  doc.end();
});

export default router;
