// npm install --no-save --package-lock=false tsx mongodb-memory-server@10
// npx tsx --test tests/dictionary-exact.test.mjs
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { RootWord } from "../src/lib/db/models/RootWord.ts";

let server, POST, groq;
before(async () => {
  server = await MongoMemoryServer.create();
  process.env.MONGODB_URI = server.getUri();
  process.env.GROQ_API_KEY = "test-only";
  process.env.GROQ_BASE_URL = "http://127.0.0.1:1";
  ({ groq } = await import("../src/lib/ai/groq.ts"));
  ({ POST } = await import("../src/app/api/dictionary/route.tsx"));
  await mongoose.connect(server.getUri());
  await RootWord.init();
});
after(async () => {
  await mongoose.disconnect();
  await server?.stop();
});

function entry(root, form) {
  return {
    root, meaning: root, partOfSpeech: "verb", etymology: null,
    forms: [{
      form, affix: "none", affixSurface: "none", role: "verb",
      meaning: form, note: null, examples: [{ indo: form, english: "example" }],
    }],
  };
}

function send(body) {
  return POST(new Request("http://localhost/api/dictionary", {
    method: "POST", body: JSON.stringify(body),
  }));
}

function answer(t, data) {
  return t.mock.method(groq.chat.completions, "create", async () => ({
    choices: [{ message: { content: JSON.stringify(data) } }],
  }));
}

test("typed prefixes still match, exact selections generate and cache the actual root", async (t) => {
  await RootWord.create(entry("jalan", "berjalan"));
  const ai = answer(t, entry("jala", "menjala"));
  assert.equal((await (await send({ word: "jala" })).json()).root, "jalan");
  assert.equal(ai.mock.callCount(), 0);
  for (const root of [undefined, "jala"]) {
    const result = await send({ word: "jala", mode: "exact", root });
    assert.equal((await result.json()).root, "jala");
  }
  assert.equal(ai.mock.callCount(), 1);
});

test("missing derived forms extend their family and subsequent requests use the cache", async (t) => {
  await RootWord.create(entry("kembali", "mengembalikan"));
  const generated = entry("kembali", "kembalian");
  for (const word of ["ke...-an", "per…-an"]) {
    generated.forms.push(entry("kembali", word).forms[0]);
  }
  Object.assign(generated.forms[0], {
    role: "noun", meaning: "Change due to the customer", note: "From the source",
    affix: "-an", affixSurface: "-an",
  });
  const ai = answer(t, generated);
  for (let i = 0; i < 2; i++) {
    const response = await send({
      word: " Kembalian ", mode: "exact", root: " Kembali ",
    });
    const result = await response.json();
    assert.equal(result.root, "kembali");
    assert.deepEqual(result.forms[1], generated.forms[0]);
    assert.deepEqual(result.forms.map(({ form }) => form), [
      "mengembalikan", "kembalian",
    ]);
  }
  assert.equal(ai.mock.callCount(), 1);
});

test("rejects wrong families or missing forms before saving", async (t) => {
  await RootWord.create(entry("other", "makanan"));
  const request = { word: "makanan", mode: "exact", root: "makan" };
  for (const result of [entry("wrong", "makanan"), entry("makan", "memakan")]) {
    const ai = answer(t, result);
    assert.equal((await send(request)).status, 502);
    ai.mock.restore();
  }
  assert.equal(await RootWord.countDocuments({ root: { $in: ["wrong", "makan"] } }), 0);
});

test("malformed exact settings cannot silently fall back to prefix search", async () => {
  for (const options of [{ mode: "typo" }, { mode: "exact", root: {} }]) {
    assert.equal((await send({ word: "jalan", ...options })).status, 400);
  }
});

test("an uncached udara with an empty surface affix saves and reloads", async (t) => {
  const data = entry("udara", "udara");
  data.forms[0].affixSurface = "";
  const ai = answer(t, data);
  for (const body of [
    { word: "udara", mode: "exact", root: "udara" },
    { word: "udara" },
  ]) {
    const response = await send(body);
    assert.equal(response.status, 200);
    const saved = await response.json();
    assert.equal(saved.forms[0].affixSurface, "none");
  }
  assert.equal(ai.mock.callCount(), 1);
});

test("truncated ganti regenerates once and caches only the complete entry", async (t) => {
  const result = entry("ganti", "mengganti");
  const ai = answer(t, result);
  ai.mock.mockImplementationOnce(async () => ({
    choices: [{ finish_reason: "length", message: { content: '{"root":' } }],
  }));
  const body = { word: "ganti", root: "ganti", mode: "exact" };
  assert.equal((await send(body)).status, 200);
  assert.equal((await (await send(body)).json()).root, "ganti");
  assert.equal(ai.mock.callCount(), 2);
  assert.match(ai.mock.calls[1].arguments[0].messages[0].content, /compact JSON/);
});

test("two truncated responses stop without saving", async (t) => {
  t.mock.method(console, "error", () => {});
  const ai = t.mock.method(groq.chat.completions, "create", async () => ({
    choices: [{ finish_reason: "length", message: { content: "{}" } }],
  }));
  assert.equal((await send({ word: "pilih" })).status, 502);
  assert.equal(ai.mock.callCount(), 2);
  assert.equal(await RootWord.countDocuments({ root: "pilih" }), 0);
});

test("cached suffixes remain visible and patterns never appear as words", async () => {
  const root = "makan";
  const data = entry(root, root);
  for (const word of ["makanan", "ke...-an", "per…-an", "makan-makan"]) {
    data.forms.push(entry(root, word).forms[0]);
  }
  await RootWord.create(data);
  const response = await send({ word: "makanan", root, mode: "exact" });
  const { forms } = await response.json();
  assert.deepEqual(forms.map((item) => item.form), [root, "makanan", "makan-makan"]);
  assert.deepEqual(forms[1], data.forms[1]);
});

test("cleaning checks structure without blacklisting words or guessing suffixes", async () => {
  const { cleanForms } = await import("../src/lib/ai/cleanForms.ts");
  const data = entry("kembali", "kembalian");
  data.forms.push(entry("kembali", "memperbaiki").forms[0]);
  const original = structuredClone(data);
  assert.deepEqual(cleanForms(data), original);
  assert.deepEqual(data, original);
});
