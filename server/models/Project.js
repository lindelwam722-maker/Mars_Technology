import mongoose from "mongoose";

const ProjectSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    location: { type: String, trim: true },
    summary: { type: String, required: true, trim: true },
    services: [{ type: String, trim: true }],
    metrics: [{ type: String, trim: true }],
    imageUrl: { type: String, trim: true },
    featured: { type: Boolean, default: false },
    outcome: { type: String, trim: true },
    deletedAt: { type: Date, default: null }
  },
  { timestamps: true }
);

export const Project = mongoose.model("Project", ProjectSchema);