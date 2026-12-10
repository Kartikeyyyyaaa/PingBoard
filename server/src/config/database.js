import mongoose from "mongoose";
import { env } from "./env.js";

export async function connectDatabase(uri = env.MONGO_URI) {
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 10_000 });
  } catch (error) {
    throw new Error("Unable to connect to MongoDB", { cause: error });
  }
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
}
