import mongoose from "mongoose";

export const ADMIN_ROLES = ["super", "operations", "finance"];

const AdminSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ADMIN_ROLES, default: "super" }
  },
  { timestamps: true }
);

export const Admin = mongoose.model("Admin", AdminSchema);
