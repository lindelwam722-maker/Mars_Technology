import { useEffect, useRef, useState } from "react";
import { apiFetch } from "../../lib/api.js";
import { useToast } from "../../components/Toast.jsx";
import { exportPaymentsToCSV } from "../../lib/exportUtils.js";

const emptyPayment = {
  invoiceNumber: "",
  clientName: "",
  clientEmail: "",
  subscriptionId: "",
  amount: "",
  fuelDeduction: "",
  currency: "SZL",
  status: "paid",
  paidAt: "",
  periodStart: "",
  periodEnd: "",
  method: "",
  reference: "",
  description: "",
  notes: ""
};

const statusOptions = [
  { value: "paid", label: "Paid" },
  { value: "pending", label: "Pending" },
  { value: "failed", label: "Failed" },
  { value: "refunded", label: "Refunded" }
];

const formatShortDate = (value) => {
  if (!value) return "N/A";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "N/A";
  return date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "2-digit" });
};

const toInputDate = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
};

const parseCsvLine = (line) => {
  const result = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }
    if (char === "," && !inQuotes) {
      result.push(current);
      current = "";
      continue;
    }
    current += char;
  }
  result.push(current);
  return result.map((value) => value.trim());
};

const parsePaymentsCsv = (text) => {
  const lines = String(text || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const headerMap = {
    "invoice number": "invoiceNumber",
    "client name": "clientName",
    "client email": "clientEmail",
    "subscription id": "subscriptionId",
    "amount": "amount",
    "fuel deduction": "fuelDeduction",
    "currency": "currency",
    "status": "status",
    "paid at": "paidAt",
    "period start": "periodStart",
    "period end": "periodEnd",
    "method": "method",
    "reference": "reference",
    "description": "description",
    "notes": "notes"
  };

  const headers = parseCsvLine(lines[0]).map((header) => {
    const key = header.toLowerCase();
    return headerMap[key] || header;
  });

  return lines.slice(1).map((line) => {
    const values = parseCsvLine(line);
    const record = {};
    headers.forEach((key, index) => {
      record[key] = values[index] ?? "";
    });
    return record;
  });
};

export default function AdminPayments({ onLogout }) {
  const { addToast } = useToast();
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [form, setForm] = useState(emptyPayment);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [importText, setImportText] = useState("");
  const [importStatus, setImportStatus] = useState("idle");
  const [importResult, setImportResult] = useState(null);
  const formRef = useRef(null);

  const adminFetch = async (path, options = {}) => {
    try {
      return await apiFetch(path, options);
    } catch (err) {
      if (err?.status === 401) {
        onLogout?.();
        addToast("Session expired. Please sign in again.", "error");
      }
      throw err;
    }
  };

  const loadPayments = async ({ nextPage = page, nextSearch = search, nextStatus = statusFilter } = {}) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set("page", String(nextPage));
      params.set("limit", "20");
      if (nextSearch) params.set("search", nextSearch);
      if (nextStatus && nextStatus !== "all") params.set("status", nextStatus);
      const data = await adminFetch(`/api/admin/payments?${params.toString()}`);
      setPayments(data.payments || []);
      setTotalPages(data.totalPages || 1);
    } catch (err) {
      if (err?.status !== 401) addToast("Unable to load payments.", "error");
      setPayments([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPayments();
  }, [page, search, statusFilter]);

  const formatMoney = (value, currency = "SZL") => {
    try {
      return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(Number(value) || 0);
    } catch (err) {
      return `${Number(value) || 0} ${currency || ""}`.trim();
    }
  };

  const onSearch = (e) => {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  };

  const onClear = () => {
    setSearchInput("");
    setSearch("");
    setStatusFilter("all");
    setPage(1);
  };

  const onImportFile = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setImportText(text);
  };

  const onImport = async (event) => {
    event.preventDefault();
    if (!importText.trim()) {
      addToast("Paste CSV content to import.", "error");
      return;
    }
    setImportStatus("loading");
    setImportResult(null);
    try {
      const records = parsePaymentsCsv(importText);
      if (!records.length) {
        addToast("No records found in CSV.", "error");
        setImportStatus("error");
        return;
      }
      const data = await adminFetch("/api/admin/payments/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ records })
      });
      setImportStatus("success");
      setImportResult(data);
      addToast("Import completed.", "success");
      loadPayments({ nextPage: page, nextSearch: search, nextStatus: statusFilter });
    } catch (err) {
      setImportStatus("error");
      if (err?.status !== 401) addToast(err?.message || "Import failed.", "error");
    }
  };

  const onEdit = (payment) => {
    setEditingId(payment._id);
    setForm({
      invoiceNumber: payment.invoiceNumber || "",
      clientName: payment.clientName || "",
      clientEmail: payment.clientEmail || "",
      subscriptionId: payment.subscriptionId || "",
      amount: payment.amount ?? "",
      fuelDeduction: payment.fuelDeduction ?? "",
      currency: payment.currency || "SZL",
      status: payment.status || "paid",
      paidAt: toInputDate(payment.paidAt),
      periodStart: toInputDate(payment.periodStart),
      periodEnd: toInputDate(payment.periodEnd),
      method: payment.method || "",
      reference: payment.reference || "",
      description: payment.description || "",
      notes: payment.notes || ""
    });
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const resetForm = () => {
    setEditingId(null);
    setForm(emptyPayment);
  };

  const buildPayload = () => {
    if (form.amount === "" || Number.isNaN(Number(form.amount))) {
      addToast("Amount is required.", "error");
      return null;
    }
    if (!form.subscriptionId && !form.clientEmail) {
      addToast("Client email or subscription ID is required.", "error");
      return null;
    }
    return {
      invoiceNumber: form.invoiceNumber || undefined,
      clientName: form.clientName || undefined,
      clientEmail: form.clientEmail || undefined,
      subscriptionId: form.subscriptionId || undefined,
      amount: Number(form.amount),
      fuelDeduction: form.fuelDeduction === "" ? undefined : Number(form.fuelDeduction),
      currency: form.currency || undefined,
      status: form.status || "paid",
      paidAt: form.paidAt || undefined,
      periodStart: form.periodStart || undefined,
      periodEnd: form.periodEnd || undefined,
      method: form.method || undefined,
      reference: form.reference || undefined,
      description: form.description || undefined,
      notes: form.notes || undefined
    };
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    const payload = buildPayload();
    if (!payload) return;
    setSaving(true);
    try {
      if (editingId) {
        await adminFetch(`/api/admin/payments/${editingId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
        addToast("Payment updated.", "success");
      } else {
        await adminFetch("/api/admin/payments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
        addToast("Payment created.", "success");
      }
      resetForm();
      loadPayments({ nextPage: page, nextSearch: search, nextStatus: statusFilter });
    } catch (err) {
      if (err?.status !== 401) addToast(err?.message || "Unable to save payment.", "error");
    } finally {
      setSaving(false);
    }
  };

  const onDelete = async (paymentId) => {
    if (!window.confirm("Delete this payment? This action cannot be undone.")) return;
    try {
      await adminFetch(`/api/admin/payments/${paymentId}`, { method: "DELETE" });
      addToast("Payment deleted.", "success");
      loadPayments({ nextPage: page, nextSearch: search, nextStatus: statusFilter });
    } catch (err) {
      if (err?.status !== 401) addToast("Unable to delete payment.", "error");
    }
  };

  const hasPrev = page > 1;
  const hasNext = page < totalPages;

  return (
    <div className="panel">
      <h3>Payments</h3>
      <p className="panel-subtitle">
        Track invoices and real payments to keep analytics accurate.
      </p>

      <form className="admin-search" onSubmit={onSearch}>
        <input
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Search by client, email, reference, or method"
        />
        <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}>
          <option value="all">All statuses</option>
          {statusOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <button type="submit" className="btn btn-outline">Search</button>
        <button type="button" className="btn btn-ghost" onClick={onClear}>Clear</button>
        <button
          type="button"
          className="btn btn-outline"
          onClick={() => exportPaymentsToCSV(payments)}
          disabled={payments.length === 0}
        >
          Export CSV
        </button>
      </form>

      {loading && <p className="admin-loading">Loading payments...</p>}
      {!loading && payments.length === 0 && (
        <p className="admin-empty">No payments found.</p>
      )}
      {!loading && payments.length > 0 && (
        <div className="admin-subscription-list">
          {payments.map((payment) => (
            <div key={payment._id} className="admin-subscription-item">
              <div>
                <h4>
                  {formatMoney(payment.amount, payment.currency || "SZL")}
                  {payment.invoiceNumber ? ` - ${payment.invoiceNumber}` : ""}
                </h4>
                <p className="meta">
                  {(payment.clientName || "Client")} {payment.clientEmail ? `- ${payment.clientEmail}` : ""}
                </p>
                {payment.reference && <p className="meta">Reference: {payment.reference}</p>}
                {payment.method && <p className="meta">Method: {payment.method}</p>}
                {payment.description && <p className="meta">Description: {payment.description}</p>}
                {payment.subscriptionId && <p className="meta">Subscription: {String(payment.subscriptionId)}</p>}
                {payment.notes && <p className="meta">Notes: {payment.notes}</p>}
              </div>
              <div className="admin-subscription-side">
                <span className={`status status-${payment.status || "paid"}`}>
                  {payment.status || "paid"}
                </span>
                <span className="meta">Paid at: {formatShortDate(payment.paidAt)}</span>
                <span className="meta">Period: {formatShortDate(payment.periodStart)}{" -> "}{formatShortDate(payment.periodEnd)}</span>
                {Number(payment.fuelDeduction) > 0 && (
                  <span className="meta">Fuel deduction: {formatMoney(payment.fuelDeduction, payment.currency || "SZL")}</span>
                )}
                <span className="meta">
                  Net: {formatMoney(
                    (Number(payment.amount) || 0) - Math.max(Number(payment.fuelDeduction) || 0, 0),
                    payment.currency || "SZL"
                  )}
                </span>
                <div className="admin-actions">
                  {payment.status === "paid" && (
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => window.open(`/api/admin/payments/${payment._id}/pdf`, "_blank")}
                    >
                      Download PDF
                    </button>
                  )}
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => onEdit(payment)}>
                    Edit
                  </button>
                  <button type="button" className="btn btn-ghost-danger btn-sm" onClick={() => onDelete(payment._id)}>
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="admin-pagination">
        <button
          type="button"
          className="btn btn-outline btn-sm"
          onClick={() => setPage((p) => Math.max(1, p - 1))}
          disabled={!hasPrev}
        >
          Prev
        </button>
        <span>Page {page} of {totalPages}</span>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          disabled={!hasNext}
        >
          Next
        </button>
      </div>

      <div className="admin-subscription-form" ref={formRef}>
        <h4>{editingId ? "Edit payment" : "Add payment"}</h4>
        <form className="form" onSubmit={onSubmit}>
          <input
            placeholder="Invoice number (optional)"
            value={form.invoiceNumber}
            onChange={(e) => setForm({ ...form, invoiceNumber: e.target.value })}
          />
          <div className="admin-grid-2">
            <input
              placeholder="Client name"
              value={form.clientName}
              onChange={(e) => setForm({ ...form, clientName: e.target.value })}
            />
            <input
              placeholder="Client email"
              type="email"
              value={form.clientEmail}
              onChange={(e) => setForm({ ...form, clientEmail: e.target.value })}
            />
          </div>
          <input
            placeholder="Subscription ID (optional)"
            value={form.subscriptionId}
            onChange={(e) => setForm({ ...form, subscriptionId: e.target.value })}
          />
          <div className="admin-grid-2">
            <input
              placeholder="Amount *"
              type="number"
              step="0.01"
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
              required
            />
            <input
              placeholder="Fuel deduction"
              type="number"
              step="0.01"
              value={form.fuelDeduction}
              onChange={(e) => setForm({ ...form, fuelDeduction: e.target.value })}
            />
          </div>
          <div className="admin-grid-2">
            <input
              placeholder="Currency"
              value={form.currency}
              onChange={(e) => setForm({ ...form, currency: e.target.value })}
            />
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
            >
              {statusOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <label>
              <span>Paid at</span>
              <input
                type="date"
                value={form.paidAt}
                onChange={(e) => setForm({ ...form, paidAt: e.target.value })}
              />
            </label>
          </div>
          <div className="admin-grid-2">
            <label>
              <span>Period start</span>
              <input
                type="date"
                value={form.periodStart}
                onChange={(e) => setForm({ ...form, periodStart: e.target.value })}
              />
            </label>
            <label>
              <span>Period end</span>
              <input
                type="date"
                value={form.periodEnd}
                onChange={(e) => setForm({ ...form, periodEnd: e.target.value })}
              />
            </label>
          </div>
          <div className="admin-grid-2">
            <input
              placeholder="Payment method"
              value={form.method}
              onChange={(e) => setForm({ ...form, method: e.target.value })}
            />
            <input
              placeholder="Reference"
              value={form.reference}
              onChange={(e) => setForm({ ...form, reference: e.target.value })}
            />
          </div>
          <input
            placeholder="Description"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
          <textarea
            placeholder="Notes"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            rows={3}
          />
          <div className="form-actions">
            <button type="submit" className="btn" disabled={saving}>
              {saving ? "Saving..." : editingId ? "Update payment" : "Add payment"}
            </button>
            {editingId && (
              <button type="button" className="btn btn-outline" onClick={resetForm}>
                Cancel
              </button>
            )}
          </div>
        </form>
      </div>

      <div className="admin-import">
        <h4>Import payments (CSV)</h4>
        <p className="admin-hint">
          Headers: Invoice Number, Client Name, Client Email, Subscription ID, Amount, Fuel Deduction,
          Currency, Status, Paid At, Period Start, Period End, Method, Reference, Description, Notes
        </p>
        <form className="form" onSubmit={onImport}>
          <input type="file" accept=".csv,text/csv" onChange={onImportFile} />
          <textarea
            placeholder="Paste CSV content here..."
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            rows={6}
          />
          <div className="form-actions">
            <button className="btn" type="submit" disabled={importStatus === "loading"}>
              {importStatus === "loading" ? "Importing..." : "Import CSV"}
            </button>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => {
                setImportText("");
                setImportResult(null);
                setImportStatus("idle");
              }}
            >
              Clear
            </button>
          </div>
          {importResult && (
            <p className="admin-hint">
              Imported {importResult.inserted || 0} record(s). Skipped {importResult.skipped || 0}. Failed {importResult.failed || 0}.
            </p>
          )}
        </form>
      </div>
    </div>
  );
}

