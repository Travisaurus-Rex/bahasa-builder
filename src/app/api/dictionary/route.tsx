import { analyzeWord } from "@/lib/ai/dictionary-agent";
import { RootWord } from "@/lib/db/models/RootWord";
import { connectDB } from "@/lib/db/mongoose";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const normalized =
    typeof body?.word === "string" ? body.word.trim().toLowerCase() : "";

  if (!normalized) {
    return Response.json({ error: "A word is required" }, { status: 400 });
  }

  // Step 1: database lookup
  try {
    await connectDB();

    // Exact form match
    const cachedByForm = await RootWord.findOne({
      "forms.form": normalized,
    }).lean();

    if (cachedByForm) return Response.json(cachedByForm);

    // Exact root match
    const cachedByRoot = await RootWord.findOne({
      root: normalized,
    }).lean();

    if (cachedByRoot) return Response.json(cachedByRoot);

    // Prefix match
    if (normalized.length >= 3) {
      const escaped = normalized.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

      const prefix = new RegExp(`^${escaped}`);

      const candidates = await RootWord.find({
        $or: [{ root: prefix }, { "forms.form": prefix }],
      })
        .limit(2)
        .lean();

      // Return only if the matching root is unambiguous
      if (candidates.length === 1) {
        return Response.json(candidates[0]);
      }
    }
  } catch (e) {
    console.error("Database lookup failed:", e);

    return Response.json({ error: "Database lookup failed" }, { status: 500 });
  }

  // Step 2: word isn't confidently identified, so ask the AI
  let aiResponse;

  try {
    aiResponse = await analyzeWord(normalized);
  } catch (e) {
    console.error("AI lookup failed:", e);

    return Response.json(
      {
        error: "AI lookup failed",
        detail: e instanceof Error ? e.message : String(e),
      },
      { status: 502 },
    );
  }

  // Step 3: save or extend the root entry
  try {
    // Insert the root document if it doesn't exist.
    await RootWord.findOneAndUpdate(
      { root: aiResponse.root },
      { $setOnInsert: aiResponse },
      {
        upsert: true,
        new: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      },
    );

    // Append forms that aren't already stored.
    for (const form of aiResponse.forms) {
      await RootWord.updateOne(
        {
          root: aiResponse.root,
          "forms.form": { $ne: form.form },
        },
        {
          $push: { forms: form },
        },
        {
          runValidators: true,
        },
      );
    }

    // Retrieve the complete, updated document.
    const saved = await RootWord.findOne({
      root: aiResponse.root,
    }).lean();

    return Response.json(saved);
  } catch (e) {
    console.error("Saving entry failed:", e);

    return Response.json({ error: "Saving entry failed" }, { status: 500 });
  }
}
