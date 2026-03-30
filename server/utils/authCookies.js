import crypto from "crypto";

const TOKEN_MAX_AGE_MS = 12 * 60 * 60 * 1000;

const buildCookieOptions = (nodeEnv, { httpOnly } = {}) => ({
  httpOnly,
  secure: nodeEnv === "production",
  sameSite: "lax",
  path: "/",
  maxAge: TOKEN_MAX_AGE_MS
});

const buildClearOptions = (nodeEnv, { httpOnly } = {}) => ({
  httpOnly,
  secure: nodeEnv === "production",
  sameSite: "lax",
  path: "/"
});

export const createCsrfToken = () => crypto.randomBytes(32).toString("hex");

export const setAuthCookies = (res, { token, authCookieName, csrfCookieName, nodeEnv }) => {
  const csrfToken = createCsrfToken();
  res.cookie(authCookieName, token, buildCookieOptions(nodeEnv, { httpOnly: true }));
  res.cookie(csrfCookieName, csrfToken, buildCookieOptions(nodeEnv, { httpOnly: false }));
  return csrfToken;
};

export const clearAuthCookies = (res, { authCookieName, csrfCookieName, nodeEnv }) => {
  res.clearCookie(authCookieName, buildClearOptions(nodeEnv, { httpOnly: true }));
  res.clearCookie(csrfCookieName, buildClearOptions(nodeEnv, { httpOnly: false }));
};

export const ensureCsrfCookie = (req, res, { csrfCookieName, nodeEnv }) => {
  if (req.cookies?.[csrfCookieName]) return;
  const csrfToken = createCsrfToken();
  res.cookie(csrfCookieName, csrfToken, buildCookieOptions(nodeEnv, { httpOnly: false }));
};
