import mongoose from "mongoose";

const LeadSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    service: { type: String, trim: true },
    location: { type: String, required: true, trim: true },
    timeline: { type: String, trim: true },
    budget: { type: String, trim: true },
    message: { type: String, trim: true },
    preferredContactTime: { type: String, trim: true },
    // Optional segment (schools, business, home, etc.) from the frontend
    segment: { type: String, trim: true },
    // Form category for routing requests
    category: {
      type: String,
      enum: ["service_request", "fault_report", "general_query"],
      default: "service_request"
    },
    // Fault report details
    issueType: { type: String, trim: true },
    priority: { type: String, trim: true },
    incidentStarted: { type: String, trim: true },
    reference: { type: String, trim: true },
    // General query topic
    topic: { type: String, trim: true },
    // Optional attachment from contact form
    attachmentUrl: { type: String, trim: true },
    // Whether this is a new sales inquiry or a support/assistance request
    type: {
      type: String,
      enum: ["sales", "support"],
      default: "sales"
    },
    // Simple lifecycle for follow-up
    status: {
      type: String,
      enum: ["new", "in_progress", "closed"],
      default: "new"
    },
    // Internal notes for the admin team (never exposed publicly)
    notes: { type: String, trim: true },
    // Whether this lead has been seen in the admin (for global notifications)
    seen: { type: Boolean, default: false }
  },
  { timestamps: true }
);

LeadSchema.index({ createdAt: -1 });

export const Lead = mongoose.model("Lead", LeadSchema);
