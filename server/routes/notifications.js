import express from 'express';
import emailService from '../services/emailService.js';
import smsService from '../services/smsService.js';
import { adminRolesRequired } from '../middleware/auth.js';

const router = express.Router();

/**
 * POST /api/notifications/send-email
 * Send email notification manually (admin)
 */
router.post('/send-email', adminRolesRequired(["super", "operations"]), async (req, res) => {
  try {
    const { recipientEmail, subject, body, type, data } = req.body;
    const normalizedRecipient = String(recipientEmail || "").trim() || null;
    const withRecipient = (payload = {}) => (
      normalizedRecipient ? { ...payload, recipientEmail: normalizedRecipient } : payload
    );
    const withClientEmail = (payload = {}) => (
      normalizedRecipient && !payload.clientEmail
        ? { ...payload, clientEmail: normalizedRecipient }
        : payload
    );
    const withOverrides = (payload = {}) => {
      const next = { ...(payload || {}) };
      if (subject && !next.subject) next.subject = subject;
      if (body && !next.message && !next.description && !next.notes) {
        next.message = body;
      }
      return next;
    };

    let result;

    switch (type) {
      case 'new-lead':
        result = await emailService.sendNewLeadNotification(withOverrides(withRecipient(data)));
        break;
      case 'service-request':
        result = await emailService.sendServiceRequestNotification(withOverrides(withRecipient(data)));
        break;
      case 'subscription-confirmation':
        result = await emailService.sendSubscriptionConfirmation(
          withClientEmail(withOverrides(withRecipient(data)))
        );
        break;
      case 'appointment-reminder':
        result = await emailService.sendAppointmentReminder(
          withClientEmail(withOverrides(withRecipient(data)))
        );
        break;
      case 'payment-reminder':
        result = await emailService.sendPaymentReminder(
          withClientEmail(withOverrides(withRecipient(data)))
        );
        break;
      case 'service-completion':
        result = await emailService.sendServiceCompletionReport(
          withClientEmail(withOverrides(withRecipient(data)))
        );
        break;
      case 'weekly-report':
        result = await emailService.sendAdminWeeklyReport(withOverrides(withRecipient(data)));
        break;
      default:
        return res.status(400).json({ success: false, error: 'Invalid notification type' });
    }

    if (result) {
      res.json({ success: true, message: `${type} email sent successfully` });
    } else {
      res.status(500).json({ success: false, error: 'Failed to send email' });
    }
  } catch (error) {
    console.error('Email notification error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/notifications/send-sms
 * Send SMS notification manually (admin)
 */
router.post('/send-sms', adminRolesRequired(["super", "operations"]), async (req, res) => {
  try {
    const { phoneNumber, type, data } = req.body;

    let result;

    switch (type) {
      case 'appointment-reminder':
        result = await smsService.sendAppointmentReminder(phoneNumber, data);
        break;
      case 'service-completion':
        result = await smsService.sendServiceCompletionSMS(phoneNumber, data);
        break;
      case 'payment-reminder':
        result = await smsService.sendPaymentReminder(phoneNumber, data);
        break;
      case 'subscription-confirmation':
        result = await smsService.sendSubscriptionConfirmationSMS(phoneNumber, data);
        break;
      case 'dispatch-notification':
        result = await smsService.sendTechnicianDispatchNotification(
          data.clientPhone,
          data.techPhone,
          data.appointmentData
        );
        break;
      case 'survey':
        result = await smsService.sendSurveySMS(phoneNumber, data.clientName, data.surveyLink);
        break;
      case 'maintenance-alert':
        result = await smsService.sendMaintenanceAlert(phoneNumber, data);
        break;
      default:
        return res.status(400).json({ success: false, error: 'Invalid SMS type' });
    }

    if (result) {
      res.json({ success: true, message: `${type} SMS sent successfully` });
    } else {
      res.status(500).json({ success: false, error: 'Failed to send SMS' });
    }
  } catch (error) {
    console.error('SMS notification error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * GET /api/notifications/sms-logs
 * Retrieve recent SMS logs (admin only)
 */
router.get('/sms-logs', adminRolesRequired(["super", "operations"]), (req, res) => {
  try {

    const limit = req.query.limit || 50;
    const logs = smsService.getRecentSMSLogs(parseInt(limit));

    res.json({ success: true, logs, totalCount: logs.length });
  } catch (error) {
    console.error('Error retrieving SMS logs:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/notifications/test-email
 * Test email configuration
 */
router.post('/test-email', adminRolesRequired(["super", "operations"]), async (req, res) => {
  try {

    const testData = {
      name: 'Test Lead',
      email: 'test@example.com',
      phone: '+268 76 000 000',
      service: 'Test Service',
      message: 'This is a test notification email'
    };

    const result = await emailService.sendNewLeadNotification(testData);

    if (result) {
      res.json({ success: true, message: 'Test email sent successfully' });
    } else {
      res.status(500).json({ success: false, error: 'Failed to send test email' });
    }
  } catch (error) {
    console.error('Test email error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/notifications/test-sms
 * Test SMS configuration
 */
router.post('/test-sms', adminRolesRequired(["super", "operations"]), async (req, res) => {
  try {
    const { phoneNumber } = req.body;

    if (!phoneNumber) {
      return res.status(400).json({ success: false, error: 'Phone number required' });
    }

    const testData = {
      serviceType: 'Test Service',
      appointmentTime: new Date(Date.now() + 24 * 60 * 60 * 1000)
    };

    const result = await smsService.sendAppointmentReminder(phoneNumber, testData);

    if (result) {
      res.json({ success: true, message: 'Test SMS sent successfully' });
    } else {
      res.status(500).json({ success: false, error: 'Failed to send test SMS' });
    }
  } catch (error) {
    console.error('Test SMS error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

export default router;
