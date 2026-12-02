import Groq from "groq-sdk";
import { systemPrompt } from "./prompt";
import { RootWordSchema, RootWordEntry } from "./validation";

const client = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});

const MODEL = process.env.AI_MODEL ?? "openai/gpt-oss-120b";

export async function analyzeWord(word: string): Promise<RootWordEntry> {
  const response = await client.chat.completions.create({
    model: MODEL,
    temperature: 0.2,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: word },
    ],
  });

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

  const result = RootWordSchema.safeParse(parsed);

  if (!result.success) {
    console.error("Groq schema validation failed:", result.error.issues);

    throw new Error(`Groq response failed validation: ${result.error.message}`);
  }

  return result.data;
}
