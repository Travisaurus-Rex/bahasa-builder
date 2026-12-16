import Groq from "groq-sdk";
import type { ZodType } from "zod";

export const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});

const MODEL = process.env.AI_MODEL ?? "openai/gpt-oss-120b";

export async function requestJson<T>(
  systemPrompt: string,
  word: string,
  schema: ZodType<T>,
  retryPrompt?: string,
): Promise<T> {
  const generate = (prompt: string, limit: number) =>
    groq.chat.completions.create({
      ...(retryPrompt && MODEL.startsWith("openai/gpt-oss-")
        ? { max_completion_tokens: limit, reasoning_effort: "low" as const }
        : {}),
      model: MODEL,
      temperature: 0.2,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: prompt },
        { role: "user", content: word },
      ],
    });

  let response = await generate(systemPrompt, 8192);
  if (retryPrompt && response.choices[0]?.finish_reason === "length") {
    // Regenerate the whole object once. Partial JSON must never reach storage.
    response = await generate(systemPrompt + "\n\n" + retryPrompt, 16384);
  }

  const choice = response.choices[0];
  const text = choice?.message?.content ?? "";

  if (choice?.finish_reason === "length") {
    throw new Error("Groq response exceeded the token limit");
  }

  if (!text.trim()) {
    throw new Error("Groq returned an empty response");
  }

  let parsed: unknown;

  try {
    parsed = JSON.parse(text);
  } catch (error) {
    console.error("Groq JSON parsing failed:", {
      model: MODEL,
      word,
      finishReason: choice?.finish_reason,
      usage: response.usage,
      content: text,
      error,
    });

    throw new Error("Groq returned invalid JSON");
  }

  const result = schema.safeParse(parsed);

  if (!result.success) {
    console.error("Groq schema validation failed:", result.error.issues);

    throw new Error(`Groq response failed validation: ${result.error.message}`);
  }

  return result.data;
}
