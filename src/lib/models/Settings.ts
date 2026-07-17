import mongoose, { Schema, InferSchemaType, Model } from "mongoose";

// One settings document per user.
const SettingsSchema = new Schema(
  {
    userId: { type: String, required: true, unique: true },
    emergencyFund: { type: Number, default: 0 }, // balance held in a separate emergency account
    currentBalance: { type: Number, default: 0 }, // current spending-account balance (optional)
  },
  { timestamps: true }
);

export type SettingsDoc = InferSchemaType<typeof SettingsSchema>;

export const Settings: Model<SettingsDoc> =
  (mongoose.models.Settings as Model<SettingsDoc>) ||
  mongoose.model<SettingsDoc>("Settings", SettingsSchema);
