import mongoose from "mongoose";

const PaymentSchema = new mongoose.Schema({
  subscriptionId: { type: mongoose.Schema.Types.ObjectId, ref: "Subscription" },
  clientId: { type: mongoose.Schema.Types.ObjectId, ref: "ClientUser" },
  clientEmail: { type: String, trim: true, lowercase: true },
  clientName: { type: String, trim: true },
  invoiceNumber: { type: String, trim: true },
  amount: { type: Number, required: true },
  fuelDeduction: { type: Number, default: 0 },
  currency: { type: String, default: "SZL" },
  status: {
    type: String,
    enum: ["paid", "pending", "failed", "refunded"],
    default: "paid"
  },
  paidAt: { type: Date },
  periodStart: { type: Date },
  periodEnd: { type: Date },
  method: { type: String, trim: true },
  reference: { type: String, trim: true },
  description: { type: String, trim: true },
  notes: { type: String, trim: true },
  createdAt: { type: Date, default: Date.now }
});

PaymentSchema.index({ paidAt: -1 });
PaymentSchema.index({ createdAt: -1 });
PaymentSchema.index({ subscriptionId: 1 });
PaymentSchema.index({ clientEmail: 1 });
PaymentSchema.index({ invoiceNumber: 1 }, { unique: true, sparse: true });

export const Payment = mongoose.models.Payment || mongoose.model("Payment", PaymentSchema);
