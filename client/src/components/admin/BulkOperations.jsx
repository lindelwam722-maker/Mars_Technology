import { useState, useEffect } from "react";
import { apiFetch } from "../../lib/api.js";
import { useToast } from "../../components/Toast.jsx";

export default function BulkOperations({ subscriptions, onSubscriptionsUpdate }) {
  const { addToast } = useToast();
  const [selectedSubscriptions, setSelectedSubscriptions] = useState(new Set());
  const [bulkAction, setBulkAction] = useState("");
  const [loading, setLoading] = useState(false);
  const [showBulkForm, setShowBulkForm] = useState(false);
  const [bulkFormData, setBulkFormData] = useState({
    status: "",
    nextBillingDate: "",
    amount: ""
  });

  const handleSelectAll = () => {
    if (selectedSubscriptions.size === subscriptions.length) {
      setSelectedSubscriptions(new Set());
    } else {
      setSelectedSubscriptions(new Set(subscriptions.map(sub => sub._id)));
    }
  };

  const handleSelectSubscription = (subscriptionId) => {
    const newSelected = new Set(selectedSubscriptions);
    if (newSelected.has(subscriptionId)) {
      newSelected.delete(subscriptionId);
    } else {
      newSelected.add(subscriptionId);
    }
    setSelectedSubscriptions(newSelected);
  };

  const handleBulkUpdate = async () => {
    if (selectedSubscriptions.size === 0) {
      addToast("Please select at least one subscription.", "error");
      return;
    }

    setLoading(true);
    try {
      const updates = {};
      
      if (bulkFormData.status) updates.status = bulkFormData.status;
      if (bulkFormData.nextBillingDate) updates.nextBillingDate = bulkFormData.nextBillingDate;
      if (bulkFormData.amount) updates.amount = Number(bulkFormData.amount);

      const response = await apiFetch("/api/admin/subscriptions/bulk-update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subscriptionIds: Array.from(selectedSubscriptions),
          updates
        })
      });

      addToast(`Successfully updated ${selectedSubscriptions.size} subscriptions.`, "success");
      setSelectedSubscriptions(new Set());
      setShowBulkForm(false);
      setBulkFormData({ status: "", nextBillingDate: "", amount: "" });
      onSubscriptionsUpdate?.();
    } catch (err) {
      addToast(err?.message || "Failed to update subscriptions.", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedSubscriptions.size === 0) {
      addToast("Please select at least one subscription.", "error");
      return;
    }

    if (!confirm(`Are you sure you want to delete ${selectedSubscriptions.size} subscriptions? This action cannot be undone.`)) {
      return;
    }

    setLoading(true);
    try {
      await apiFetch("/api/admin/subscriptions/bulk-delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subscriptionIds: Array.from(selectedSubscriptions)
        })
      });

      addToast(`Successfully deleted ${selectedSubscriptions.size} subscriptions.`, "success");
      setSelectedSubscriptions(new Set());
      onSubscriptionsUpdate?.();
    } catch (err) {
      addToast(err?.message || "Failed to delete subscriptions.", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleBulkExport = () => {
    if (selectedSubscriptions.size === 0) {
      addToast("Please select at least one subscription to export.", "error");
      return;
    }

    const selectedData = subscriptions.filter(sub => selectedSubscriptions.has(sub._id));
    const csv = [
      "Client Name,Client Email,Plan Name,Status,Amount,Currency,Interval,Next Billing,Service Address,Created At"
    ];
    
    selectedData.forEach(sub => {
      csv.push([
        `"${sub.clientName || ""}"`,
        `"${sub.clientEmail || ""}"`,
        `"${sub.planName || ""}"`,
        `"${sub.status || ""}"`,
        sub.amount || 0,
        sub.currency || "SZL",
        sub.interval || "month",
        `"${sub.nextBillingDate || ""}"`,
        `"${sub.serviceAddress || ""}"`,
        `"${sub.createdAt || ""}"`
      ].join(","));
    });

    const blob = new Blob([csv.join("\n")], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `subscriptions_export_${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
    
    addToast(`Exported ${selectedSubscriptions.size} subscriptions to CSV.`, "success");
  };

  const formatMoney = (value, currency = "SZL") => {
    try {
      return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(Number(value) || 0);
    } catch (err) {
      return `${Number(value) || 0} ${currency || ""}`.trim();
    }
  };

  return (
    <div className="bulk-operations">
      <div className="bulk-header">
        <h3>Bulk Operations</h3>
        <span className="selected-count">
          {selectedSubscriptions.size} of {subscriptions.length} selected
        </span>
      </div>

      <div className="bulk-controls">
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={selectedSubscriptions.size === subscriptions.length && subscriptions.length > 0}
            onChange={handleSelectAll}
          />
          Select All
        </label>

        <div className="bulk-actions">
          <select
            value={bulkAction}
            onChange={(e) => setBulkAction(e.target.value)}
            className="bulk-action-select"
            disabled={selectedSubscriptions.size === 0}
          >
            <option value="">Choose bulk action...</option>
            <option value="update">Update Selected</option>
            <option value="export">Export Selected</option>
            <option value="delete">Delete Selected</option>
          </select>

          {bulkAction === "update" && (
            <button
              className="btn btn-outline"
              onClick={() => setShowBulkForm(true)}
              disabled={selectedSubscriptions.size === 0}
            >
              Configure Update
            </button>
          )}

          {bulkAction === "export" && (
            <button
              className="btn btn-outline"
              onClick={handleBulkExport}
              disabled={selectedSubscriptions.size === 0}
            >
              Export to CSV
            </button>
          )}

          {bulkAction === "delete" && (
            <button
              className="btn btn-danger"
              onClick={handleBulkDelete}
              disabled={selectedSubscriptions.size === 0 || loading}
            >
              {loading ? "Deleting..." : "Delete Selected"}
            </button>
          )}
        </div>
      </div>

      {/* Subscription Selection */}
      <div className="bulk-selection">
        <div className="selection-grid">
          {subscriptions.map(subscription => (
            <div key={subscription._id} className="selection-item">
              <label className="selection-checkbox">
                <input
                  type="checkbox"
                  checked={selectedSubscriptions.has(subscription._id)}
                  onChange={() => handleSelectSubscription(subscription._id)}
                />
                <div className="selection-info">
                  <span className="selection-name">{subscription.clientName || subscription.clientEmail}</span>
                  <span className="selection-plan">{subscription.planName}</span>
                  <span className="selection-amount">{formatMoney(subscription.amount, subscription.currency)}</span>
                </div>
              </label>
            </div>
          ))}
        </div>
      </div>

      {/* Bulk Update Form Modal */}
      {showBulkForm && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3>Bulk Update {selectedSubscriptions.size} Subscriptions</h3>
              <button
                type="button"
                className="modal-close"
                onClick={() => setShowBulkForm(false)}
              >
                ×
              </button>
            </div>

            <div className="modal-body">
              <div className="form-group">
                <label htmlFor="status">Status</label>
                <select
                  id="status"
                  value={bulkFormData.status}
                  onChange={(e) => setBulkFormData({ ...bulkFormData, status: e.target.value })}
                >
                  <option value="">Leave unchanged</option>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                  <option value="cancelled">Cancelled</option>
                  <option value="suspended">Suspended</option>
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="nextBillingDate">Next Billing Date</label>
                <input
                  id="nextBillingDate"
                  type="date"
                  value={bulkFormData.nextBillingDate}
                  onChange={(e) => setBulkFormData({ ...bulkFormData, nextBillingDate: e.target.value })}
                  min={new Date().toISOString().split('T')[0]}
                />
              </div>

              <div className="form-group">
                <label htmlFor="amount">Monthly Amount</label>
                <input
                  id="amount"
                  type="number"
                  step="0.01"
                  placeholder="Leave unchanged"
                  value={bulkFormData.amount}
                  onChange={(e) => setBulkFormData({ ...bulkFormData, amount: e.target.value })}
                />
              </div>
            </div>

            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setShowBulkForm(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn"
                onClick={handleBulkUpdate}
                disabled={loading}
              >
                {loading ? "Updating..." : "Update Subscriptions"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
