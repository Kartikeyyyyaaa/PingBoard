import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
  },
  passwordHash: { type: String, required: true },
  monitorCount: { type: Number, default: 0, min: 0 },
  publicStatusSlug: { type: String, default: undefined },
  publicStatusEnabled: { type: Boolean, default: false },
}, { timestamps: true });

userSchema.index(
  { publicStatusSlug: 1 },
  { unique: true, sparse: true },
);

export default mongoose.models.User ?? mongoose.model("User", userSchema);
