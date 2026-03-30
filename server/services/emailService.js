import nodemailer from 'nodemailer';

class EmailService {
  constructor() {
    // Configure email transporter - using Gmail for now (can switch to SendGrid, AWS SES, etc.)
    const gmailUser = process.env.GMAIL_USER;
    const gmailPassword = process.env.GMAIL_PASSWORD;
    
    // Check if credentials are properly configured
    if (!gmailUser || !gmailPassword) {
      console.warn('⚠️ Email service: GMAIL_USER or GMAIL_PASSWORD environment variables not set');
      console.warn('Email service will log messages but not send actual emails');
      this.emailConfigured = false;
      this.transporter = null;
    } else {
      console.log('✓ Initializing EmailService with Gmail account');
      
      this.transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: {
          user: gmailUser,
          pass: gmailPassword
        }
      });

      // Verify the connection configuration
      this.transporter.verify((error, success) => {
        if (error) {
          console.error('❌ Email transporter verification failed:', error.message);
          console.warn('Email service will log messages but not send actual emails');
          this.emailConfigured = false;
        } else {
          console.log('✓ Email transporter is configured correctly');
          this.emailConfigured = true;
        }
      });
    }

    // Alternative: Using SendGrid (uncomment to use)
    // this.transporter = nodemailer.createTransport({
    //   host: 'smtp.sendgrid.net',
    //   port: 587,
    //   auth: {
    //     user: 'apikey',
    //     pass: process.env.SENDGRID_API_KEY
    //   }
    // });
  }

  async sendNewLeadNotification(leadData) {
    if (!this.emailConfigured || !this.transporter) {
      console.log('Email not configured - logging new lead notification:', leadData);
      return true;
    }

    const adminEmail = leadData?.recipientEmail || process.env.ADMIN_EMAIL || 'marstechnologylink@gmail.com';
    const leadLabel = leadData?.name || leadData?.email || "New Lead";
    const subjectLine = leadData?.subject || `New Lead: ${leadLabel}`;
    
    const htmlContent = `
      <h2>🚨 New Lead Alert</h2>
      <p><strong>From:</strong> ${leadData.name || 'Unknown'}</p>
      <p><strong>Email:</strong> ${leadData.email}</p>
      <p><strong>Phone:</strong> ${leadData.phone || 'Not provided'}</p>
      <p><strong>Service:</strong> ${leadData.service || 'General enquiry'}</p>
      <p><strong>Type:</strong> ${leadData.type || 'Not specified'}</p>
      <p><strong>Message:</strong></p>
      <p>${(leadData.message || '').replace(/\n/g, '<br>')}</p>
      <hr>
      <p><a href="${process.env.ADMIN_URL || 'http://localhost:3000'}/admin?view=leads">View in Admin Dashboard</a></p>
      <p>Received: ${new Date().toLocaleString()}</p>
    `;

    try {
      await this.transporter.sendMail({
        from: process.env.GMAIL_USER || 'noreply@marstechnologylink.com',
        to: adminEmail,
        subject: subjectLine,
        html: htmlContent
      });
      console.log('✓ New lead notification sent to admin');
      return true;
    } catch (err) {
      console.error('❌ Failed to send new lead email:', err.message);
      return false;
    }
  }

  async sendServiceRequestNotification(requestData) {
    if (!this.emailConfigured || !this.transporter) {
      console.log('Email not configured - logging service request notification:', requestData);
      return true;
    }

    const adminEmail = requestData?.recipientEmail || process.env.ADMIN_EMAIL || 'marstechnologylink@gmail.com';
    const baseSubject = requestData?.subject || requestData?.type || 'Service Request';
    const subjectLine = requestData?.priority
      ? `${baseSubject} (${requestData.priority} priority)`
      : baseSubject;
    
    const htmlContent = `
      <h2>🔧 New Service Request</h2>
      <p><strong>Client:</strong> ${requestData.clientName || requestData.clientEmail}</p>
      <p><strong>Type:</strong> ${requestData.type || 'Not specified'}</p>
      <p><strong>Priority:</strong> <span style="color: ${requestData.priority === 'urgent' ? 'red' : 'orange'}">${requestData.priority}</span></p>
      <p><strong>Subject:</strong> ${baseSubject}</p>
      <p><strong>Description:</strong></p>
      <p>${(requestData.description || '').replace(/\n/g, '<br>')}</p>
      <p><strong>Preferred Date:</strong> ${requestData.preferredDate || 'Not specified'}</p>
      <p><strong>Location:</strong> ${requestData.location || 'Not specified'}</p>
      <hr>
      <p><a href="${process.env.ADMIN_URL || 'http://localhost:3000'}/admin?view=service-requests">View in Admin Dashboard</a></p>
    `;

    try {
      await this.transporter.sendMail({
        from: process.env.GMAIL_USER || 'noreply@marstechnologylink.com',
        to: adminEmail,
        subject: subjectLine,
        html: htmlContent
      });
      console.log('✓ Service request notification sent to admin');
      return true;
    } catch (err) {
      console.error('❌ Failed to send service request email:', err.message);
      return false;
    }
  }

  async sendSubscriptionConfirmation(subscriptionData) {
    if (!this.emailConfigured || !this.transporter) {
      console.log('Email not configured - logging subscription confirmation:', subscriptionData);
      return true;
    }
    
    const htmlContent = `
      <h2>✅ Subscription Confirmation</h2>
      <p>Hello ${subscriptionData.clientName},</p>
      <p>Thank you for subscribing to Mars Technology Link services!</p>
      <h3>Subscription Details:</h3>
      <ul>
        <li><strong>Plan:</strong> ${subscriptionData.planName}</li>
        <li><strong>Amount:</strong> ${subscriptionData.currency} ${subscriptionData.amount}/month</li>
        <li><strong>Start Date:</strong> ${new Date(subscriptionData.startDate).toLocaleDateString()}</li>
        <li><strong>Service Address:</strong> ${subscriptionData.serviceAddress || 'To be confirmed'}</li>
      </ul>
      <p>Our technical team will contact you shortly to finalize the installation.</p>
      <hr>
      <p>Questions? Contact us at marstechnologylink@gmail.com or +268 76 414 390</p>
    `;

    try {
      await this.transporter.sendMail({
        from: process.env.GMAIL_USER || 'noreply@marstechnologylink.com',
        to: subscriptionData.clientEmail || subscriptionData.recipientEmail,
        subject: `Subscription Confirmed: ${subscriptionData.planName}`,
        html: htmlContent
      });
      console.log('✓ Subscription confirmation sent to client');
      return true;
    } catch (err) {
      console.error('❌ Failed to send subscription confirmation email:', err);
      return false;
    }
  }

  async sendAppointmentReminder(appointmentData) {
    if (!this.emailConfigured || !this.transporter) {
      console.log('Email not configured - logging appointment reminder:', appointmentData);
      return true;
    }
    
    const htmlContent = `
      <h2>📅 Appointment Reminder</h2>
      <p>Hello ${appointmentData.clientName},</p>
      <p>This is a reminder about your scheduled appointment.</p>
      <h3>Appointment Details:</h3>
      <ul>
        <li><strong>Date & Time:</strong> ${new Date(appointmentData.appointmentTime).toLocaleString()}</li>
        <li><strong>Service Type:</strong> ${appointmentData.serviceType}</li>
        <li><strong>Location:</strong> ${appointmentData.location}</li>
        <li><strong>Technician:</strong> ${appointmentData.technicianName || 'To be assigned'}</li>
      </ul>
      <p>Please ensure someone is available at the location during this time.</p>
      <p>If you need to reschedule, please contact us as soon as possible.</p>
      <hr>
      <p>Contact: marstechnologylink@gmail.com | +268 76 414 390</p>
    `;

    try {
      await this.transporter.sendMail({
        from: process.env.GMAIL_USER || 'noreply@marstechnologylink.com',
        to: appointmentData.clientEmail || appointmentData.recipientEmail,
        subject: `Appointment Reminder: ${appointmentData.serviceType}`,
        html: htmlContent
      });
      console.log('✓ Appointment reminder sent to client');
      return true;
    } catch (err) {
      console.error('❌ Failed to send appointment reminder email:', err);
      return false;
    }
  }

  async sendPaymentReminder(subscriptionData) {
    if (!this.emailConfigured || !this.transporter) {
      console.log('Email not configured - logging payment reminder:', subscriptionData);
      return true;
    }
    
    const htmlContent = `
      <h2>💳 Payment Due Reminder</h2>
      <p>Hello ${subscriptionData.clientName},</p>
      <p>This is a friendly reminder that your subscription payment is due soon.</p>
      <h3>Payment Details:</h3>
      <ul>
        <li><strong>Plan:</strong> ${subscriptionData.planName}</li>
        <li><strong>Amount Due:</strong> ${subscriptionData.currency} ${subscriptionData.amount}</li>
        <li><strong>Due Date:</strong> ${new Date(subscriptionData.nextBillingDate).toLocaleDateString()}</li>
      </ul>
      <p>Pay online through your client portal or contact us to arrange payment.</p>
      <hr>
      <p>Contact: marstechnologylink@gmail.com | +268 76 414 390</p>
    `;

    try {
      await this.transporter.sendMail({
        from: process.env.GMAIL_USER || 'noreply@marstechnologylink.com',
        to: subscriptionData.clientEmail || subscriptionData.recipientEmail,
        subject: `Payment Due: ${subscriptionData.planName}`,
        html: htmlContent
      });
      console.log('✓ Payment reminder sent to client');
      return true;
    } catch (err) {
      console.error('❌ Failed to send payment reminder email:', err);
      return false;
    }
  }

  async sendServiceCompletionReport(reportData) {
    if (!this.emailConfigured || !this.transporter) {
      console.log('Email not configured - logging service completion report:', reportData);
      return true;
    }
    
    const htmlContent = `
      <h2>✅ Service Completion Report</h2>
      <p>Hello ${reportData.clientName},</p>
      <p>Your service installation has been completed!</p>
      <h3>Service Details:</h3>
      <ul>
        <li><strong>Service Type:</strong> ${reportData.serviceType}</li>
        <li><strong>Completion Date:</strong> ${new Date(reportData.completionDate).toLocaleString()}</li>
        <li><strong>Technician:</strong> ${reportData.technicianName}</li>
        <li><strong>Notes:</strong> ${reportData.notes || 'None'}</li>
      </ul>
      <p>Thank you for choosing Mars Technology Link!</p>
      <hr>
      <p>For support: marstechnologylink@gmail.com | +268 76 414 390</p>
    `;

    try {
      await this.transporter.sendMail({
        from: process.env.GMAIL_USER || 'noreply@marstechnologylink.com',
        to: reportData.clientEmail || reportData.recipientEmail,
        subject: `Service Completed: ${reportData.serviceType}`,
        html: htmlContent
      });
      console.log('✓ Service completion report sent to client');
      return true;
    } catch (err) {
      console.error('❌ Failed to send service completion report:', err);
      return false;
    }
  }

  async sendAdminWeeklyReport(reportData) {
    if (!this.emailConfigured || !this.transporter) {
      console.log('Email not configured - logging weekly admin report:', reportData);
      return true;
    }
    
    const htmlContent = `
      <h2>📊 Weekly Admin Report</h2>
      <p>Hello Admin,</p>
      <h3>This Week's Summary:</h3>
      <ul>
        <li><strong>New Leads:</strong> ${reportData.newLeads}</li>
        <li><strong>Converted:</strong> ${reportData.converted}</li>
        <li><strong>New Subscriptions:</strong> ${reportData.newSubscriptions}</li>
        <li><strong>Service Requests:</strong> ${reportData.serviceRequests}</li>
        <li><strong>Completed Services:</strong> ${reportData.completedServices}</li>
        <li><strong>Revenue This Week:</strong> ${reportData.currency} ${reportData.weeklyRevenue}</li>
      </ul>
      <hr>
      <p><a href="${process.env.ADMIN_URL || 'http://localhost:3000'}/admin">View Full Admin Dashboard</a></p>
    `;

    try {
      await this.transporter.sendMail({
        from: process.env.GMAIL_USER || 'noreply@marstechnologylink.com',
        to: reportData?.recipientEmail || process.env.ADMIN_EMAIL || 'marstechnologylink@gmail.com',
        subject: reportData?.subject || `Weekly Report: ${new Date().toLocaleDateString()}`,
        html: htmlContent
      });
      console.log('✓ Weekly admin report sent');
      return true;
    } catch (err) {
      console.error('❌ Failed to send weekly report:', err);
      return false;
    }
  }

  async sendAdminReply(recipientEmail, subject, message) {
    if (!this.emailConfigured || !this.transporter) {
      console.log('Email not configured - logging reply instead:', { recipientEmail, subject, message });
      return true; // Don't fail the operation
    }

    try {
      await this.transporter.sendMail({
        from: process.env.GMAIL_USER || 'noreply@marstechnologylink.com',
        to: recipientEmail,
        subject,
        text: message,
        html: `<p>${message.replace(/\n/g, '<br>')}</p>`
      });
      console.log('✓ Admin reply sent to', recipientEmail);
      return true;
    } catch (err) {
      console.error('❌ Failed to send admin reply:', err.message);
      return false;
    }
  }
}

export default new EmailService();

