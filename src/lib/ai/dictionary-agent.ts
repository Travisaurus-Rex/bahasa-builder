import { requestJson } from "./groq";
import { systemPrompt } from "./prompt";
import { RootWordSchema, type RootWordEntry } from "./validation";

export async function analyzeWord(word: string): Promise<RootWordEntry> {
  return requestJson(
    systemPrompt,
    word,
    RootWordSchema,
    "Return compact JSON. Keep all valid forms, including the requested word. " +
      "Use one short example per form, brief meanings and null for optional notes.",
  );
}
