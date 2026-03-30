# Email & SMS Notification System Setup Guide

## Overview

The notification system provides automated email and SMS communications for:
- **Lead notifications** - Admin alerts when new leads submit forms
- **Subscription confirmations** - Send to clients when subscriptions are created
- **Appointment reminders** - Sent 24 hours before appointments
- **Payment reminders** - Sent 3 days before payment due dates
- **Service completion reports** - Sent after service completion
- **Technician dispatch notifications** - Real-time updates to clients and technicians
- **Weekly admin reports** - Summary of weekly activities

---

## 1. Email Service Setup

### Option A: Gmail (Recommended for Development)

1. Go to [Google Account Security](https://myaccount.google.com/security)

2. Enable 2-Step Verification (if not already enabled)

3. Create an App Password:
   - Go to [Google App Passwords](https://myaccount.google.com/apppasswords)
   - Select "Mail" and "Windows Computer"
   - Generate a 16-character password
   - Copy this password

4. Update your `.env` file:
   ```
   GMAIL_USER=your-email@gmail.com
   GMAIL_PASSWORD=xxxx xxxx xxxx xxxx  # 16-char app password
   ADMIN_EMAIL=marstechnologylink@gmail.com
   ```

5. Test the configuration:
   ```bash
   # Make a POST request to test endpoint
   curl -X POST http://localhost:5000/api/notifications/test-email \
     -H "Content-Type: application/json" \
     -H "Authorization: Bearer YOUR_ADMIN_JWT_TOKEN"
   ```

### Option B: SendGrid (Better for Production)

1. Sign up at [SendGrid](https://sendgrid.com/)

2. Create an API key:
   - Go to Settings → API Keys
   - Create new API Key with "Mail Send" permissions
   - Copy the key

3. Update your `.env` file:
   ```
   SENDGRID_API_KEY=SG.xxxxxxxxxxxxxxxxxxxx
   ADMIN_EMAIL=marstechnologylink@gmail.com
   ```

4. Uncomment SendGrid transporter in `server/services/emailService.js` and comment out Gmail

### Option C: AWS SES (For High Volume)

1. Set up AWS SES in your region
2. Verify email addresses/domains
3. Add to `.env`:
   ```
   AWS_SES_REGION=us-east-1
   AWS_ACCESS_KEY_ID=your-access-key
   AWS_SECRET_ACCESS_KEY=your-secret-key
   ```

---

## 2. SMS Service Setup

### Option A: Twilio

1. Create account at [Twilio](https://www.twilio.com/)

2. Get your credentials:
   - Account SID
   - Auth Token
   - Your Twilio phone number

3. Add to `.env`:
   ```
   TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxx
   TWILIO_AUTH_TOKEN=your-auth-token
   TWILIO_PHONE_NUMBER=+1234567890
   ```

4. Uncomment Twilio code in `server/services/smsService.js`

### Option B: Bulk SMS / AWS SNS

- Similar setup process with respective provider credentials
- Update `server/services/smsService.js` with provider-specific code

**Note:** SMSService currently logs to console. Replace the logging with actual SMS provider calls.

---

## 3. API Endpoints

### Send Email Notification
```
POST /api/notifications/send-email
Authorization: Bearer admin_jwt_token

Body:
{
  "recipientEmail": "recipient@example.com",
  "type": "new-lead" | "service-request" | "subscription-confirmation" | 
          "appointment-reminder" | "payment-reminder" | "service-completion" | "weekly-report",
  "data": { /* notification-specific data */ }
}
```

**Response:**
```json
{
  "success": true,
  "message": "new-lead email sent successfully"
}
```

### Send SMS Notification
```
POST /api/notifications/send-sms
Authorization: Bearer admin_jwt_token

Body:
{
  "phoneNumber": "+268XXXXXXXXX",
  "type": "appointment-reminder" | "service-completion" | "payment-reminder" | 
          "subscription-confirmation" | "dispatch-notification" | "survey" | "maintenance-alert",
  "data": { /* notification-specific data */ }
}
```

### Test Email Configuration
```
POST /api/notifications/test-email
Authorization: Bearer admin_jwt_token
```

### Test SMS Configuration
```
POST /api/notifications/test-sms
Authorization: Bearer admin_jwt_token

Body:
{
  "phoneNumber": "+268XXXXXXXXX"
}
```

### Get SMS Logs
```
GET /api/notifications/sms-logs?limit=50
Authorization: Bearer admin_jwt_token
```

---

## 4. Automatic Triggers

The system automatically sends notifications in these scenarios:

### When Lead/Contact Form Submitted:
1. Admin receives email with lead details
2. Client can optionally receive SMS confirmation (if phone provided)

### When Subscription Created:
1. Client receives subscription confirmation email
2. Client receives confirmation SMS

### When Appointment Scheduled:
1. 24-hour reminder email sent automatically (requires scheduler)
2. Dispatch notification sent to client and technician

### When Payment Due:
1. Reminder email sent 3 days before due date (requires scheduler)

### When Service Completed:
1. Client receives completion report email
2. Client can receive survey SMS link

---

## 5. Email Templates

Currently implemented templates:

| Type | Recipient | Content |
|------|-----------|---------|
| New Lead Alert | Admin | Lead contact info + details |
| Service Request | Admin | Service request with priority |
| Subscription Confirm | Client | Subscription details + next steps |
| Appointment Remind | Client | Date/time + technician info |
| Payment Reminder | Client | Amount due + due date |
| Service Completion | Client | Completion date + technician |
| Weekly Report | Admin | KPIs + activities |

---

## 6. Dependencies Installation

Add to `server/package.json`:
```json
"nodemailer": "^6.9.7",
"twilio": "^4.0.0"  // Only if using Twilio for SMS
```

Install:
```bash
npm install nodemailer twilio
```

---

## 7. Database Models for Notifications (Optional)

To track sent notifications, add this to `server/models/Notification.js`:

```javascript
const notificationSchema = new Schema({
  type: {
    type: String,
    enum: ['email', 'sms'],
    required: true
  },
  category: String,  // 'lead-alert', 'appointment-reminder', etc.
  recipientEmail: String,
  recipientPhone: String,
  subject: String,  // For emails
  message: String,
  data: Schema.Types.Mixed,
  status: {
    type: String,
    enum: ['pending', 'sent', 'failed'],
    default: 'pending'
  },
  error: String,  // If failed
  sentAt: Date,
  createdAt: { type: Date, default: Date.now }
});
```

---

## 8. Troubleshooting

### Email Not Sending
1. Check `.env` file has correct GMAIL_USER and GMAIL_PASSWORD
2. Verify Gmail account has 2FA enabled and app password generated
3. Check server logs for error messages
4. Try the test endpoint: `POST /api/notifications/test-email`
5. Check that SMTP connection is not blocked by firewall

### SMS Not Sending
1. Verify Twilio credentials in `.env`
2. Ensure Twilio phone number can send to recipient country
3. Check SMS logs: `GET /api/notifications/sms-logs`
4. Verify account has SMS credits

### Looking for Environment Variables
- Check `.env` file exists in `/server` directory
- File must have proper format: `KEY=value`
- Restart server after `.env` changes
- No quotes needed around values

---

## 9. Testing Strategy

### 1. Unit Test Email Service
```bash
# Create test script: server/tests/emailService.test.js
import emailService from '../services/emailService.js';

const testData = {
  name: 'John Doe',
  email: 'john@example.com',
  phone: '+268 76 123 456',
  service: 'CCTV Installation',
  message: 'Test message'
};

emailService.sendNewLeadNotification(testData)
  .then(result => console.log('Email sent:', result))
  .catch(err => console.error('Error:', err));
```

### 2. Test via Admin Dashboard (Later)
- Add notification button to admin dashboard
- Allow admin to send test emails/SMS to themselves

### 3. Monitor Production
- Log all sent notifications
- Track delivery success rate
- Alert on failures

---

## 10. Next Steps

1. ✅ Install nodemailer dependency
2. ✅ Configure email provider (.env)
3. ✅ Test email sending (test endpoint)
4. ✅ Update lead submission form to trigger emails
5. 🚀 Create appointments table and trigger email reminders
6. 🚀 Create payment scheduler for payment reminders
7. 🚀 Implement SMS once Twilio is set up
8. 🚀 Add notification tracking to database
9. 🚀 Create admin UI to view/resend notifications

---

## 11. Security Best Practices

1. **Never commit `.env` to git** - Use `.env.example` as template
2. **Rotate API keys regularly** - Especially in production
3. **Use environment variables only** - Never hardcode credentials
4. **Enable API authentication** - All notification endpoints require admin JWT
5. **Rate limit notifications** - Prevent spam sends
6. **Log all sends** - For audit trail
7. **Validate phone numbers** - Before sending SMS
8. **Encrypt sensitive data** - In database if storing

---

## 12. Cost Estimates

| Provider | Free Tier | Cost |
|----------|-----------|------|
| Gmail | Unlimited* | Free (with Google account) |
| SendGrid | 100/day | $20+/month for transactional |
| Twilio SMS | 100/month trial | $0.0075 per SMS |
| AWS SES | 62000/month free | $0.10 per 1000 emails |

*Gmail limited by account sending limits

---

## Support

For issues or questions:
1. Check the troubleshooting section above
2. Review server logs for error messages
3. Test manually with curl/Postman
4. Verify environment variables are set correctly

