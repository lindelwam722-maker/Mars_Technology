import jwt from "jsonwebtoken";

const getTokenFromRequest = (req, cookieName) => {
  const header = req.headers.authorization || "";
  const headerToken = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (headerToken) return headerToken;
  if (cookieName) return req.cookies?.[cookieName] || null;
  return null;
};

const verifyToken = (req, cookieName) => {
  const token = getTokenFromRequest(req, cookieName);
  if (!token) {
    return { ok: false, status: 401, error: "Unauthorized" };
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET || "dev-secret");
    return { ok: true, payload };
  } catch (err) {
    return { ok: false, status: 401, error: "Invalid token" };
  }
};

const requireRole = (role, cookieName) => (req, res, next) => {
  const result = verifyToken(req, cookieName);
  if (!result.ok) {
    return res.status(result.status).json({ ok: false, error: result.error });
  }
  if (role && result.payload?.role !== role) {
    return res.status(403).json({ ok: false, error: "Forbidden" });
  }
  req.user = result.payload;
  return next();
};

const requireAdminRoles = (roles = []) => (req, res, next) => {
  const result = verifyToken(req, "mtl_admin");
  if (!result.ok) {
    return res.status(result.status).json({ ok: false, error: result.error });
  }
  if (result.payload?.role !== "admin") {
    return res.status(403).json({ ok: false, error: "Forbidden" });
  }
  const adminRole = result.payload?.adminRole || "super";
  if (roles.length && !roles.includes(adminRole)) {
    return res.status(403).json({ ok: false, error: "Forbidden" });
  }
  req.user = { ...result.payload, adminRole };
  return next();
};

export const authRequired = requireRole(null, "mtl_client");
export const adminRequired = requireAdminRoles();
export const adminRolesRequired = (roles = []) => requireAdminRoles(roles);
export const clientRequired = requireRole("client", "mtl_client");
