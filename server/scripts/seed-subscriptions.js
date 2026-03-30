import dotenv from "dotenv";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import { connectDb } from "../config/db.js";
import { Subscription } from "../models/Subscription.js";
import { ClientUser } from "../models/ClientUser.js";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const fileArg = process.argv[2];
const filePath = fileArg
  ? path.resolve(process.cwd(), fileArg)
  : path.join(__dirname, "sample-subscriptions.json");

const main = async () => {
  const connected = await connectDb(process.env.MONGO_URI);
  if (!connected) {
    console.error("No database connection. Set MONGO_URI and try again.");
    process.exit(1);
  }

  const raw = await fs.readFile(filePath, "utf-8");
  const records = JSON.parse(raw);

  if (!Array.isArray(records)) {
    throw new Error("Seed file must be a JSON array.");
  }

  const emails = Array.from(
    new Set(records.map((r) => String(r.clientEmail || "").toLowerCase()).filter(Boolean))
  );
  const clients = await ClientUser.find({ email: { $in: emails } }).select("_id email");
  const clientMap = new Map(clients.map((client) => [client.email, client._id]));

  const prepared = records
    .filter((r) => r && r.clientEmail && r.planName)
    .map((r) => ({
      clientId: clientMap.get(String(r.clientEmail).toLowerCase()),
      clientEmail: String(r.clientEmail).toLowerCase(),
      clientName: r.clientName,
      externalId: r.externalId,
      planName: r.planName,
      clientType: r.clientType || "home",
      status: r.status || "active",
      amount: Math.max(Number(r.amount) || 0, 0),
      fuelDeduction: Math.max(Number(r.fuelDeduction) || 0, 0),
      totalPaid: Math.max(Number(r.totalPaid) || 0, 0),
      lastPaymentDate: r.lastPaymentDate || null,
      minimumTermMonths: Math.max(Number(r.minimumTermMonths) || 24, 0),
      currency: r.currency || "SZL",
      interval: r.interval || "month",
      nextBillingDate: r.nextBillingDate || null,
      startDate: r.startDate || null,
      serviceAddress: r.serviceAddress,
      coveredStudents: Array.isArray(r.coveredStudents) ? r.coveredStudents : [],
      services: Array.isArray(r.services) ? r.services : []
    }));

  const results = await Promise.allSettled(prepared.map((doc) => Subscription.create(doc)));
  const inserted = results.filter((r) => r.status === "fulfilled").length;
  const failed = results.filter((r) => r.status === "rejected").length;

  console.log(`Seed complete: ${inserted} inserted, ${failed} failed.`);
  process.exit(0);
};

main().catch((err) => {
  console.error("Seed failed:", err.message);
  process.exit(1);
});
