import { useState, useEffect } from 'react';
import { useToast } from "../../components/Toast.jsx";
import { apiFetch } from '../../lib/api';

export default function NotificationManagement() {
  const { addToast } = useToast();
  const [activeTab, setActiveTab] = useState('email');
  const [loading, setLoading] = useState(false);
  
  // Email form
  const [emailForm, setEmailForm] = useState({
    type: 'new-lead',
    name: '',
    email: '',
    phone: '',
    service: '',
    subject: '',
    message: ''
  });

  // SMS form
  const [smsForm, setSmsForm] = useState({
    phoneNumber: '',
    type: 'appointment-reminder',
    serviceType: 'Test Service'
  });

  // SMS logs
  const [smsLogs, setSmsLogs] = useState([]);
  const [loadingLogs, setLoadingLogs] = useState(false);

  const emailTypes = [
    { value: 'new-lead', label: 'New Lead Alert' },
    { value: 'service-request', label: 'Service Request' },
    { value: 'subscription-confirmation', label: 'Subscription Confirmation' },
    { value: 'appointment-reminder', label: 'Appointment Reminder' },
    { value: 'payment-reminder', label: 'Payment Reminder' },
    { value: 'service-completion', label: 'Service Completion' },
    { value: 'weekly-report', label: 'Weekly Report' }
  ];

  const smsTypes = [
    { value: 'appointment-reminder', label: 'Appointment Reminder' },
    { value: 'service-completion', label: 'Service Completion' },
    { value: 'payment-reminder', label: 'Payment Reminder' },
    { value: 'subscription-confirmation', label: 'Subscription Confirmation' },
    { value: 'dispatch-notification', label: 'Dispatch Notification' },
    { value: 'survey', label: 'Survey' },
    { value: 'maintenance-alert', label: 'Maintenance Alert' }
  ];

  const buildEmailPayload = () => {
    const recipientEmail = emailForm.email.trim();
    const now = new Date();
    const base = {
      name: emailForm.name || "Test Client",
      email: emailForm.email || "test@example.com",
      phone: emailForm.phone || "+268 76 000 000",
      service: emailForm.service || "Standard Service",
      subject: emailForm.subject || "",
      message: emailForm.message || "This is a test notification email."
    };

    let data = {};
    switch (emailForm.type) {
      case "new-lead":
        data = {
          name: base.name,
          email: base.email,
          phone: base.phone,
          service: base.service,
          type: "contact",
          message: base.message,
          subject: base.subject || `New lead: ${base.name}`
        };
        break;
      case "service-request":
        data = {
          clientName: base.name,
          clientEmail: base.email,
          type: base.service,
          priority: "normal",
          subject: base.subject || `Service Request: ${base.service}`,
          description: base.message || base.subject || "Service request details",
          preferredDate: now.toISOString().slice(0, 10),
          location: "Mbabane"
        };
        break;
      case "subscription-confirmation":
        data = {
          clientName: base.name,
          clientEmail: recipientEmail || base.email,
          planName: base.service,
          currency: "SZL",
          amount: 500,
          startDate: now.toISOString(),
          serviceAddress: "To be confirmed"
        };
        break;
      case "appointment-reminder":
        data = {
          clientName: base.name,
          clientEmail: recipientEmail || base.email,
          appointmentTime: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
          serviceType: base.service,
          location: "Mbabane",
          technicianName: "MTL Technician"
        };
        break;
      case "payment-reminder":
        data = {
          clientName: base.name,
          clientEmail: recipientEmail || base.email,
          planName: base.service,
          currency: "SZL",
          amount: 500,
          nextBillingDate: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
        };
        break;
      case "service-completion":
        data = {
          clientName: base.name,
          clientEmail: recipientEmail || base.email,
          serviceType: base.service,
          completionDate: now.toISOString(),
          technicianName: "MTL Technician",
          notes: base.message || base.subject
        };
        break;
      case "weekly-report":
        data = {
          newLeads: 4,
          converted: 2,
          newSubscriptions: 1,
          serviceRequests: 3,
          completedServices: 2,
          currency: "SZL",
          weeklyRevenue: 2300
        };
        break;
      default:
        data = { ...base };
    }

    return {
      type: emailForm.type,
      recipientEmail,
      subject: base.subject,
      body: base.message,
      data
    };
  };

  // Send test email
  const handleSendTestEmail = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const payload = buildEmailPayload();

      const response = await apiFetch('/api/notifications/send-email', {
        method: 'POST',
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      if (response.success) {
        addToast("Email sent successfully!", "success");
        setEmailForm({
          type: 'new-lead',
          name: '',
          email: '',
          phone: '',
          service: '',
          subject: '',
          message: ''
        });
      } else {
        addToast(response.error || "Failed to send email", "error");
      }
    } catch (error) {
      addToast(error.message, "error");
    } finally {
      setLoading(false);
    }
  };

  const handleSendAdminTestEmail = async () => {
    setLoading(true);
    try {
      const response = await apiFetch('/api/notifications/test-email', {
        method: 'POST',
        headers: { "Content-Type": "application/json" }
      });
      if (response.success) {
        addToast("Admin test email sent.", "success");
      } else {
        addToast(response.error || "Failed to send admin test email", "error");
      }
    } catch (error) {
      addToast(error.message, "error");
    } finally {
      setLoading(false);
    }
  };

  // Send test SMS
  const handleSendTestSMS = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const data = {
        phoneNumber: smsForm.phoneNumber,
        type: smsForm.type,
        data: {
          serviceType: smsForm.serviceType,
          appointmentTime: new Date(),
          appointmentData: {
            serviceType: smsForm.serviceType,
            location: 'Test Location'
          }
        }
      };

      const response = await apiFetch('/api/notifications/send-sms', {
        method: 'POST',
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data)
      });

      if (response.success) {
        addToast("SMS sent successfully!", "success");
        setSmsForm({ ...smsForm, phoneNumber: '' });
      } else {
        addToast(response.error || "Failed to send SMS", "error");
      }
    } catch (error) {
      addToast(error.message, "error");
    } finally {
      setLoading(false);
    }
  };

  // Fetch SMS logs
  const handleFetchSMSLogs = async () => {
    setLoadingLogs(true);
    try {
      const response = await apiFetch('/api/notifications/sms-logs?limit=50');
      if (response.success) {
        setSmsLogs(response.logs || []);
      } else {
        addToast(response.error || "Failed to fetch logs", "error");
      }
    } catch (error) {
      addToast(error.message, "error");
    } finally {
      setLoadingLogs(false);
    }
  };

  return (
    <div className="notification-management">
      <h2>📧 Notification Management</h2>
      <p>Send test notifications and manage notification settings</p>

      <div className="notification-tabs">
        <button
          className={activeTab === 'email' ? 'tab-btn active' : 'tab-btn'}
          onClick={() => setActiveTab('email')}
        >
          📧 Email
        </button>
        <button
          className={activeTab === 'sms' ? 'tab-btn active' : 'tab-btn'}
          onClick={() => setActiveTab('sms')}
        >
          📱 SMS
        </button>
        <button
          className={activeTab === 'logs' ? 'tab-btn active' : 'tab-btn'}
          onClick={() => {
            setActiveTab('logs');
            handleFetchSMSLogs();
          }}
        >
          📋 SMS Logs
        </button>
      </div>

      {/* Email Tab */}
      {activeTab === 'email' && (
        <div className="notification-form-container">
          <h3>Send Test Email</h3>
          <div className="notification-actions">
            <button
              type="button"
              className="btn btn-outline"
              onClick={handleSendAdminTestEmail}
              disabled={loading}
            >
              Send Test Email To Admin
            </button>
          </div>
          <form onSubmit={handleSendTestEmail} className="notification-form">
            <div className="form-group">
              <label>Notification Type</label>
              <select
                value={emailForm.type}
                onChange={(e) => setEmailForm({ ...emailForm, type: e.target.value })}
              >
                {emailTypes.map(type => (
                  <option key={type.value} value={type.value}>{type.label}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label>Recipient Email *</label>
              <input
                type="email"
                value={emailForm.email}
                onChange={(e) => setEmailForm({ ...emailForm, email: e.target.value })}
                placeholder="recipient@example.com"
                required
              />
            </div>

            <div className="form-group">
              <label>Subject (optional)</label>
              <input
                type="text"
                value={emailForm.subject}
                onChange={(e) => setEmailForm({ ...emailForm, subject: e.target.value })}
                placeholder="Subject line"
              />
            </div>

            <div className="form-row">
              <div className="form-group">
                <label>Name</label>
                <input
                  type="text"
                  value={emailForm.name}
                  onChange={(e) => setEmailForm({ ...emailForm, name: e.target.value })}
                  placeholder="John Doe"
                />
              </div>

              <div className="form-group">
                <label>Phone</label>
                <input
                  type="tel"
                  value={emailForm.phone}
                  onChange={(e) => setEmailForm({ ...emailForm, phone: e.target.value })}
                  placeholder="+268 76 000 000"
                />
              </div>
            </div>

            <div className="form-group">
              <label>Service</label>
              <input
                type="text"
                value={emailForm.service}
                onChange={(e) => setEmailForm({ ...emailForm, service: e.target.value })}
                placeholder="CCTV Installation"
              />
            </div>

            <div className="form-group">
              <label>Body (optional)</label>
              <textarea
                value={emailForm.message}
                onChange={(e) => setEmailForm({ ...emailForm, message: e.target.value })}
                placeholder="Write a realistic email body..."
                rows={4}
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary"
            >
              {loading ? 'Sending...' : '📧 Send Test Email'}
            </button>
          </form>

          <div className="notification-info">
            <h4>Email Testing Tips:</h4>
            <ul>
              <li>Use your personal email to test notifications</li>
              <li>Check spam folder if email doesn't arrive</li>
              <li>Ensure email service is configured in .env file</li>
              <li>For Gmail: Use app-specific password, not your regular password</li>
              <li>Check server logs if email fails to send</li>
            </ul>
          </div>
        </div>
      )}

      {/* SMS Tab */}
      {activeTab === 'sms' && (
        <div className="notification-form-container">
          <h3>Send Test SMS</h3>
          <form onSubmit={handleSendTestSMS} className="notification-form">
            <div className="form-group">
              <label>Phone Number * (include country code)</label>
              <input
                type="tel"
                value={smsForm.phoneNumber}
                onChange={(e) => setSmsForm({ ...smsForm, phoneNumber: e.target.value })}
                placeholder="+268XXXXXXX"
                required
              />
            </div>

            <div className="form-group">
              <label>Message Type</label>
              <select
                value={smsForm.type}
                onChange={(e) => setSmsForm({ ...smsForm, type: e.target.value })}
              >
                {smsTypes.map(type => (
                  <option key={type.value} value={type.value}>{type.label}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label>Service Type</label>
              <input
                type="text"
                value={smsForm.serviceType}
                onChange={(e) => setSmsForm({ ...smsForm, serviceType: e.target.value })}
                placeholder="CCTV Installation"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary"
            >
              {loading ? 'Sending...' : '📱 Send Test SMS'}
            </button>
          </form>

          <div className="notification-info">
            <h4>SMS Testing Tips:</h4>
            <ul>
              <li>SMS must be configured with Twilio or similar provider</li>
              <li>Include country code in phone number (+268 for Eswatini)</li>
              <li>Test with your own phone number first</li>
              <li>Currently in logging mode - SMS sent to console/logs only</li>
              <li>Uncomment Twilio code in smsService.js to enable real SMS</li>
            </ul>
          </div>
        </div>
      )}

      {/* SMS Logs Tab */}
      {activeTab === 'logs' && (
        <div className="notification-logs-container">
          <h3>Recent SMS Logs</h3>
          
          <button
            onClick={handleFetchSMSLogs}
            disabled={loadingLogs}
            className="btn-secondary"
          >
            {loadingLogs ? 'Loading...' : '🔄 Refresh Logs'}
          </button>

          {smsLogs.length > 0 ? (
            <div className="sms-logs-table">
              <table>
                <thead>
                  <tr>
                    <th>Timestamp</th>
                    <th>Phone Number</th>
                    <th>Type</th>
                    <th>Message Preview</th>
                  </tr>
                </thead>
                <tbody>
                  {smsLogs.map((log, idx) => (
                    <tr key={idx}>
                      <td>{new Date(log.timestamp).toLocaleString()}</td>
                      <td>{log.phoneNumber}</td>
                      <td><span className="tag">{log.type}</span></td>
                      <td>{log.message.substring(0, 60)}...</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="empty-state">No SMS logs found</p>
          )}
        </div>
      )}
    </div>
  );
}
