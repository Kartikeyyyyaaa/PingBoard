import mongoose from "mongoose";

const monitorSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  name: { type: String, required: true, trim: true, maxlength: 100 },
  normalizedUrl: { type: String, required: true },
  active: { type: Boolean, default: true },
  showOnStatusPage: { type: Boolean, default: false },
  intervalSeconds: { type: Number, default: 60, min: 60 },
  timeoutMs: { type: Number, default: 5000, min: 1 },
  nextCheckAt: { type: Date, default: Date.now },
  consecutiveFailures: { type: Number, default: 0, min: 0 },
  consecutiveFailureStartedAt: { type: Date, default: null },
  lastCheckedAt: { type: Date, default: null },
  lastStatus: {
    type: String,
    enum: ["pending", "up", "down"],
    default: "pending",
  },
  currentIncidentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Incident",
    default: null,
  },
  deletedAt: { type: Date, default: null },
}, { timestamps: true });

monitorSchema.index({ userId: 1, deletedAt: 1, createdAt: -1 });
monitorSchema.index({ active: 1, deletedAt: 1, nextCheckAt: 1 });
monitorSchema.index({ userId: 1, normalizedUrl: 1 }, { unique: true });

export default mongoose.models.Monitor ?? mongoose.model("Monitor", monitorSchema);
