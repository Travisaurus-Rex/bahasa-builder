import { requestJson } from "./groq";
import { systemPrompt } from "./prompt";
import { RootWordSchema, type RootWordEntry } from "./validation";

export async function analyzeWord(word: string): Promise<RootWordEntry> {
  return requestJson(systemPrompt, word, RootWordSchema);
}
