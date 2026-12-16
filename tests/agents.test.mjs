// Run with npx tsx --test tests/agents.test.mjs
import assert from "node:assert/strict";
import test from "node:test";

process.env.GROQ_API_KEY = "test-only";
process.env.AI_MODEL = "test-model";

const { groq } = await import("../src/lib/ai/groq.ts");

function simulate(t, content, finish_reason = "stop") {
  return t.mock.method(groq.chat.completions, "create", async () =>
    ({ choices: [{ finish_reason, message: { content } }] }),
  );
}

test("both agents share Groq settings but send different prompts and validate different results", async (t) => {
  const result = {
    translations: [
      { word: "kembalian", root: "kembali", explanation: "Money returned." },
    ],
  };
  const createMock = simulate(t, JSON.stringify(result));
  const { translateWord } = await import("../src/lib/ai/translation-agent.ts");
  const { analyzeWord } = await import("../src/lib/ai/dictionary-agent.ts");
  const { translationPrompt } = await import("../src/lib/ai/translation-prompt.ts");
  const { systemPrompt } = await import("../src/lib/ai/prompt.ts");

  assert.deepEqual(await translateWord("change"), result);
  const entry = {
    root: "makan", meaning: "eat", partOfSpeech: "verb", etymology: null,
    forms: [{
      form: "makan", meaning: "eat", affix: "none", affixSurface: "none",
      role: "verb", note: null, examples: [{ indo: "Saya makan.", english: "I eat." }],
    }],
  };
  createMock.mock.mockImplementation(async () =>
    ({ choices: [{ message: { content: JSON.stringify(entry) } }] }),
  );
  assert.deepEqual(await analyzeWord("makan"), entry);
  const requests = createMock.mock.calls.map((call) => call.arguments[0]);
  assert.deepEqual(requests.map((request) => request.messages), [
    [{ role: "system", content: translationPrompt }, { role: "user", content: "change" }],
    [{ role: "system", content: systemPrompt }, { role: "user", content: "makan" }],
  ]);
  for (const request of requests) {
    assert.equal(request.model, "test-model");
    assert.deepEqual(request.response_format, { type: "json_object" });
  }
});

for (const [content, reason, expected] of [
  ["{}", "length", /token limit/],
  [" ", "stop", /empty response/],
  ["invalid", "stop", /invalid JSON/],
  ['{"translations":[{}]}', "stop", /failed validation/],
]) {
  test(`rejects responses with ${expected.source}`, async (t) => {
    simulate(t, content, reason);
    t.mock.method(console, "error", () => {});
    const { translateWord } = await import("../src/lib/ai/translation-agent.ts");
    await assert.rejects(translateWord("change"), expected);
  });
}
