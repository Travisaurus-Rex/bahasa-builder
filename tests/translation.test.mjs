// node --experimental-strip-types --test tests/translation.test.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { TranslationResponseSchema } from "../src/lib/ai/validation.ts";

const replace = {
  word: "ganti",
  root: "ganti",
  explanation: "Replace something.",
};

test("accepts zero, one, or multiple options and preserves derived words", () => {
  const money = {
    word: "kembalian",
    root: "kembali",
    explanation: "Money returned after a purchase.",
  };
  for (const translations of [[], [replace], [replace, money]]) {
    const response = { translations };
    assert.deepEqual(TranslationResponseSchema.parse(response), response);
  }
});

test("trims fields and rejects missing, blank or non-string values", () => {
  for (const field of Object.keys(replace)) {
    const response = (value) => ({
      translations: [{ ...replace, [field]: value }],
    });
    const padded = response(`  ${replace[field]}  `);
    assert.deepEqual(TranslationResponseSchema.parse(padded), {
      translations: [replace],
    });
    for (const value of [undefined, "   ", null, 42]) {
      assert.equal(TranslationResponseSchema.safeParse(response(value)).success, false);
    }
  }
});

test("malformed responses are distinct from a valid empty list", () => {
  for (const value of [null, {}, [], { translations: replace }]) {
    assert.equal(TranslationResponseSchema.safeParse(value).success, false);
  }
});
