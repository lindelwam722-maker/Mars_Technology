import { useState, useEffect } from "react";
import { apiFetch } from "../../lib/api.js";
import { useToast } from "../../components/Toast.jsx";

export default function AdminServiceRequests() {
  const { addToast } = useToast();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [editNotes, setEditNotes] = useState("");
  const [showEditModal, setShowEditModal] = useState(false);

  const loadRequests = async () => {
    setLoading(true);
    try {
      const data = await apiFetch("/api/admin/service-requests");
      setRequests(Array.isArray(data?.serviceRequests) ? data.serviceRequests : []);
    } catch (err) {
      addToast("Failed to load service requests.", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRequests();
  }, []);

  const handleStatusChange = async (requestId, newStatus) => {
    try {
      await apiFetch(`/api/admin/service-requests/${requestId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus })
      });
      
      setRequests(prev => prev.map(r => 
        r._id === requestId ? { ...r, status: newStatus } : r
      ));
      
      addToast("Status updated successfully.", "success");
    } catch (err) {
      addToast("Failed to update status.", "error");
    }
  };

  const handleAssign = async (requestId, adminId) => {
    try {
      await apiFetch(`/api/admin/service-requests/${requestId}/assign`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminId })
      });
      
      addToast("Request assigned successfully.", "success");
      loadRequests();
    } catch (err) {
      addToast("Failed to assign request.", "error");
    }
  };

  const handleSaveNotes = async (requestId) => {
    try {
      await apiFetch(`/api/admin/service-requests/${requestId}/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes: editNotes })
      });
      
      setRequests(prev => prev.map(r => 
        r._id === requestId ? { ...r, notes: editNotes } : r
      ));
      
      setShowEditModal(false);
      setEditNotes("");
      addToast("Notes saved successfully.", "success");
    } catch (err) {
      addToast("Failed to save notes.", "error");
    }
  };

  const filteredRequests = requests.filter(request => {
    const matchesStatus = statusFilter === "all" || request.status === statusFilter;
    const matchesPriority = priorityFilter === "all" || request.priority === priorityFilter;
    const matchesType = typeFilter === "all" || request.type === typeFilter;
    const matchesSearch = searchQuery === "" || 
      request.subject?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      request.clientName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      request.location?.toLowerCase().includes(searchQuery.toLowerCase());
    
    return matchesStatus && matchesPriority && matchesType && matchesSearch;
  });

  const stats = {
    total: requests.length,
    pending: requests.filter(r => r.status === "pending").length,
    inProgress: requests.filter(r => r.status === "in_progress").length,
    urgent: requests.filter(r => r.priority === "urgent").length
  };

  const formatDate = (value) => {
    if (!value) return "N/A";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "N/A";
    return date.toLocaleDateString(undefined, { 
      month: "short", 
      day: "2-digit",
      year: "numeric"
    });
  };

  const getPriorityColor = (priority) => {
    switch (priority) {
      case "urgent": return "#dc2626";
      case "high": return "#ea580c";
      case "normal": return "#2563eb";
      case "low": return "#6b7280";
      default: return "#6b7280";
    }
  };

  return (
    <div className="admin-section">
      <div className="section-header">
        <h2>Service Requests</h2>
        <div className="section-stats">
          <span className="stat">{stats.total} total</span>
          <span className="stat highlight">{stats.pending} pending</span>
          <span className="stat warning">{stats.urgent} urgent</span>
        </div>
      </div>

      {/* Filters */}
      <div className="filters-bar">
        <div className="filter-group">
          <input
            type="text"
            placeholder="Search requests..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="search-input"
          />
        </div>
        
        <div className="filter-group">
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">All Status</option>
            <option value="pending">Pending</option>
            <option value="assigned">Assigned</option>
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>

        <div className="filter-group">
          <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)}>
            <option value="all">All Priorities</option>
            <option value="urgent">Urgent</option>
            <option value="high">High</option>
            <option value="normal">Normal</option>
            <option value="low">Low</option>
          </select>
        </div>

        <div className="filter-group">
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
            <option value="all">All Types</option>
            <option value="maintenance">Maintenance</option>
            <option value="repair">Repair</option>
            <option value="upgrade">Upgrade</option>
            <option value="emergency">Emergency</option>
            <option value="consultation">Consultation</option>
            <option value="other">Other</option>
          </select>
        </div>

        <button className="btn btn-outline" onClick={loadRequests}>
          Refresh
        </button>
      </div>

      {/* Requests List */}
      {loading ? (
        <div className="loading">Loading service requests...</div>
      ) : filteredRequests.length === 0 ? (
        <div className="empty-state">
          <p>No service requests found matching your filters.</p>
        </div>
      ) : (
        <div className="service-requests-table">
          <div className="table-header">
            <span>Request</span>
            <span>Client</span>
            <span>Type</span>
            <span>Priority</span>
            <span>Status</span>
            <span>Date</span>
            <span>Actions</span>
          </div>
          
          {filteredRequests.map(request => (
            <div key={request._id} className="table-row">
              <div className="request-cell">
                <strong>{request.subject}</strong>
                <span className="request-id">#{request._id?.slice(-8)}</span>
                {request.preferredDate && (
                  <span className="preferred-date">
                    📅 {formatDate(request.preferredDate)}
                  </span>
                )}
              </div>
              
              <div className="client-cell">
                <span className="client-name">{request.clientName || "Unknown"}</span>
                <span className="client-location">{request.location || "No location"}</span>
              </div>
              
              <div className="type-cell">
                <span className={`type-badge ${request.type}`}>
                  {request.type}
                </span>
              </div>
              
              <div className="priority-cell">
                <span 
                  className="priority-badge"
                  style={{ backgroundColor: getPriorityColor(request.priority) }}
                >
                  {request.priority}
                </span>
              </div>
              
              <div className="status-cell">
                <select
                  value={request.status}
                  onChange={(e) => handleStatusChange(request._id, e.target.value)}
                  className={`status-select ${request.status}`}
                >
                  <option value="pending">Pending</option>
                  <option value="assigned">Assigned</option>
                  <option value="in_progress">In Progress</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
              
              <div className="date-cell">
                {formatDate(request.createdAt)}
              </div>
              
              <div className="actions-cell">
                <button
                  className="btn btn-sm btn-ghost"
                  onClick={() => {
                    setSelectedRequest(request);
                    setEditNotes(request.notes || "");
                    setShowEditModal(true);
                  }}
                >
                  Notes
                </button>
                <button
                  className="btn btn-sm btn-outline"
                  onClick={() => handleAssign(request._id, null)}
                >
                  Assign
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Edit Modal */}
      {showEditModal && selectedRequest && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3>Service Request Details</h3>
              <button className="modal-close" onClick={() => setShowEditModal(false)}>
                ×
              </button>
            </div>
            
            <div className="modal-body">
              <div className="request-details">
                <h4>{selectedRequest.subject}</h4>
                <p className="description">{selectedRequest.description}</p>
                
                <div className="details-grid">
                  <div>
                    <span className="label">Client:</span>
                    <span>{selectedRequest.clientName || "Unknown"}</span>
                  </div>
                  <div>
                    <span className="label">Location:</span>
                    <span>{selectedRequest.location || "N/A"}</span>
                  </div>
                  <div>
                    <span className="label">Type:</span>
                    <span>{selectedRequest.type}</span>
                  </div>
                  <div>
                    <span className="label">Priority:</span>
                    <span>{selectedRequest.priority}</span>
                  </div>
                  <div>
                    <span className="label">Preferred Date:</span>
                    <span>{formatDate(selectedRequest.preferredDate)}</span>
                  </div>
                  <div>
                    <span className="label">Preferred Time:</span>
                    <span>{selectedRequest.preferredTime || "No preference"}</span>
                  </div>
                </div>
              </div>
              
              <div className="notes-section">
                <label>Admin Notes</label>
                <textarea
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  rows={4}
                  placeholder="Add internal notes about this request..."
                />
              </div>
            </div>
            
            <div className="modal-actions">
              <button className="btn btn-outline" onClick={() => setShowEditModal(false)}>
                Cancel
              </button>
              <button 
                className="btn btn-primary" 
                onClick={() => handleSaveNotes(selectedRequest._id)}
              >
                Save Notes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
