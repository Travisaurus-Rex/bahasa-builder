"use client";

import { useRouter } from "next/navigation";

const languages = { id: "Indonesian", en: "English" } as const;
type Language = keyof typeof languages;

export default function LanguageToggle({ language }: { language: Language }) {
  const router = useRouter();

  function select(next: Language) {
    try {
      localStorage.setItem("search-language", next);
    } catch {
      // Navigation still works when browser storage is unavailable.
    }
    if (next !== language) router.push(`/dictionary/${next}`);
  }

  return (
    <div
      role="group"
      aria-label="Search language"
      className="mb-4 grid grid-cols-2 border-2 border-[var(--border-strong)] sm:w-fit"
    >
      {(["id", "en"] as const).map((code) => (
        <button
          key={code}
          type="button"
          aria-pressed={language === code}
          onClick={() => select(code)}
          className="min-h-11 px-3 text-xs font-bold uppercase tracking-widest transition-colors hover:underline focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-4 aria-pressed:bg-foreground aria-pressed:text-background sm:px-6"
        >
          {languages[code]}
        </button>
      ))}
    </div>
  );
}
