import { useState, useEffect } from "react";
import { apiFetch } from "../lib/api.js";
import { useToast } from "../components/Toast.jsx";
import ReceiptPrint from "./ReceiptPrint.jsx";

export default function PaymentHistory({ clientId }) {
  const { addToast } = useToast();
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedPayment, setSelectedPayment] = useState(null);
  const [printPayment, setPrintPayment] = useState(null);
  const [client, setClient] = useState({ name: "", email: "" });

  useEffect(() => {
    const loadData = async () => {
      try {
        // Load client profile
        const profileData = await apiFetch("/api/auth/me");
        if (profileData?.user) {
          setClient({
            name: profileData.user.name || "",
            email: profileData.user.email || "",
            clientType: profileData.user.clientType || ""
          });
        }

        // Load payments
        const paymentsData = await apiFetch("/api/client/payments");
        setPayments(Array.isArray(paymentsData?.payments) ? paymentsData.payments : []);
      } catch (err) {
        addToast("Failed to load payment history.", "error");
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [addToast]);

  const formatMoney = (value, currency = "SZL") => {
    try {
      return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(Number(value) || 0);
    } catch (err) {
      return `${Number(value) || 0} ${currency || ""}`.trim();
    }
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

  const printReceipt = (payment) => {
    setPrintPayment(payment);
  };

  const getStatusColor = (status) => {
    switch (status?.toLowerCase()) {
      case "paid": return "success";
      case "pending": return "warning";
      case "failed": return "error";
      case "refunded": return "info";
      default: return "default";
    }
  };

  if (loading) {
    return <div className="loading">Loading payment history...</div>;
  }

  return (
    <div className="payment-history">
      <div className="payment-history-header">
        <h3>Payment History</h3>
        <p className="hint">View your payment records and download receipts.</p>
      </div>

      {payments.length === 0 ? (
        <div className="empty-state">
          <p>No payment records found.</p>
        </div>
      ) : (
        <div className="payments-list">
          {payments.map((payment) => (
            <div key={payment._id} className="payment-card">
              <div className="payment-header">
                <div className="payment-info">
                  <h4>Payment #{payment.invoiceNumber || payment._id.slice(-8)}</h4>
                  <p className="payment-date">{formatDate(payment.paidAt || payment.createdAt)}</p>
                  <p className="payment-method">{payment.method || "Online Payment"}</p>
                </div>
                <div className="payment-amount">
                  <span className="amount">{formatMoney(payment.amount, payment.currency)}</span>
                  <span className={`status status-${getStatusColor(payment.status)}`}>
                    {payment.status || "Paid"}
                  </span>
                </div>
              </div>

              <div className="payment-details">
                <div className="payment-description">
                  <p>{payment.description || "Subscription payment"}</p>
                  {payment.subscriptionId && (
                    <p className="subscription-ref">
                      For subscription: {payment.subscriptionPlanName || "Service Plan"}
                    </p>
                  )}
                  {Number(payment.fuelDeduction) > 0 && (
                    <p className="subscription-ref">
                      Fuel deduction: {formatMoney(payment.fuelDeduction, payment.currency)}
                    </p>
                  )}
                </div>

                <div className="payment-actions">
                  {payment.status === "paid" && (
                    <button
                      className="btn btn-sm btn-outline"
                      onClick={() => printReceipt(payment)}
                    >
                      Print Receipt
                    </button>
                  )}
                  {payment.status === "paid" && (
                    <button
                      className="btn btn-sm btn-ghost"
                      onClick={() => window.open(`/api/client/payments/${payment._id}/receipt/pdf`, "_blank")}
                    >
                      Download PDF
                    </button>
                  )}
                  <button
                    className="btn btn-sm btn-ghost"
                    onClick={() => setSelectedPayment(
                      selectedPayment?._id === payment._id ? null : payment
                    )}
                  >
                    {selectedPayment?._id === payment._id ? "Hide" : "Show"} Details
                  </button>
                </div>
              </div>

              {selectedPayment?._id === payment._id && (
                <div className="payment-expanded">
                  <div className="payment-expanded-grid">
                    <div className="payment-field">
                      <span className="label">Transaction ID</span>
                      <span className="value">{payment.reference || payment._id || "N/A"}</span>
                    </div>
                    <div className="payment-field">
                      <span className="label">Payment Method</span>
                      <span className="value">{payment.method || "Online"}</span>
                    </div>
                    <div className="payment-field">
                      <span className="label">Billing Period</span>
                      <span className="value">
                        {payment.periodStart && payment.periodEnd
                          ? `${formatDate(payment.periodStart)} - ${formatDate(payment.periodEnd)}`
                          : "N/A"}
                      </span>
                    </div>
                    <div className="payment-field">
                      <span className="label">Processed By</span>
                      <span className="value">Mars Technology Link</span>
                    </div>
                  </div>

                  {(payment.breakdown || Number(payment.fuelDeduction) > 0) && (
                    <div className="payment-breakdown">
                      <h5>Payment Breakdown</h5>
                      <div className="breakdown-items">
                        {(payment.breakdown || [
                          { name: "Subscription", amount: payment.amount },
                          ...(Number(payment.fuelDeduction) > 0
                            ? [{ name: "Fuel deduction", amount: -Math.abs(Number(payment.fuelDeduction) || 0) }]
                            : [])
                        ]).map((item, idx) => (
                          <div key={idx} className="breakdown-item">
                            <span className="item-name">{item.name}</span>
                            <span className="item-amount">{formatMoney(item.amount, payment.currency)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {payment.notes && (
                    <div className="payment-notes">
                      <h5>Notes</h5>
                      <p>{payment.notes}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="payment-summary">
        <div className="summary-card">
          <h4>Total Paid</h4>
          <span className="total-amount">
            {formatMoney(
              payments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0),
              "SZL"
            )}
          </span>
        </div>
        <div className="summary-card">
          <h4>Payments This Year</h4>
          <span className="yearly-total">
            {formatMoney(
              payments
                .filter(p => new Date(p.paidAt || p.createdAt).getFullYear() === new Date().getFullYear())
                .reduce((sum, p) => sum + (Number(p.amount) || 0), 0),
              "SZL"
            )}
          </span>
        </div>
      </div>

      {printPayment && (
        <ReceiptPrint
          payment={printPayment}
          client={client}
          onClose={() => setPrintPayment(null)}
        />
      )}
    </div>
  );
}
