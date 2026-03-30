import { WebSocketServer } from 'ws';
import { createServer } from 'http';

class NotificationService {
  constructor() {
    this.clients = new Map();
    this.wss = null;
  }

  initialize(server) {
    this.wss = new WebSocketServer({ server, path: '/ws' });

    this.wss.on('connection', (ws, req) => {
      console.log('WebSocket client connected');
      
      // Extract user info from query or cookies if needed
      const clientId = this.generateClientId();
      this.clients.set(clientId, { ws, role: null });

      ws.on('message', (message) => {
        try {
          const data = JSON.parse(message);
          
          // Handle authentication
          if (data.type === 'auth') {
            this.clients.set(clientId, { ws, role: data.role, userId: data.userId });
            ws.send(JSON.stringify({ type: 'auth_success' }));
          }
        } catch (err) {
          console.error('Invalid WebSocket message:', err);
        }
      });

      ws.on('close', () => {
        this.clients.delete(clientId);
        console.log('WebSocket client disconnected');
      });

      ws.on('error', (err) => {
        console.error('WebSocket error:', err);
        this.clients.delete(clientId);
      });

      // Send welcome message
      ws.send(JSON.stringify({ 
        type: 'connected', 
        message: 'Connected to Mars Technology Link notifications' 
      }));
    });

    console.log('WebSocket server initialized on /ws');
  }

  generateClientId() {
    return `client_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  // Broadcast to all connected clients
  broadcast(message) {
    this.clients.forEach(({ ws }) => {
      if (ws.readyState === 1) { // WebSocket.OPEN
        ws.send(JSON.stringify(message));
      }
    });
  }

  // Send to specific role (admin, client, etc.)
  notifyRole(role, message) {
    this.clients.forEach(({ ws, role: clientRole }) => {
      if (clientRole === role && ws.readyState === 1) {
        ws.send(JSON.stringify(message));
      }
    });
  }

  // Send to specific user
  notifyUser(userId, message) {
    this.clients.forEach(({ ws, userId: clientUserId }) => {
      if (clientUserId === userId && ws.readyState === 1) {
        ws.send(JSON.stringify(message));
      }
    });
  }

  // Notify admins of new leads
  notifyNewLead(lead) {
    this.notifyRole('admin', {
      type: 'lead_update',
      data: {
        id: lead._id,
        name: lead.name,
        email: lead.email,
        status: lead.status,
        type: lead.type
      }
    });
  }

  // Notify admins of service requests
  notifyServiceRequest(request) {
    this.notifyRole('admin', {
      type: 'service_request',
      data: {
        id: request._id,
        subject: request.subject,
        type: request.type,
        priority: request.priority,
        clientName: request.clientName
      }
    });
  }

  // Notify clients of subscription updates
  notifySubscriptionUpdate(userId, subscription) {
    this.notifyUser(userId, {
      type: 'subscription_update',
      data: {
        id: subscription._id,
        planName: subscription.planName,
        status: subscription.status,
        amount: subscription.amount
      }
    });
  }
}

export const notificationService = new NotificationService();
