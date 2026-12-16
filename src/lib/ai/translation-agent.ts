import { requestJson } from "./groq";
import { translationPrompt } from "./translation-prompt";
import {
  TranslationResponseSchema,
  type TranslationResponse,
} from "./validation";

export async function translateWord(word: string): Promise<TranslationResponse> {
  return requestJson(translationPrompt, word, TranslationResponseSchema);
}
