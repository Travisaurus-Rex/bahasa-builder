// npm install --no-save --package-lock=false tsx mongodb-memory-server@10
// npx tsx --test tests/english-lookup.test.mjs
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { EnglishLookup } from "../src/lib/db/models/EnglishLookup.ts";

let server;
before(async () => {
  server = await MongoMemoryServer.create();
  await mongoose.connect(server.getUri());
  await EnglishLookup.init();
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

test("normalizes exact queries and preserves ordered options without subdocument IDs", async () => {
  const first = { word: "ganti", root: "ganti", explanation: "Replace something." };
  await EnglishLookup.create({
    query: "  CHANGE ",
    translations: [first, { ...option, word: " Kembalian ", root: "KEMBALI" }],
  });
  const saved = await EnglishLookup.findOne({ query: " Change " }).lean();
  assert.equal(saved.query, "change");
  assert.deepEqual(saved.translations, [first, option]);
  assert.ok(saved.createdAt instanceof Date);
  assert.ok(saved.updatedAt instanceof Date);
  assert.equal(await EnglishLookup.findOne({ query: "chan" }), null);
});

test("the unique index rejects simultaneous inserts for the same normalized query", async () => {
  const results = await Promise.allSettled(
    ["refund", " REFUND "].map((query) =>
      EnglishLookup.create({ query, translations: [option] }),
    ),
  );
  const failures = results.filter((result) => result.status === "rejected");
  assert.equal(failures.length, 1);
  assert.equal(failures[0].reason.code, 11000);
  assert.equal(await EnglishLookup.countDocuments({ query: "refund" }), 1);
});

test("rejects blank queries, missing or empty results, and incomplete options", async () => {
  for (const entry of [
    { query: " ", translations: [option] },
    { query: "missing" },
    { query: "empty", translations: [] },
    { query: "blank", translations: [{ ...option, explanation: " " }] },
    { query: "invalid", translations: [{ word: "ganti" }] },
  ]) {
    await assert.rejects(EnglishLookup.create(entry), mongoose.Error.ValidationError);
  }
});
