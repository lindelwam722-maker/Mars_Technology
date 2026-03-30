import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import morgan from "morgan";
import cookieParser from "cookie-parser";
import { createServer } from "http";
import contactRoutes from "./routes/contact.js";
import adminRoutes from "./routes/admin.js";
import adminServiceRequestRoutes from "./routes/adminServiceRequests.js";
import clientAuthRoutes from "./routes/clientAuth.js";
import clientRoutes from "./routes/client.js";
import projectRoutes from "./routes/projects.js";
import contentRoutes from "./routes/content.js";
import heroRoutes from "./routes/hero.js";
import formRoutes from "./routes/forms.js";
import notificationRoutes from "./routes/notifications.js";
import { connectDb } from "./config/db.js";
import { csrfProtect } from "./middleware/csrf.js";
import { notificationService } from "./services/notifications.js";

dotenv.config();

const app = express();
const server = createServer(app);
const port = process.env.PORT || 5000;
const nodeEnv = process.env.NODE_ENV || "development";

if (nodeEnv === "production") {
  if (!process.env.JWT_SECRET) {
    console.warn("WARNING: JWT_SECRET is not set in production. Set a strong secret before deploying.");
  }
  if (!process.env.CORS_ORIGIN) {
    console.warn("WARNING: CORS_ORIGIN is not set in production. Only same-origin requests will be allowed by default.");
  }
}

await connectDb(process.env.MONGO_URI);

// Initialize WebSocket server
notificationService.initialize(server);

// CORS configuration: relaxed in development, explicit origins in production.
if (nodeEnv === "production") {
  const raw = process.env.CORS_ORIGIN || "";
  const allowedOrigins = raw
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);

  const corsOptions = {
    origin(origin, callback) {
      if (!origin) {
        // Allow server-to-server / curl / health checks
        return callback(null, true);
      }
      if (allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error("Not allowed by CORS"));
    },
    credentials: true
  };

  app.use(cors(corsOptions));
} else {
  // In development we allow any origin (Vite dev server, etc.).
  app.use(
    cors({
      origin: "http://localhost:5173",
      credentials: true
    })
  );
}

if (nodeEnv === "production") {
  app.set("trust proxy", 1);
}

app.use(cookieParser());
app.use(express.json({ limit: "1mb" }));
app.use(morgan(nodeEnv === "production" ? "combined" : "dev"));
app.use("/uploads", express.static("uploads"));

app.get("/api/health", (req, res) => {
  res.json({
    ok: true,
    env: nodeEnv,
    uptime: process.uptime()
  });
});

app.use("/api/contact", contactRoutes);
app.use(
  "/api/admin",
  csrfProtect({
    cookieName: "mtl_admin_csrf",
    ignorePaths: ["/login", "/bootstrap", "/bootstrap/status"]
  }),
  adminRoutes
);
app.use(
  "/api/admin/service-requests",
  csrfProtect({ cookieName: "mtl_admin_csrf" }),
  adminServiceRequestRoutes
);
app.use(
  "/api/auth",
  csrfProtect({
    cookieName: "mtl_client_csrf",
    ignorePaths: ["/login", "/register", "/verify", "/forgot", "/reset"]
  }),
  clientAuthRoutes
);
app.use(
  "/api/client",
  csrfProtect({ cookieName: "mtl_client_csrf" }),
  clientRoutes
);
app.use("/api/projects", projectRoutes);
app.use("/api/content", contentRoutes);
app.use("/api/hero", heroRoutes);
app.use("/api/forms", formRoutes);
app.use("/api/notifications", notificationRoutes);

// Basic JSON error handler so unexpected errors are consistently shaped.
// (Route-level handlers still return specific errors as implemented.)
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  // Avoid leaking internals in production
  if (nodeEnv !== "production") {
    // eslint-disable-next-line no-console
    console.error(err);
  }
  const status = err.status || 500;
  res.status(status).json({
    ok: false,
    error: status === 500 ? "Server error" : err.message || "Request failed"
  });
});

server.listen(port, () => {
  // eslint-disable-next-line no-console
  console.log(`Server running on port ${port} (${nodeEnv})`);
});
