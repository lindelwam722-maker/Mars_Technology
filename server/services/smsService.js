// SMS Service - Ready for Twilio, AWS SNS, or bulk SMS integration
// For now, this is a placeholder that logs SMS to console/database

class SMSService {
  constructor() {
    // Initialize SMS provider (Twilio example)
    // if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN) {
    //   this.twilio = require('twilio')(
    //     process.env.TWILIO_ACCOUNT_SID,
    //     process.env.TWILIO_AUTH_TOKEN
    //   );
    // }

    this.smsLog = [];
  }

  /**
   * Send appointment reminder via SMS (24 hours before)
   */
  async sendAppointmentReminder(phoneNumber, appointmentData) {
    const messageText = `Reminder: Your ${appointmentData.serviceType} appointment is scheduled for ${new Date(appointmentData.appointmentTime).toLocaleDateString()} at ${new Date(appointmentData.appointmentTime).toLocaleTimeString()}. Reply CONFIRM or call for changes.`;

    try {
      // Uncomment this for Twilio integration
      // await this.twilio.messages.create({
      //   body: messageText,
      //   from: process.env.TWILIO_PHONE_NUMBER,
      //   to: phoneNumber
      // });

      console.log(`[SMS] Appointment reminder sent to ${phoneNumber}`);
      this._logSMS(phoneNumber, messageText, 'appointment-reminder');
      return true;
    } catch (err) {
      console.error(`Failed to send SMS to ${phoneNumber}:`, err);
      return false;
    }
  }

  /**
   * Send service completion confirmation via SMS
   */
  async sendServiceCompletionSMS(phoneNumber, serviceData) {
    const messageText = `Thank you for choosing Mars Technology Link! Your ${serviceData.serviceType} service has been completed. Visit your portal for details or reply with questions.`;

    try {
      console.log(`[SMS] Service completion sent to ${phoneNumber}`);
      this._logSMS(phoneNumber, messageText, 'service-completion');
      return true;
    } catch (err) {
      console.error(`Failed to send SMS to ${phoneNumber}:`, err);
      return false;
    }
  }

  /**
   * Send payment due reminder via SMS (3 days before due date)
   */
  async sendPaymentReminder(phoneNumber, subscriptionData) {
    const messageText = `Payment reminder: Your Mars Technology Link subscription payment of ${subscriptionData.currency} ${subscriptionData.amount} is due on ${new Date(subscriptionData.nextBillingDate).toLocaleDateString()}. Pay now via your portal.`;

    try {
      console.log(`[SMS] Payment reminder sent to ${phoneNumber}`);
      this._logSMS(phoneNumber, messageText, 'payment-reminder');
      return true;
    } catch (err) {
      console.error(`Failed to send SMS to ${phoneNumber}:`, err);
      return false;
    }
  }

  /**
   * Send subscription confirmation via SMS
   */
  async sendSubscriptionConfirmationSMS(phoneNumber, subscriptionData) {
    const messageText = `Welcome to Mars Technology Link! Your ${subscriptionData.planName} subscription is confirmed. Our team will contact you to schedule installation. Questions? Call +268 76 414 390`;

    try {
      console.log(`[SMS] Subscription confirmation sent to ${phoneNumber}`);
      this._logSMS(phoneNumber, messageText, 'subscription-confirmation');
      return true;
    } catch (err) {
      console.error(`Failed to send SMS to ${phoneNumber}:`, err);
      return false;
    }
  }

  /**
   * Send technician dispatch notification via SMS
   */
  async sendTechnicianDispatchNotification(clientPhone, techPhone, appointmentData) {
    const clientMessage = `Your technician is on the way for ${appointmentData.serviceType}. Expected arrival: ${appointmentData.eta || '1 hour'}. You'll receive an update when they're 15 minutes away.`;
    const techMessage = `New dispatch: ${appointmentData.serviceType} at ${appointmentData.location}. Client: ${appointmentData.clientName}. ETA: ${appointmentData.eta || '1 hour'}`;

    try {
      console.log(`[SMS] Dispatch notification sent to ${clientPhone} and technician`);
      this._logSMS(clientPhone, clientMessage, 'dispatch-notification-client');
      this._logSMS(techPhone, techMessage, 'dispatch-notification-tech');
      return true;
    } catch (err) {
      console.error(`Failed to send dispatch SMS:`, err);
      return false;
    }
  }

  /**
   * Send survey link via SMS (after service completion)
   */
  async sendSurveySMS(phoneNumber, clientName, surveyLink) {
    const messageText = `Hi ${clientName}! We'd love your feedback on your recent service. Take our quick 2-min survey: ${surveyLink}`;

    try {
      console.log(`[SMS] Survey link sent to ${phoneNumber}`);
      this._logSMS(phoneNumber, messageText, 'survey');
      return true;
    } catch (err) {
      console.error(`Failed to send survey SMS to ${phoneNumber}:`, err);
      return false;
    }
  }

  /**
   * Send urgent maintenance alert via SMS (to admin)
   */
  async sendMaintenanceAlert(adminPhone, alertData) {
    const messageText = `🚨 Alert: ${alertData.type} - ${alertData.description}. Affected: ${alertData.affectedCount} customers. Admin action required.`;

    try {
      console.log(`[SMS] Maintenance alert sent to admin`);
      this._logSMS(adminPhone, messageText, 'maintenance-alert');
      return true;
    } catch (err) {
      console.error(`Failed to send maintenance alert SMS:`, err);
      return false;
    }
  }

  /**
   * Send new lead notification via SMS to admin
   */
  async sendNewLeadSMS(adminPhone, leadData) {
    const messageText = `📧 New Lead: ${leadData.name} (${leadData.email}) - ${leadData.service || 'General inquiry'}. Check admin dashboard.`;

    try {
      console.log(`[SMS] New lead notification sent to admin`);
      this._logSMS(adminPhone, messageText, 'new-lead');
      return true;
    } catch (err) {
      console.error(`Failed to send new lead SMS:`, err);
      return false;
    }
  }

  /**
   * Send service request notification via SMS to admin
   */
  async sendServiceRequestSMS(adminPhone, requestData) {
    const priorityEmoji = requestData.priority === 'urgent' ? '🚨' : requestData.priority === 'high' ? '⚠️' : '📋';
    const messageText = `${priorityEmoji} Service Request: ${requestData.subject} (${requestData.type}) - Priority: ${requestData.priority}. Check admin dashboard.`;

    try {
      console.log(`[SMS] Service request notification sent to admin`);
      this._logSMS(adminPhone, messageText, 'service-request');
      return true;
    } catch (err) {
      console.error(`Failed to send service request SMS:`, err);
      return false;
    }
  }

  /**
   * Internal logging method for SMS tracking
   */
  _logSMS(phoneNumber, message, type) {
    this.smsLog.push({
      timestamp: new Date(),
      phoneNumber,
      message,
      type,
      status: 'logged'
    });

    // Keep only last 1000 SMS logs in memory
    if (this.smsLog.length > 1000) {
      this.smsLog.shift();
    }
  }

  /**
   * Get recent SMS logs (for debugging/monitoring)
   */
  getRecentSMSLogs(limit = 50) {
    return this.smsLog.slice(-limit).reverse();
  }

  /**
   * Clear SMS logs
   */
  clearSMSLogs() {
    this.smsLog = [];
  }
}

export default new SMSService();
