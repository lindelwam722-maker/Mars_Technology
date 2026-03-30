import { rateLimit } from "express-rate-limit";

// General helper to build a limiter with sane defaults
const buildLimiter = ({ windowMs, limit, message }) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    message: { ok: false, error: message || "Too many requests, please try again later." }
  });

// Limit unauthenticated contact form submissions
export const contactLimiter = buildLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 30,
  message: "Too many contact requests from this IP. Please wait a while and try again."
});

// Limit authentication attempts (login + bootstrap)
export const authLimiter = buildLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: "Too many login attempts from this IP. Please wait 15 minutes and try again."
});

// Limit analytics queries (admin only, but can still be heavy)
export const analyticsLimiter = buildLimiter({
  windowMs: 5 * 60 * 1000, // 5 minutes
  limit: 60,
  message: "Too many analytics requests. Please wait a few minutes and try again."
});
