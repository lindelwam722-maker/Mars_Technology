import mongoose from "mongoose";

export const connectDb = async (mongoUri) => {
  if (!mongoUri) {
    console.log("MONGO_URI not set. Running without database.");
    return false;
  }

  try {
    await mongoose.connect(mongoUri, {
      autoIndex: true
    });
    console.log("MongoDB connected.");
    return true;
  } catch (err) {
    console.error("MongoDB connection failed:", err.message);
    return false;
  }
};