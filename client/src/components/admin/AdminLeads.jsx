import { useState, useEffect } from "react";
import { apiFetch } from "../lib/api.js";
import { useToast } from "../components/Toast.jsx";

export default function AdminLeads({ 
  leads, 
  setLeads, 
  leadsLoading, 
  setLeadsLoading,
  leadTypeFilter,
  setLeadTypeFilter,
  leadStatusFilter,
  setLeadStatusFilter,
  leadNotesEditId,
  setLeadNotesEditId,
  leadNotesDraft,
  setLeadNotesDraft,
  focusedLeadId,
  setFocusedLeadId
}) {
  const { addToast } = useToast();

  const loadLeads = async ({ type = leadTypeFilter, status = leadStatusFilter } = {}) => {
    const params = new URLSearchParams();
    params.set("limit", "100");
    if (type && type !== "all") params.set("type", type);
    if (status && status !== "all") params.set("status", status);

    try {
      const data = await apiFetch(`/api/admin/leads?${params.toString()}`);
      setLeads(data.leads || []);
    } catch (err) {
      if (err?.status !== 401) setLeads([]);
      throw err;
    }
  };

  const onLeadStatusChange = async (leadId, nextStatus) => {
    try {
      await apiFetch(`/api/admin/leads/${leadId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus })
      });
      await loadLeads();
      addToast("Lead status updated.", "success");
    } catch (err) {
      if (err?.status !== 401) addToast("Unable to update lead status.", "error");
    }
  };

  const onLeadNotesSave = async (leadId) => {
    try {
      await apiFetch(`/api/admin/leads/${leadId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes: leadNotesDraft })
      });
      setLeadNotesEditId(null);
      setLeadNotesDraft("");
      await loadLeads();
      addToast("Notes saved.", "success");
    } catch (err) {
      if (err?.status !== 401) addToast("Unable to save notes.", "error");
    }
  };

  const onLeadFiltersChange = async (nextType, nextStatus) => {
    const type = nextType ?? leadTypeFilter;
    const status = nextStatus ?? leadStatusFilter;
    setLeadTypeFilter(type);
    setLeadStatusFilter(status);
    setLeadsLoading(true);
    try {
      await loadLeads({ type, status });
    } finally {
      setLeadsLoading(false);
    }
  };

  const getInitials = (nameOrEmail) => {
    if (!nameOrEmail) return "L";
    const name = nameOrEmail.trim();
    if (!name) return "L";
    const parts = name.split(" ");
    if (parts.length === 1) {
      return parts[0].slice(0, 2).toUpperCase();
    }
    return (parts[0][0] + parts[1][0]).toUpperCase();
  };

  const formatDate = (value) => {
    if (!value) return "N/A";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "N/A";
    return date.toLocaleDateString(undefined, { 
      month: "short", 
      day: "2-digit", 
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  };

  const newLeadsList = leads.filter((l) => (l.status || "new") === "new" && !l.seen);

  return (
    <div className="admin-section">
      <div className="section-header">
        <h2>Lead Management</h2>
        <div className="section-stats">
          <span className="stat">{leads.length} total leads</span>
          {newLeadsList.length > 0 && (
            <span className="stat highlight">{newLeadsList.length} new</span>
          )}
        </div>
      </div>

      <div className="leads-filters">
        <div className="filter-group">
          <label>Type</label>
          <select 
            value={leadTypeFilter} 
            onChange={(e) => onLeadFiltersChange(e.target.value, null)}
          >
            <option value="all">All Types</option>
            <option value="contact">Contact</option>
            <option value="quote">Quote Request</option>
            <option value="support">Support</option>
          </select>
        </div>
        
        <div className="filter-group">
          <label>Status</label>
          <select 
            value={leadStatusFilter} 
            onChange={(e) => onLeadFiltersChange(null, e.target.value)}
          >
            <option value="all">All Status</option>
            <option value="new">New</option>
            <option value="contacted">Contacted</option>
            <option value="qualified">Qualified</option>
            <option value="converted">Converted</option>
            <option value="closed">Closed</option>
          </select>
        </div>
      </div>

      {leadsLoading ? (
        <div className="loading">Loading leads...</div>
      ) : leads.length === 0 ? (
        <div className="empty-state">
          <p>No leads found matching the current filters.</p>
        </div>
      ) : (
        <div className="leads-list">
          {leads.map((lead) => (
            <div 
              key={lead._id} 
              className={`lead-card ${lead.status || "new"} ${focusedLeadId === lead._id ? "focused" : ""}`}
            >
              <div className="lead-header">
                <div className="lead-avatar">
                  {getInitials(lead.name || lead.email)}
                </div>
                <div className="lead-info">
                  <h3>{lead.name || lead.email}</h3>
                  <p>{lead.email}</p>
                  {lead.phone && <p>{lead.phone}</p>}
                </div>
                <div className="lead-meta">
                  <span className={`status status-${lead.status || "new"}`}>
                    {lead.status || "new"}
                  </span>
                  <span className="date">{formatDate(lead.createdAt)}</span>
                </div>
              </div>

              <div className="lead-content">
                {lead.message && (
                  <div className="lead-message">
                    <p>{lead.message}</p>
                  </div>
                )}

                {lead.type && (
                  <div className="lead-type">
                    <span className="type-badge">{lead.type}</span>
                  </div>
                )}

                {lead.services && lead.services.length > 0 && (
                  <div className="lead-services">
                    <span>Interested in:</span>
                    <div className="service-tags">
                      {lead.services.map((service, idx) => (
                        <span key={idx} className="service-tag">{service}</span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="lead-actions">
                  <select 
                    value={lead.status || "new"} 
                    onChange={(e) => onLeadStatusChange(lead._id, e.target.value)}
                    className="status-select"
                  >
                    <option value="new">New</option>
                    <option value="contacted">Contacted</option>
                    <option value="qualified">Qualified</option>
                    <option value="converted">Converted</option>
                    <option value="closed">Closed</option>
                  </select>

                  {leadNotesEditId === lead._id ? (
                    <div className="notes-edit">
                      <textarea
                        placeholder="Add notes..."
                        value={leadNotesDraft}
                        onChange={(e) => setLeadNotesDraft(e.target.value)}
                        rows={3}
                      />
                      <div className="notes-actions">
                        <button 
                          className="btn btn-sm btn-primary"
                          onClick={() => onLeadNotesSave(lead._id)}
                        >
                          Save
                        </button>
                        <button 
                          className="btn btn-sm btn-outline"
                          onClick={() => {
                            setLeadNotesEditId(null);
                            setLeadNotesDraft("");
                          }}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="notes-display">
                      {lead.notes ? (
                        <p className="notes-text">{lead.notes}</p>
                      ) : (
                        <p className="notes-placeholder">No notes</p>
                      )}
                      <button 
                        className="btn btn-sm btn-ghost"
                        onClick={() => {
                          setLeadNotesEditId(lead._id);
                          setLeadNotesDraft(lead.notes || "");
                        }}
                      >
                        {lead.notes ? "Edit" : "Add"} Notes
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
