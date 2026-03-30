import mongoose from "mongoose";

const ServiceRequestSchema = new mongoose.Schema({
  clientId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: "ClientUser", 
    required: true 
  },
  type: { 
    type: String, 
    required: true,
    enum: ["maintenance", "repair", "upgrade", "emergency", "consultation", "other"],
    default: "maintenance"
  },
  priority: { 
    type: String, 
    required: true,
    enum: ["low", "normal", "high", "urgent"],
    default: "normal"
  },
  subject: { 
    type: String, 
    required: true,
    trim: true
  },
  description: { 
    type: String, 
    required: true,
    trim: true
  },
  location: { 
    type: String,
    trim: true
  },
  preferredDate: { 
    type: Date 
  },
  preferredTime: { 
    type: String,
    enum: ["", "morning", "afternoon", "evening"]
  },
  status: { 
    type: String, 
    required: true,
    enum: ["pending", "assigned", "in_progress", "completed", "cancelled"],
    default: "pending"
  },
  assignedTo: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: "Admin" 
  },
  notes: { 
    type: String,
    trim: true
  },
  createdAt: { 
    type: Date, 
    default: Date.now 
  },
  updatedAt: { 
    type: Date, 
    default: Date.now 
  }
});

// Update the updatedAt field before saving
ServiceRequestSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  next();
});

export const ServiceRequest = mongoose.models.ServiceRequest || mongoose.model("ServiceRequest", ServiceRequestSchema);
