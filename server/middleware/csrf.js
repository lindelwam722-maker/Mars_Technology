const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export const csrfProtect = ({ cookieName, headerName = "x-csrf-token", ignorePaths = [] } = {}) => {
  return (req, res, next) => {
    const method = req.method?.toUpperCase() || "GET";
    if (SAFE_METHODS.has(method)) return next();

    const path = req.path || "";
    if (ignorePaths.includes(path)) return next();

    // Skip CSRF check for authenticated requests (they're protected by auth middleware)
    if (req.user) return next();

    const cookieToken = req.cookies?.[cookieName];
    const headerToken = req.get(headerName);
    if (!cookieToken || !headerToken || cookieToken !== headerToken) {
      return res.status(403).json({ ok: false, error: "Invalid CSRF token" });
    }
    return next();
  };
};
