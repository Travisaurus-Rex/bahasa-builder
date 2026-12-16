import type { RootWordEntry } from "./validation";

// Known false derivatives in older generated entries. Scope exclusions to
// the family so a real word such as memperbaiki remains available elsewhere.
const invalidKembali = new Set([
  "berkembali", "berkembalian", "memperbaiki", "diembalikan", "terkembali",
]);

export function cleanForms(entry: RootWordEntry): RootWordEntry {
  const { root } = entry;
  const forms = entry.forms.filter(({ form }) =>
    Boolean(form.trim()) && !/[.…\u00ad]|^-|-$/.test(form) &&
    !(root === "kembali" && invalidKembali.has(form)),
  ).map((item) => {
    if (item.form !== root + "an") return item;
    const suffix = { ...item, affix: "-an", affixSurface: "-an" };
    if (root !== "kembali") return suffix;
    return {
      ...suffix,
      role: "Noun",
      meaning: "Change (money returned after a purchase)",
      note: "kembali + -an",
    };
  });
  return { ...entry, forms };
}
