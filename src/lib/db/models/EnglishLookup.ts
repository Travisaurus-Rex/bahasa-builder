import mongoose, { Schema, type Model } from "mongoose";
import type { TranslationOption, TranslationResponse } from "../../ai/validation";

type Lookup = TranslationResponse & { query: string };

const TranslationOptionSchema = new Schema<TranslationOption>(
  {
    word: { type: String, required: true, trim: true, lowercase: true },
    root: { type: String, required: true, trim: true, lowercase: true },
    explanation: { type: String, required: true, trim: true },
  },
  { _id: false },
);

const EnglishLookupSchema = new Schema<Lookup>(
  {
    query: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      unique: true,
    },
    translations: {
      type: [TranslationOptionSchema],
      required: true,
      // An empty agent response is valid, but shouldn't become a cache hit.
      validate: {
        validator: (options: TranslationOption[]) => options.length > 0,
        message: "A cached lookup requires at least one translation.",
      },
    },
  },
  { timestamps: true },
);

export const EnglishLookup: Model<Lookup> =
  mongoose.models.EnglishLookup ||
  mongoose.model<Lookup>("EnglishLookup", EnglishLookupSchema);
