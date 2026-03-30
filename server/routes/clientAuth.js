import express from "express";
import jwt from "jsonwebtoken";
import { ClientUser } from "../models/ClientUser.js";
import { hashPassword, verifyPassword } from "../utils/passwords.js";
import { validateAdminPassword, validateLoginPayload } from "../utils/validators.js";
import { authLimiter } from "../middleware/rateLimit.js";
import { clientRequired } from "../middleware/auth.js";
import { generateToken, hashToken } from "../utils/tokens.js";
import { clearAuthCookies, ensureCsrfCookie, setAuthCookies } from "../utils/authCookies.js";

const router = express.Router();
const nodeEnv = process.env.NODE_ENV || "development";

const issueClientToken = (user) => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    console.warn("JWT_SECRET is not set. Using a development fallback secret. Do NOT use this in production.");
  }
  return jwt.sign(
    { id: user._id, email: user.email, role: "client" },
    secret || "dev-secret",
    { expiresIn: "12h" }
  );
};

const isValidEmail = (value) => /\S+@\S+\.\S+/.test(value || "");
const CLIENT_TYPES = new Set(["school", "home", "company", "ngo", "other"]);
const normalizeClientType = (value) => {
  const cleaned = String(value || "").trim().toLowerCase();
  return CLIENT_TYPES.has(cleaned) ? cleaned : "home";
};

router.post("/register", authLimiter, async (req, res) => {
  const { name, email, password, clientType } = req.body || {};

  if (!email || !password) {
    return res.status(400).json({ ok: false, error: "Missing fields" });
  }

  if (!isValidEmail(email)) {
    return res.status(400).json({ ok: false, error: "Invalid email" });
  }

  const pwValidation = validateAdminPassword(password);
  if (!pwValidation.ok) {
    return res.status(400).json({ ok: false, error: "Weak password", details: pwValidation.errors });
  }

  if (!ClientUser?.db || ClientUser.db.readyState !== 1) {
    return res.status(503).json({ ok: false, error: "Database not connected" });
  }

  const normalizedEmail = email.toLowerCase();
  const existing = await ClientUser.findOne({ email: normalizedEmail });
  const resolvedClientType = normalizeClientType(clientType);

  const verificationToken = generateToken();
  const verificationTokenHash = hashToken(verificationToken);
  const verificationExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const passwordHash = await hashPassword(password);

  if (existing) {
    if (existing.emailVerified) {
      return res.status(409).json({ ok: false, error: "Account already exists" });
    }

    existing.name = name || existing.name;
    existing.passwordHash = passwordHash;
    existing.clientType = resolvedClientType;
    existing.verificationTokenHash = verificationTokenHash;
    existing.verificationExpiresAt = verificationExpiresAt;
    await existing.save();

    return res.json({
      ok: true,
      message: "Verification required",
      verificationToken,
      verificationExpiresAt
    });
  }

  await ClientUser.create({
    name,
    email: normalizedEmail,
    passwordHash,
    clientType: resolvedClientType,
    emailVerified: false,
    verificationTokenHash,
    verificationExpiresAt
  });

  return res.json({
    ok: true,
    message: "Verification required",
    verificationToken,
    verificationExpiresAt
  });
});

router.post("/verify", authLimiter, async (req, res) => {
  const { email, token } = req.body || {};
  if (!email || !token) {
    return res.status(400).json({ ok: false, error: "Missing fields" });
  }

  if (!isValidEmail(email)) {
    return res.status(400).json({ ok: false, error: "Invalid email" });
  }

  if (!ClientUser?.db || ClientUser.db.readyState !== 1) {
    return res.status(503).json({ ok: false, error: "Database not connected" });
  }

  const tokenHash = hashToken(token);
  const user = await ClientUser.findOne({ email: email.toLowerCase(), verificationTokenHash: tokenHash });
  if (!user || !user.verificationExpiresAt || user.verificationExpiresAt < new Date()) {
    return res.status(400).json({ ok: false, error: "Invalid or expired verification token" });
  }

  user.emailVerified = true;
  user.verificationTokenHash = null;
  user.verificationExpiresAt = null;
  await user.save();

  return res.json({ ok: true });
});

router.post("/login", authLimiter, async (req, res) => {
  const validation = validateLoginPayload(req.body);
  if (!validation.ok) {
    return res.status(400).json({ ok: false, error: "Validation failed", details: validation.errors });
  }

  const { email, password } = req.body || {};

  if (!ClientUser?.db || ClientUser.db.readyState !== 1) {
    return res.status(503).json({ ok: false, error: "Database not connected" });
  }

  const user = await ClientUser.findOne({ email: email.toLowerCase() });
  if (!user) {
    return res.status(401).json({ ok: false, error: "Invalid credentials" });
  }

  if (!user.emailVerified) {
    return res.status(403).json({ ok: false, error: "Email not verified" });
  }

  const ok = await verifyPassword(password, user.passwordHash);
  if (!ok) {
    return res.status(401).json({ ok: false, error: "Invalid credentials" });
  }

  const token = issueClientToken(user);
  setAuthCookies(res, {
    token,
    authCookieName: "mtl_client",
    csrfCookieName: "mtl_client_csrf",
    nodeEnv
  });
  return res.json({
    ok: true,
    user: { id: user._id, name: user.name || "", email: user.email, clientType: user.clientType || "home" }
  });
});

router.post("/forgot", authLimiter, async (req, res) => {
  const { email } = req.body || {};
  if (!email || !isValidEmail(email)) {
    return res.json({ ok: true, message: "If that email exists, a reset link will be provided." });
  }

  if (!ClientUser?.db || ClientUser.db.readyState !== 1) {
    return res.status(503).json({ ok: false, error: "Database not connected" });
  }

  const user = await ClientUser.findOne({ email: email.toLowerCase() });
  if (!user) {
    return res.json({ ok: true, message: "If that email exists, a reset link will be provided." });
  }

  const resetToken = generateToken();
  user.resetTokenHash = hashToken(resetToken);
  user.resetExpiresAt = new Date(Date.now() + 60 * 60 * 1000);
  await user.save();

  return res.json({
    ok: true,
    message: "Reset token generated. Provide this to the user securely.",
    resetToken,
    resetExpiresAt: user.resetExpiresAt
  });
});

router.post("/reset", authLimiter, async (req, res) => {
  const { email, token, password } = req.body || {};
  if (!email || !token || !password) {
    return res.status(400).json({ ok: false, error: "Missing fields" });
  }

  if (!isValidEmail(email)) {
    return res.status(400).json({ ok: false, error: "Invalid email" });
  }

  const pwValidation = validateAdminPassword(password);
  if (!pwValidation.ok) {
    return res.status(400).json({ ok: false, error: "Weak password", details: pwValidation.errors });
  }

  if (!ClientUser?.db || ClientUser.db.readyState !== 1) {
    return res.status(503).json({ ok: false, error: "Database not connected" });
  }

  const tokenHash = hashToken(token);
  const user = await ClientUser.findOne({ email: email.toLowerCase(), resetTokenHash: tokenHash });
  if (!user || !user.resetExpiresAt || user.resetExpiresAt < new Date()) {
    return res.status(400).json({ ok: false, error: "Invalid or expired reset token" });
  }

  user.passwordHash = await hashPassword(password);
  user.resetTokenHash = null;
  user.resetExpiresAt = null;
  await user.save();

  return res.json({ ok: true });
});

router.get("/me", clientRequired, async (req, res) => {
  if (!ClientUser?.db || ClientUser.db.readyState !== 1) {
    return res.status(503).json({ ok: false, error: "Database not connected" });
  }

  const user = await ClientUser.findById(req.user?.id).select("name email clientType createdAt");
  if (!user) {
    return res.status(404).json({ ok: false, error: "User not found" });
  }

  ensureCsrfCookie(req, res, { csrfCookieName: "mtl_client_csrf", nodeEnv });
  return res.json({
    ok: true,
    user: {
      id: user._id,
      name: user.name || "",
      email: user.email,
      clientType: user.clientType || "home",
      createdAt: user.createdAt
    }
  });
});

router.post("/logout", clientRequired, async (req, res) => {
  clearAuthCookies(res, {
    authCookieName: "mtl_client",
    csrfCookieName: "mtl_client_csrf",
    nodeEnv
  });
  return res.json({ ok: true });
});

export default router;
