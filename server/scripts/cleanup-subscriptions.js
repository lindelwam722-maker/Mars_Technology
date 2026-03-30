import dotenv from "dotenv";
import { connectDb } from "../config/db.js";
import { Subscription } from "../models/Subscription.js";

dotenv.config();

const normalizeServices = (services) => {
  if (!Array.isArray(services)) return [];
  return services.map((s) => String(s).trim()).filter(Boolean).sort();
};

const buildKey = (sub) => {
  return JSON.stringify({
    clientEmail: String(sub.clientEmail || "").toLowerCase(),
    planName: String(sub.planName || "").trim(),
    amount: Number(sub.amount) || 0,
    currency: String(sub.currency || "").trim(),
    interval: String(sub.interval || "").trim(),
    startDate: sub.startDate ? new Date(sub.startDate).toISOString() : "",
    nextBillingDate: sub.nextBillingDate ? new Date(sub.nextBillingDate).toISOString() : "",
    serviceAddress: String(sub.serviceAddress || "").trim(),
    services: normalizeServices(sub.services)
  });
};

const main = async () => {
  const connected = await connectDb(process.env.MONGO_URI);
  if (!connected) {
    console.error("No database connection. Set MONGO_URI and try again.");
    process.exit(1);
  }

  const subs = await Subscription.find({}).sort({ createdAt: -1 });
  const seen = new Set();
  const toDelete = [];

  for (const sub of subs) {
    const key = buildKey(sub);
    if (seen.has(key)) {
      toDelete.push(sub._id);
    } else {
      seen.add(key);
    }
  }

  if (toDelete.length) {
    await Subscription.deleteMany({ _id: { $in: toDelete } });
  }

  console.log(`Cleanup complete: removed ${toDelete.length} duplicate subscription(s).`);
  process.exit(0);
};

main().catch((err) => {
  console.error("Cleanup failed:", err.message);
  process.exit(1);
});
