import mongoose from "mongoose";

const incidentSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  monitorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Monitor",
    required: true,
  },
  state: {
    type: String,
    enum: ["open", "resolved"],
    default: "open",
    required: true,
  },
  startedAt: { type: Date, required: true },
  openedAt: { type: Date, required: true },
  resolvedAt: { type: Date, default: null },
  downtimeMs: { type: Number, default: null, min: 0 },
}, { timestamps: true });

incidentSchema.index({ userId: 1, createdAt: -1 });
incidentSchema.index(
  { monitorId: 1 },
  { unique: true, partialFilterExpression: { state: "open" } },
);

export default mongoose.models.Incident ?? mongoose.model("Incident", incidentSchema);
