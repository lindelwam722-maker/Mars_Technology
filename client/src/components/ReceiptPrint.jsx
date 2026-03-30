import { useEffect } from "react";

export default function ReceiptPrint({ payment, client, onClose }) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const formatMoney = (value, currency = "SZL") => {
    try {
      return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(Number(value) || 0);
    } catch {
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

  const handlePrint = () => {
    window.print();
  };

  const receiptNumber = payment?.invoiceNumber || `R-${payment?._id?.slice(-8)?.toUpperCase() || "00000000"}`;
  const receiptDate = formatDate(payment?.paidAt || payment?.createdAt || new Date());
  const companyName = "Mars Technology Link (Pty) Ltd";
  const companyAddress = "Mbabane, Eswatini";
  const companyContact = "info@marstech.co.sz | +268 1234 5678";
  const companyReg = "Company Reg: 12345/2024";

  return (
    <div className="receipt-modal-overlay" onClick={onClose}>
      <div className="receipt-modal" onClick={(e) => e.stopPropagation()}>
        <div className="receipt-actions no-print">
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Close
          </button>
          <button type="button" className="btn" onClick={handlePrint}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ marginRight: "8px" }}>
              <path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
              <path d="M6 14h12v8H6z" />
            </svg>
            Print Receipt
          </button>
        </div>

        <div className="receipt-paper" id="receipt-to-print">
          <div className="receipt-header">
            <div className="receipt-brand">
              <img
                className="receipt-logo"
                src="/uploads/logo.jpg"
                alt="Mars Technology Link logo"
              />
              <div className="receipt-company">
                <h2>{companyName}</h2>
                <p>{companyAddress}</p>
                <p>{companyContact}</p>
                <p>{companyReg}</p>
              </div>
            </div>
            <div className="receipt-title">
              <h1>PAYMENT RECEIPT</h1>
              <p className="receipt-number">{receiptNumber}</p>
            </div>
          </div>

          <div className="receipt-divider" />

          <div className="receipt-info-section">
            <div className="receipt-client-info">
              <h4>Bill To</h4>
              <p className="client-name">{client?.name || "Valued Client"}</p>
              <p className="client-email">{client?.email || ""}</p>
              <p className="client-type">{client?.clientType ? `Client Type: ${client.clientType}` : ""}</p>
            </div>
            <div className="receipt-payment-info">
              <div className="info-row">
                <span className="label">Receipt Date:</span>
                <span className="value">{receiptDate}</span>
              </div>
              <div className="info-row">
                <span className="label">Payment Method:</span>
                <span className="value">{payment?.method || "Online Payment"}</span>
              </div>
              <div className="info-row">
                <span className="label">Transaction ID:</span>
                <span className="value">{payment?.reference || payment?._id || "N/A"}</span>
              </div>
              <div className="info-row">
                <span className="label">Status:</span>
                <span className={`value status-${payment?.status || "paid"}`}>
                  {(payment?.status || "paid").toUpperCase()}
                </span>
              </div>
            </div>
          </div>

          <div className="receipt-divider" />

          <div className="receipt-items">
            <table className="receipt-table">
              <thead>
                <tr>
                  <th>Description</th>
                  <th>Period</th>
                  <th className="text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {payment?.breakdown ? (
                  payment.breakdown.map((item, idx) => (
                    <tr key={idx}>
                      <td>{item.name}</td>
                      <td>{item.period || formatDate(payment.date)}</td>
                      <td className="text-right">{formatMoney(item.amount, payment.currency)}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td>{payment?.description || "Subscription Payment"}</td>
                    <td>
                      {payment?.periodStart && payment?.periodEnd
                        ? `${formatDate(payment.periodStart)} - ${formatDate(payment.periodEnd)}`
                        : formatDate(payment?.paidAt || payment?.createdAt)}
                    </td>
                    <td className="text-right">{formatMoney(payment?.amount, payment?.currency)}</td>
                  </tr>
                )}
                {Number(payment?.fuelDeduction) > 0 && (
                  <tr>
                    <td>Fuel deduction</td>
                    <td>{formatDate(payment?.paidAt || payment?.createdAt)}</td>
                    <td className="text-right">-{formatMoney(payment?.fuelDeduction, payment?.currency)}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="receipt-totals">
            <div className="total-row">
              <span className="label">Subtotal:</span>
              <span className="value">{formatMoney(payment?.amount, payment?.currency)}</span>
            </div>
            {Number(payment?.fuelDeduction) > 0 && (
              <div className="total-row">
                <span className="label">Fuel deduction:</span>
                <span className="value">-{formatMoney(payment?.fuelDeduction, payment?.currency)}</span>
              </div>
            )}
            <div className="total-row">
              <span className="label">Tax (0%):</span>
              <span className="value">{formatMoney(0, payment?.currency)}</span>
            </div>
            <div className="total-row grand-total">
              <span className="label">TOTAL:</span>
              <span className="value">
                {formatMoney(
                  (Number(payment?.amount) || 0) - Math.max(Number(payment?.fuelDeduction) || 0, 0),
                  payment?.currency
                )}
              </span>
            </div>
          </div>

          <div className="receipt-divider" />

          <div className="receipt-footer">
            <p className="thank-you">Thank you for your business!</p>
            <p className="receipt-terms">
              This receipt confirms your payment has been processed. 
              For any inquiries, please contact us at {companyContact}.
            </p>
            <div className="receipt-barcode">
              <div className="barcode-line">{receiptNumber}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
