export function exportToCSV(data, filename, columns) {
  // Convert data to CSV format
  const headers = columns.map(col => col.header).join(',');
  const rows = data.map(row => {
    return columns.map(col => {
      const value = col.accessor ? col.accessor(row) : row[col.key];
      // Escape special characters and wrap in quotes if needed
      const str = String(value ?? '');
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    }).join(',');
  });

  const csv = [headers, ...rows].join('\n');
  
  // Create download link
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function exportSubscriptionsToCSV(subscriptions) {
  const columns = [
    { header: 'Client Name', key: 'clientName' },
    { header: 'Client Email', key: 'clientEmail' },
    { header: 'Plan Name', key: 'planName' },
    { header: 'Client Type', key: 'clientType' },
    { header: 'Status', key: 'status' },
    { header: 'Amount', key: 'amount' },
    { header: 'Currency', key: 'currency' },
    { header: 'Interval', key: 'interval' },
    { header: 'Start Date', key: 'startDate', accessor: (s) => s.startDate ? new Date(s.startDate).toLocaleDateString() : '' },
    { header: 'Next Billing', key: 'nextBillingDate', accessor: (s) => s.nextBillingDate ? new Date(s.nextBillingDate).toLocaleDateString() : '' },
    { header: 'Total Paid', key: 'totalPaid' },
    { header: 'Service Address', key: 'serviceAddress' }
  ];

  const timestamp = new Date().toISOString().split('T')[0];
  exportToCSV(subscriptions, `subscriptions_${timestamp}.csv`, columns);
}

export function exportLeadsToCSV(leads) {
  const columns = [
    { header: 'Name', key: 'name' },
    { header: 'Email', key: 'email' },
    { header: 'Phone', key: 'phone' },
    { header: 'Type', key: 'type' },
    { header: 'Service', key: 'service' },
    { header: 'Status', key: 'status' },
    { header: 'Budget', key: 'budget' },
    { header: 'Location', key: 'location' },
    { header: 'Notes', key: 'notes' },
    { header: 'Created At', key: 'createdAt', accessor: (l) => l.createdAt ? new Date(l.createdAt).toLocaleString() : '' },
    { header: 'Seen', key: 'seen', accessor: (l) => l.seen ? 'Yes' : 'No' }
  ];

  const timestamp = new Date().toISOString().split('T')[0];
  exportToCSV(leads, `leads_${timestamp}.csv`, columns);
}

export function exportClientsToCSV(clients) {
  const columns = [
    { header: 'Name', key: 'name' },
    { header: 'Email', key: 'email' },
    { header: 'Client Type', key: 'clientType' },
    { header: 'Email Verified', key: 'emailVerified', accessor: (c) => c.emailVerified ? 'Yes' : 'No' },
    { header: 'Created At', key: 'createdAt', accessor: (c) => c.createdAt ? new Date(c.createdAt).toLocaleString() : '' }
  ];

  const timestamp = new Date().toISOString().split('T')[0];
  exportToCSV(clients, `clients_${timestamp}.csv`, columns);
}

export function exportServiceRequestsToCSV(requests) {
  const columns = [
    { header: 'Subject', key: 'subject' },
    { header: 'Client Name', key: 'clientName' },
    { header: 'Type', key: 'type' },
    { header: 'Priority', key: 'priority' },
    { header: 'Status', key: 'status' },
    { header: 'Location', key: 'location' },
    { header: 'Preferred Date', key: 'preferredDate', accessor: (r) => r.preferredDate ? new Date(r.preferredDate).toLocaleDateString() : '' },
    { header: 'Preferred Time', key: 'preferredTime' },
    { header: 'Created At', key: 'createdAt', accessor: (r) => r.createdAt ? new Date(r.createdAt).toLocaleString() : '' },
    { header: 'Description', key: 'description' }
  ];

  const timestamp = new Date().toISOString().split('T')[0];
  exportToCSV(requests, `service_requests_${timestamp}.csv`, columns);
}

export function exportPaymentsToCSV(payments) {
  const columns = [
    { header: "Invoice Number", key: "invoiceNumber" },
    { header: "Client Name", key: "clientName" },
    { header: "Client Email", key: "clientEmail" },
    { header: "Subscription ID", key: "subscriptionId" },
    { header: "Amount", key: "amount" },
    { header: "Fuel Deduction", key: "fuelDeduction" },
    { header: "Currency", key: "currency" },
    { header: "Status", key: "status" },
    { header: "Paid At", key: "paidAt", accessor: (p) => p.paidAt ? new Date(p.paidAt).toLocaleString() : "" },
    { header: "Period Start", key: "periodStart", accessor: (p) => p.periodStart ? new Date(p.periodStart).toLocaleDateString() : "" },
    { header: "Period End", key: "periodEnd", accessor: (p) => p.periodEnd ? new Date(p.periodEnd).toLocaleDateString() : "" },
    { header: "Method", key: "method" },
    { header: "Reference", key: "reference" },
    { header: "Description", key: "description" },
    { header: "Notes", key: "notes" }
  ];

  const timestamp = new Date().toISOString().split("T")[0];
  exportToCSV(payments, `payments_${timestamp}.csv`, columns);
}
