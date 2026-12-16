import { z } from "zod";

const ExampleSchema = z.object({
  indo: z.string(),
  english: z.string(),
});

const FormSchema = z.object({
  form: z.string(),
  affix: z.string(),
  affixSurface: z.string().trim(),
  role: z.string(),
  meaning: z.string(),
  note: z.string().nullable(),
  examples: z.array(ExampleSchema).min(1),
});

export const RootWordSchema = z.object({
  root: z.string(),
  meaning: z.string(),
  partOfSpeech: z.string(),
  etymology: z.string().nullable(),
  forms: z.array(FormSchema).min(1),
}).transform((entry, ctx) => {
  entry.forms.forEach((form, index) => {
    if (form.form === entry.root || form.affix === "none") {
      form.affix = "none";
      form.affixSurface = "none";
    } else if (!form.affixSurface) {
      ctx.addIssue({
        code: "custom",
        path: ["forms", index, "affixSurface"],
        message: "A derived form requires a surface affix.",
      });
    }
  });
  return entry;
});

export type FormEntry = z.infer<typeof FormSchema>;
export type ExampleEntry = z.infer<typeof ExampleSchema>;
export type RootWordEntry = z.infer<typeof RootWordSchema>;

export const TranslationOptionSchema = z.object({
  word: z.string().trim().min(1),
  root: z.string().trim().min(1),
  explanation: z.string().trim().min(1),
});

// An empty list is a valid lookup with no translation.
export const TranslationResponseSchema = z.object({
  translations: z.array(TranslationOptionSchema),
});

export type TranslationOption = z.infer<typeof TranslationOptionSchema>;
export type TranslationResponse = z.infer<typeof TranslationResponseSchema>;
