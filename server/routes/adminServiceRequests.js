import express from "express";
import { adminRolesRequired } from "../middleware/auth.js";
import { ServiceRequest } from "../models/ServiceRequest.js";
import { ClientUser } from "../models/ClientUser.js";
import { notificationService } from "../services/notifications.js";

const router = express.Router();

// Get all service requests (admin view)
router.get("/", adminRolesRequired(["super", "operations"]), async (req, res) => {
  try {
    const { status, priority, type, limit = 50, page = 1 } = req.query;
    
    const query = {};
    if (status && status !== "all") query.status = status;
    if (priority && priority !== "all") query.priority = priority;
    if (type && type !== "all") query.type = type;

    const serviceRequests = await ServiceRequest.find(query)
      .populate("clientId", "name email clientType")

      .populate("assignedTo", "name email")
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit));

    const total = await ServiceRequest.countDocuments(query);

    // Format requests with client info
    const formattedRequests = serviceRequests.map(req => ({
      ...req.toObject(),
      clientName: req.clientId?.name || "Unknown",
      clientEmail: req.clientId?.email,
      clientType: req.clientId?.clientType,
      assignedToName: req.assignedTo?.name
    }));

    res.json({
      ok: true,
      serviceRequests: formattedRequests,
      pagination: {
        total,
        page: parseInt(page),
        pages: Math.ceil(total / parseInt(limit))
      }
    });
  } catch (err) {
    console.error("Error fetching service requests:", err);
    res.status(500).json({
      ok: false,
      error: "Failed to fetch service requests"
    });
  }
});

// Get single service request
router.get("/:id", adminRolesRequired(["super", "operations"]), async (req, res) => {
  try {
    const request = await ServiceRequest.findById(req.params.id)
      .populate("clientId", "name email clientType phone")
      .populate("assignedTo", "name email");

    if (!request) {
      return res.status(404).json({
        ok: false,
        error: "Service request not found"
      });
    }

    res.json({
      ok: true,
      serviceRequest: {
        ...request.toObject(),
        clientName: request.clientId?.name,
        clientEmail: request.clientId?.email,
        clientPhone: request.clientId?.phone,
        assignedToName: request.assignedTo?.name
      }
    });
  } catch (err) {
    console.error("Error fetching service request:", err);
    res.status(500).json({
      ok: false,
      error: "Failed to fetch service request"
    });
  }
});

// Update service request status
router.patch("/:id", adminRolesRequired(["super", "operations"]), async (req, res) => {
  try {
    const { status, priority, notes } = req.body;
    const updateData = {};
    
    if (status) updateData.status = status;
    if (priority) updateData.priority = priority;
    if (notes !== undefined) updateData.notes = notes;
    updateData.updatedAt = new Date();

    const request = await ServiceRequest.findByIdAndUpdate(
      req.params.id,
      updateData,
      { new: true }
    ).populate("clientId", "name email");

    if (!request) {
      return res.status(404).json({
        ok: false,
        error: "Service request not found"
      });
    }

    // Notify client of status change
    if (status && request.clientId) {
      notificationService.notifyUser(request.clientId._id.toString(), {
        type: "service_request_update",
        data: {
          id: request._id,
          subject: request.subject,
          status: request.status,
          message: `Your service request "${request.subject}" status has been updated to ${status}`
        }
      });
    }

    res.json({
      ok: true,
      serviceRequest: request
    });
  } catch (err) {
    console.error("Error updating service request:", err);
    res.status(500).json({
      ok: false,
      error: "Failed to update service request"
    });
  }
});

// Assign service request to admin
router.post("/:id/assign", adminRolesRequired(["super", "operations"]), async (req, res) => {
  try {
    const { adminId } = req.body;

    const request = await ServiceRequest.findByIdAndUpdate(
      req.params.id,
      { 
        assignedTo: adminId || req.user.id,
        status: "assigned",
        updatedAt: new Date()
      },
      { new: true }
    ).populate("clientId", "name email");

    if (!request) {
      return res.status(404).json({
        ok: false,
        error: "Service request not found"
      });
    }

    // Notify client
    if (request.clientId) {
      notificationService.notifyUser(request.clientId._id.toString(), {
        type: "service_request_assigned",
        data: {
          id: request._id,
          subject: request.subject,
          message: `Your service request "${request.subject}" has been assigned`
        }
      });
    }

    res.json({
      ok: true,
      serviceRequest: request
    });
  } catch (err) {
    console.error("Error assigning service request:", err);
    res.status(500).json({
      ok: false,
      error: "Failed to assign service request"
    });
  }
});

// Add notes to service request
router.post("/:id/notes", adminRolesRequired(["super", "operations"]), async (req, res) => {
  try {
    const { notes } = req.body;

    const request = await ServiceRequest.findByIdAndUpdate(
      req.params.id,
      { 
        notes,
        updatedAt: new Date()
      },
      { new: true }
    );

    if (!request) {
      return res.status(404).json({
        ok: false,
        error: "Service request not found"
      });
    }

    res.json({
      ok: true,
      serviceRequest: request
    });
  } catch (err) {
    console.error("Error adding notes:", err);
    res.status(500).json({
      ok: false,
      error: "Failed to add notes"
    });
  }
});

// Get service request statistics
router.get("/stats/overview", adminRolesRequired(["super", "operations"]), async (req, res) => {
  try {
    const stats = await ServiceRequest.aggregate([
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          pending: { 
            $sum: { $cond: [{ $eq: ["$status", "pending"] }, 1, 0] }
          },
          inProgress: { 
            $sum: { $cond: [{ $eq: ["$status", "in_progress"] }, 1, 0] }
          },
          completed: { 
            $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] }
          },
          urgent: { 
            $sum: { $cond: [{ $eq: ["$priority", "urgent"] }, 1, 0] }
          }
        }
      }
    ]);

    const typeStats = await ServiceRequest.aggregate([
      {
        $group: {
          _id: "$type",
          count: { $sum: 1 }
        }
      }
    ]);

    res.json({
      ok: true,
      stats: stats[0] || {
        total: 0,
        pending: 0,
        inProgress: 0,
        completed: 0,
        urgent: 0
      },
      byType: typeStats
    });
  } catch (err) {
    console.error("Error fetching service request stats:", err);
    res.status(500).json({
      ok: false,
      error: "Failed to fetch statistics"
    });
  }
});

export default router;
