import mongoose from "mongoose";

const checkResultSchema = new mongoose.Schema({
  monitorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Monitor",
    required: true,
  },
  checkedAt: { type: Date, required: true },
  success: { type: Boolean, required: true },
  statusCode: { type: Number, default: null },
  responseTimeMs: { type: Number, required: true, min: 0 },
  failureReason: {
    type: String,
    enum: ["timeout", "dns_error", "connection_error", "http_error", "unknown", null],
    default: null,
  },
}, { timestamps: true });

checkResultSchema.index({ monitorId: 1, checkedAt: -1 });
checkResultSchema.index(
  { checkedAt: 1 },
  { expireAfterSeconds: 90 * 24 * 60 * 60 },
);

export default mongoose.models.CheckResult
  ?? mongoose.model("CheckResult", checkResultSchema);
