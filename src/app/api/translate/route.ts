import { translateWord } from "@/lib/ai/translation-agent";
import type { TranslationOption } from "@/lib/ai/validation";
import { EnglishLookup } from "@/lib/db/models/EnglishLookup";
import { connectDB } from "@/lib/db/mongoose";

function distinctOptions(options: TranslationOption[]) {
  // Keep the agent's ranking. A derived word can carry its own meaning.
  const seen = new Set<string>();
  return options.filter(({ word }) => {
    const key = word.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const query =
    typeof body?.word === "string" ? body.word.trim().toLowerCase() : "";
  if (!query) {
    return Response.json({ error: "A word is required" }, { status: 400 });
  }

  try {
    await connectDB();
    await EnglishLookup.init();
    const cached = await EnglishLookup.findOne({ query }).lean();
    if (cached) return Response.json({ translations: cached.translations });
  } catch (error) {
    console.error("Translation lookup failed:", error);
    return Response.json({ error: "Database lookup failed" }, { status: 500 });
  }

  let translations: TranslationOption[];
  try {
    const result = await translateWord(query);
    translations = distinctOptions(result.translations);
  } catch (error) {
    console.error("Translation failed:", error);
    return Response.json({ error: "Translation failed" }, { status: 502 });
  }

  if (!translations.length) return Response.json({ translations });

  try {
    // If another request filled the cache first, return its choices unchanged.
    const saved = await EnglishLookup.findOneAndUpdate(
      { query },
      { $setOnInsert: { translations } },
      { upsert: true, returnDocument: "after", runValidators: true },
    ).lean();

    return Response.json({ translations: saved.translations });
  } catch (error) {
    console.error("Saving translation failed:", error);
    return Response.json({ error: "Saving translation failed" }, { status: 500 });
  }
}
