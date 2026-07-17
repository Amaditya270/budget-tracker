import mongoose, { Schema, InferSchemaType, Model } from "mongoose";

const CategorySchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    key: { type: String, required: true },
    label: { type: String, required: true },
    icon: { type: String, default: "🏷️" },
    color: { type: String, default: "#64748b" },
    type: { type: String, enum: ["expense", "income"], required: true },
    group: { type: String, enum: ["need", "want", "transfer"], default: "want" },
  },
  { timestamps: true }
);

// Category keys are unique per user, not globally.
CategorySchema.index({ userId: 1, key: 1 }, { unique: true });

export type CategoryDoc = InferSchemaType<typeof CategorySchema> & {
  _id: mongoose.Types.ObjectId;
};

export const Category: Model<CategoryDoc> =
  (mongoose.models.Category as Model<CategoryDoc>) ||
  mongoose.model<CategoryDoc>("Category", CategorySchema);
