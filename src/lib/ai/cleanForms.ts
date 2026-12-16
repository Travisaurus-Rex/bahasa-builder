import type { RootWordEntry } from "./validation";

// Reject placeholders without inferring morphology or rewriting definitions.
export function cleanForms(entry: RootWordEntry): RootWordEntry {
  return {
    ...entry,
    forms: entry.forms.filter(({ form }) => {
      const word = form.trim();
      return word.length > 0 && !/[.…\u00ad]|^-|-$/.test(word);
    }),
  };
}
