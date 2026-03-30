import { useState } from "react";
import { apiFetch } from "../lib/api.js";
import { useToast } from "../components/Toast.jsx";

export default function ServiceRequestForm({ onClose, onSubmit }) {
  const { addToast } = useToast();
  const [formData, setFormData] = useState({
    type: "maintenance",
    priority: "normal",
    subject: "",
    description: "",
    location: "",
    preferredDate: "",
    preferredTime: ""
  });
  const [status, setStatus] = useState("idle");

  const serviceTypes = [
    { value: "maintenance", label: "Routine Maintenance" },
    { value: "repair", label: "Repair Request" },
    { value: "upgrade", label: "System Upgrade" },
    { value: "emergency", label: "Emergency Service" },
    { value: "consultation", label: "Consultation" },
    { value: "other", label: "Other" }
  ];

  const priorities = [
    { value: "low", label: "Low" },
    { value: "normal", label: "Normal" },
    { value: "high", label: "High" },
    { value: "urgent", label: "Urgent" }
  ];

  const timeSlots = [
    { value: "morning", label: "Morning (8AM - 12PM)" },
    { value: "afternoon", label: "Afternoon (12PM - 5PM)" },
    { value: "evening", label: "Evening (5PM - 7PM)" }
  ];

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus("loading");

    try {
      const response = await apiFetch("/api/client/service-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formData,
          preferredDate: formData.preferredDate ? new Date(formData.preferredDate).toISOString() : null
        })
      });

      addToast("Service request submitted successfully. We'll contact you soon.", "success");
      onSubmit?.(response);
      onClose();
    } catch (err) {
      addToast(err?.message || "Failed to submit service request.", "error");
    } finally {
      setStatus("idle");
    }
  };

  const isValidEmail = (value) => /\S+@\S+\.\S+/.test(value || "");

  return (
    <div className="service-request-modal">
      <div className="modal-overlay" onClick={onClose} />
      <div className="modal-content">
        <div className="modal-header">
          <h2>Submit Service Request</h2>
          <button type="button" className="modal-close" onClick={onClose}>
            ×
          </button>
        </div>

        <form className="service-request-form" onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="form-group">
              <label htmlFor="type">Service Type</label>
              <select
                id="type"
                value={formData.type}
                onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                required
              >
                {serviceTypes.map((type) => (
                  <option key={type.value} value={type.value}>
                    {type.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="priority">Priority</label>
              <select
                id="priority"
                value={formData.priority}
                onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                required
              >
                {priorities.map((priority) => (
                  <option key={priority.value} value={priority.value}>
                    {priority.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group full-width">
              <label htmlFor="subject">Subject</label>
              <input
                id="subject"
                type="text"
                placeholder="Brief description of your request"
                value={formData.subject}
                onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                required
              />
            </div>

            <div className="form-group full-width">
              <label htmlFor="description">Detailed Description</label>
              <textarea
                id="description"
                placeholder="Please provide detailed information about your service request..."
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                rows={4}
                required
              />
            </div>

            <div className="form-group full-width">
              <label htmlFor="location">Service Location</label>
              <input
                id="location"
                type="text"
                placeholder="Where should we provide the service?"
                value={formData.location}
                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label htmlFor="preferredDate">Preferred Date</label>
              <input
                id="preferredDate"
                type="date"
                value={formData.preferredDate}
                onChange={(e) => setFormData({ ...formData, preferredDate: e.target.value })}
                min={new Date().toISOString().split('T')[0]}
              />
            </div>

            <div className="form-group">
              <label htmlFor="preferredTime">Preferred Time</label>
              <select
                id="preferredTime"
                value={formData.preferredTime}
                onChange={(e) => setFormData({ ...formData, preferredTime: e.target.value })}
              >
                <option value="">No preference</option>
                {timeSlots.map((slot) => (
                  <option key={slot.value} value={slot.value}>
                    {slot.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-actions">
            <button type="button" className="btn btn-outline" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn" disabled={status === "loading"}>
              {status === "loading" ? "Submitting..." : "Submit Request"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
