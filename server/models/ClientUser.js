import mongoose from "mongoose";

const ClientUserSchema = new mongoose.Schema({
  name: { type: String, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  clientType: { type: String, default: "home" },
  emailVerified: { type: Boolean, default: false },
  verificationTokenHash: { type: String },
  verificationExpiresAt: { type: Date },
  resetTokenHash: { type: String },
  resetExpiresAt: { type: Date },
  createdAt: { type: Date, default: Date.now }
});

export const ClientUser = mongoose.models.ClientUser || mongoose.model("ClientUser", ClientUserSchema);
