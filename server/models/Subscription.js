import mongoose from "mongoose";

const SubscriptionSchema = new mongoose.Schema({
  clientId: { type: mongoose.Schema.Types.ObjectId, ref: "ClientUser" },
  clientEmail: { type: String, required: true, lowercase: true, trim: true },
  clientName: { type: String, trim: true },
  externalId: { type: String, trim: true },
  planName: { type: String, required: true },
  clientType: { type: String, default: "home" },
  status: { type: String, default: "active" },
  amount: { type: Number, default: 0 },
  fuelDeduction: { type: Number, default: 0 },
  totalPaid: { type: Number, default: 0 },
  lastPaymentDate: { type: Date },
  minimumTermMonths: { type: Number, default: 24 },
  currency: { type: String, default: "SZL" },
  interval: { type: String, default: "month" },
  nextBillingDate: { type: Date },
  startDate: { type: Date },
  serviceAddress: { type: String },
  coveredStudents: [
    {
      name: { type: String, trim: true },
      grade: { type: String, trim: true },
      studentId: { type: String, trim: true }
    }
  ],
  services: [{ type: String }],
  createdAt: { type: Date, default: Date.now }
});

SubscriptionSchema.index({ clientEmail: 1 });
SubscriptionSchema.index({ externalId: 1 });
SubscriptionSchema.index({ clientEmail: 1, planName: 1 });
SubscriptionSchema.index({ createdAt: -1 });
SubscriptionSchema.index({ lastPaymentDate: -1 });

export const Subscription = mongoose.models.Subscription || mongoose.model("Subscription", SubscriptionSchema);
