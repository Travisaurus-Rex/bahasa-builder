// npm install --no-save --package-lock=false tsx mongodb-memory-server@10
// npx tsx --test tests/translate-api.test.mjs
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { EnglishLookup } from "../src/lib/db/models/EnglishLookup.ts";

let server, POST, groq;
before(async () => {
  server = await MongoMemoryServer.create();
  process.env.MONGODB_URI = server.getUri();
  process.env.GROQ_API_KEY = "test-only";
  process.env.GROQ_BASE_URL = "http://127.0.0.1:1";
  ({ groq } = await import("../src/lib/ai/groq.ts"));
  ({ POST } = await import("../src/app/api/translate/route.ts"));
});
after(async () => {
  await mongoose.disconnect();
  await server?.stop();
});

const option = {
  word: "kembalian",
  root: "kembali",
  explanation: "Money returned after a purchase.",
};

function answer(translations) {
  const content = JSON.stringify({ translations });
  return { choices: [{ message: { content } }] };
}

function send(word) {
  return POST(new Request("http://localhost/api/translate", {
    method: "POST",
    body: JSON.stringify({ word }),
  }));
}

test("rejects invalid JSON and missing, blank or non-string words", async () => {
  const bad = new Request("http://localhost", { method: "POST", body: "{" });
  assert.equal((await POST(bad)).status, 400);
  for (const input of [undefined, "  ", 42, { $ne: null }]) {
    assert.equal((await send(input)).status, 400);
  }
});

test("normalizes, deduplicates and caches only exact English queries", async (t) => {
  const mock = t.mock.method(groq.chat.completions, "create", async () =>
    answer([option, { ...option, word: "Kembalian" }]),
  );
  for (const word of [" Change ", "CHANGE", "chan"]) {
    const response = await send(word);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { translations: [option] });
  }
  assert.deepEqual(mock.mock.calls.map(({ arguments: [request] }) =>
    request.messages.at(-1).content), ["change", "chan"]);
});

test("empty responses and validation failures remain retryable", async (t) => {
  t.mock.method(console, "error", () => {});
  const mock = t.mock.method(groq.chat.completions, "create", async () => answer([]));
  const empty = await send("retry");
  assert.equal(empty.status, 200);
  assert.deepEqual(await empty.json(), { translations: [] });
  mock.mock.mockImplementation(async () => answer([{}]));
  assert.equal((await send("retry")).status, 502);
  assert.equal(await EnglishLookup.countDocuments({ query: "retry" }), 0);
});

test("two simultaneous misses return the same saved result", { timeout: 10000 }, async (t) => {
  let release;
  const waiting = new Promise((resolve) => { release = resolve; });
  let calls = 0;
  t.mock.method(groq.chat.completions, "create", async () => {
    const id = ++calls;
    if (id === 2) release();
    await waiting;
    return answer([{ ...option, explanation: String(id) }]);
  });
  const responses = await Promise.all([send("race"), send(" Race ")]);
  assert.deepEqual(responses.map((response) => response.status), [200, 200]);
  const docs = await EnglishLookup.find({ query: "race" }).lean();
  assert.equal(docs.length, 1);
  for (const response of responses) {
    assert.deepEqual(await response.json(), { translations: docs[0].translations });
  }
});

test("database failures return 500 without exposing internal details", async (t) => {
  t.mock.method(console, "error", () => {});
  t.mock.method(groq.chat.completions, "create", async () => answer([option]));
  for (const method of ["findOne", "findOneAndUpdate"]) {
    const mock = t.mock.method(EnglishLookup, method, () => {
      throw new Error("private details");
    });
    const response = await send("failure");
    assert.equal(response.status, 500);
    assert.doesNotMatch(await response.text(), /private details/);
    mock.mock.restore();
  }
});
