import React, { useEffect, useRef, useState } from "react";
import { useToast } from "../components/Toast.jsx";

export function useWebSocket(url, options = {}) {
  const { addToast } = useToast();
  const [isConnected, setIsConnected] = useState(false);
  const [lastMessage, setLastMessage] = useState(null);
  const [error, setError] = useState(null);
  const ws = useRef(null);
  const reconnectTimeout = useRef(null);
  const reconnectAttempts = useRef(0);
  const shouldReconnect = useRef(true);
  const maxReconnectAttempts = options.maxReconnectAttempts || 5;
  const reconnectInterval = options.reconnectInterval || 3000;

  const connect = () => {
    if (
      ws.current &&
      (ws.current.readyState === WebSocket.OPEN || ws.current.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    try {
      shouldReconnect.current = true;
      ws.current = new WebSocket(url);

      ws.current.onopen = () => {
        setIsConnected(true);
        setError(null);
        reconnectAttempts.current = 0;
        console.log("WebSocket connected");
      };

      ws.current.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data);
          setLastMessage(message);
          
          // Handle different message types
          if (message.type === "notification") {
            addToast(message.message, message.level || "info");
          } else if (message.type === "lead_update") {
            addToast(`Lead ${message.data.name || message.data.email} status updated to ${message.data.status}`, "info");
          } else if (message.type === "subscription_update") {
            addToast(`Subscription ${message.data.planName} updated`, "info");
          } else if (message.type === "service_request") {
            addToast(`New service request: ${message.data.subject}`, "success");
          }
        } catch (err) {
          console.error("Failed to parse WebSocket message:", err);
        }
      };

      ws.current.onclose = (event) => {
        setIsConnected(false);
        ws.current = null;

        if (!shouldReconnect.current) {
          return;
        }

        if (!event.wasClean && reconnectAttempts.current < maxReconnectAttempts) {
          reconnectAttempts.current++;
          console.log(`WebSocket disconnected. Reconnecting... Attempt ${reconnectAttempts.current}/${maxReconnectAttempts}`);
          
          reconnectTimeout.current = setTimeout(() => {
            connect();
          }, reconnectInterval);
        } else {
          console.log("WebSocket connection closed");
        }
      };

      ws.current.onerror = (event) => {
        setError("WebSocket connection error");
        console.error("WebSocket error:", event);
      };

    } catch (err) {
      setError("Failed to create WebSocket connection");
      console.error("WebSocket connection error:", err);
    }
  };

  const disconnect = () => {
    shouldReconnect.current = false;
    if (reconnectTimeout.current) {
      clearTimeout(reconnectTimeout.current);
    }
    
    if (ws.current) {
      ws.current.close();
      ws.current = null;
    }
    
    setIsConnected(false);
  };

  const sendMessage = (message) => {
    if (ws.current?.readyState === WebSocket.OPEN) {
      ws.current.send(JSON.stringify(message));
      return true;
    }
    return false;
  };

  useEffect(() => {
    connect();

    return () => {
      disconnect();
    };
  }, [url]);

  return {
    isConnected,
    lastMessage,
    error,
    sendMessage,
    disconnect,
    reconnect: connect
  };
}

// Notification provider component for real-time updates
export function NotificationProvider({ children }) {
  const protocol = window.location.protocol === "https:" ? "wss" : "ws";
  const host = import.meta.env.VITE_WS_HOST || window.location.hostname;
  const port = import.meta.env.VITE_WS_PORT || (host === "localhost" || host === "127.0.0.1" ? "5000" : window.location.port || "80");
  const inferredWS = `${protocol}://${host}:${port}/ws`;
  const wsUrl = import.meta.env.VITE_WS_URL || inferredWS;

  const { isConnected, lastMessage } = useWebSocket(wsUrl);

  // You can add global notification handling here
  useEffect(() => {
    if (lastMessage) {
      console.log("Received WebSocket message:", lastMessage);
    }
  }, [lastMessage]);

  return React.createElement(
    "div",
    { 
      className: `notification-provider ${isConnected ? "connected" : "disconnected"}` 
    },
    children
  );
}
