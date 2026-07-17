import mongoose, { Schema, InferSchemaType, Model } from "mongoose";

const TransactionSchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    type: { type: String, enum: ["expense", "income"], required: true },
    amount: { type: Number, required: true, min: 0 },
    category: { type: String, required: true },
    note: { type: String, default: "" },
    // Stored as a UTC date; the "day" the money moved.
    date: { type: Date, required: true, index: true },
    // Dedup key for imports (bank ref or fingerprint); null for manual entries.
    importKey: { type: String, default: null, index: true },
  },
  { timestamps: true }
);

export type TransactionDoc = InferSchemaType<typeof TransactionSchema> & {
  _id: mongoose.Types.ObjectId;
};

// Re-use the compiled model across hot reloads.
export const Transaction: Model<TransactionDoc> =
  (mongoose.models.Transaction as Model<TransactionDoc>) ||
  mongoose.model<TransactionDoc>("Transaction", TransactionSchema);
